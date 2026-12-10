/**
 * @file    irrigation_ctrl.h
 * @brief   MISRA-C:2012 compliant core irrigation state machine, valve timer
 *          manager, and soil moisture conversion API.
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-08
 * @copyright MIT License
 */

#ifndef IRRIGATION_CTRL_H
#define IRRIGATION_CTRL_H

#include <stdbool.h>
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
} irrigation_zone_t;

/** @brief Top-level controller state holding all zones. */
typedef struct
{
    irrigation_zone_t zones[IRRIGATION_ZONE_COUNT];
} irrigation_ctrl_t;

/**
 * @brief  Initialize all irrigation zones to a safe closed state.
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
 * @brief  Compute integer average soil moisture from a fixed sample array.
 * @param  samples Pointer to array of raw ADC readings.
 * @param  count   Number of samples in the array (must be > 0).
 * @param  out_pct Output pointer receiving percentage (0..100).
 * @return IRRIGATION_OK on success, or error code if arguments are invalid.
 */
irrigation_status_t irrigation_soil_average_pct(const uint16_t * const samples,
                                                uint8_t count,
                                                uint8_t * const out_pct);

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
 * @brief  Configure per-zone soil moisture thresholds and auto watering duration
 *         (matched to the selected plant/grass profile).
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
 * @brief  Evaluate hysteresis-based auto irrigation for a zone from live soil moisture.
 * @param  ctrl              Pointer to controller instance.
 * @param  zone_id           Zero-based zone index (0 .. IRRIGATION_ZONE_COUNT - 1).
 * @param  current_soil_pct  Latest measured soil moisture percentage (0..100).
 * @param  now_ms            Current monotonic timestamp in milliseconds.
 * @param  state_changed_out Optional output flag set to true if valve toggled.
 * @return IRRIGATION_OK on success, or error code on invalid parameters.
 */
irrigation_status_t irrigation_evaluate_auto_zone(irrigation_ctrl_t * const ctrl,
                                                uint8_t zone_id,
                                                uint8_t current_soil_pct,
                                                uint32_t now_ms,
                                                bool * const state_changed_out);

#ifdef __cplusplus
}
#endif

#endif /* IRRIGATION_CTRL_H */
