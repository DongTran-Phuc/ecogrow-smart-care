/**
 * @file    irrigation_ctrl.h
 * @brief   MISRA-C:2012 compliant core irrigation state machine (v2),
 *          sequential valve queue, priming/rain-headroom logic,
 *          two-tier fault detection, and soil moisture conversion API.
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-15
 * @copyright MIT License
 */

#ifndef IRRIGATION_CTRL_H
#define IRRIGATION_CTRL_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "irrigation_config.h"

#ifdef __cplusplus
extern "C" {
#endif

/** @brief Return status codes for irrigation control operations. */
typedef enum
{
    IRRIGATION_OK = 0,
    IRRIGATION_ERR_NULL_PTR = 1,
    IRRIGATION_ERR_INVALID_ZONE = 2,
    IRRIGATION_ERR_INVALID_ARG = 3
} irrigation_status_t;

/** @brief Logical state of a solenoid valve. */
typedef enum
{
    VALVE_CLOSED = 0,
    VALVE_OPEN = 1
} valve_state_t;

/** @brief v2 Smart Irrigation State Machine phases per zone. */
typedef enum
{
    PHASE_IDLE = 0,
    PHASE_QUEUED = 1,
    PHASE_WATER_FULL = 2,
    PHASE_WATER_PRIME = 3,
    PHASE_CHECK_INFILTRATION = 4,
    PHASE_WAIT_RAIN = 5,
    PHASE_WATER_REMAIN = 6,
    PHASE_FAULT_RETRY_WAIT = 7,
    PHASE_FAULT_LOCKED = 8
} zone_phase_t;

/** @brief Two-tier fault codes replacing physical flow sensors. */
typedef enum
{
    FAULT_NONE = 0,
    FAULT_SENSOR_ADC_LOW = 1,
    FAULT_SENSOR_ADC_HIGH = 2,
    FAULT_NO_MOISTURE_RISE_WARN = 3,
    FAULT_NO_MOISTURE_RISE_LOCKED = 4
} fault_code_t;

/** @brief System-wide v2 safety and priming configuration parameters. */
typedef struct
{
    uint32_t infiltration_delay_sec;
    uint32_t wait_rain_sec;
    uint32_t fault_retry_sec;
    uint32_t max_valve_on_sec;
    uint8_t  min_moisture_delta_pct;
    uint8_t  rain_prob_threshold_pct;
    uint8_t  emergency_dry_pct;
    bool     sequential_queue;
    bool     midday_guard;
    bool     skip_rain;
    bool     hot_boost;
    bool     cool_reduce;
} irrigation_sys_config_t;

/** @brief Cached weather forecast snapshot (updated online, preserved offline). */
typedef struct
{
    bool     valid;
    uint8_t  rain_prob_pct;
    int16_t  temp_c;
    uint8_t  air_hum_pct;
    uint32_t updated_ms;
} weather_snapshot_t;

/** @brief Runtime state of a single irrigation zone. */
typedef struct
{
    valve_state_t state;
    uint32_t      start_ms;
    uint32_t      duration_ms;
    uint8_t       soil_pct;
    uint8_t       min_moisture_pct;
    uint8_t       max_moisture_pct;
    uint16_t      auto_duration_min;
    bool          smart_mode;
    bool          has_sensor;
    uint16_t      soil_dry_raw;
    uint16_t      soil_wet_raw;

    /* v2 State Machine & Fault Monitoring fields */
    zone_phase_t  phase;
    fault_code_t  fault_code;
    uint8_t       fault_count;
    uint32_t      phase_start_ms;
    uint32_t      phase_duration_ms;
    uint32_t      planned_total_sec;
    uint32_t      remaining_sec;
    uint8_t       moisture_before_water;
    uint32_t      last_closed_ms;
    uint8_t       baseline_closed_moisture;
    bool          closed_baseline_valid;
    uint8_t       adc_fault_streak;
    bool          rain_detected;
    bool          pending_remain;
    bool          infiltration_from_prime;
    bool          manual_override;
} irrigation_zone_t;

/** @brief Top-level controller state holding all zones and v2 settings. */
typedef struct
{
    irrigation_zone_t       zones[IRRIGATION_ZONE_COUNT];
    irrigation_sys_config_t sys_cfg;
    weather_snapshot_t      weather;
    uint8_t                 active_queue_zone;
    uint8_t                 current_hour;
    bool                    time_synced;
    bool                    emergency_stop_active;
    uint32_t                emergency_stop_start_ms;
    uint32_t                emergency_stop_duration_ms;
} irrigation_ctrl_t;

/** @brief Fixed-size record storing one day of watering seconds and hourly soil moisture. */
typedef struct
{
    uint32_t date_ymd;
    uint32_t water_sec_total;
    uint32_t water_sec_zone[IRRIGATION_ZONE_COUNT];
    int8_t   soil_hourly[IRRIGATION_ZONE_COUNT][HISTORY_HOURS_PER_DAY];
    uint32_t hour_sampled_mask;
    uint8_t  dirty_sync;
} history_day_record_t;

/** @brief 7-day NVS ring buffer and runtime accumulators for telemetry history. */
typedef struct
{
    uint32_t             magic;
    history_day_record_t days[HISTORY_LOCAL_DAYS];
    uint32_t             active_date_ymd;
    uint8_t              active_hour;
    bool                 active_hour_valid;
    uint32_t             hour_soil_sum[IRRIGATION_ZONE_COUNT];
    uint16_t             hour_soil_cnt[IRRIGATION_ZONE_COUNT];
    uint32_t             last_water_tick_ms;
    bool                 water_tick_init;
    uint8_t              prev_open_mask;
    uint32_t             water_ms_rem[IRRIGATION_ZONE_COUNT];
    uint32_t             pending_water_sec[IRRIGATION_ZONE_COUNT];
} irrigation_history_t;

/**
 * @brief  Initialize all irrigation zones and v2 system defaults safely.
 * @param  ctrl Pointer to controller instance.
 * @return IRRIGATION_OK on success, or IRRIGATION_ERR_NULL_PTR.
 */
irrigation_status_t irrigation_ctrl_init(irrigation_ctrl_t * const ctrl);

/**
 * @brief  Convert raw 12-bit ADC reading into bounded soil moisture percent.
 * @param  raw_adc Raw ADC reading (0..4095).
 * @return Clamped soil moisture percentage (0..100).
 */
uint8_t irrigation_soil_raw_to_pct(uint16_t raw_adc);

/**
 * @brief  Convert raw 12-bit ADC reading using explicit dry/wet calibration points.
 *         Falls back to SOIL_DRY_RAW / SOIL_WET_RAW if dry_raw <= wet_raw.
 * @param  raw_adc Raw ADC reading (0..4095).
 * @param  dry_raw Raw ADC value for 0% (dry air).
 * @param  wet_raw Raw ADC value for 100% (immersed in water up to white line).
 * @return Clamped soil moisture percentage (0..100).
 */
uint8_t irrigation_soil_raw_to_pct_cal(uint16_t raw_adc,
                                       uint16_t dry_raw,
                                       uint16_t wet_raw);

/**
 * @brief  Compute integer average soil moisture from a fixed sample array
 *         using default calibration points (SOIL_DRY_RAW / SOIL_WET_RAW).
 * @param  samples Pointer to array of raw ADC readings.
 * @param  count   Number of samples in the array (must be > 0).
 * @param  out_pct Output pointer receiving percentage (0..100).
 * @return IRRIGATION_OK on success, or error code if arguments are invalid.
 */
irrigation_status_t irrigation_soil_average_pct(const uint16_t * const samples,
                                                uint8_t count,
                                                uint8_t * const out_pct);

/**
 * @brief  Compute integer average soil moisture using a zone's calibration points.
 * @param  ctrl    Pointer to controller instance.
 * @param  zone_id Zero-based zone index (0 .. IRRIGATION_ZONE_COUNT - 1).
 * @param  samples Pointer to array of raw ADC readings.
 * @param  count   Number of samples in the array (must be > 0).
 * @param  out_pct Output pointer receiving percentage (0..100).
 * @return IRRIGATION_OK on success, or error code if arguments are invalid.
 */
irrigation_status_t irrigation_soil_average_pct_zone(const irrigation_ctrl_t * const ctrl,
                                                     uint8_t zone_id,
                                                     const uint16_t * const samples,
                                                     uint8_t count,
                                                     uint8_t * const out_pct);

/**
 * @brief  Set per-zone 2-point soil moisture sensor calibration bounds.
 *         Requires both values inside [SOIL_ADC_FAULT_LOW .. SOIL_ADC_FAULT_HIGH]
 *         and dry_raw >= wet_raw + SOIL_CAL_MIN_SPAN_RAW.
 * @param  ctrl    Pointer to controller instance.
 * @param  zone_id Zero-based zone index (0 .. IRRIGATION_ZONE_COUNT - 1).
 * @param  dry_raw Raw ADC reading in dry air (0% moisture).
 * @param  wet_raw Raw ADC reading in water (100% moisture).
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_set_zone_soil_calibration(irrigation_ctrl_t * const ctrl,
                                                         uint8_t zone_id,
                                                         uint16_t dry_raw,
                                                         uint16_t wet_raw);

/**
 * @brief  Reset a zone's soil sensor calibration to defaults (3200 / 1200).
 * @param  ctrl    Pointer to controller instance.
 * @param  zone_id Zero-based zone index (0 .. IRRIGATION_ZONE_COUNT - 1).
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_reset_zone_soil_calibration(irrigation_ctrl_t * const ctrl,
                                                           uint8_t zone_id);

/**
 * @brief  Configure per-zone operating mode and sensor presence.
 *         When has_sensor is false, smart_mode is forced to false and sensor
 *         tracking flags (rain_detected, closed_baseline_valid, adc_fault_streak)
 *         are cleared safely.
 * @param  ctrl       Pointer to controller instance.
 * @param  zone_id    Zero-based zone index (0 .. IRRIGATION_ZONE_COUNT - 1).
 * @param  smart_mode True for Smart Auto, false for Scheduled/Fixed mode.
 * @param  has_sensor True if a capacitive soil moisture sensor is attached.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_set_zone_mode(irrigation_ctrl_t * const ctrl,
                                             uint8_t zone_id,
                                             bool smart_mode,
                                             bool has_sensor);

/**
 * @brief  Open or close a specific solenoid valve with optional auto-shutoff.
 * @param  ctrl         Pointer to controller instance.
 * @param  zone_id      Zero-based zone index (0 .. IRRIGATION_ZONE_COUNT - 1).
 * @param  target_state Desired state (VALVE_OPEN or VALVE_CLOSED).
 * @param  duration_min Auto-shutoff duration in minutes (0 = manual hold).
 * @param  now_ms       Current monotonic timestamp in milliseconds.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_set_valve(irrigation_ctrl_t * const ctrl,
                                         uint8_t zone_id,
                                         valve_state_t target_state,
                                         uint16_t duration_min,
                                         uint32_t now_ms);

/**
 * @brief  Update all active zone timers and close expired valves safely
 *         across uint32_t millisecond wraparound.
 * @param  ctrl        Pointer to controller instance.
 * @param  now_ms      Current monotonic timestamp in milliseconds.
 * @param  expired_out Optional bitmask indicating zones closed in this tick.
 * @return IRRIGATION_OK on success, or IRRIGATION_ERR_NULL_PTR.
 */
irrigation_status_t irrigation_update_timers(irrigation_ctrl_t * const ctrl,
                                             uint32_t now_ms,
                                             uint8_t * const expired_out);

/**
 * @brief  Query whether a zone valve is currently open.
 * @param  ctrl    Pointer to controller instance.
 * @param  zone_id Zero-based zone index.
 * @param  is_open Output pointer set to true if VALVE_OPEN, false otherwise.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_is_valve_open(const irrigation_ctrl_t * const ctrl,
                                             uint8_t zone_id,
                                             bool * const is_open);

/**
 * @brief  Configure per-zone soil moisture thresholds and auto watering duration.
 * @param  ctrl              Pointer to controller instance.
 * @param  zone_id           Zero-based zone index (0 .. IRRIGATION_ZONE_COUNT - 1).
 * @param  min_pct           Lower moisture threshold (%) to trigger watering.
 * @param  max_pct           Upper moisture threshold (%) to stop watering.
 * @param  auto_duration_min Watering duration in minutes when triggered automatically.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_set_zone_thresholds(irrigation_ctrl_t * const ctrl,
                                                   uint8_t zone_id,
                                                   uint8_t min_pct,
                                                   uint8_t max_pct,
                                                   uint16_t auto_duration_min);

/**
 * @brief  Apply validated v2 system safety and priming configuration.
 * @param  ctrl Pointer to controller instance.
 * @param  cfg  Pointer to configuration struct.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_set_sys_config(irrigation_ctrl_t * const ctrl,
                                              const irrigation_sys_config_t * const cfg);

/**
 * @brief  Update cached weather snapshot used for priming and hot-day boost.
 * @param  ctrl          Pointer to controller instance.
 * @param  valid         True if weather data is valid/fresh.
 * @param  rain_prob_pct Forecast precipitation probability (0..100).
 * @param  temp_c        Ambient air temperature in Celsius.
 * @param  air_hum_pct   Relative air humidity (0..100).
 * @param  now_ms        Current monotonic timestamp in milliseconds.
 * @return IRRIGATION_OK on success, or IRRIGATION_ERR_NULL_PTR.
 */
irrigation_status_t irrigation_update_weather(irrigation_ctrl_t * const ctrl,
                                              bool valid,
                                              uint8_t rain_prob_pct,
                                              int16_t temp_c,
                                              uint8_t air_hum_pct,
                                              uint32_t now_ms);

/**
 * @brief  Tier-1 hardware health check on raw 12-bit ADC sample.
 *         Detects shorted (< SOIL_ADC_FAULT_LOW) or disconnected (> SOIL_ADC_FAULT_HIGH)
 *         wiring after ADC_FAULT_CONSECUTIVE_LIMIT consecutive invalid reads.
 * @param  ctrl                Pointer to controller instance.
 * @param  zone_id             Zero-based zone index.
 * @param  raw_adc             Raw ADC reading (0..4095).
 * @param  fault_triggered_out Optional flag set true if sensor fault locked.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_check_adc_health(irrigation_ctrl_t * const ctrl,
                                                uint8_t zone_id,
                                                uint16_t raw_adc,
                                                bool * const fault_triggered_out);

/**
 * @brief  Request a watering cycle for a zone (schedule or emergency trigger).
 *         Enqueues the zone if not locked, not already wet, and not raining.
 * @param  ctrl         Pointer to controller instance.
 * @param  zone_id      Zero-based zone index.
 * @param  now_ms       Current monotonic timestamp in milliseconds.
 * @param  accepted_out Optional flag set true if cycle was queued.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_request_zone_cycle(irrigation_ctrl_t * const ctrl,
                                                  uint8_t zone_id,
                                                  uint32_t now_ms,
                                                  bool * const accepted_out);

/**
 * @brief  Execute one v2 State Machine tick across all zones:
 *         sequential queue arbitration, 1/3 priming & 60m rain headroom,
 *         software rain detection, infiltration delta check, and 2-tier fault lock.
 * @param  ctrl                   Pointer to controller instance.
 * @param  soil_pcts              Array of IRRIGATION_ZONE_COUNT soil readings (0..100).
 * @param  now_ms                 Current monotonic timestamp in milliseconds.
 * @param  valve_changed_mask_out Optional bitmask of zones whose valve GPIO changed.
 * @param  fault_event_mask_out   Optional bitmask of zones that raised a fault event.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_step(irrigation_ctrl_t * const ctrl,
                                    const uint8_t * const soil_pcts,
                                    uint32_t now_ms,
                                    uint8_t * const valve_changed_mask_out,
                                    uint8_t * const fault_event_mask_out);

/**
 * @brief  Acknowledge and clear fault locks for one zone or all zones.
 * @param  ctrl      Pointer to controller instance.
 * @param  zone_id   Zero-based zone index (ignored if reset_all is true).
 * @param  reset_all True to clear faults across all zones.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_reset_fault(irrigation_ctrl_t * const ctrl,
                                           uint8_t zone_id,
                                           bool reset_all);

/**
 * @brief  Update local wall-clock hour (0..23) and NTP synchronization state.
 * @param  ctrl   Pointer to controller instance.
 * @param  hour   Current local hour (0..23).
 * @param  synced True if NTP/RTC time is valid.
 * @return IRRIGATION_OK on success, or error code on invalid arguments.
 */
irrigation_status_t irrigation_set_time_hour(irrigation_ctrl_t * const ctrl,
                                             uint8_t hour,
                                             bool synced);

/**
 * @brief  Check if midday heat guard is currently blocking watering
 *         (11:00..14:59 when ambient temperature > 33C).
 * @param  ctrl Pointer to controller instance.
 * @return True if watering should be deferred to protect foliage.
 */
bool irrigation_is_midday_blocked(const irrigation_ctrl_t * const ctrl);

/**
 * @brief  Activate highest-priority Emergency Stop lockout across all zones.
 *         Closes all open valves immediately, pauses active watering timers in
 *         PHASE_QUEUED for conditional resume, preserves queued & fault-locked
 *         zones, and runs an offline-safe monotonic countdown.
 * @param  ctrl                   Pointer to controller instance.
 * @param  pause_sec              Lockout duration in seconds (0 = default 15 min).
 * @param  now_ms                 Current monotonic timestamp in milliseconds.
 * @param  valve_changed_mask_out Optional bitmask of zones closed immediately.
 * @return IRRIGATION_OK on success, or IRRIGATION_ERR_NULL_PTR.
 */
irrigation_status_t irrigation_emergency_stop_all(irrigation_ctrl_t * const ctrl,
                                                  uint32_t pause_sec,
                                                  uint32_t now_ms,
                                                  uint8_t * const valve_changed_mask_out);

/**
 * @brief  Clear Emergency Stop lockout early so queued/paused zones can be
 *         re-evaluated and resumed on the next controller step.
 * @param  ctrl Pointer to controller instance.
 * @return IRRIGATION_OK on success, or IRRIGATION_ERR_NULL_PTR.
 */
irrigation_status_t irrigation_clear_emergency_stop(irrigation_ctrl_t * const ctrl);

/**
 * @brief  Advance offline Emergency Stop countdown and auto-expire safely
 *         across uint32_t millisecond wraparound.
 * @param  ctrl        Pointer to controller instance.
 * @param  now_ms      Current monotonic timestamp in milliseconds.
 * @param  expired_out Optional flag set true when lockout expires on this call.
 * @return IRRIGATION_OK on success, or IRRIGATION_ERR_NULL_PTR.
 */
irrigation_status_t irrigation_update_emergency_stop(irrigation_ctrl_t * const ctrl,
                                                     uint32_t now_ms,
                                                     bool * const expired_out);

/**
 * @brief  Get remaining Emergency Stop lockout time in seconds (ceiling).
 * @param  ctrl   Pointer to controller instance.
 * @param  now_ms Current monotonic timestamp in milliseconds.
 * @return Remaining seconds while active, or 0 when inactive/expired.
 */
uint32_t irrigation_get_emergency_remaining_sec(const irrigation_ctrl_t * const ctrl,
                                                uint32_t now_ms);

/**
 * @brief  Get remaining open-valve watering time in seconds (ceiling).
 * @param  ctrl    Pointer to controller instance.
 * @param  zone_id Zero-based zone index.
 * @param  now_ms  Current monotonic timestamp in milliseconds.
 * @return Remaining seconds while VALVE_OPEN with active timer, or 0 otherwise.
 */
uint32_t irrigation_get_zone_remaining_sec(const irrigation_ctrl_t * const ctrl,
                                           uint8_t zone_id,
                                           uint32_t now_ms);

/**
 * @brief  Get remaining time of the active zone phase in seconds (ceiling).
 *         Returns valve remaining time while VALVE_OPEN, or countdown for
 *         CHECK_INFILTRATION / WAIT_RAIN / FAULT_RETRY_WAIT phases.
 * @param  ctrl    Pointer to controller instance.
 * @param  zone_id Zero-based zone index.
 * @param  now_ms  Current monotonic timestamp in milliseconds.
 * @return Remaining phase seconds, or 0 otherwise.
 */
uint32_t irrigation_get_zone_phase_remaining_sec(const irrigation_ctrl_t * const ctrl,
                                                 uint8_t zone_id,
                                                 uint32_t now_ms);

/* -------------------------------------------------------------------------- */
/* Telemetry History API (Exact Watering Seconds + Hourly Soil Moisture)      */
/* -------------------------------------------------------------------------- */

/**
 * @brief  Initialize 7-day local history ring buffer and runtime accumulators.
 * @param  hist Pointer to history instance.
 * @return IRRIGATION_OK on success, or IRRIGATION_ERR_NULL_PTR.
 */
irrigation_status_t irrigation_history_init(irrigation_history_t * const hist);

/**
 * @brief  Locate an existing day slot or allocate/evict the oldest slot for date_ymd.
 * @param  hist     Pointer to history instance.
 * @param  date_ymd Calendar date formatted as YYYYMMDD (year >= 2020).
 * @param  out_idx  Output pointer receiving zero-based slot index (0..HISTORY_LOCAL_DAYS-1).
 * @return IRRIGATION_OK on success, or error code if arguments are invalid.
 */
irrigation_status_t irrigation_history_find_or_create_day(irrigation_history_t * const hist,
                                                          uint32_t date_ymd,
                                                          uint8_t * const out_idx);

/**
 * @brief  Accumulate exact open-valve seconds across millis() wraparound.
 *         Sub-second remainders are preserved to eliminate rounding drift.
 *         If NTP is not yet synced, seconds are buffered and flushed later.
 * @param  hist             Pointer to history instance.
 * @param  ctrl             Pointer to irrigation controller instance.
 * @param  now_ms           Current monotonic timestamp in milliseconds.
 * @param  time_synced      True when local date_ymd from NTP/RTC is valid.
 * @param  date_ymd         Current local calendar date (YYYYMMDD).
 * @param  closed_event_out Optional flag set true when a valve closes or pending time flushes.
 * @param  any_open_out     Optional flag set true when at least one valve is currently open.
 * @return IRRIGATION_OK on success, or IRRIGATION_ERR_NULL_PTR.
 */
irrigation_status_t irrigation_history_tick_watering(irrigation_history_t * const hist,
                                                     const irrigation_ctrl_t * const ctrl,
                                                     uint32_t now_ms,
                                                     bool time_synced,
                                                     uint32_t date_ymd,
                                                     bool * const closed_event_out,
                                                     bool * const any_open_out);

/**
 * @brief  Record a soil moisture sample into the hourly accumulator and update
 *         the corresponding hour slot (flushing rounded mean on hour rollover).
 * @param  hist               Pointer to history instance.
 * @param  date_ymd           Current local calendar date (YYYYMMDD).
 * @param  hour               Current local hour (0..23).
 * @param  soils              Array of IRRIGATION_ZONE_COUNT soil moisture percentages.
 * @param  valid_mask         Array indicating which zones have valid sensor readings.
 * @param  should_persist_out Optional flag set true when NVS persistence is recommended.
 * @return IRRIGATION_OK on success, or error code on invalid arguments.
 */
irrigation_status_t irrigation_history_record_soil(irrigation_history_t * const hist,
                                                   uint32_t date_ymd,
                                                   uint8_t hour,
                                                   const uint8_t * const soils,
                                                   const bool * const valid_mask,
                                                   bool * const should_persist_out);

/**
 * @brief  Format one daily history record as compact MQTT JSON without heap allocation.
 *         Schema: {"d":"YYYY-MM-DD","w":sec,"wz":[...],"m":[[...],...]}
 * @param  day      Pointer to daily history record.
 * @param  buf      Destination character buffer.
 * @param  buf_size Total destination buffer size in bytes.
 * @param  out_len  Optional output receiving formatted string length (excluding NUL).
 * @return IRRIGATION_OK on success, or error code if buffer is invalid/too small.
 */
irrigation_status_t irrigation_history_format_day_json(const history_day_record_t * const day,
                                                       char * const buf,
                                                       size_t buf_size,
                                                       size_t * const out_len);

#ifdef __cplusplus
}
#endif

#endif /* IRRIGATION_CTRL_H */
