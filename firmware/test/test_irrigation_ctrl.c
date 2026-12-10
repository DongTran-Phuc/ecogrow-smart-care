/**
 * @file    test_irrigation_ctrl.c
 * @brief   Host-side unit tests for MISRA-C irrigation control logic.
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-08
 * @copyright MIT License
 */

#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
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

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);
    for (uint8_t i = 0U; i < IRRIGATION_ZONE_COUNT; i++)
    {
        assert(irrigation_is_valve_open(&ctrl, i, &open) == IRRIGATION_OK);
        assert(open == false);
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

    /* Invalid zone rejected */
    assert(irrigation_set_valve(&ctrl, 3U, VALVE_OPEN, 5U, 100UL) == IRRIGATION_ERR_INVALID_ZONE);

    /* Open Zone 0 near uint32_t wraparound for 1 minute */
    assert(irrigation_set_valve(&ctrl, 0U, VALVE_OPEN, 1U, start_near_max) == IRRIGATION_OK);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == true);

    /* Before 1 minute elapses, valve stays open */
    assert(irrigation_update_timers(&ctrl, start_near_max + 30000UL, &expired) == IRRIGATION_OK);
    assert(expired == 0U);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == true);

    /* Across wraparound after 1 minute, valve closes cleanly */
    assert(irrigation_update_timers(&ctrl, one_min_later, &expired) == IRRIGATION_OK);
    assert(expired == 1U);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == false);

    /* Duration clamped to MAX_WATERING_DURATION_MIN */
    assert(irrigation_set_valve(&ctrl, 1U, VALVE_OPEN, 500U, 0UL) == IRRIGATION_OK);
    assert(ctrl.zones[1].duration_ms == ((uint32_t)MAX_WATERING_DURATION_MIN * MS_PER_MINUTE));
}

static void test_auto_moisture_hysteresis_and_thresholds(void)
{
    irrigation_ctrl_t ctrl;
    bool open = false;
    bool changed = false;

    assert(irrigation_ctrl_init(&ctrl) == IRRIGATION_OK);

    /* Default thresholds after init */
    for (uint8_t i = 0U; i < IRRIGATION_ZONE_COUNT; i++)
    {
        assert(ctrl.zones[i].min_moisture_pct == (uint8_t)DEFAULT_MIN_MOISTURE_PCT);
        assert(ctrl.zones[i].max_moisture_pct == (uint8_t)DEFAULT_MAX_MOISTURE_PCT);
        assert(ctrl.zones[i].auto_duration_min == (uint16_t)DEFAULT_WATERING_MIN);
    }

    /* Invalid guards for threshold configuration */
    assert(irrigation_set_zone_thresholds(NULL, 0U, 30U, 60U, 5U) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_set_zone_thresholds(&ctrl, 3U, 30U, 60U, 5U) == IRRIGATION_ERR_INVALID_ZONE);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 60U, 60U, 5U) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 56U, 60U, 5U) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 50U, 105U, 5U) == IRRIGATION_ERR_INVALID_ARG);
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 30U, 60U, 0U) == IRRIGATION_ERR_INVALID_ARG);

    /* Invalid guards for auto evaluation */
    assert(irrigation_evaluate_auto_zone(NULL, 0U, 30U, 0UL, &changed) == IRRIGATION_ERR_NULL_PTR);
    assert(irrigation_evaluate_auto_zone(&ctrl, 3U, 30U, 0UL, &changed) == IRRIGATION_ERR_INVALID_ZONE);

    /* Configure Zone 0 as Succulent (18%..48%, 4 min) and Zone 1 as Leafy Veg (55%..82%, 8 min) */
    assert(irrigation_set_zone_thresholds(&ctrl, 0U, 18U, 48U, 4U) == IRRIGATION_OK);
    assert(irrigation_set_zone_thresholds(&ctrl, 1U, 55U, 82U, 8U) == IRRIGATION_OK);
    assert(ctrl.zones[0].min_moisture_pct == 18U);
    assert(ctrl.zones[0].max_moisture_pct == 48U);
    assert(ctrl.zones[0].auto_duration_min == 4U);

    /* Soil at 30% for Succulent is still inside deadband (18..48) -> stays CLOSED */
    assert(irrigation_evaluate_auto_zone(&ctrl, 0U, 30U, 1000UL, &changed) == IRRIGATION_OK);
    assert(changed == false);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == false);

    /* Soil drops to 15% (< 18%) -> opens automatically for 4 min */
    assert(irrigation_evaluate_auto_zone(&ctrl, 0U, 15U, 2000UL, &changed) == IRRIGATION_OK);
    assert(changed == true);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == true);
    assert(ctrl.zones[0].duration_ms == (4UL * MS_PER_MINUTE));

    /* Soil rises to 35% (between 18 and 48) -> stays OPEN (hysteresis deadband) */
    assert(irrigation_evaluate_auto_zone(&ctrl, 0U, 35U, 3000UL, &changed) == IRRIGATION_OK);
    assert(changed == false);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == true);

    /* Soil reaches 48% (>= max_moisture_pct) -> closes automatically */
    assert(irrigation_evaluate_auto_zone(&ctrl, 0U, 48U, 4000UL, &changed) == IRRIGATION_OK);
    assert(changed == true);
    assert(irrigation_is_valve_open(&ctrl, 0U, &open) == IRRIGATION_OK);
    assert(open == false);

    /* Leafy Veg at 50% (< 55%) -> opens automatically for 8 min */
    assert(irrigation_evaluate_auto_zone(&ctrl, 1U, 50U, 5000UL, &changed) == IRRIGATION_OK);
    assert(changed == true);
    assert(ctrl.zones[1].duration_ms == (8UL * MS_PER_MINUTE));
}

int main(void)
{
    test_init_and_null_guards();
    test_soil_conversion_and_average();
    test_valve_control_and_timer_wraparound();
    test_auto_moisture_hysteresis_and_thresholds();

    (void)printf("ALL MISRA-C IRRIGATION TESTS PASSED (%u zones).\n",
                 (unsigned int)IRRIGATION_ZONE_COUNT);
    return 0;
}
