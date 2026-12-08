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

int main(void)
{
    test_init_and_null_guards();
    test_soil_conversion_and_average();
    test_valve_control_and_timer_wraparound();

    (void)printf("ALL MISRA-C IRRIGATION TESTS PASSED (%u zones).\n",
                 (unsigned int)IRRIGATION_ZONE_COUNT);
    return 0;
}
