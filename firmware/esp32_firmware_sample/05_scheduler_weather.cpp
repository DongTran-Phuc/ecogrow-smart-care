/* ==========================================================================
 * MODULE 05: ĐỒNG HỒ NTP, LỊCH TƯỚI & THỜI TIẾT HTTPS (05_scheduler_weather.cpp)
 * Nhiệm vụ: Cung cấp thời gian thực UTC+7 cho lịch sử và bộ lập lịch cục bộ,
 * đồng thời lấy dự báo thời tiết từ Open-Meteo (HTTPS có reset Watchdog).
 * ========================================================================== */

#include "05_scheduler_weather.h"
#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <esp_task_wdt.h>
#include <stdio.h>
#include <time.h>

/* Mốc thời gian kiểm tra lịch tưới gần nhất (nội bộ module) */
static uint32_t s_last_sched_check_ms = 0UL;

// Đọc ngày YYYYMMDD và giờ (0..23) từ đồng hồ hệ thống đã đồng bộ NTP (UTC+7).
bool get_current_local_ymd_hour(uint32_t * const ymd_out, uint8_t * const hour_out)
{
    struct tm timeinfo;

    if (!getLocalTime(&timeinfo, 10U))
    {
        return false;
    }

    int year = timeinfo.tm_year + 1900;
    if (year < 2020)
    {
        return false;
    }

    if (ymd_out != NULL)
    {
        *ymd_out = ((uint32_t)year * 10000UL) +
                   ((uint32_t)(timeinfo.tm_mon + 1) * 100UL) +
                   (uint32_t)timeinfo.tm_mday;
    }
    if (hour_out != NULL)
    {
        *hour_out = (uint8_t)timeinfo.tm_hour;
    }
    return true;
}

// Gọi HTTPS Open-Meteo định kỳ 30 phút (hoặc ngay khi s_last_weather_ms == 0).
void maybe_fetch_weather(uint32_t now_ms)
{
    char url[224];

    if (WiFi.status() != WL_CONNECTED)
    {
        return;
    }

    if ((s_last_weather_ms != 0UL) &&
        ((uint32_t)(now_ms - s_last_weather_ms) < WEATHER_FETCH_INTERVAL_MS))
    {
        return;
    }
    s_last_weather_ms = now_ms;

    (void)snprintf(url,
                   sizeof(url),
                   "https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f&current=temperature_2m,relative_humidity_2m&daily=precipitation_probability_max&timezone=Asia%%2FBangkok&forecast_days=1",
                   (double)s_weather_lat,
                   (double)s_weather_lon);

    WiFiClientSecure weather_tls;
    weather_tls.setInsecure();
    weather_tls.setTimeout(3U);

    HTTPClient http;
    http.setTimeout(3500U);
    (void)esp_task_wdt_reset();
    if (http.begin(weather_tls, url))
    {
        int code = http.GET();
        (void)esp_task_wdt_reset();
        if (code == 200)
        {
#if ARDUINOJSON_VERSION_MAJOR >= 7
            JsonDocument doc;
#else
            StaticJsonDocument<512> doc;
#endif
            if (deserializeJson(doc, http.getStream()) == DeserializationError::Ok)
            {
                int16_t temp_c = (int16_t)(doc["current"]["temperature_2m"] | 26);
                uint8_t air_hum = (uint8_t)(doc["current"]["relative_humidity_2m"] | 70);
                uint8_t rain_prob = (uint8_t)(doc["daily"]["precipitation_probability_max"][0] | 15);
                (void)irrigation_update_weather(&s_ctrl, true, rain_prob, temp_c, air_hum, now_ms);
            }
        }
        http.end();
        (void)esp_task_wdt_reset();
    }
}

// Kiểm tra lịch tưới cục bộ mỗi 15s (chạy ở chế độ AUTO và SCHEDULE, bỏ qua ở MANUAL).
void evaluate_local_schedules(uint32_t now_ms)
{
    struct tm timeinfo;
    uint8_t idx = 0U;

    if ((s_op_mode == OP_MODE_MANUAL) ||
        s_ctrl.emergency_stop_active ||
        ((uint32_t)(now_ms - s_last_sched_check_ms) < SCHEDULE_CHECK_INTERVAL_MS))
    {
        return;
    }
    s_last_sched_check_ms = now_ms;

    if (!getLocalTime(&timeinfo, 10U))
    {
        return;
    }

    (void)irrigation_set_time_hour(&s_ctrl, (uint8_t)timeinfo.tm_hour, true);

    for (idx = 0U; idx < s_schedule_count; idx++)
    {
        local_schedule_t * const sch = &s_schedules[idx];
        uint8_t wday_bit = (uint8_t)(1U << (uint8_t)timeinfo.tm_wday);

        if ((sch->enabled) &&
            ((sch->days_mask & wday_bit) != 0U) &&
            ((uint8_t)timeinfo.tm_hour == sch->hour) &&
            ((uint8_t)timeinfo.tm_min == sch->minute) &&
            (sch->last_triggered_yday != (int16_t)timeinfo.tm_yday))
        {
            bool accepted = false;
            sch->last_triggered_yday = (int16_t)timeinfo.tm_yday;
            if (sch->duration_min > 0U)
            {
                s_ctrl.zones[sch->zone_id].auto_duration_min = sch->duration_min;
            }
            (void)irrigation_request_zone_cycle(&s_ctrl, sch->zone_id, now_ms, &accepted);
        }
    }
}
