/**
 * @file    ecogrow_state.h
 * @brief   MODULE 00: Kiểu dữ liệu, hằng số & biến trạng thái dùng chung
 *          cho toàn bộ firmware ESP32 EcoGrow Smart Care (v3.5.3).
 * @details Tập trung khai báo các hằng số thời gian/MQTT, struct lịch tưới,
 *          hàng đợi cảnh báo offline, enum chế độ vận hành và các biến
 *          `extern` được định nghĩa DUY NHẤT một lần trong `esp32_firmware_sample.ino`.
 */

#ifndef ECOGROW_STATE_H
#define ECOGROW_STATE_H

#include <Arduino.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#if __has_include("irrigation_config.h")
#include "irrigation_config.h"
#include "irrigation_ctrl.h"
#else
#include "../include/irrigation_config.h"
#include "../include/irrigation_ctrl.h"
#endif

/* -------------------------------------------------------------------------- */
/* Hằng số MQTT & Chu kỳ định thời                                            */
/* -------------------------------------------------------------------------- */

/** @brief Tiền tố topic MQTT mặc định giao tiếp với Web Dashboard. */
static const char TOPIC_PREFIX[] = "ecogrow/esp32";

/** @brief Số lịch tưới cục bộ tối đa lưu trong NVS. */
#define MAX_LOCAL_SCHEDULES        (12U)

/** @brief Chu kỳ thử kết nối lại Wi-Fi khi mất mạng (ms). */
#define WIFI_RETRY_INTERVAL_MS     (15000UL)

/** @brief Chu kỳ thử kết nối lại MQTT Broker (ms). */
#define MQTT_RETRY_INTERVAL_MS     (10000UL)

/** @brief Chu kỳ tự tải dự báo thời tiết Open-Meteo (30 phút). */
#define WEATHER_FETCH_INTERVAL_MS  (1800000UL)

/** @brief Chu kỳ kiểm tra lịch tưới nội bộ theo giờ NTP (ms). */
#define SCHEDULE_CHECK_INTERVAL_MS (15000UL)

/** @brief Độ lệch múi giờ Việt Nam (UTC+7 = 25200 giây). */
#define NTP_GMT_OFFSET_SEC         (25200L)

/* -------------------------------------------------------------------------- */
/* Kiểu dữ liệu dùng chung giữa các module                                    */
/* -------------------------------------------------------------------------- */

/** @brief Một mục lịch tưới cục bộ chạy độc lập không cần Internet. */
typedef struct
{
    bool     enabled;             /**< true nếu lịch đang bật. */
    uint8_t  zone_id;             /**< Chỉ số vùng tưới (0 .. IRRIGATION_ZONE_COUNT - 1). */
    uint8_t  hour;                /**< Giờ kích hoạt (0..23). */
    uint8_t  minute;              /**< Phút kích hoạt (0..59). */
    uint8_t  days_mask;           /**< Bitmask ngày trong tuần (bit 0=CN .. bit 6=T7). */
    uint16_t duration_min;        /**< Thời lượng tưới (phút). */
    int16_t  last_triggered_yday; /**< Ngày trong năm đã chạy gần nhất (tránh chạy lặp). */
} local_schedule_t;

/** @brief Một bản ghi cảnh báo lưu trong ring-buffer khi ESP32 mất mạng. */
typedef struct
{
    char     level[12];  /**< Mức độ: INFO / WARN / LOCKED. */
    char     code[32];   /**< Mã lỗi chuẩn đồng bộ với Web Dashboard. */
    uint8_t  zone_id;    /**< 0..5 cho từng van, IRRIGATION_NO_ACTIVE_ZONE cho toàn hệ thống. */
    uint32_t uptime_sec; /**< Thời gian hoạt động lúc phát sinh (giây). */
} offline_alert_t;

/** @brief Chế độ vận hành toàn cục đồng bộ với Web Dashboard. */
typedef enum
{
    OP_MODE_AUTO = 0,     /**< Tự động thông minh theo cảm biến & thời tiết. */
    OP_MODE_SCHEDULE = 1, /**< Chạy theo lịch hẹn (cố định / có cứu khô khẩn cấp). */
    OP_MODE_MANUAL = 2    /**< Chỉ đóng/mở thủ công từ Web. */
} op_mode_t;

/* -------------------------------------------------------------------------- */
/* Biến trạng thái dùng chung (định nghĩa tại esp32_firmware_sample.ino)      */
/* -------------------------------------------------------------------------- */

extern WiFiClient s_esp_client;
extern WiFiClientSecure s_tls_client;
extern PubSubClient s_mqtt;
extern Preferences s_prefs;
extern irrigation_ctrl_t s_ctrl;
extern irrigation_history_t s_history;

extern uint8_t s_relay_pins[IRRIGATION_ZONE_COUNT];
extern uint8_t s_sensor_pins[IRRIGATION_ZONE_COUNT];
extern bool s_zone_enabled[IRRIGATION_ZONE_COUNT];
extern bool s_zone_has_sensor[IRRIGATION_ZONE_COUNT];
extern bool s_soil_sensor_valid[IRRIGATION_ZONE_COUNT];
extern uint16_t s_soil_raw_last[IRRIGATION_ZONE_COUNT];

extern op_mode_t s_op_mode;
extern local_schedule_t s_schedules[MAX_LOCAL_SCHEDULES];
extern uint8_t s_schedule_count;

extern float s_weather_lat;
extern float s_weather_lon;
extern uint32_t s_last_weather_ms;
extern bool s_force_state_publish;

extern char s_wifi_ssid[WIFI_SSID_BUF_SIZE];
extern char s_wifi_pass[WIFI_PASS_BUF_SIZE];
extern bool s_wifi_has_creds;
extern bool s_wifi_begin_called;
extern uint32_t s_wifi_offline_since_ms;
extern bool s_portal_active;

extern char s_mqtt_host[MQTT_HOST_BUF_SIZE];
extern uint16_t s_mqtt_port;
extern char s_mqtt_user[MQTT_USER_BUF_SIZE];
extern char s_mqtt_pass[MQTT_PASS_BUF_SIZE];

extern char s_mqtt_tx_buf[MQTT_PAYLOAD_BUF_SIZE];

#endif /* ECOGROW_STATE_H */
