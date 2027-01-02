/**
 * @file    irrigation_ctrl.c
 * @brief   MISRA-C:2012 compliant implementation of core irrigation control (v2).
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-15
 * @copyright MIT License
 */

#include "irrigation_ctrl.h"
#include <stddef.h>
#include <stdio.h>

/* -------------------------------------------------------------------------- */
/* Private Helper Prototypes                                                  */
/* -------------------------------------------------------------------------- */

static bool is_valid_date_ymd(uint32_t date_ymd);
static bool append_json_str(char * const buf,
                            size_t buf_size,
                            size_t * const offset,
                            const char * const text);
static bool append_json_uint(char * const buf,
                             size_t buf_size,
                             size_t * const offset,
                             uint32_t val);

static void reset_zone_runtime_fields(irrigation_zone_t * const zone);
static bool is_any_zone_locked(const irrigation_ctrl_t * const ctrl);
static uint32_t compute_weather_adjusted_sec(const irrigation_ctrl_t * const ctrl,
                                             uint16_t base_min);
static uint32_t compute_fixed_sec(const irrigation_ctrl_t * const ctrl,
                                  uint16_t base_min);
static void close_zone_internal(irrigation_ctrl_t * const ctrl,
                                uint8_t zone_id,
                                uint8_t soil_pct,
                                uint32_t now_ms,
                                uint8_t * const valve_changed_mask);
static void close_all_valves_safety(irrigation_ctrl_t * const ctrl,
                                    uint32_t now_ms,
                                    uint8_t * const valve_changed_mask);
static void open_zone_phase(irrigation_ctrl_t * const ctrl,
                            uint8_t zone_id,
                            zone_phase_t phase,
                            uint32_t dur_sec,
                            uint8_t soil_pct,
                            uint32_t now_ms,
                            uint8_t * const valve_changed_mask);
static void step_active_watering(irrigation_ctrl_t * const ctrl,
                                 uint8_t zone_id,
                                 uint8_t soil_pct,
                                 uint32_t now_ms,
                                 uint8_t * const valve_changed_mask);
static void step_check_infiltration(irrigation_ctrl_t * const ctrl,
                                    uint8_t zone_id,
                                    uint8_t soil_pct,
                                    uint32_t now_ms,
                                    uint8_t * const valve_changed_mask,
                                    uint8_t * const fault_event_mask);
static void step_wait_rain(irrigation_ctrl_t * const ctrl,
                           uint8_t zone_id,
                           uint8_t soil_pct,
                           uint32_t now_ms);
static void update_rain_detect_baseline(irrigation_zone_t * const zone,
                                        uint8_t soil_pct,
                                        uint32_t now_ms);
static void freeze_shift_wait_timers(irrigation_ctrl_t * const ctrl,
                                     uint32_t paused_ms);
static void step_idle_zone(irrigation_ctrl_t * const ctrl,
                           uint8_t zone_id,
                           uint8_t soil_pct,
                           uint32_t now_ms);
static void step_queued_zone(irrigation_ctrl_t * const ctrl,
                             uint8_t zone_id,
                             uint8_t soil_pct,
                             uint32_t now_ms,
                             uint8_t * const valve_changed_mask);

/* -------------------------------------------------------------------------- */
/* Private Helper Implementations                                             */
/* -------------------------------------------------------------------------- */

static void reset_zone_runtime_fields(irrigation_zone_t * const zone)
{
    if (zone != NULL)
    {
        zone->state = VALVE_CLOSED;
        zone->start_ms = 0UL;
        zone->duration_ms = 0UL;
        zone->phase = PHASE_IDLE;
        zone->fault_code = FAULT_NONE;
        zone->fault_count = 0U;
        zone->phase_start_ms = 0UL;
        zone->phase_duration_ms = 0UL;
        zone->planned_total_sec = 0UL;
        zone->remaining_sec = 0UL;
        zone->moisture_before_water = 0U;
        zone->last_closed_ms = 0UL;
        zone->baseline_closed_moisture = 0U;
        zone->closed_baseline_valid = false;
        zone->adc_fault_streak = 0U;
        zone->rain_detected = false;
        zone->pending_remain = false;
        zone->infiltration_from_prime = false;
        zone->manual_override = false;
    }
}

static bool is_any_zone_locked(const irrigation_ctrl_t * const ctrl)
{
    bool locked = false;
    uint8_t idx = 0U;

    if (ctrl != NULL)
    {
        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            if (ctrl->zones[idx].phase == PHASE_FAULT_LOCKED)
            {
                locked = true;
            }
        }
    }

    return locked;
}

static uint32_t compute_weather_adjusted_sec(const irrigation_ctrl_t * const ctrl,
                                             uint16_t base_min)
{
    uint32_t dur_sec = (uint32_t)base_min * SEC_PER_MINUTE;

    if (ctrl != NULL)
    {
        if (dur_sec == 0UL)
        {
            dur_sec = (uint32_t)DEFAULT_WATERING_MIN * SEC_PER_MINUTE;
        }

        if ((ctrl->weather.valid) &&
            (ctrl->sys_cfg.hot_boost) &&
            (ctrl->weather.temp_c > (int16_t)WEATHER_HOT_TEMP_C))
        {
            dur_sec = (uint32_t)((dur_sec * (100UL + (uint32_t)WEATHER_HOT_BOOST_PCT)) / 100UL);
        }
        else if ((ctrl->weather.valid) &&
                 (ctrl->sys_cfg.cool_reduce) &&
                 (ctrl->weather.temp_c < (int16_t)WEATHER_COOL_TEMP_C) &&
                 (ctrl->weather.air_hum_pct > (uint8_t)WEATHER_COOL_HUM_PCT))
        {
            dur_sec = (uint32_t)((dur_sec * (100UL - (uint32_t)WEATHER_COOL_REDUCE_PCT)) / 100UL);
            if (dur_sec < SEC_PER_MINUTE)
            {
                dur_sec = SEC_PER_MINUTE;
            }
        }
        else
        {
            /* Keep base duration */
        }

        if (dur_sec > ctrl->sys_cfg.max_valve_on_sec)
        {
            dur_sec = ctrl->sys_cfg.max_valve_on_sec;
        }
    }

    return dur_sec;
}

static uint32_t compute_fixed_sec(const irrigation_ctrl_t * const ctrl,
                                  uint16_t base_min)
{
    uint32_t dur_sec = (uint32_t)base_min * SEC_PER_MINUTE;

    if (dur_sec == 0UL)
    {
        dur_sec = (uint32_t)DEFAULT_WATERING_MIN * SEC_PER_MINUTE;
    }
    if (dur_sec < SEC_PER_MINUTE)
    {
        dur_sec = SEC_PER_MINUTE;
    }
    if ((ctrl != NULL) && (dur_sec > ctrl->sys_cfg.max_valve_on_sec))
    {
        dur_sec = ctrl->sys_cfg.max_valve_on_sec;
    }

    return dur_sec;
}

static void close_zone_internal(irrigation_ctrl_t * const ctrl,
                                uint8_t zone_id,
                                uint8_t soil_pct,
                                uint32_t now_ms,
                                uint8_t * const valve_changed_mask)
{
    if ((ctrl != NULL) && (zone_id < IRRIGATION_ZONE_COUNT))
    {
        if (ctrl->zones[zone_id].state == VALVE_OPEN)
        {
            ctrl->zones[zone_id].state = VALVE_CLOSED;
            ctrl->zones[zone_id].start_ms = 0UL;
            ctrl->zones[zone_id].duration_ms = 0UL;
            ctrl->zones[zone_id].last_closed_ms = now_ms;
            ctrl->zones[zone_id].baseline_closed_moisture = soil_pct;
            ctrl->zones[zone_id].closed_baseline_valid = true;
            ctrl->zones[zone_id].manual_override = false;
            if (ctrl->active_queue_zone == zone_id)
            {
                ctrl->active_queue_zone = (uint8_t)IRRIGATION_NO_ACTIVE_ZONE;
            }
            if (valve_changed_mask != NULL)
            {
                *valve_changed_mask |= (uint8_t)(1U << zone_id);
            }
        }
    }
}

static void close_all_valves_safety(irrigation_ctrl_t * const ctrl,
                                    uint32_t now_ms,
                                    uint8_t * const valve_changed_mask)
{
    uint8_t idx = 0U;

    if (ctrl != NULL)
    {
        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            close_zone_internal(ctrl, idx, ctrl->zones[idx].soil_pct, now_ms, valve_changed_mask);
            if (ctrl->zones[idx].phase == PHASE_QUEUED)
            {
                ctrl->zones[idx].phase = PHASE_IDLE;
                ctrl->zones[idx].pending_remain = false;
                ctrl->zones[idx].remaining_sec = 0UL;
            }
        }
        ctrl->active_queue_zone = (uint8_t)IRRIGATION_NO_ACTIVE_ZONE;
    }
}

static void open_zone_phase(irrigation_ctrl_t * const ctrl,
                            uint8_t zone_id,
                            zone_phase_t phase,
                            uint32_t dur_sec,
                            uint8_t soil_pct,
                            uint32_t now_ms,
                            uint8_t * const valve_changed_mask)
{
    uint32_t clamped_sec = dur_sec;

    if ((ctrl != NULL) && (zone_id < IRRIGATION_ZONE_COUNT))
    {
        if (clamped_sec == 0UL)
        {
            clamped_sec = SEC_PER_MINUTE;
        }
        if (clamped_sec > ctrl->sys_cfg.max_valve_on_sec)
        {
            clamped_sec = ctrl->sys_cfg.max_valve_on_sec;
        }

        ctrl->zones[zone_id].phase = phase;
        ctrl->zones[zone_id].state = VALVE_OPEN;
        ctrl->zones[zone_id].start_ms = now_ms;
        ctrl->zones[zone_id].duration_ms = clamped_sec * MS_PER_SECOND;
        ctrl->zones[zone_id].phase_start_ms = now_ms;
        ctrl->zones[zone_id].phase_duration_ms = clamped_sec * MS_PER_SECOND;
        ctrl->zones[zone_id].moisture_before_water = soil_pct;
        ctrl->zones[zone_id].closed_baseline_valid = false;
        ctrl->zones[zone_id].rain_detected = false;

        if (ctrl->sys_cfg.sequential_queue)
        {
            ctrl->active_queue_zone = zone_id;
        }
        if (valve_changed_mask != NULL)
        {
            *valve_changed_mask |= (uint8_t)(1U << zone_id);
        }
    }
}

static void step_active_watering(irrigation_ctrl_t * const ctrl,
                                 uint8_t zone_id,
                                 uint8_t soil_pct,
                                 uint32_t now_ms,
                                 uint8_t * const valve_changed_mask)
{
    irrigation_zone_t * const zone = &ctrl->zones[zone_id];
    uint32_t phase_elapsed_ms = (uint32_t)(now_ms - zone->phase_start_ms);
    uint32_t hard_elapsed_ms = (uint32_t)(now_ms - zone->start_ms);
    uint32_t hard_limit_ms = ctrl->sys_cfg.max_valve_on_sec * MS_PER_SECOND;
    bool is_manual = zone->manual_override;
    bool hit_max_moisture = (!is_manual) &&
                            (zone->smart_mode && zone->has_sensor && (soil_pct >= zone->max_moisture_pct));
    bool hit_duration = is_manual
                            ? ((zone->phase_duration_ms > 0UL) && (phase_elapsed_ms >= zone->phase_duration_ms))
                            : (phase_elapsed_ms >= zone->phase_duration_ms);
    bool hit_hard_cap = (!is_manual) && (hard_elapsed_ms >= hard_limit_ms);

    if (hit_max_moisture || hit_duration || hit_hard_cap)
    {
        zone_phase_t prev_phase = zone->phase;
        close_zone_internal(ctrl, zone_id, soil_pct, now_ms, valve_changed_mask);

        if (is_manual || (prev_phase == PHASE_WATER_REMAIN) || (!zone->has_sensor))
        {
            zone->remaining_sec = 0UL;
            if (!is_manual)
            {
                zone->fault_count = 0U;
                zone->fault_code = FAULT_NONE;
            }
            zone->phase = PHASE_IDLE;
            zone->phase_start_ms = now_ms;
            zone->phase_duration_ms = 0UL;
        }
        else if ((prev_phase == PHASE_WATER_FULL) &&
                 hit_max_moisture &&
                 (soil_pct >= zone->moisture_before_water) &&
                 ((uint8_t)(soil_pct - zone->moisture_before_water) >= ctrl->sys_cfg.min_moisture_delta_pct))
        {
            zone->remaining_sec = 0UL;
            zone->fault_count = 0U;
            zone->fault_code = FAULT_NONE;
            zone->phase = PHASE_IDLE;
            zone->phase_start_ms = now_ms;
            zone->phase_duration_ms = 0UL;
        }
        else
        {
            zone->infiltration_from_prime = (prev_phase == PHASE_WATER_PRIME);
            zone->phase = PHASE_CHECK_INFILTRATION;
            zone->phase_start_ms = now_ms;
            zone->phase_duration_ms = ctrl->sys_cfg.infiltration_delay_sec * MS_PER_SECOND;
        }
    }
}

static void step_check_infiltration(irrigation_ctrl_t * const ctrl,
                                    uint8_t zone_id,
                                    uint8_t soil_pct,
                                    uint32_t now_ms,
                                    uint8_t * const valve_changed_mask,
                                    uint8_t * const fault_event_mask)
{
    irrigation_zone_t * const zone = &ctrl->zones[zone_id];
    uint32_t elapsed_ms = (uint32_t)(now_ms - zone->phase_start_ms);

    if (elapsed_ms >= zone->phase_duration_ms)
    {
        uint8_t delta = 0U;
        if (soil_pct > zone->moisture_before_water)
        {
            delta = (uint8_t)(soil_pct - zone->moisture_before_water);
        }

        if (delta < ctrl->sys_cfg.min_moisture_delta_pct)
        {
            zone->fault_count++;
            if (fault_event_mask != NULL)
            {
                *fault_event_mask |= (uint8_t)(1U << zone_id);
            }

            if (zone->fault_count == 1U)
            {
                zone->fault_code = FAULT_NO_MOISTURE_RISE_WARN;
                zone->phase = PHASE_FAULT_RETRY_WAIT;
                zone->phase_start_ms = now_ms;
                zone->phase_duration_ms = ctrl->sys_cfg.fault_retry_sec * MS_PER_SECOND;
                zone->remaining_sec = 0UL;
                zone->pending_remain = false;
            }
            else
            {
                zone->fault_code = FAULT_NO_MOISTURE_RISE_LOCKED;
                zone->phase = PHASE_FAULT_LOCKED;
                zone->phase_start_ms = now_ms;
                zone->phase_duration_ms = 0UL;
                zone->remaining_sec = 0UL;
                zone->pending_remain = false;
                close_all_valves_safety(ctrl, now_ms, valve_changed_mask);
            }
        }
        else
        {
            zone->fault_count = 0U;
            zone->fault_code = FAULT_NONE;

            if (zone->infiltration_from_prime)
            {
                if (soil_pct >= zone->max_moisture_pct)
                {
                    zone->remaining_sec = 0UL;
                    zone->phase = PHASE_IDLE;
                    zone->phase_start_ms = now_ms;
                    zone->phase_duration_ms = 0UL;
                }
                else
                {
                    zone->phase = PHASE_WAIT_RAIN;
                    zone->phase_start_ms = now_ms;
                    zone->phase_duration_ms = ctrl->sys_cfg.wait_rain_sec * MS_PER_SECOND;
                }
            }
            else
            {
                zone->remaining_sec = 0UL;
                zone->phase = PHASE_IDLE;
                zone->phase_start_ms = now_ms;
                zone->phase_duration_ms = 0UL;
            }
        }
    }
}

static void step_wait_rain(irrigation_ctrl_t * const ctrl,
                           uint8_t zone_id,
                           uint8_t soil_pct,
                           uint32_t now_ms)
{
    irrigation_zone_t * const zone = &ctrl->zones[zone_id];
    uint32_t elapsed_ms = (uint32_t)(now_ms - zone->phase_start_ms);

    if (soil_pct >= zone->max_moisture_pct)
    {
        /* Rain arrived / sufficient moisture reached -> cancel remaining 2/3 */
        zone->remaining_sec = 0UL;
        zone->pending_remain = false;
        zone->phase = PHASE_IDLE;
        zone->phase_start_ms = now_ms;
        zone->phase_duration_ms = 0UL;
    }
    else if ((ctrl->weather.valid) &&
             (ctrl->weather.rain_prob_pct < ctrl->sys_cfg.rain_prob_threshold_pct))
    {
        /* Rain risk dropped below threshold -> release remaining 2/3 early */
        if (zone->remaining_sec > 0UL)
        {
            zone->pending_remain = true;
            zone->phase = PHASE_QUEUED;
            zone->phase_start_ms = now_ms;
            zone->phase_duration_ms = 0UL;
        }
        else
        {
            zone->phase = PHASE_IDLE;
            zone->phase_start_ms = now_ms;
            zone->phase_duration_ms = 0UL;
        }
    }
    else if (elapsed_ms >= zone->phase_duration_ms)
    {
        /* Wait rain expired while forecast still high -> Rain Headroom: stop at 1/3 */
        zone->remaining_sec = 0UL;
        zone->pending_remain = false;
        zone->phase = PHASE_IDLE;
        zone->phase_start_ms = now_ms;
        zone->phase_duration_ms = 0UL;
    }
    else
    {
        /* Still waiting within 60-minute rain headroom window */
    }
}

static bool enqueue_zone_internal(irrigation_ctrl_t * const ctrl,
                                    uint8_t zone_id,
                                    uint32_t now_ms)
{
    bool accepted = false;
    irrigation_zone_t * const zone = &ctrl->zones[zone_id];
    bool use_smart = (zone->smart_mode && zone->has_sensor);
    bool smart_ok = (!use_smart) ||
                    ((!zone->rain_detected) && (zone->soil_pct < zone->max_moisture_pct));

    if ((!ctrl->emergency_stop_active) &&
        (!is_any_zone_locked(ctrl)) &&
        smart_ok &&
        (zone->phase == PHASE_IDLE))
    {
        zone->planned_total_sec = use_smart
                                      ? compute_weather_adjusted_sec(ctrl, zone->auto_duration_min)
                                      : compute_fixed_sec(ctrl, zone->auto_duration_min);
        zone->pending_remain = false;
        zone->remaining_sec = 0UL;
        zone->phase = PHASE_QUEUED;
        zone->phase_start_ms = now_ms;
        zone->phase_duration_ms = 0UL;
        accepted = true;
    }

    return accepted;
}

static void update_rain_detect_baseline(irrigation_zone_t * const zone,
                                        uint8_t soil_pct,
                                        uint32_t now_ms)
{
    if (zone != NULL)
    {
        if (!zone->closed_baseline_valid)
        {
            zone->baseline_closed_moisture = soil_pct;
            zone->closed_baseline_valid = true;
            zone->last_closed_ms = now_ms;
        }
        else
        {
            uint32_t closed_elapsed_ms = (uint32_t)(now_ms - zone->last_closed_ms);

            if (soil_pct < zone->baseline_closed_moisture)
            {
                zone->baseline_closed_moisture = soil_pct;
            }

            if (closed_elapsed_ms >= ((uint32_t)RAIN_DETECT_SETTLE_SEC * MS_PER_SECOND))
            {
                if ((soil_pct > zone->baseline_closed_moisture) &&
                    ((uint8_t)(soil_pct - zone->baseline_closed_moisture) >= (uint8_t)RAIN_DETECT_DELTA_PCT))
                {
                    zone->rain_detected = true;
                }
            }
        }

        if (soil_pct < zone->min_moisture_pct)
        {
            zone->rain_detected = false;
        }
    }
}

static void freeze_shift_wait_timers(irrigation_ctrl_t * const ctrl,
                                     uint32_t paused_ms)
{
    uint8_t idx = 0U;

    if ((ctrl != NULL) && (paused_ms > 0UL))
    {
        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            zone_phase_t ph = ctrl->zones[idx].phase;
            if ((ph == PHASE_CHECK_INFILTRATION) ||
                (ph == PHASE_WAIT_RAIN) ||
                (ph == PHASE_FAULT_RETRY_WAIT))
            {
                ctrl->zones[idx].phase_start_ms += paused_ms;
            }
        }
    }
}

static void step_idle_zone(irrigation_ctrl_t * const ctrl,
                           uint8_t zone_id,
                           uint8_t soil_pct,
                           uint32_t now_ms)
{
    irrigation_zone_t * const zone = &ctrl->zones[zone_id];

    if (zone->has_sensor)
    {
        update_rain_detect_baseline(zone, soil_pct, now_ms);

        /* Emergency dry rescue (<= 25%) bypasses midday guard unless Emergency Stop is active */
        if ((!ctrl->emergency_stop_active) &&
            (!zone->rain_detected) &&
            (!is_any_zone_locked(ctrl)) &&
            (ctrl->sys_cfg.emergency_dry_pct > 0U) &&
            (soil_pct <= ctrl->sys_cfg.emergency_dry_pct))
        {
            (void)enqueue_zone_internal(ctrl, zone_id, now_ms);
        }
    }
}

static void step_queued_zone(irrigation_ctrl_t * const ctrl,
                             uint8_t zone_id,
                             uint8_t soil_pct,
                             uint32_t now_ms,
                             uint8_t * const valve_changed_mask)
{
    irrigation_zone_t * const zone = &ctrl->zones[zone_id];
    bool use_smart = (zone->smart_mode && zone->has_sensor);
    bool slot_free = (!ctrl->sys_cfg.sequential_queue) ||
                     (ctrl->active_queue_zone == (uint8_t)IRRIGATION_NO_ACTIVE_ZONE) ||
                     (ctrl->active_queue_zone == zone_id);
    bool cancel_cycle = use_smart &&
                        ((soil_pct >= zone->max_moisture_pct) ||
                         (zone->rain_detected) ||
                         (irrigation_is_midday_blocked(ctrl) && (soil_pct > ctrl->sys_cfg.emergency_dry_pct)));

    if (cancel_cycle)
    {
        zone->phase = PHASE_IDLE;
        zone->pending_remain = false;
        zone->remaining_sec = 0UL;
        zone->phase_start_ms = now_ms;
        zone->phase_duration_ms = 0UL;
    }
    else if (slot_free)
    {
        if (zone->pending_remain)
        {
            uint32_t rem_sec = zone->remaining_sec;
            zone->pending_remain = false;
            zone->remaining_sec = 0UL;
            open_zone_phase(ctrl,
                            zone_id,
                            PHASE_WATER_REMAIN,
                            rem_sec,
                            soil_pct,
                            now_ms,
                            valve_changed_mask);
        }
        else
        {
            uint32_t total_sec = (zone->planned_total_sec > 0UL)
                                     ? zone->planned_total_sec
                                     : (use_smart
                                            ? compute_weather_adjusted_sec(ctrl, zone->auto_duration_min)
                                            : compute_fixed_sec(ctrl, zone->auto_duration_min));
            bool do_prime = use_smart &&
                            (ctrl->sys_cfg.skip_rain) &&
                            (ctrl->weather.valid) &&
                            (ctrl->weather.rain_prob_pct >= ctrl->sys_cfg.rain_prob_threshold_pct) &&
                            (soil_pct < zone->min_moisture_pct);

            if (do_prime)
            {
                uint32_t prime_sec = total_sec / 3UL;
                if (prime_sec < (uint32_t)MIN_PRIMING_DURATION_SEC)
                {
                    prime_sec = (uint32_t)MIN_PRIMING_DURATION_SEC;
                }
                if (prime_sec > total_sec)
                {
                    prime_sec = total_sec;
                }
                zone->remaining_sec = (total_sec > prime_sec) ? (total_sec - prime_sec) : 0UL;
                open_zone_phase(ctrl,
                                zone_id,
                                PHASE_WATER_PRIME,
                                prime_sec,
                                soil_pct,
                                now_ms,
                                valve_changed_mask);
            }
            else
            {
                zone->remaining_sec = 0UL;
                open_zone_phase(ctrl,
                                zone_id,
                                PHASE_WATER_FULL,
                                total_sec,
                                soil_pct,
                                now_ms,
                                valve_changed_mask);
            }
        }
    }
}

/* -------------------------------------------------------------------------- */
/* Public API Implementations                                                 */
/* -------------------------------------------------------------------------- */

irrigation_status_t irrigation_ctrl_init(irrigation_ctrl_t * const ctrl)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint8_t idx = 0U;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else
    {
        ctrl->active_queue_zone = (uint8_t)IRRIGATION_NO_ACTIVE_ZONE;
        ctrl->current_hour = 0U;
        ctrl->time_synced = false;
        ctrl->emergency_stop_active = false;
        ctrl->emergency_stop_start_ms = 0UL;
        ctrl->emergency_stop_duration_ms = 0UL;

        ctrl->sys_cfg.infiltration_delay_sec =
            (uint32_t)DEFAULT_INFILTRATION_DELAY_MIN * SEC_PER_MINUTE;
        ctrl->sys_cfg.wait_rain_sec =
            (uint32_t)DEFAULT_WAIT_RAIN_TIME_MIN * SEC_PER_MINUTE;
        ctrl->sys_cfg.fault_retry_sec =
            (uint32_t)DEFAULT_FAULT_RETRY_DELAY_MIN * SEC_PER_MINUTE;
        ctrl->sys_cfg.max_valve_on_sec =
            (uint32_t)DEFAULT_MAX_VALVE_ON_MIN * SEC_PER_MINUTE;
        ctrl->sys_cfg.min_moisture_delta_pct = (uint8_t)DEFAULT_MIN_MOISTURE_DELTA_PCT;
        ctrl->sys_cfg.rain_prob_threshold_pct = (uint8_t)DEFAULT_RAIN_PROB_THRESHOLD_PCT;
        ctrl->sys_cfg.emergency_dry_pct = (uint8_t)DEFAULT_EMERGENCY_DRY_PCT;
        ctrl->sys_cfg.sequential_queue = true;
        ctrl->sys_cfg.midday_guard = true;
        ctrl->sys_cfg.skip_rain = true;
        ctrl->sys_cfg.hot_boost = true;
        ctrl->sys_cfg.cool_reduce = true;

        ctrl->weather.valid = false;
        ctrl->weather.rain_prob_pct = 0U;
        ctrl->weather.temp_c = 25;
        ctrl->weather.air_hum_pct = 65U;
        ctrl->weather.updated_ms = 0UL;

        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            ctrl->zones[idx].soil_pct = 0U;
            ctrl->zones[idx].min_moisture_pct = (uint8_t)DEFAULT_MIN_MOISTURE_PCT;
            ctrl->zones[idx].max_moisture_pct = (uint8_t)DEFAULT_MAX_MOISTURE_PCT;
            ctrl->zones[idx].auto_duration_min = (uint16_t)DEFAULT_WATERING_MIN;
            ctrl->zones[idx].smart_mode = true;
            ctrl->zones[idx].has_sensor = true;
            ctrl->zones[idx].soil_dry_raw = (uint16_t)SOIL_DRY_RAW;
            ctrl->zones[idx].soil_wet_raw = (uint16_t)SOIL_WET_RAW;
            reset_zone_runtime_fields(&ctrl->zones[idx]);
        }
    }

    return status;
}

uint8_t irrigation_soil_raw_to_pct_cal(uint16_t raw_adc,
                                       uint16_t dry_raw,
                                       uint16_t wet_raw)
{
    uint16_t eff_dry = dry_raw;
    uint16_t eff_wet = wet_raw;
    uint32_t span = 0UL;
    uint32_t delta = 0UL;
    uint32_t pct32 = 0UL;
    uint8_t result = (uint8_t)SOIL_PCT_MIN;

    if (eff_dry <= eff_wet)
    {
        eff_dry = (uint16_t)SOIL_DRY_RAW;
        eff_wet = (uint16_t)SOIL_WET_RAW;
    }

    if (raw_adc >= eff_dry)
    {
        result = (uint8_t)SOIL_PCT_MIN;
    }
    else if (raw_adc <= eff_wet)
    {
        result = (uint8_t)SOIL_PCT_MAX;
    }
    else
    {
        span = (uint32_t)eff_dry - (uint32_t)eff_wet;
        delta = (uint32_t)eff_dry - (uint32_t)raw_adc;
        pct32 = (delta * (uint32_t)SOIL_PCT_MAX) / span;
        result = (uint8_t)pct32;
    }

    return result;
}

uint8_t irrigation_soil_raw_to_pct(uint16_t raw_adc)
{
    return irrigation_soil_raw_to_pct_cal(raw_adc,
                                          (uint16_t)SOIL_DRY_RAW,
                                          (uint16_t)SOIL_WET_RAW);
}

irrigation_status_t irrigation_soil_average_pct(const uint16_t * const samples,
                                                uint8_t count,
                                                uint8_t * const out_pct)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint32_t sum = 0UL;
    uint8_t idx = 0U;
    uint16_t avg_raw = 0U;

    if ((samples == NULL) || (out_pct == NULL))
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (count == 0U)
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        for (idx = 0U; idx < count; idx++)
        {
            sum += (uint32_t)samples[idx];
        }
        avg_raw = (uint16_t)(sum / (uint32_t)count);
        *out_pct = irrigation_soil_raw_to_pct(avg_raw);
    }

    return status;
}

irrigation_status_t irrigation_soil_average_pct_zone(const irrigation_ctrl_t * const ctrl,
                                                     uint8_t zone_id,
                                                     const uint16_t * const samples,
                                                     uint8_t count,
                                                     uint8_t * const out_pct)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint32_t sum = 0UL;
    uint8_t idx = 0U;
    uint16_t avg_raw = 0U;

    if ((ctrl == NULL) || (samples == NULL) || (out_pct == NULL))
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (zone_id >= IRRIGATION_ZONE_COUNT)
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else if (count == 0U)
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        for (idx = 0U; idx < count; idx++)
        {
            sum += (uint32_t)samples[idx];
        }
        avg_raw = (uint16_t)(sum / (uint32_t)count);
        *out_pct = irrigation_soil_raw_to_pct_cal(avg_raw,
                                                  ctrl->zones[zone_id].soil_dry_raw,
                                                  ctrl->zones[zone_id].soil_wet_raw);
    }

    return status;
}

irrigation_status_t irrigation_set_zone_soil_calibration(irrigation_ctrl_t * const ctrl,
                                                         uint8_t zone_id,
                                                         uint16_t dry_raw,
                                                         uint16_t wet_raw)
{
    irrigation_status_t status = IRRIGATION_OK;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (zone_id >= IRRIGATION_ZONE_COUNT)
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else if ((dry_raw < (uint16_t)SOIL_ADC_FAULT_LOW) ||
             (dry_raw > (uint16_t)SOIL_ADC_FAULT_HIGH) ||
             (wet_raw < (uint16_t)SOIL_ADC_FAULT_LOW) ||
             (wet_raw > (uint16_t)SOIL_ADC_FAULT_HIGH) ||
             ((uint32_t)dry_raw < ((uint32_t)wet_raw + (uint32_t)SOIL_CAL_MIN_SPAN_RAW)))
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        ctrl->zones[zone_id].soil_dry_raw = dry_raw;
        ctrl->zones[zone_id].soil_wet_raw = wet_raw;
    }

    return status;
}

irrigation_status_t irrigation_reset_zone_soil_calibration(irrigation_ctrl_t * const ctrl,
                                                           uint8_t zone_id)
{
    irrigation_status_t status = IRRIGATION_OK;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (zone_id >= IRRIGATION_ZONE_COUNT)
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else
    {
        ctrl->zones[zone_id].soil_dry_raw = (uint16_t)SOIL_DRY_RAW;
        ctrl->zones[zone_id].soil_wet_raw = (uint16_t)SOIL_WET_RAW;
    }

    return status;
}

irrigation_status_t irrigation_set_zone_mode(irrigation_ctrl_t * const ctrl,
                                             uint8_t zone_id,
                                             bool smart_mode,
                                             bool has_sensor)
{
    irrigation_status_t status = IRRIGATION_OK;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (zone_id >= IRRIGATION_ZONE_COUNT)
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else
    {
        ctrl->zones[zone_id].has_sensor = has_sensor;
        ctrl->zones[zone_id].smart_mode = has_sensor ? smart_mode : false;
        if (!has_sensor)
        {
            ctrl->zones[zone_id].rain_detected = false;
            ctrl->zones[zone_id].closed_baseline_valid = false;
            ctrl->zones[zone_id].adc_fault_streak = 0U;
        }
    }

    return status;
}

irrigation_status_t irrigation_set_valve(irrigation_ctrl_t * const ctrl,
                                         uint8_t zone_id,
                                         valve_state_t target_state,
                                         uint16_t duration_min,
                                         uint32_t now_ms)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint16_t clamped_min = duration_min;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (zone_id >= IRRIGATION_ZONE_COUNT)
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else if ((target_state != VALVE_CLOSED) && (target_state != VALVE_OPEN))
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else if ((target_state == VALVE_OPEN) && ctrl->emergency_stop_active)
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        if (target_state == VALVE_OPEN)
        {
            if (clamped_min > (uint16_t)MAX_WATERING_DURATION_MIN)
            {
                clamped_min = (uint16_t)MAX_WATERING_DURATION_MIN;
            }
            ctrl->zones[zone_id].state = VALVE_OPEN;
            ctrl->zones[zone_id].start_ms = now_ms;
            ctrl->zones[zone_id].duration_ms = (uint32_t)clamped_min * MS_PER_MINUTE;
            ctrl->zones[zone_id].phase = PHASE_WATER_FULL;
            ctrl->zones[zone_id].phase_start_ms = now_ms;
            ctrl->zones[zone_id].phase_duration_ms = ctrl->zones[zone_id].duration_ms;
            ctrl->zones[zone_id].moisture_before_water = ctrl->zones[zone_id].soil_pct;
            ctrl->zones[zone_id].manual_override = true;
        }
        else
        {
            ctrl->zones[zone_id].state = VALVE_CLOSED;
            ctrl->zones[zone_id].start_ms = 0UL;
            ctrl->zones[zone_id].duration_ms = 0UL;
            ctrl->zones[zone_id].last_closed_ms = now_ms;
            ctrl->zones[zone_id].phase = PHASE_IDLE;
            ctrl->zones[zone_id].phase_start_ms = now_ms;
            ctrl->zones[zone_id].phase_duration_ms = 0UL;
            ctrl->zones[zone_id].remaining_sec = 0UL;
            ctrl->zones[zone_id].pending_remain = false;
            ctrl->zones[zone_id].manual_override = false;
            if (ctrl->active_queue_zone == zone_id)
            {
                ctrl->active_queue_zone = (uint8_t)IRRIGATION_NO_ACTIVE_ZONE;
            }
        }
    }

    return status;
}

irrigation_status_t irrigation_update_timers(irrigation_ctrl_t * const ctrl,
                                             uint32_t now_ms,
                                             uint8_t * const expired_out)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint8_t idx = 0U;
    uint8_t expired_mask = 0U;
    uint32_t elapsed_ms = 0UL;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else
    {
        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            if ((ctrl->zones[idx].state == VALVE_OPEN) &&
                (ctrl->zones[idx].manual_override) &&
                (ctrl->zones[idx].duration_ms > 0UL))
            {
                elapsed_ms = now_ms - ctrl->zones[idx].start_ms;
                if (elapsed_ms >= ctrl->zones[idx].duration_ms)
                {
                    ctrl->zones[idx].state = VALVE_CLOSED;
                    ctrl->zones[idx].start_ms = 0UL;
                    ctrl->zones[idx].duration_ms = 0UL;
                    ctrl->zones[idx].last_closed_ms = now_ms;
                    ctrl->zones[idx].phase = PHASE_IDLE;
                    ctrl->zones[idx].phase_start_ms = now_ms;
                    ctrl->zones[idx].phase_duration_ms = 0UL;
                    ctrl->zones[idx].remaining_sec = 0UL;
                    ctrl->zones[idx].pending_remain = false;
                    ctrl->zones[idx].manual_override = false;
                    if (ctrl->active_queue_zone == idx)
                    {
                        ctrl->active_queue_zone = (uint8_t)IRRIGATION_NO_ACTIVE_ZONE;
                    }
                    expired_mask |= (uint8_t)(1U << idx);
                }
            }
        }

        if (expired_out != NULL)
        {
            *expired_out = expired_mask;
        }
    }

    return status;
}

irrigation_status_t irrigation_is_valve_open(const irrigation_ctrl_t * const ctrl,
                                             uint8_t zone_id,
                                             bool * const is_open)
{
    irrigation_status_t status = IRRIGATION_OK;

    if ((ctrl == NULL) || (is_open == NULL))
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (zone_id >= IRRIGATION_ZONE_COUNT)
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else
    {
        *is_open = (ctrl->zones[zone_id].state == VALVE_OPEN);
    }

    return status;
}

irrigation_status_t irrigation_set_zone_thresholds(irrigation_ctrl_t * const ctrl,
                                                   uint8_t zone_id,
                                                   uint8_t min_pct,
                                                   uint8_t max_pct,
                                                   uint16_t auto_duration_min)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint16_t clamped_dur = auto_duration_min;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (zone_id >= IRRIGATION_ZONE_COUNT)
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else if ((max_pct > (uint8_t)SOIL_PCT_MAX) ||
             (((uint16_t)min_pct + (uint16_t)MIN_HYSTERESIS_GAP_PCT) > (uint16_t)max_pct) ||
             (auto_duration_min == 0U))
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        if (clamped_dur > (uint16_t)MAX_WATERING_DURATION_MIN)
        {
            clamped_dur = (uint16_t)MAX_WATERING_DURATION_MIN;
        }
        ctrl->zones[zone_id].min_moisture_pct = min_pct;
        ctrl->zones[zone_id].max_moisture_pct = max_pct;
        ctrl->zones[zone_id].auto_duration_min = clamped_dur;
    }

    return status;
}

irrigation_status_t irrigation_set_sys_config(irrigation_ctrl_t * const ctrl,
                                              const irrigation_sys_config_t * const cfg)
{
    irrigation_status_t status = IRRIGATION_OK;

    if ((ctrl == NULL) || (cfg == NULL))
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if ((cfg->infiltration_delay_sec < ((uint32_t)MIN_INFILTRATION_DELAY_MIN * SEC_PER_MINUTE)) ||
             (cfg->infiltration_delay_sec > ((uint32_t)MAX_INFILTRATION_DELAY_MIN * SEC_PER_MINUTE)) ||
             (cfg->wait_rain_sec < ((uint32_t)MIN_WAIT_RAIN_TIME_MIN * SEC_PER_MINUTE)) ||
             (cfg->wait_rain_sec > ((uint32_t)MAX_WAIT_RAIN_TIME_MIN * SEC_PER_MINUTE)) ||
             (cfg->fault_retry_sec < ((uint32_t)MIN_FAULT_RETRY_DELAY_MIN * SEC_PER_MINUTE)) ||
             (cfg->fault_retry_sec > ((uint32_t)MAX_FAULT_RETRY_DELAY_MIN * SEC_PER_MINUTE)) ||
             (cfg->max_valve_on_sec < ((uint32_t)MIN_MAX_VALVE_ON_MIN * SEC_PER_MINUTE)) ||
             (cfg->max_valve_on_sec > ((uint32_t)MAX_MAX_VALVE_ON_MIN * SEC_PER_MINUTE)) ||
             (cfg->min_moisture_delta_pct < (uint8_t)MIN_MOISTURE_DELTA_BOUND_PCT) ||
             (cfg->min_moisture_delta_pct > (uint8_t)MAX_MOISTURE_DELTA_BOUND_PCT) ||
             (cfg->rain_prob_threshold_pct < (uint8_t)MIN_RAIN_PROB_THRESHOLD_PCT) ||
             (cfg->rain_prob_threshold_pct > (uint8_t)MAX_RAIN_PROB_THRESHOLD_PCT) ||
             ((cfg->emergency_dry_pct != 0U) &&
              ((cfg->emergency_dry_pct < (uint8_t)MIN_EMERGENCY_DRY_PCT) ||
               (cfg->emergency_dry_pct > (uint8_t)MAX_EMERGENCY_DRY_PCT))))
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        ctrl->sys_cfg = *cfg;
    }

    return status;
}

irrigation_status_t irrigation_update_weather(irrigation_ctrl_t * const ctrl,
                                              bool valid,
                                              uint8_t rain_prob_pct,
                                              int16_t temp_c,
                                              uint8_t air_hum_pct,
                                              uint32_t now_ms)
{
    irrigation_status_t status = IRRIGATION_OK;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else
    {
        uint8_t clamped_rain = (rain_prob_pct > (uint8_t)SOIL_PCT_MAX)
                                   ? (uint8_t)SOIL_PCT_MAX
                                   : rain_prob_pct;
        uint8_t clamped_hum = (air_hum_pct > (uint8_t)SOIL_PCT_MAX)
                                  ? (uint8_t)SOIL_PCT_MAX
                                  : air_hum_pct;

        ctrl->weather.valid = valid;
        ctrl->weather.rain_prob_pct = clamped_rain;
        ctrl->weather.temp_c = temp_c;
        ctrl->weather.air_hum_pct = clamped_hum;
        ctrl->weather.updated_ms = now_ms;
    }

    return status;
}

irrigation_status_t irrigation_check_adc_health(irrigation_ctrl_t * const ctrl,
                                                uint8_t zone_id,
                                                uint16_t raw_adc,
                                                bool * const fault_triggered_out)
{
    irrigation_status_t status = IRRIGATION_OK;
    bool triggered = false;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (zone_id >= IRRIGATION_ZONE_COUNT)
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else
    {
        irrigation_zone_t * const zone = &ctrl->zones[zone_id];
        bool out_of_range = (raw_adc < (uint16_t)SOIL_ADC_FAULT_LOW) ||
                            (raw_adc > (uint16_t)SOIL_ADC_FAULT_HIGH);

        if (out_of_range)
        {
            if (zone->adc_fault_streak < (uint8_t)ADC_FAULT_CONSECUTIVE_LIMIT)
            {
                zone->adc_fault_streak++;
            }

            if (zone->adc_fault_streak >= (uint8_t)ADC_FAULT_CONSECUTIVE_LIMIT)
            {
                zone->fault_code = (raw_adc < (uint16_t)SOIL_ADC_FAULT_LOW)
                                       ? FAULT_SENSOR_ADC_LOW
                                       : FAULT_SENSOR_ADC_HIGH;
                zone->phase = PHASE_FAULT_LOCKED;
                zone->state = VALVE_CLOSED;
                zone->start_ms = 0UL;
                zone->duration_ms = 0UL;
                zone->remaining_sec = 0UL;
                zone->pending_remain = false;
                if (ctrl->active_queue_zone == zone_id)
                {
                    ctrl->active_queue_zone = (uint8_t)IRRIGATION_NO_ACTIVE_ZONE;
                }
                triggered = true;
            }
        }
        else
        {
            zone->adc_fault_streak = 0U;
        }

        if (fault_triggered_out != NULL)
        {
            *fault_triggered_out = triggered;
        }
    }

    return status;
}

irrigation_status_t irrigation_request_zone_cycle(irrigation_ctrl_t * const ctrl,
                                                  uint8_t zone_id,
                                                  uint32_t now_ms,
                                                  bool * const accepted_out)
{
    irrigation_status_t status = IRRIGATION_OK;
    bool accepted = false;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (zone_id >= IRRIGATION_ZONE_COUNT)
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else
    {
        bool use_smart = (ctrl->zones[zone_id].smart_mode && ctrl->zones[zone_id].has_sensor);
        bool midday_ok = (!use_smart) || (!irrigation_is_midday_blocked(ctrl));
        if ((!ctrl->emergency_stop_active) && midday_ok)
        {
            accepted = enqueue_zone_internal(ctrl, zone_id, now_ms);
        }

        if (accepted_out != NULL)
        {
            *accepted_out = accepted;
        }
    }

    return status;
}

irrigation_status_t irrigation_step(irrigation_ctrl_t * const ctrl,
                                    const uint8_t * const soil_pcts,
                                    uint32_t now_ms,
                                    uint8_t * const valve_changed_mask_out,
                                    uint8_t * const fault_event_mask_out)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint8_t valve_changed = 0U;
    uint8_t fault_events = 0U;
    uint8_t idx = 0U;

    if ((ctrl == NULL) || (soil_pcts == NULL))
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else
    {
        (void)irrigation_update_emergency_stop(ctrl, now_ms, NULL);

        if (ctrl->emergency_stop_active)
        {
            for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
            {
                uint8_t soil = (soil_pcts[idx] > (uint8_t)SOIL_PCT_MAX)
                                   ? (uint8_t)SOIL_PCT_MAX
                                   : soil_pcts[idx];
                ctrl->zones[idx].soil_pct = soil;
                close_zone_internal(ctrl, idx, soil, now_ms, &valve_changed);
                if (ctrl->zones[idx].has_sensor && (ctrl->zones[idx].phase != PHASE_FAULT_LOCKED))
                {
                    update_rain_detect_baseline(&ctrl->zones[idx], soil, now_ms);
                }
            }
        }
        else
        {
            /* Pass 1: Update readings and step active / waiting phases */
            for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
            {
                uint8_t soil = (soil_pcts[idx] > (uint8_t)SOIL_PCT_MAX)
                                   ? (uint8_t)SOIL_PCT_MAX
                                   : soil_pcts[idx];
                ctrl->zones[idx].soil_pct = soil;

                switch (ctrl->zones[idx].phase)
                {
                    case PHASE_WATER_FULL:
                    case PHASE_WATER_PRIME:
                    case PHASE_WATER_REMAIN:
                        step_active_watering(ctrl, idx, soil, now_ms, &valve_changed);
                        break;

                    case PHASE_CHECK_INFILTRATION:
                        step_check_infiltration(ctrl, idx, soil, now_ms, &valve_changed, &fault_events);
                        break;

                    case PHASE_WAIT_RAIN:
                        step_wait_rain(ctrl, idx, soil, now_ms);
                        break;

                    case PHASE_FAULT_RETRY_WAIT:
                        if ((uint32_t)(now_ms - ctrl->zones[idx].phase_start_ms) >=
                            ctrl->zones[idx].phase_duration_ms)
                        {
                            ctrl->zones[idx].pending_remain = false;
                            ctrl->zones[idx].remaining_sec = 0UL;
                            ctrl->zones[idx].phase = PHASE_QUEUED;
                            ctrl->zones[idx].phase_start_ms = now_ms;
                            ctrl->zones[idx].phase_duration_ms = 0UL;
                        }
                        break;

                    case PHASE_IDLE:
                        step_idle_zone(ctrl, idx, soil, now_ms);
                        break;

                    case PHASE_QUEUED:
                    case PHASE_FAULT_LOCKED:
                    default:
                        break;
                }
            }

            /* Pass 2: Dispatch queued zones (sequential 1-at-a-time or parallel) */
            if (!is_any_zone_locked(ctrl))
            {
                for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
                {
                    if (ctrl->zones[idx].phase == PHASE_QUEUED)
                    {
                        step_queued_zone(ctrl, idx, ctrl->zones[idx].soil_pct, now_ms, &valve_changed);
                    }
                }
            }
        }

        if (valve_changed_mask_out != NULL)
        {
            *valve_changed_mask_out = valve_changed;
        }
        if (fault_event_mask_out != NULL)
        {
            *fault_event_mask_out = fault_events;
        }
    }

    return status;
}

irrigation_status_t irrigation_reset_fault(irrigation_ctrl_t * const ctrl,
                                           uint8_t zone_id,
                                           bool reset_all)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint8_t idx = 0U;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if ((!reset_all) && (zone_id >= IRRIGATION_ZONE_COUNT))
    {
        status = IRRIGATION_ERR_INVALID_ZONE;
    }
    else
    {
        if (reset_all)
        {
            for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
            {
                reset_zone_runtime_fields(&ctrl->zones[idx]);
            }
            ctrl->active_queue_zone = (uint8_t)IRRIGATION_NO_ACTIVE_ZONE;
        }
        else
        {
            reset_zone_runtime_fields(&ctrl->zones[zone_id]);
            if (ctrl->active_queue_zone == zone_id)
            {
                ctrl->active_queue_zone = (uint8_t)IRRIGATION_NO_ACTIVE_ZONE;
            }
        }
    }

    return status;
}

irrigation_status_t irrigation_set_time_hour(irrigation_ctrl_t * const ctrl,
                                             uint8_t hour,
                                             bool synced)
{
    irrigation_status_t status = IRRIGATION_OK;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (hour > 23U)
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        ctrl->current_hour = hour;
        ctrl->time_synced = synced;
    }

    return status;
}

bool irrigation_is_midday_blocked(const irrigation_ctrl_t * const ctrl)
{
    bool blocked = false;

    if (ctrl != NULL)
    {
        if ((ctrl->time_synced) &&
            (ctrl->sys_cfg.midday_guard) &&
            (ctrl->current_hour >= (uint8_t)MIDDAY_GUARD_START_HOUR) &&
            (ctrl->current_hour <= (uint8_t)MIDDAY_GUARD_END_HOUR) &&
            (ctrl->weather.valid) &&
            (ctrl->weather.temp_c > (int16_t)MIDDAY_GUARD_TEMP_C))
        {
            blocked = true;
        }
    }

    return blocked;
}

irrigation_status_t irrigation_emergency_stop_all(irrigation_ctrl_t * const ctrl,
                                                  uint32_t pause_sec,
                                                  uint32_t now_ms,
                                                  uint8_t * const valve_changed_mask_out)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint32_t clamped_sec = pause_sec;
    uint32_t max_sec = (uint32_t)MAX_EMERGENCY_STOP_MIN * SEC_PER_MINUTE;
    uint8_t valve_changed = 0U;
    uint8_t idx = 0U;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else
    {
        if (clamped_sec == 0UL)
        {
            clamped_sec = (uint32_t)DEFAULT_EMERGENCY_STOP_MIN * SEC_PER_MINUTE;
        }
        if (clamped_sec > max_sec)
        {
            clamped_sec = max_sec;
        }

        ctrl->emergency_stop_active = true;
        ctrl->emergency_stop_start_ms = now_ms;
        ctrl->emergency_stop_duration_ms = clamped_sec * MS_PER_SECOND;
        ctrl->active_queue_zone = (uint8_t)IRRIGATION_NO_ACTIVE_ZONE;

        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            irrigation_zone_t * const zone = &ctrl->zones[idx];
            if (zone->state == VALVE_OPEN)
            {
                uint32_t rem_sec = 0UL;
                if (zone->duration_ms > 0UL)
                {
                    uint32_t elapsed_ms = (uint32_t)(now_ms - zone->start_ms);
                    if (elapsed_ms < zone->duration_ms)
                    {
                        uint32_t rem_ms = zone->duration_ms - elapsed_ms;
                        rem_sec = (uint32_t)((rem_ms + (MS_PER_SECOND - 1UL)) / MS_PER_SECOND);
                    }
                }

                close_zone_internal(ctrl, idx, zone->soil_pct, now_ms, &valve_changed);

                if (zone->phase != PHASE_FAULT_LOCKED)
                {
                    if (rem_sec > 0UL)
                    {
                        zone->remaining_sec = rem_sec;
                        zone->pending_remain = true;
                        zone->phase = PHASE_QUEUED;
                        zone->phase_start_ms = now_ms;
                        zone->phase_duration_ms = 0UL;
                    }
                    else if ((zone->phase == PHASE_WATER_FULL) ||
                             (zone->phase == PHASE_WATER_PRIME) ||
                             (zone->phase == PHASE_WATER_REMAIN))
                    {
                        zone->remaining_sec = 0UL;
                        zone->pending_remain = false;
                        zone->phase = PHASE_IDLE;
                        zone->phase_start_ms = now_ms;
                        zone->phase_duration_ms = 0UL;
                    }
                    else
                    {
                        /* Leave waiting phases paused */
                    }
                }
            }
        }

        if (valve_changed_mask_out != NULL)
        {
            *valve_changed_mask_out = valve_changed;
        }
    }

    return status;
}

irrigation_status_t irrigation_clear_emergency_stop(irrigation_ctrl_t * const ctrl)
{
    irrigation_status_t status = IRRIGATION_OK;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else
    {
        ctrl->emergency_stop_active = false;
        ctrl->emergency_stop_duration_ms = 0UL;
    }

    return status;
}

irrigation_status_t irrigation_update_emergency_stop(irrigation_ctrl_t * const ctrl,
                                                     uint32_t now_ms,
                                                     bool * const expired_out)
{
    irrigation_status_t status = IRRIGATION_OK;
    bool expired = false;

    if (ctrl == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else
    {
        if (ctrl->emergency_stop_active)
        {
            uint32_t elapsed_ms = (uint32_t)(now_ms - ctrl->emergency_stop_start_ms);
            if (elapsed_ms >= ctrl->emergency_stop_duration_ms)
            {
                freeze_shift_wait_timers(ctrl, ctrl->emergency_stop_duration_ms);
                ctrl->emergency_stop_active = false;
                ctrl->emergency_stop_duration_ms = 0UL;
                expired = true;
            }
        }

        if (expired_out != NULL)
        {
            *expired_out = expired;
        }
    }

    return status;
}

uint32_t irrigation_get_emergency_remaining_sec(const irrigation_ctrl_t * const ctrl,
                                                uint32_t now_ms)
{
    uint32_t rem_sec = 0UL;

    if ((ctrl != NULL) && ctrl->emergency_stop_active)
    {
        uint32_t elapsed_ms = (uint32_t)(now_ms - ctrl->emergency_stop_start_ms);
        if (elapsed_ms < ctrl->emergency_stop_duration_ms)
        {
            uint32_t rem_ms = ctrl->emergency_stop_duration_ms - elapsed_ms;
            rem_sec = (uint32_t)((rem_ms + (MS_PER_SECOND - 1UL)) / MS_PER_SECOND);
        }
    }

    return rem_sec;
}

uint32_t irrigation_get_zone_remaining_sec(const irrigation_ctrl_t * const ctrl,
                                           uint8_t zone_id,
                                           uint32_t now_ms)
{
    uint32_t rem_sec = 0UL;

    if ((ctrl != NULL) && (zone_id < IRRIGATION_ZONE_COUNT))
    {
        const irrigation_zone_t * const zone = &ctrl->zones[zone_id];
        if ((zone->state == VALVE_OPEN) && (zone->duration_ms > 0UL))
        {
            uint32_t elapsed_ms = (uint32_t)(now_ms - zone->start_ms);
            if (elapsed_ms < zone->duration_ms)
            {
                uint32_t rem_ms = zone->duration_ms - elapsed_ms;
                rem_sec = (uint32_t)((rem_ms + (MS_PER_SECOND - 1UL)) / MS_PER_SECOND);
            }
        }
    }

    return rem_sec;
}

uint32_t irrigation_get_zone_phase_remaining_sec(const irrigation_ctrl_t * const ctrl,
                                                 uint8_t zone_id,
                                                 uint32_t now_ms)
{
    uint32_t rem_sec = 0UL;

    if ((ctrl != NULL) && (zone_id < IRRIGATION_ZONE_COUNT))
    {
        const irrigation_zone_t * const zone = &ctrl->zones[zone_id];
        if (zone->state == VALVE_OPEN)
        {
            rem_sec = irrigation_get_zone_remaining_sec(ctrl, zone_id, now_ms);
        }
        else if ((zone->phase_duration_ms > 0UL) &&
                 ((zone->phase == PHASE_CHECK_INFILTRATION) ||
                  (zone->phase == PHASE_WAIT_RAIN) ||
                  (zone->phase == PHASE_FAULT_RETRY_WAIT)))
        {
            uint32_t elapsed_ms = (uint32_t)(now_ms - zone->phase_start_ms);
            if (elapsed_ms < zone->phase_duration_ms)
            {
                uint32_t rem_ms = zone->phase_duration_ms - elapsed_ms;
                rem_sec = (uint32_t)((rem_ms + (MS_PER_SECOND - 1UL)) / MS_PER_SECOND);
            }
        }
        else
        {
            rem_sec = 0UL;
        }
    }

    return rem_sec;
}

/* -------------------------------------------------------------------------- */
/* Telemetry History Implementation (7-day NVS + Hourly Soil + Exact Seconds) */
/* -------------------------------------------------------------------------- */

static bool is_valid_date_ymd(uint32_t date_ymd)
{
    uint32_t year = date_ymd / 10000UL;
    uint32_t month = (date_ymd / 100UL) % 100UL;
    uint32_t day = date_ymd % 100UL;
    bool valid = false;

    if ((year >= 2020UL) && (year <= 2199UL) &&
        (month >= 1UL) && (month <= 12UL) &&
        (day >= 1UL) && (day <= 31UL))
    {
        valid = true;
    }

    return valid;
}

static bool append_json_str(char * const buf,
                            size_t buf_size,
                            size_t * const offset,
                            const char * const text)
{
    bool ok = false;

    if ((buf != NULL) && (offset != NULL) && (text != NULL) && (*offset < buf_size))
    {
        size_t idx = 0U;
        size_t pos = *offset;
        while ((text[idx] != '\0') && ((pos + 1U) < buf_size))
        {
            buf[pos] = text[idx];
            pos++;
            idx++;
        }
        if (text[idx] == '\0')
        {
            buf[pos] = '\0';
            *offset = pos;
            ok = true;
        }
    }

    return ok;
}

static bool append_json_uint(char * const buf,
                             size_t buf_size,
                             size_t * const offset,
                             uint32_t val)
{
    bool ok = false;

    if ((buf != NULL) && (offset != NULL) && (*offset < buf_size))
    {
        size_t avail = buf_size - *offset;
        int written = snprintf(&buf[*offset], avail, "%lu", (unsigned long)val);
        if ((written > 0) && ((size_t)written < avail))
        {
            *offset += (size_t)written;
            ok = true;
        }
    }

    return ok;
}

irrigation_status_t irrigation_history_init(irrigation_history_t * const hist)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint8_t d = 0U;
    uint8_t z = 0U;
    uint8_t h = 0U;

    if (hist == NULL)
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else
    {
        hist->magic = (uint32_t)HISTORY_NVS_MAGIC;
        hist->active_date_ymd = 0UL;
        hist->active_hour = 0U;
        hist->active_hour_valid = false;
        hist->last_water_tick_ms = 0UL;
        hist->water_tick_init = false;
        hist->prev_open_mask = 0U;

        for (z = 0U; z < IRRIGATION_ZONE_COUNT; z++)
        {
            hist->hour_soil_sum[z] = 0UL;
            hist->hour_soil_cnt[z] = 0U;
            hist->water_ms_rem[z] = 0UL;
            hist->pending_water_sec[z] = 0UL;
        }

        for (d = 0U; d < HISTORY_LOCAL_DAYS; d++)
        {
            hist->days[d].date_ymd = 0UL;
            hist->days[d].water_sec_total = 0UL;
            hist->days[d].hour_sampled_mask = 0UL;
            hist->days[d].dirty_sync = 0U;
            for (z = 0U; z < IRRIGATION_ZONE_COUNT; z++)
            {
                hist->days[d].water_sec_zone[z] = 0UL;
                for (h = 0U; h < HISTORY_HOURS_PER_DAY; h++)
                {
                    hist->days[d].soil_hourly[z][h] = (int8_t)HISTORY_SOIL_UNSET;
                }
            }
        }
    }

    return status;
}

irrigation_status_t irrigation_history_find_or_create_day(irrigation_history_t * const hist,
                                                          uint32_t date_ymd,
                                                          uint8_t * const out_idx)
{
    irrigation_status_t status = IRRIGATION_OK;
    uint8_t d = 0U;
    uint8_t found_idx = (uint8_t)HISTORY_LOCAL_DAYS;
    uint8_t empty_idx = (uint8_t)HISTORY_LOCAL_DAYS;
    uint8_t oldest_idx = 0U;
    uint32_t oldest_ymd = 0xFFFFFFFFUL;

    if ((hist == NULL) || (out_idx == NULL))
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if (!is_valid_date_ymd(date_ymd))
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        for (d = 0U; d < HISTORY_LOCAL_DAYS; d++)
        {
            uint32_t slot_ymd = hist->days[d].date_ymd;
            if (slot_ymd == date_ymd)
            {
                found_idx = d;
                break;
            }
            if ((slot_ymd == 0UL) && (empty_idx == (uint8_t)HISTORY_LOCAL_DAYS))
            {
                empty_idx = d;
            }
            if ((slot_ymd != 0UL) && (slot_ymd < oldest_ymd))
            {
                oldest_ymd = slot_ymd;
                oldest_idx = d;
            }
        }

        if (found_idx < (uint8_t)HISTORY_LOCAL_DAYS)
        {
            *out_idx = found_idx;
        }
        else
        {
            uint8_t target = (empty_idx < (uint8_t)HISTORY_LOCAL_DAYS) ? empty_idx : oldest_idx;
            uint8_t z = 0U;
            uint8_t h = 0U;

            hist->days[target].date_ymd = date_ymd;
            hist->days[target].water_sec_total = 0UL;
            hist->days[target].hour_sampled_mask = 0UL;
            hist->days[target].dirty_sync = 1U;
            for (z = 0U; z < IRRIGATION_ZONE_COUNT; z++)
            {
                hist->days[target].water_sec_zone[z] = 0UL;
                for (h = 0U; h < HISTORY_HOURS_PER_DAY; h++)
                {
                    hist->days[target].soil_hourly[z][h] = (int8_t)HISTORY_SOIL_UNSET;
                }
            }
            *out_idx = target;
        }
    }

    return status;
}

irrigation_status_t irrigation_history_tick_watering(irrigation_history_t * const hist,
                                                     const irrigation_ctrl_t * const ctrl,
                                                     uint32_t now_ms,
                                                     bool time_synced,
                                                     uint32_t date_ymd,
                                                     bool * const closed_event_out,
                                                     bool * const any_open_out)
{
    irrigation_status_t status = IRRIGATION_OK;
    bool closed_event = false;
    bool any_open = false;

    if ((hist == NULL) || (ctrl == NULL))
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else
    {
        uint8_t z = 0U;
        uint8_t cur_open_mask = 0U;

        for (z = 0U; z < IRRIGATION_ZONE_COUNT; z++)
        {
            if (ctrl->zones[z].state == VALVE_OPEN)
            {
                cur_open_mask |= (uint8_t)(1U << z);
                any_open = true;
            }
        }

        if (!hist->water_tick_init)
        {
            hist->last_water_tick_ms = now_ms;
            hist->prev_open_mask = cur_open_mask;
            hist->water_tick_init = true;
        }
        else
        {
            uint32_t dt_ms = (uint32_t)(now_ms - hist->last_water_tick_ms);
            bool valid_date = time_synced && is_valid_date_ymd(date_ymd);
            uint8_t day_idx = 0U;
            bool day_ready = false;

            hist->last_water_tick_ms = now_ms;

            if (valid_date &&
                (irrigation_history_find_or_create_day(hist, date_ymd, &day_idx) == IRRIGATION_OK))
            {
                day_ready = true;
            }

            for (z = 0U; z < IRRIGATION_ZONE_COUNT; z++)
            {
                uint8_t zbit = (uint8_t)(1U << z);
                bool was_open = ((hist->prev_open_mask & zbit) != 0U);
                bool is_open = ((cur_open_mask & zbit) != 0U);
                uint32_t add_sec = 0UL;

                if (was_open)
                {
                    uint32_t total_ms = hist->water_ms_rem[z] + dt_ms;
                    add_sec = total_ms / MS_PER_SECOND;
                    hist->water_ms_rem[z] = total_ms % MS_PER_SECOND;
                }
                else if (is_open)
                {
                    hist->water_ms_rem[z] = 0UL;
                }
                else
                {
                    /* Closed zone stays idle */
                }

                if (day_ready)
                {
                    uint32_t flush_sec = hist->pending_water_sec[z];
                    uint32_t credit_sec = add_sec + flush_sec;
                    if (flush_sec > 0UL)
                    {
                        hist->pending_water_sec[z] = 0UL;
                        closed_event = true;
                    }
                    if (credit_sec > 0UL)
                    {
                        hist->days[day_idx].water_sec_zone[z] += credit_sec;
                        hist->days[day_idx].water_sec_total += credit_sec;
                        hist->days[day_idx].dirty_sync = 1U;
                    }
                }
                else if (add_sec > 0UL)
                {
                    hist->pending_water_sec[z] += add_sec;
                }
                else
                {
                    /* Nothing to buffer */
                }

                if (was_open && (!is_open))
                {
                    hist->water_ms_rem[z] = 0UL;
                    closed_event = true;
                }
            }

            hist->prev_open_mask = cur_open_mask;
        }

        if (closed_event_out != NULL)
        {
            *closed_event_out = closed_event;
        }
        if (any_open_out != NULL)
        {
            *any_open_out = any_open;
        }
    }

    return status;
}

irrigation_status_t irrigation_history_record_soil(irrigation_history_t * const hist,
                                                   uint32_t date_ymd,
                                                   uint8_t hour,
                                                   const uint8_t * const soils,
                                                   const bool * const valid_mask,
                                                   bool * const should_persist_out)
{
    irrigation_status_t status = IRRIGATION_OK;
    bool should_persist = false;

    if ((hist == NULL) || (soils == NULL) || (valid_mask == NULL))
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if ((!is_valid_date_ymd(date_ymd)) || (hour >= (uint8_t)HISTORY_HOURS_PER_DAY))
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        uint8_t z = 0U;
        uint8_t day_idx = 0U;
        uint32_t hour_bit = (uint32_t)(1UL << hour);

        if (hist->active_hour_valid &&
            ((hist->active_date_ymd != date_ymd) || (hist->active_hour != hour)))
        {
            uint8_t prev_idx = 0U;
            if (is_valid_date_ymd(hist->active_date_ymd) &&
                (hist->active_hour < (uint8_t)HISTORY_HOURS_PER_DAY) &&
                (irrigation_history_find_or_create_day(hist, hist->active_date_ymd, &prev_idx) == IRRIGATION_OK))
            {
                bool flushed_any = false;
                for (z = 0U; z < IRRIGATION_ZONE_COUNT; z++)
                {
                    if (hist->hour_soil_cnt[z] > 0U)
                    {
                        uint32_t cnt = (uint32_t)hist->hour_soil_cnt[z];
                        uint32_t mean = (hist->hour_soil_sum[z] + (cnt / (uint32_t)2U)) / cnt;
                        if (mean > (uint32_t)SOIL_PCT_MAX)
                        {
                            mean = (uint32_t)SOIL_PCT_MAX;
                        }
                        hist->days[prev_idx].soil_hourly[z][hist->active_hour] = (int8_t)mean;
                        flushed_any = true;
                    }
                }
                if (flushed_any)
                {
                    hist->days[prev_idx].hour_sampled_mask |= (uint32_t)(1UL << hist->active_hour);
                    hist->days[prev_idx].dirty_sync = 1U;
                    should_persist = true;
                }
            }

            for (z = 0U; z < IRRIGATION_ZONE_COUNT; z++)
            {
                hist->hour_soil_sum[z] = 0UL;
                hist->hour_soil_cnt[z] = 0U;
            }
        }

        hist->active_date_ymd = date_ymd;
        hist->active_hour = hour;
        hist->active_hour_valid = true;

        status = irrigation_history_find_or_create_day(hist, date_ymd, &day_idx);
        if (status == IRRIGATION_OK)
        {
            bool is_first_in_hour = ((hist->days[day_idx].hour_sampled_mask & hour_bit) == 0UL);
            for (z = 0U; z < IRRIGATION_ZONE_COUNT; z++)
            {
                if (valid_mask[z] && (soils[z] <= (uint8_t)SOIL_PCT_MAX))
                {
                    if (hist->hour_soil_cnt[z] < 0xFFFFU)
                    {
                        hist->hour_soil_sum[z] += (uint32_t)soils[z];
                        hist->hour_soil_cnt[z]++;
                    }

                    if (is_first_in_hour ||
                        (hist->days[day_idx].soil_hourly[z][hour] == (int8_t)HISTORY_SOIL_UNSET))
                    {
                        hist->days[day_idx].soil_hourly[z][hour] = (int8_t)soils[z];
                        hist->days[day_idx].dirty_sync = 1U;
                        should_persist = true;
                    }
                }
            }

            if (is_first_in_hour)
            {
                hist->days[day_idx].hour_sampled_mask |= hour_bit;
                hist->days[day_idx].dirty_sync = 1U;
                should_persist = true;
            }
        }

        if (should_persist_out != NULL)
        {
            *should_persist_out = should_persist;
        }
    }

    return status;
}

irrigation_status_t irrigation_history_format_day_json(const history_day_record_t * const day,
                                                       char * const buf,
                                                       size_t buf_size,
                                                       size_t * const out_len)
{
    irrigation_status_t status = IRRIGATION_OK;
    size_t offset = 0U;

    if ((day == NULL) || (buf == NULL))
    {
        status = IRRIGATION_ERR_NULL_PTR;
    }
    else if ((buf_size < 32U) || (!is_valid_date_ymd(day->date_ymd)))
    {
        status = IRRIGATION_ERR_INVALID_ARG;
    }
    else
    {
        uint32_t year = day->date_ymd / 10000UL;
        uint32_t month = (day->date_ymd / 100UL) % 100UL;
        uint32_t dom = day->date_ymd % 100UL;
        int hdr_len = snprintf(buf,
                               buf_size,
                               "{\"d\":\"%04lu-%02lu-%02lu\",\"w\":%lu,\"wz\":[",
                               (unsigned long)year,
                               (unsigned long)month,
                               (unsigned long)dom,
                               (unsigned long)day->water_sec_total);
        bool ok = ((hdr_len > 0) && ((size_t)hdr_len < buf_size));
        uint8_t z = 0U;
        uint8_t h = 0U;

        if (ok)
        {
            offset = (size_t)hdr_len;
        }

        for (z = 0U; ok && (z < IRRIGATION_ZONE_COUNT); z++)
        {
            if (z > 0U)
            {
                ok = append_json_str(buf, buf_size, &offset, ",");
            }
            if (ok)
            {
                ok = append_json_uint(buf, buf_size, &offset, day->water_sec_zone[z]);
            }
        }

        if (ok)
        {
            ok = append_json_str(buf, buf_size, &offset, "],\"m\":[");
        }

        for (z = 0U; ok && (z < IRRIGATION_ZONE_COUNT); z++)
        {
            if (z > 0U)
            {
                ok = append_json_str(buf, buf_size, &offset, ",");
            }
            if (ok)
            {
                ok = append_json_str(buf, buf_size, &offset, "[");
            }
            for (h = 0U; ok && (h < HISTORY_HOURS_PER_DAY); h++)
            {
                int8_t val = day->soil_hourly[z][h];
                if (h > 0U)
                {
                    ok = append_json_str(buf, buf_size, &offset, ",");
                }
                if (ok)
                {
                    if ((val < 0) || (val > (int8_t)SOIL_PCT_MAX))
                    {
                        ok = append_json_str(buf, buf_size, &offset, "null");
                    }
                    else
                    {
                        ok = append_json_uint(buf, buf_size, &offset, (uint32_t)val);
                    }
                }
            }
            if (ok)
            {
                ok = append_json_str(buf, buf_size, &offset, "]");
            }
        }

        if (ok)
        {
            ok = append_json_str(buf, buf_size, &offset, "]}");
        }

        if (!ok)
        {
            buf[0] = '\0';
            status = IRRIGATION_ERR_INVALID_ARG;
        }
        else if (out_len != NULL)
        {
            *out_len = offset;
        }
        else
        {
            /* out_len is optional */
        }
    }

    return status;
}
