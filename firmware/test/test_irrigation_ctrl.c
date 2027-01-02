/**
 * @file    test_irrigation_ctrl.c
 * @brief   Host-side unit tests for MISRA-C irrigation control logic (v1 + v2).
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-15
 * @copyright MIT License
 */

#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "irrigation_ctrl.h"

static void test_init_and_null_guards(void)
{
    irrigation_ctrl_t ctrl;
    bool open = true;
    uint8_t pct = 0U;
    uint8_t mask = 0U;
    uint16_t samples[2] = { 2200U, 2200U };

    assert(irrigation_ctrl_init(NULL) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_set_valve(NULL, 0U, VALVE_OPEN, 5U, 0UL) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_update_timers(NULL, 0UL, &mask) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_is_valve_open(NULL, 0U, &open) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_soil_average_pct(NULL, 2U, &pct) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_soil_average_pct(samples, 0U, &pct) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_step(NULL, &pct, 0UL, &mask, &mask) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_reset_fault(NULL, 0U, true) == IRRIGATION_ERR_NULL_PTR);

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    for (uint8_t i = 0U; i < IRRIGATION_ZONE_COUNT; i++)
    {
        assert(irrigation_is_valve_open(&ctrl, i, &open) == IRRIGATION_OK);
        assert(open == false);
        assert(ctrl.zones[i].phase == PHASE_IDLE);
        assert(ctrl.zones[i].fault_code == FAULT_NONE);
    }
    assert(irrigation_is_valve_open(&ctrl, IRRIGATION_ZONE_COUNT, &open) == IRRIGATION_ERR_INVALID_ZONE);
}

static void test_soil_conversion_and_average(void)
{
    uint16_t samples[SOIL_SAMPLE_COUNT] = { 2200U, 2200U, 2200U, 2200U, 2200U };
    uint8_t pct = 0U;

    assert(irrigation_soil_raw_to_pct(4095U) == 0U);
    assert(irrigation_soil_raw_to_pct(3200U) == 0U);
    assert(irrigation_soil_raw_to_pct(2200U) == 50U);
    assert(irrigation_soil_raw_to_pct(1200U) == 100U);
    assert(irrigation_soil_raw_to_pct(500U) == 100U);

    assert(irrigation_soil_average_pct(samples, SOIL_SAMPLE_COUNT, &pct) == IRRIGATION_OK);
    assert(pct == 50U);
}

static void test_valve_control_and_timer_wraparound(void)
{
    irrigation_ctrl_t ctrl;
    bool open = false;
    uint8_t expired = 0U;
    const uint32_t start_near_max = 0xFFFF0000UL;
    const uint32_t one_min_later = start_near_max + MS_PER_MINUTE;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_set_valve(&ctrl, IRRIGATION_ZONE_COUNT, VALVE_OPEN, 5U, 100UL) == IRRIGATION_ERR_INVALID_ZONE);

    assert(irrigation_set_valve(&ctrl, 0U, VALVE_OPEN, 1U, start_near_max) == IRRIGATION_OK);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == true);

    assert(irrigation_update_timers(&ctrl, start_near_max + 30000UL, &expired) == IRRIGATION_OK);
    assert(expired == 0U);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == true);

    assert(irrigation_update_timers(&ctrl, one_min_later, &expired) == IRRIGATION_OK);
    assert(expired == 1U);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == false);

    assert(irrigation_set_valve(&ctrl, 1U, VALVE_OPEN, 500U, 0UL) == IRRIGATION_OK);
    assert(ctrl.zones[1].duration_ms == ((uint32_t)MAX_WATERING_DURATION_MIN * MS_PER_MINUTE));
}

static void test_auto_moisture_thresholds(void)
{
    irrigation_ctrl_t ctrl;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);

    for (uint8_t i = 0U; i < IRRIGATION_ZONE_COUNT; i++)
    {
        assert(ctrl.zones[i].min_moisture_pct == (uint8_t)DEFAULT_MIN_MOISTURE_PCT);
        assert(ctrl.zones[i].max_moisture_pct == (uint8_t)DEFAULT_MAX_MOISTURE_PCT);
        assert(ctrl.zones[i].auto_duration_min == (uint16_t)DEFAULT_WATERING_MIN);
        assert(ctrl.zones[i].smart_mode == true);
        assert(ctrl.zones[i].has_sensor == true);
        assert(ctrl.zones[i].soil_dry_raw == (uint16_t)SOIL_DRY_RAW);
        assert(ctrl.zones[i].soil_wet_raw == (uint16_t)SOIL_WET_RAW);
    }

    assert(irrigation_set_zone_thresholds(NULL, 0U, 30U, 60U, 5U) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_set_zone_thresholds(&ctrl, IRRIGATION_ZONE_COUNT, 30U, 60U, 5U) == IRRIGATION_ERR_INVALID_ZONE);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 60U, 60U, 5U) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 51U, 60U, 5U) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 50U, 105U, 5U) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 30U, 60U, 0U) == IRRIGATION_ERR_INVALID_ARG);

    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 50U, 60U, 5U) == IRRIGATION_OK);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 18U, 48U, 4U) == IRRIGATION_OK);
    assert(irrigation_set_zone_thresholds(&ctrl, 1U, 55U, 82U, 8U) == IRRIGATION_OK);
}

static void test_v2_sequential_queue_and_normal_cycle(void)
{
    irrigation_ctrl_t ctrl;
    uint8_t soils[IRRIGATION_ZONE_COUNT] = { 32U, 34U, 60U, 60U, 60U, 60U };
    uint8_t changed = 0U;
    uint8_t faults = 0U;
    bool accepted = false;
    uint32_t now = 1000UL;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_update_weather(&ctrl, true, 10U, 36, 50U, now) == IRRIGATION_OK);

    /* Prime baseline soil readings */
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);

    /* Request Zone 0 and Zone 1 simultaneously -> sequential queue opens Zone 0 first */
    assert(irrigation_request_zone_cycle(&ctrl, 0U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == true);
    assert(irrigation_request_zone_cycle(&ctrl, 1U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == true);

    now += 1000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_OPEN);
    assert(ctrl.zones[0].phase == PHASE_WATER_FULL);
    assert(ctrl.zones[1].state == VALVE_CLOSED);
    assert(ctrl.zones[1].phase == PHASE_QUEUED);
    /* Hot boost (+25% of 10m = 12.5m = 750s) */
    assert(ctrl.zones[0].duration_ms == (750UL * MS_PER_SECOND));

    /* Finish Zone 0 -> Zone 0 enters infiltration check, Zone 1 immediately starts */
    now += 750UL * MS_PER_SECOND;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_CLOSED);
    assert(ctrl.zones[0].phase == PHASE_CHECK_INFILTRATION);
    assert(ctrl.zones[1].state == VALVE_OPEN);
    assert(ctrl.zones[1].phase == PHASE_WATER_FULL);

    /* After 12m infiltration with +8% rise on Zone 0 -> Zone 0 returns to IDLE cleanly */
    soils[0] = 40U;
    now += (uint32_t)DEFAULT_INFILTRATION_DELAY_MIN * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_IDLE);
    assert(faults == 0U);
}

static void test_v2_priming_three_outcomes(void)
{
    irrigation_ctrl_t ctrl;
    uint8_t soils[IRRIGATION_ZONE_COUNT] = { 30U, 30U, 30U, 60U, 60U, 60U };
    uint8_t changed = 0U;
    uint8_t faults = 0U;
    bool accepted = false;
    uint32_t now = 1000UL;

    /* Outcome 1: Rain arrives while waiting (moisture reaches max) -> cancel 2/3 */
    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 40U, 70U, 9U) == IRRIGATION_OK);
    assert(irrigation_update_weather(&ctrl, true, 80U, 28, 75U, now) == IRRIGATION_OK);
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(irrigation_request_zone_cycle(&ctrl, 0U, now, &accepted) == IRRIGATION_OK);

    now += 1000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_WATER_PRIME);
    /* 1/3 of 9 min = 3 min = 180s, remaining = 360s */
    assert(ctrl.zones[0].duration_ms == (180UL * MS_PER_SECOND));
    assert(ctrl.zones[0].remaining_sec == 360UL);

    now += 180UL * MS_PER_SECOND;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_CHECK_INFILTRATION);

    soils[0] = 36U; /* +6% >= 4% */
    now += (uint32_t)DEFAULT_INFILTRATION_DELAY_MIN * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_WAIT_RAIN);

    soils[0] = 72U; /* Rain fell! */
    now += 600000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_IDLE);
    assert(ctrl.zones[0].remaining_sec == 0UL);

    /* Outcome 2: Rain prob drops < 60% during wait -> early release of 2/3 */
    soils[1] = 30U;
    assert(irrigation_set_zone_thresholds(&ctrl, 1U, 40U, 70U, 9U) == IRRIGATION_OK);
    assert(irrigation_request_zone_cycle(&ctrl, 1U, now, &accepted) == IRRIGATION_OK);
    now += 1000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[1].phase == PHASE_WATER_PRIME);
    now += 180UL * MS_PER_SECOND;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    soils[1] = 36U;
    now += (uint32_t)DEFAULT_INFILTRATION_DELAY_MIN * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[1].phase == PHASE_WAIT_RAIN);

    /* Weather clears up to 20% rain probability */
    assert(irrigation_update_weather(&ctrl, true, 20U, 30, 65U, now) == IRRIGATION_OK);
    now += 300000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[1].phase == PHASE_WATER_REMAIN);
    assert(ctrl.zones[1].state == VALVE_OPEN);
    assert(ctrl.zones[1].duration_ms == (360UL * MS_PER_SECOND));

    /* Finish remaining 2/3 */
    now += 360UL * MS_PER_SECOND;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[1].phase == PHASE_IDLE);
    assert(ctrl.zones[1].state == VALVE_CLOSED);

    /* Outcome 3: 60 min elapses & rain prob still >= 60% -> Rain Headroom stops at 1/3 */
    soils[2] = 30U;
    assert(irrigation_set_zone_thresholds(&ctrl, 2U, 40U, 70U, 9U) == IRRIGATION_OK);
    assert(irrigation_update_weather(&ctrl, true, 80U, 27, 75U, now) == IRRIGATION_OK);
    assert(irrigation_request_zone_cycle(&ctrl, 2U, now, &accepted) == IRRIGATION_OK);
    now += 1000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    now += 180UL * MS_PER_SECOND;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    soils[2] = 36U;
    now += (uint32_t)DEFAULT_INFILTRATION_DELAY_MIN * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[2].phase == PHASE_WAIT_RAIN);

    now += (uint32_t)DEFAULT_WAIT_RAIN_TIME_MIN * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[2].phase == PHASE_IDLE);
    assert(ctrl.zones[2].state == VALVE_CLOSED);
    assert(ctrl.zones[2].remaining_sec == 0UL);
}

static void test_v2_two_tier_fault_and_rain_detect(void)
{
    irrigation_ctrl_t ctrl;
    uint8_t soils[IRRIGATION_ZONE_COUNT] = { 30U, 50U, 50U, 60U, 60U, 60U };
    uint8_t changed = 0U;
    uint8_t faults = 0U;
    bool accepted = false;
    bool adc_fault = false;
    uint32_t now = 1000UL;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 40U, 70U, 6U) == IRRIGATION_OK);
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);

    /* Software rain detection on Zone 1 while closed after settle time */
    now += (RAIN_DETECT_SETTLE_SEC * MS_PER_SECOND) + 1000UL;
    soils[1] = 55U; /* +5% rise while closed */
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[1].rain_detected == true);
    assert(irrigation_request_zone_cycle(&ctrl, 1U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == false);

    /* Fault Tier 2: 2-strike retry then lock on Zone 0 (moisture never rises) */
    assert(irrigation_request_zone_cycle(&ctrl, 0U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == true);
    now += 1000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    now += 6UL * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_CHECK_INFILTRATION);

    /* Strike 1: no delta -> FAULT_RETRY_WAIT (30 min) */
    now += (uint32_t)DEFAULT_INFILTRATION_DELAY_MIN * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert((faults & 1U) != 0U);
    assert(ctrl.zones[0].fault_code == FAULT_NO_MOISTURE_RISE_WARN);
    assert(ctrl.zones[0].phase == PHASE_FAULT_RETRY_WAIT);

    /* After 30 min -> auto retry */
    now += (uint32_t)DEFAULT_FAULT_RETRY_DELAY_MIN * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_WATER_FULL);
    assert(ctrl.zones[0].state == VALVE_OPEN);

    /* Strike 2: still no delta -> FAULT_LOCKED */
    now += 6UL * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    now += (uint32_t)DEFAULT_INFILTRATION_DELAY_MIN * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].fault_code == FAULT_NO_MOISTURE_RISE_LOCKED);
    assert(ctrl.zones[0].phase == PHASE_FAULT_LOCKED);

    /* Requests rejected while locked until reset */
    assert(irrigation_request_zone_cycle(&ctrl, 2U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == false);
    assert(irrigation_reset_fault(&ctrl, 0U, false) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_IDLE);
    assert(ctrl.zones[0].fault_code == FAULT_NONE);

    /* Fault Tier 1: ADC shorted (<100) for 3 consecutive reads */
    assert(irrigation_check_adc_health(&ctrl, 2U, 20U, &adc_fault) == IRRIGATION_OK);
    assert(adc_fault == false);
    assert(irrigation_check_adc_health(&ctrl, 2U, 20U, &adc_fault) == IRRIGATION_OK);
    assert(adc_fault == false);
    assert(irrigation_check_adc_health(&ctrl, 2U, 20U, &adc_fault) == IRRIGATION_OK);
    assert(adc_fault == true);
    assert(ctrl.zones[2].fault_code == FAULT_SENSOR_ADC_LOW);
    assert(ctrl.zones[2].phase == PHASE_FAULT_LOCKED);
}

static void test_v2_midday_heat_guard(void)
{
    irrigation_ctrl_t ctrl;
    uint8_t soils[IRRIGATION_ZONE_COUNT] = { 36U, 50U, 50U, 60U, 60U, 60U };
    uint8_t changed = 0U;
    uint8_t faults = 0U;
    bool accepted = false;
    uint32_t now = 1000UL;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_update_weather(&ctrl, true, 10U, 35, 55U, now) == IRRIGATION_OK);

    /* 12:00 PM + 35C -> midday heat guard blocks scheduled cycle, leaves soil at 36% closed */
    assert(irrigation_set_time_hour(&ctrl, 12U, true) == IRRIGATION_OK);
    assert(irrigation_is_midday_blocked(&ctrl) == true);
    assert(irrigation_request_zone_cycle(&ctrl, 0U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == false);
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_CLOSED);

    /* Emergency dry (20% <= 25%) at 12:00 PM + 35C -> bypasses midday block to save roots */
    soils[0] = 20U;
    assert(irrigation_step(&ctrl, soils, now + 1000UL, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_OPEN);

    /* 12:00 PM + 28C -> safe for scheduled watering too */
    assert(irrigation_update_weather(&ctrl, true, 10U, 28, 60U, now) == IRRIGATION_OK);
    assert(irrigation_is_midday_blocked(&ctrl) == false);
}

static void test_v2_emergency_stop_lockout_offline_and_conditional_resume(void)
{
    irrigation_ctrl_t ctrl;
    uint8_t soils[IRRIGATION_ZONE_COUNT] = { 30U, 30U, 35U, 50U, 60U, 60U };
    uint8_t changed = 0U;
    uint8_t faults = 0U;
    bool accepted = false;
    bool expired = false;
    uint32_t now = 0xFFFF0000UL;

    /* Null guards for all 4 new APIs */
    assert(irrigation_emergency_stop_all(NULL, 900UL, 0UL, &changed) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_clear_emergency_stop(NULL) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_update_emergency_stop(NULL, 0UL, &expired) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_get_emergency_remaining_sec(NULL, 0UL) == 0UL);

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 40U, 70U, 10U) == IRRIGATION_OK);
    assert(irrigation_set_zone_thresholds(&ctrl, 1U, 40U, 70U, 6U) == IRRIGATION_OK);
    assert(irrigation_set_zone_thresholds(&ctrl, 2U, 40U, 70U, 6U) == IRRIGATION_OK);

    /* Simulate Zone 3 already fault-locked before Emergency Stop */
    ctrl.zones[3].phase = PHASE_FAULT_LOCKED;
    ctrl.zones[3].fault_code = FAULT_SENSOR_ADC_LOW;
    assert(irrigation_reset_fault(&ctrl, 3U, false) == IRRIGATION_OK);

    /* Request Zones 0, 1, 2 into queue -> Zone 0 opens for 10m (600s) */
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(irrigation_request_zone_cycle(&ctrl, 0U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == true);
    assert(irrigation_request_zone_cycle(&ctrl, 1U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == true);
    assert(irrigation_request_zone_cycle(&ctrl, 2U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == true);

    now += 1000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_OPEN);
    assert(ctrl.zones[0].phase == PHASE_WATER_FULL);
    assert(ctrl.zones[1].phase == PHASE_QUEUED);
    assert(ctrl.zones[2].phase == PHASE_QUEUED);

    /* Mark Zone 3 fault-locked right before stop (must stay locked!) */
    ctrl.zones[3].phase = PHASE_FAULT_LOCKED;
    ctrl.zones[3].fault_code = FAULT_SENSOR_ADC_LOW;

    /* Advance 5 min (300s) -> 300s remaining on Zone 0, then trigger 15m Emergency Stop */
    now += 300UL * MS_PER_SECOND;
    changed = 0U;
    assert(irrigation_emergency_stop_all(&ctrl, 900UL, now, &changed) == IRRIGATION_OK);
    assert((changed & 1U) != 0U);
    assert(ctrl.emergency_stop_active == true);
    assert(ctrl.zones[0].state == VALVE_CLOSED);
    assert(ctrl.zones[0].phase == PHASE_QUEUED);
    assert(ctrl.zones[0].pending_remain == true);
    assert(ctrl.zones[0].remaining_sec == 300UL);
    assert(ctrl.zones[1].phase == PHASE_QUEUED);
    assert(ctrl.zones[2].phase == PHASE_QUEUED);
    assert(ctrl.zones[3].phase == PHASE_FAULT_LOCKED);
    assert(irrigation_get_emergency_remaining_sec(&ctrl, now) == 900UL);

    /* Clear Zone 3 lock to confirm Emergency Stop ALONE still blocks EVERYTHING */
    ctrl.zones[3].phase = PHASE_IDLE;
    ctrl.zones[3].fault_code = FAULT_NONE;

    /* During lockout (even with 15% emergency dry soil & manual open): NO valve may open */
    soils[0] = 15U;
    soils[1] = 15U;
    soils[2] = 75U; /* Moisture rises sufficiently while paused */
    assert(irrigation_set_valve(&ctrl, 0U, VALVE_OPEN, 5U, now + 5000UL) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_request_zone_cycle(&ctrl, 4U, now + 5000UL, &accepted) == IRRIGATION_OK);
    assert(accepted == false);
    assert(irrigation_step(&ctrl, soils, now + 60000UL, &changed, &faults) == IRRIGATION_OK);
    for (uint8_t i = 0U; i < IRRIGATION_ZONE_COUNT; i++)
    {
        assert(ctrl.zones[i].state == VALVE_CLOSED);
    }
    assert(irrigation_get_emergency_remaining_sec(&ctrl, now + 60000UL) == 840UL);

    /* Advance past 900s across uint32_t wraparound (offline auto-expiry) */
    soils[0] = 45U; /* Still dry (< 70%) -> resumes remaining 300s */
    soils[1] = 30U; /* Still dry -> waits in queue until Zone 0 finishes */
    soils[2] = 75U; /* Already wet (>= 70%) -> skipped to IDLE! */
    now += 900UL * MS_PER_SECOND;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.emergency_stop_active == false);
    assert(irrigation_get_emergency_remaining_sec(&ctrl, now) == 0UL);
    assert(ctrl.zones[0].state == VALVE_OPEN);
    assert(ctrl.zones[0].phase == PHASE_WATER_REMAIN);
    assert(ctrl.zones[0].duration_ms == (300UL * MS_PER_SECOND));
    assert(ctrl.zones[1].phase == PHASE_QUEUED);
    assert(ctrl.zones[2].phase == PHASE_IDLE);

    /* Early clear test: Zone 0 now becomes wet (72% >= 70%) while stopped -> skips Zone 0, runs Zone 1 */
    now += 60UL * MS_PER_SECOND;
    assert(irrigation_emergency_stop_all(&ctrl, 900UL, now, &changed) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_CLOSED);
    assert(ctrl.zones[0].remaining_sec == 240UL);
    soils[0] = 72U;
    assert(irrigation_clear_emergency_stop(&ctrl) == IRRIGATION_OK);
    assert(ctrl.emergency_stop_active == false);
    assert(irrigation_step(&ctrl, soils, now + 1000UL, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_CLOSED);
    assert(ctrl.zones[0].phase == PHASE_IDLE);
    assert(ctrl.zones[1].state == VALVE_OPEN);
    assert(ctrl.zones[1].phase == PHASE_WATER_FULL);
}

static void test_v2_sys_config_bounds(void)
{
    irrigation_ctrl_t ctrl;
    irrigation_sys_config_t cfg;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    cfg = ctrl.sys_cfg;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_OK);

    cfg.infiltration_delay_sec = ((uint32_t)MIN_INFILTRATION_DELAY_MIN - 1U) * SEC_PER_MINUTE;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);
    cfg = ctrl.sys_cfg;
    cfg.infiltration_delay_sec = ((uint32_t)MAX_INFILTRATION_DELAY_MIN + 1U) * SEC_PER_MINUTE;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);

    cfg = ctrl.sys_cfg;
    cfg.wait_rain_sec = ((uint32_t)MIN_WAIT_RAIN_TIME_MIN - 1U) * SEC_PER_MINUTE;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);
    cfg = ctrl.sys_cfg;
    cfg.wait_rain_sec = ((uint32_t)MAX_WAIT_RAIN_TIME_MIN + 1U) * SEC_PER_MINUTE;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);

    cfg = ctrl.sys_cfg;
    cfg.fault_retry_sec = ((uint32_t)MIN_FAULT_RETRY_DELAY_MIN - 1U) * SEC_PER_MINUTE;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);
    cfg = ctrl.sys_cfg;
    cfg.fault_retry_sec = ((uint32_t)MAX_FAULT_RETRY_DELAY_MIN + 1U) * SEC_PER_MINUTE;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);

    cfg = ctrl.sys_cfg;
    cfg.max_valve_on_sec = ((uint32_t)MIN_MAX_VALVE_ON_MIN - 1U) * SEC_PER_MINUTE;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);
    cfg = ctrl.sys_cfg;
    cfg.max_valve_on_sec = ((uint32_t)MAX_MAX_VALVE_ON_MIN + 1U) * SEC_PER_MINUTE;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);

    cfg = ctrl.sys_cfg;
    cfg.emergency_dry_pct = 5U;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);
    cfg.emergency_dry_pct = 45U;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_ERR_INVALID_ARG);
    cfg.emergency_dry_pct = 0U;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_OK);
    cfg.emergency_dry_pct = 25U;
    assert(irrigation_set_sys_config(&ctrl, &cfg) == IRRIGATION_OK);
}

static void test_v2_soil_calibration(void)
{
    irrigation_ctrl_t ctrl;
    uint16_t samples[SOIL_SAMPLE_COUNT] = { 2000U, 2000U, 2000U, 2000U, 2000U };
    uint8_t pct = 0U;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_set_zone_soil_calibration(NULL, 0U, 2900U, 1100U) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_set_zone_soil_calibration(&ctrl, IRRIGATION_ZONE_COUNT, 2900U, 1100U) == IRRIGATION_ERR_INVALID_ZONE);
    assert(irrigation_reset_zone_soil_calibration(NULL, 0U) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_reset_zone_soil_calibration(&ctrl, IRRIGATION_ZONE_COUNT) == IRRIGATION_ERR_INVALID_ZONE);
    assert(irrigation_soil_average_pct_zone(NULL, 0U, samples, SOIL_SAMPLE_COUNT, &pct) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_soil_average_pct_zone(&ctrl, IRRIGATION_ZONE_COUNT, samples, SOIL_SAMPLE_COUNT, &pct) == IRRIGATION_ERR_INVALID_ZONE);
    assert(irrigation_soil_average_pct_zone(&ctrl, 0U, samples, 0U, &pct) == IRRIGATION_ERR_INVALID_ARG);

    /* Reject inverted, narrow span (< 300), and out-of-range raw values */
    assert(irrigation_set_zone_soil_calibration(&ctrl, 0U, 1200U, 3000U) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_set_zone_soil_calibration(&ctrl, 0U, 1500U, 1300U) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_set_zone_soil_calibration(&ctrl, 0U, 50U, 1200U) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_set_zone_soil_calibration(&ctrl, 0U, 4050U, 1200U) == IRRIGATION_ERR_INVALID_ARG);

    /* Fallback guard on raw_to_pct_cal when dry <= wet */
    assert(irrigation_soil_raw_to_pct_cal(2200U, 1200U, 3200U) == 50U);

    /* Valid per-zone calibration: 2900 (0%) .. 1100 (100%) -> 2000 == 50% */
    assert(irrigation_set_zone_soil_calibration(&ctrl, 0U, 2900U, 1100U) == IRRIGATION_OK);
    assert(irrigation_soil_average_pct_zone(&ctrl, 0U, samples, SOIL_SAMPLE_COUNT, &pct) == IRRIGATION_OK);
    assert(pct == 50U);

    /* Zone 1 remains on default 3200..1200 -> 2000 == 60% */
    assert(irrigation_soil_average_pct_zone(&ctrl, 1U, samples, SOIL_SAMPLE_COUNT, &pct) == IRRIGATION_OK);
    assert(pct == 60U);

    /* Reset Zone 0 restores defaults (3200 / 1200) */
    assert(irrigation_reset_zone_soil_calibration(&ctrl, 0U) == IRRIGATION_OK);
    assert(ctrl.zones[0].soil_dry_raw == (uint16_t)SOIL_DRY_RAW);
    assert(ctrl.zones[0].soil_wet_raw == (uint16_t)SOIL_WET_RAW);
    assert(irrigation_soil_average_pct_zone(&ctrl, 0U, samples, SOIL_SAMPLE_COUNT, &pct) == IRRIGATION_OK);
    assert(pct == 60U);
}

static void test_v2_smart_mode_and_sensorless_zone(void)
{
    irrigation_ctrl_t ctrl;
    uint8_t soils[IRRIGATION_ZONE_COUNT] = { 10U, 85U, 60U, 60U, 60U, 60U };
    uint8_t changed = 0U;
    uint8_t faults = 0U;
    bool accepted = false;
    uint32_t now = 1000UL;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_set_zone_mode(NULL, 0U, true, true) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_set_zone_mode(&ctrl, IRRIGATION_ZONE_COUNT, true, true) == IRRIGATION_ERR_INVALID_ZONE);

    /* Zone 0: sensorless -> forces smart_mode=false, clears rain flag */
    ctrl.zones[0].rain_detected = true;
    ctrl.zones[0].adc_fault_streak = 2U;
    assert(irrigation_set_zone_mode(&ctrl, 0U, true, false) == IRRIGATION_OK);
    assert(ctrl.zones[0].has_sensor == false);
    assert(ctrl.zones[0].smart_mode == false);
    assert(ctrl.zones[0].rain_detected == false);
    assert(ctrl.zones[0].adc_fault_streak == 0U);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 40U, 70U, 5U) == IRRIGATION_OK);

    /* Zone 1: has sensor, Scheduled mode (smart_mode=false), hot day + midday + high rain prob */
    assert(irrigation_set_zone_mode(&ctrl, 1U, false, true) == IRRIGATION_OK);
    assert(irrigation_set_zone_thresholds(&ctrl, 1U, 40U, 70U, 6U) == IRRIGATION_OK);
    assert(irrigation_update_weather(&ctrl, true, 90U, 36, 50U, now) == IRRIGATION_OK);
    assert(irrigation_set_time_hour(&ctrl, 12U, true) == IRRIGATION_OK);

    /* Sensorless Zone 0 does NOT auto-trigger emergency dry rescue at 10% */
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_CLOSED);
    assert(ctrl.zones[0].phase == PHASE_IDLE);

    /* Sensorless Zone 0 runs exact fixed 5m schedule and skips infiltration check */
    assert(irrigation_request_zone_cycle(&ctrl, 0U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == true);
    now += 1000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_OPEN);
    assert(ctrl.zones[0].phase == PHASE_WATER_FULL);
    assert(ctrl.zones[0].duration_ms == (5UL * MS_PER_MINUTE));

    now += 5UL * MS_PER_MINUTE;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_CLOSED);
    assert(ctrl.zones[0].phase == PHASE_IDLE);
    assert(faults == 0U);

    /* Scheduled Zone 1 (smart_mode=false, soil=85% >= max) ignores midday block, wet skip, hot boost, and priming */
    assert(irrigation_request_zone_cycle(&ctrl, 1U, now, &accepted) == IRRIGATION_OK);
    assert(accepted == true);
    now += 1000UL;
    assert(irrigation_step(&ctrl, soils, now, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[1].state == VALVE_OPEN);
    assert(ctrl.zones[1].phase == PHASE_WATER_FULL);
    assert(ctrl.zones[1].duration_ms == (6UL * MS_PER_MINUTE));
}

static void test_history_ring_buffer_7_days(void)
{
    irrigation_history_t hist;
    uint8_t idx = 0U;
    uint32_t d = 0UL;
    uint8_t count_found = 0U;

    assert(irrigation_history_init(NULL) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_history_init(&hist) == IRRIGATION_OK);
    assert(hist.magic == (uint32_t)HISTORY_NVS_MAGIC);

    assert(irrigation_history_find_or_create_day(&hist, 20261200UL, &idx) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_history_find_or_create_day(&hist, 20191224UL, &idx) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_history_find_or_create_day(NULL, 20261224UL, &idx) == IRRIGATION_ERR_NULL_PTR);

    /* Insert 9 consecutive days -> oldest 2 must be evicted */
    for (d = 1UL; d <= 9UL; d++)
    {
        assert(irrigation_history_find_or_create_day(&hist, 20261210UL + d, &idx) == IRRIGATION_OK);
        hist.days[idx].water_sec_total = d * 60UL;
    }

    for (d = 0UL; d < (uint32_t)HISTORY_LOCAL_DAYS; d++)
    {
        assert(hist.days[d].date_ymd >= 20261213UL);
        assert(hist.days[d].date_ymd <= 20261219UL);
        count_found++;
    }
    assert(count_found == (uint8_t)HISTORY_LOCAL_DAYS);
}

static void test_history_watering_exact_seconds_and_wrap(void)
{
    irrigation_ctrl_t ctrl;
    irrigation_history_t hist;
    uint32_t now = 0xFFFFFF00UL;
    uint32_t i = 0UL;
    bool closed_ev = false;
    bool any_open = false;
    uint8_t idx = 0U;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_history_init(&hist) == IRRIGATION_OK);

    /* Open valve 0 and wrap millis() across 0xFFFFFFFF -> accumulate exactly 60s (no +20% rounding drift) */
    assert(irrigation_history_tick_watering(&hist, &ctrl, now, true, 20261224UL, &closed_ev, &any_open) == IRRIGATION_OK);
    assert(!any_open);
    assert(!closed_ev);

    assert(irrigation_set_valve(&ctrl, 0U, VALVE_OPEN, 5U, now) == IRRIGATION_OK);
    assert(irrigation_history_tick_watering(&hist, &ctrl, now, true, 20261224UL, &closed_ev, &any_open) == IRRIGATION_OK);
    assert(any_open);

    for (i = 0UL; i < 60UL; i++)
    {
        now += 1000UL;
        assert(irrigation_history_tick_watering(&hist, &ctrl, now, true, 20261224UL, &closed_ev, &any_open) == IRRIGATION_OK);
        assert(any_open);
    }

    /* Two sub-second 500ms ticks must sum to exactly 1 extra second */
    now += 500UL;
    assert(irrigation_history_tick_watering(&hist, &ctrl, now, true, 20261224UL, &closed_ev, &any_open) == IRRIGATION_OK);
    now += 500UL;
    assert(irrigation_history_tick_watering(&hist, &ctrl, now, true, 20261224UL, &closed_ev, &any_open) == IRRIGATION_OK);

    /* Close valve 0 -> closed_ev must fire */
    assert(irrigation_set_valve(&ctrl, 0U, VALVE_CLOSED, 0U, now) == IRRIGATION_OK);
    assert(irrigation_history_tick_watering(&hist, &ctrl, now, true, 20261224UL, &closed_ev, &any_open) == IRRIGATION_OK);
    assert(closed_ev);
    assert(!any_open);

    assert(irrigation_history_find_or_create_day(&hist, 20261224UL, &idx) == IRRIGATION_OK);
    assert(hist.days[idx].water_sec_zone[0] == 61UL);
    assert(hist.days[idx].water_sec_total == 61UL);
    assert(hist.days[idx].dirty_sync == 1U);

    /* Buffer seconds while NTP unsynced, then flush into synced day */
    assert(irrigation_set_valve(&ctrl, 1U, VALVE_OPEN, 5U, now) == IRRIGATION_OK);
    assert(irrigation_history_tick_watering(&hist, &ctrl, now, false, 0UL, &closed_ev, &any_open) == IRRIGATION_OK);
    now += 15000UL;
    assert(irrigation_history_tick_watering(&hist, &ctrl, now, false, 0UL, &closed_ev, &any_open) == IRRIGATION_OK);
    assert(hist.pending_water_sec[1] == 15UL);

    assert(irrigation_set_valve(&ctrl, 1U, VALVE_CLOSED, 0U, now) == IRRIGATION_OK);
    assert(irrigation_history_tick_watering(&hist, &ctrl, now, true, 20261224UL, &closed_ev, &any_open) == IRRIGATION_OK);
    assert(closed_ev);
    assert(hist.pending_water_sec[1] == 0UL);
    assert(hist.days[idx].water_sec_zone[1] == 15UL);
    assert(hist.days[idx].water_sec_total == 76UL);
}

static void test_history_hourly_soil_mean_and_invalid(void)
{
    irrigation_history_t hist;
    uint8_t soils_a[IRRIGATION_ZONE_COUNT] = { 40U, 50U, 60U, 0U, 0U, 0U };
    uint8_t soils_b[IRRIGATION_ZONE_COUNT] = { 46U, 55U, 60U, 0U, 0U, 0U };
    uint8_t soils_c[IRRIGATION_ZONE_COUNT] = { 50U, 52U, 70U, 0U, 0U, 0U };
    bool valid[IRRIGATION_ZONE_COUNT] = { true, true, false, false, false, false };
    bool persist = false;
    uint8_t idx = 0U;

    assert(irrigation_history_init(&hist) == IRRIGATION_OK);
    assert(irrigation_history_record_soil(&hist, 20261224UL, 24U, soils_a, valid, &persist) == IRRIGATION_ERR_INVALID_ARG);

    /* First sample at 08:00 writes immediately */
    assert(irrigation_history_record_soil(&hist, 20261224UL, 8U, soils_a, valid, &persist) == IRRIGATION_OK);
    assert(persist == true);
    assert(irrigation_history_find_or_create_day(&hist, 20261224UL, &idx) == IRRIGATION_OK);
    assert(hist.days[idx].soil_hourly[0][8] == 40);
    assert(hist.days[idx].soil_hourly[2][8] == (int8_t)HISTORY_SOIL_UNSET);

    /* Second sample in same hour does not trigger extra NVS write */
    assert(irrigation_history_record_soil(&hist, 20261224UL, 8U, soils_b, valid, &persist) == IRRIGATION_OK);
    assert(persist == false);

    /* Rolling into 09:00 flushes rounded mean for hour 08:00: Z0=(40+46)/2=43, Z1=(50+55+1)/2=53 */
    assert(irrigation_history_record_soil(&hist, 20261224UL, 9U, soils_c, valid, &persist) == IRRIGATION_OK);
    assert(persist == true);
    assert(hist.days[idx].soil_hourly[0][8] == 43);
    assert(hist.days[idx].soil_hourly[1][8] == 53);
    assert(hist.days[idx].soil_hourly[2][8] == (int8_t)HISTORY_SOIL_UNSET);
    assert(hist.days[idx].soil_hourly[0][9] == 50);
}

static void test_history_json_format_and_size(void)
{
    irrigation_history_t hist;
    char buf[MQTT_PAYLOAD_BUF_SIZE];
    char tiny[32];
    size_t len = 0U;
    uint8_t idx = 0U;

    assert(irrigation_history_init(&hist) == IRRIGATION_OK);
    assert(irrigation_history_find_or_create_day(&hist, 20261224UL, &idx) == IRRIGATION_OK);

    /* Worst-case all-null payload must fit comfortably below MQTT_PAYLOAD_BUF_SIZE (1536) */
    assert(irrigation_history_format_day_json(&hist.days[idx], buf, sizeof(buf), &len) == IRRIGATION_OK);
    assert(len > 100U);
    assert(len <= 850U);
    assert(len < (size_t)MQTT_PAYLOAD_BUF_SIZE);
    assert(strstr(buf, "\"d\":\"2026-12-24\"") != NULL);
    assert(strstr(buf, "null") != NULL);

    hist.days[idx].water_sec_zone[0] = 600UL;
    hist.days[idx].water_sec_total = 600UL;
    hist.days[idx].soil_hourly[0][6] = 58;
    assert(irrigation_history_format_day_json(&hist.days[idx], buf, sizeof(buf), &len) == IRRIGATION_OK);
    assert(strstr(buf, "\"w\":600,\"wz\":[600,0,0,0,0,0]") != NULL);
    assert(strstr(buf, "58") != NULL);

    assert(irrigation_history_format_day_json(&hist.days[idx], tiny, sizeof(tiny), &len) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_history_format_day_json(NULL, buf, sizeof(buf), &len) == IRRIGATION_ERR_NULL_PTR);
}

static void test_zone_remaining_sec_and_manual_phase(void)
{
    irrigation_ctrl_t ctrl;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    assert(irrigation_get_zone_remaining_sec(NULL, 0U, 0UL) == 0UL);
    assert(irrigation_get_zone_remaining_sec(&ctrl, IRRIGATION_ZONE_COUNT, 0UL) == 0UL);
    assert(irrigation_get_zone_phase_remaining_sec(&ctrl, 0U, 0UL) == 0UL);

    assert(irrigation_set_valve(&ctrl, 0U, VALVE_OPEN, 5U, 1000UL) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_WATER_FULL);
    assert(irrigation_get_zone_remaining_sec(&ctrl, 0U, 1000UL) == 300UL);
    assert(irrigation_get_zone_remaining_sec(&ctrl, 0U, 61000UL) == 240UL);
    assert(irrigation_get_zone_phase_remaining_sec(&ctrl, 0U, 61000UL) == 240UL);

    assert(irrigation_set_valve(&ctrl, 0U, VALVE_CLOSED, 0U, 62000UL) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_IDLE);
    assert(irrigation_get_zone_remaining_sec(&ctrl, 0U, 62000UL) == 0UL);
    assert(irrigation_get_zone_phase_remaining_sec(&ctrl, 0U, 62000UL) == 0UL);
}

static void test_manual_override_and_timer_phase_reset(void)
{
    irrigation_ctrl_t ctrl;
    uint8_t soils[IRRIGATION_ZONE_COUNT] = { 90U, 30U, 60U, 60U, 60U, 60U };
    uint8_t changed = 0U;
    uint8_t faults = 0U;
    uint8_t expired = 0U;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);

    /* Manual open while soil (90%) >= max_moisture (72%): must NOT auto-close on step */
    assert(irrigation_set_valve(&ctrl, 0U, VALVE_OPEN, 5U, 1000UL) == IRRIGATION_OK);
    assert(ctrl.zones[0].manual_override == true);
    assert(irrigation_step(&ctrl, soils, 2000UL, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_OPEN);
    assert(ctrl.zones[0].phase == PHASE_WATER_FULL);
    assert(changed == 0U);

    /* Manual expiry via irrigation_step goes straight to PHASE_IDLE (no CHECK_INFILTRATION) */
    assert(irrigation_step(&ctrl, soils, 1000UL + (5UL * MS_PER_MINUTE), &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].state == VALVE_CLOSED);
    assert(ctrl.zones[0].phase == PHASE_IDLE);
    assert(ctrl.zones[0].manual_override == false);
    assert(faults == 0U);

    /* Manual expiry via irrigation_update_timers resets phase to PHASE_IDLE */
    assert(irrigation_set_valve(&ctrl, 0U, VALVE_OPEN, 2U, 10000UL) == IRRIGATION_OK);
    assert(irrigation_update_timers(&ctrl, 10000UL + (2UL * MS_PER_MINUTE), &expired) == IRRIGATION_OK);
    assert(expired == 1U);
    assert(ctrl.zones[0].state == VALVE_CLOSED);
    assert(ctrl.zones[0].phase == PHASE_IDLE);
    assert(ctrl.zones[0].manual_override == false);

    /* Auto-mode zone must NOT be prematurely expired by irrigation_update_timers */
    assert(irrigation_request_zone_cycle(&ctrl, 1U, 20000UL, NULL) == IRRIGATION_OK);
    assert(irrigation_step(&ctrl, soils, 20000UL, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[1].state == VALVE_OPEN);
    assert(ctrl.zones[1].manual_override == false);
    assert(irrigation_update_timers(&ctrl, 20000UL + (60UL * MS_PER_MINUTE), &expired) == IRRIGATION_OK);
    assert(expired == 0U);
    assert(ctrl.zones[1].state == VALVE_OPEN);
}

static void test_weather_rule_flags(void)
{
    irrigation_ctrl_t ctrl;
    uint8_t soils[IRRIGATION_ZONE_COUNT] = { 30U, 60U, 60U, 60U, 60U, 60U };
    uint8_t changed = 0U;
    uint8_t faults = 0U;

    /* skip_rain = false -> must run FULL instead of PRIME even at 90% rain probability */
    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    ctrl.zones[0].auto_duration_min = 10U;
    ctrl.sys_cfg.skip_rain = false;
    assert(irrigation_update_weather(&ctrl, true, 90U, 26, 65U, 0UL) == IRRIGATION_OK);
    assert(irrigation_request_zone_cycle(&ctrl, 0U, 0UL, NULL) == IRRIGATION_OK);
    assert(irrigation_step(&ctrl, soils, 0UL, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].phase == PHASE_WATER_FULL);
    assert(ctrl.zones[0].duration_ms == 600UL * MS_PER_SECOND);

    /* hot_boost = false -> no +25% boost at 38C */
    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    ctrl.zones[0].auto_duration_min = 10U;
    ctrl.sys_cfg.hot_boost = false;
    assert(irrigation_update_weather(&ctrl, true, 10U, 38, 50U, 0UL) == IRRIGATION_OK);
    assert(irrigation_request_zone_cycle(&ctrl, 0U, 0UL, NULL) == IRRIGATION_OK);
    assert(irrigation_step(&ctrl, soils, 0UL, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].duration_ms == 600UL * MS_PER_SECOND);

    /* cool_reduce = true -> -30% at 20C and 85% humidity */
    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    ctrl.zones[0].auto_duration_min = 10U;
    ctrl.sys_cfg.cool_reduce = true;
    assert(irrigation_update_weather(&ctrl, true, 10U, 20, 85U, 0UL) == IRRIGATION_OK);
    assert(irrigation_request_zone_cycle(&ctrl, 0U, 0UL, NULL) == IRRIGATION_OK);
    assert(irrigation_step(&ctrl, soils, 0UL, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].duration_ms == 420UL * MS_PER_SECOND);

    /* cool_reduce = false -> keeps full 600s */
    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    ctrl.zones[0].auto_duration_min = 10U;
    ctrl.sys_cfg.cool_reduce = false;
    assert(irrigation_update_weather(&ctrl, true, 10U, 20, 85U, 0UL) == IRRIGATION_OK);
    assert(irrigation_request_zone_cycle(&ctrl, 0U, 0UL, NULL) == IRRIGATION_OK);
    assert(irrigation_step(&ctrl, soils, 0UL, &changed, &faults) == IRRIGATION_OK);
    assert(ctrl.zones[0].duration_ms == 600UL * MS_PER_SECOND);
}

int main(void)
{
    test_init_and_null_guards();
    test_soil_conversion_and_average();
    test_valve_control_and_timer_wraparound();
    test_auto_moisture_thresholds();
    test_v2_sequential_queue_and_normal_cycle();
    test_v2_priming_three_outcomes();
    test_v2_two_tier_fault_and_rain_detect();
    test_v2_midday_heat_guard();
    test_v2_emergency_stop_lockout_offline_and_conditional_resume();
    test_v2_sys_config_bounds();
    test_v2_soil_calibration();
    test_v2_smart_mode_and_sensorless_zone();
    test_history_ring_buffer_7_days();
    test_history_watering_exact_seconds_and_wrap();
    test_history_hourly_soil_mean_and_invalid();
    test_history_json_format_and_size();
    test_zone_remaining_sec_and_manual_phase();
    test_manual_override_and_timer_phase_reset();
    test_weather_rule_flags();

    (void)printf("ALL MISRA-C v2 IRRIGATION TESTS PASSED (%u zones).\n",
                 (unsigned int)IRRIGATION_ZONE_COUNT);
    return 0;
}
