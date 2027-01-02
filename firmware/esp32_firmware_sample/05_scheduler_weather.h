/**
 * @file    05_scheduler_weather.h
 * @brief   MODULE 05: Đồng hồ NTP, lịch tưới cục bộ & thời tiết Open-Meteo.
 * @details Cho phép ESP32 tự lấy giờ UTC+7, chạy lịch tưới đã lưu trong NVS
 *          ngay cả khi mất kết nối tới Web, và định kỳ tải dự báo mưa/nhiệt độ/
 *          độ ẩm không khí từ Open-Meteo qua HTTPS để phục vụ tưới thông minh.
 */

#ifndef ECOGROW_SCHEDULER_WEATHER_H
#define ECOGROW_SCHEDULER_WEATHER_H

#include "ecogrow_state.h"

/** @brief Lấy ngày (YYYYMMDD) và giờ địa phương (0..23) sau khi đã đồng bộ NTP. */
bool get_current_local_ymd_hour(uint32_t * const ymd_out, uint8_t * const hour_out);

/** @brief Tải dự báo thời tiết Open-Meteo qua HTTPS (30 phút/lần hoặc khi đổi tọa độ). */
void maybe_fetch_weather(uint32_t now_ms);

/** @brief Đối chiếu giờ NTP với 12 lịch tưới cục bộ và xếp hàng tưới nếu đến giờ. */
void evaluate_local_schedules(uint32_t now_ms);

#endif /* ECOGROW_SCHEDULER_WEATHER_H */
