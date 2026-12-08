/**
 * @file    irrigation_ctrl.c
 * @brief   MISRA-C:2012 compliant implementation of core irrigation control.
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-08
 * @copyright MIT License
 */

#include "irrigation_ctrl.h"
#include <stddef.h>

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
        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            ctrl->zones[idx].state = VALVE_CLOSED;
            ctrl->zones[idx].start_ms = 0UL;
            ctrl->zones[idx].duration_ms = 0UL;
            ctrl->zones[idx].soil_pct = 0U;
        }
    }

    return status;
}

uint8_t irrigation_soil_raw_to_pct(uint16_t raw_adc)
{
    uint32_t span = 0UL;
    uint32_t delta = 0UL;
    uint32_t pct32 = 0UL;
    uint8_t result = (uint8_t)SOIL_PCT_MIN;

    if (raw_adc >= (uint16_t)SOIL_DRY_RAW)
    {
        result = (uint8_t)SOIL_PCT_MIN;
    }
    else if (raw_adc <= (uint16_t)SOIL_WET_RAW)
    {
        result = (uint8_t)SOIL_PCT_MAX;
    }
    else
    {
        span = (uint32_t)SOIL_DRY_RAW - (uint32_t)SOIL_WET_RAW;
        delta = (uint32_t)SOIL_DRY_RAW - (uint32_t)raw_adc;
        pct32 = (delta * (uint32_t)SOIL_PCT_MAX) / span;
        result = (uint8_t)pct32;
    }

    return result;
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
        }
        else
        {
            ctrl->zones[zone_id].state = VALVE_CLOSED;
            ctrl->zones[zone_id].start_ms = 0UL;
            ctrl->zones[zone_id].duration_ms = 0UL;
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
                (ctrl->zones[idx].duration_ms > 0UL))
            {
                elapsed_ms = now_ms - ctrl->zones[idx].start_ms;
                if (elapsed_ms >= ctrl->zones[idx].duration_ms)
                {
                    ctrl->zones[idx].state = VALVE_CLOSED;
                    ctrl->zones[idx].start_ms = 0UL;
                    ctrl->zones[idx].duration_ms = 0UL;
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
