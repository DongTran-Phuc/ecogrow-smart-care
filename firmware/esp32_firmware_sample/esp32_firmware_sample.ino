/**
 * @file    esp32_firmware_sample.ino
 * @brief   MODULE CHÍNH: Điểm khởi chạy & vòng lặp điều phối EcoGrow ESP32 (v3.5.3).
 * @details Đã tách thành 6 module rõ ràng (tương thích trực tiếp Arduino IDE):
 *            - ecogrow_state.h         : Kiểu dữ liệu, hằng số & trạng thái dùng chung
 *            - 01_hw_io.h / .cpp       : GPIO Relay, đọc ADC đất & Watchdog 8s
 *            - 02_storage_nvs.h / .cpp : Lưu/đọc NVS (cấu hình, lịch, lịch sử, Wi-Fi/MQTT)
 *            - 03_wifi_portal.h / .cpp : Captive Portal "EcoGrow-Setup" & nút BOOT 3s
 *            - 04_mqtt_bridge.h / .cpp : Wi-Fi/MQTT TLS, nhận lệnh & gửi telemetry/alert
 *            - 05_scheduler_weather.*  : NTP UTC+7, lịch cục bộ & thời tiết Open-Meteo
 *            - irrigation_ctrl.h / .c  : Lõi máy trạng thái MISRA-C v2 (6 vùng tưới)
 *
 * Thư viện Arduino IDE bắt buộc:
 *   1. PubSubClient (by Nick O'Leary)
 *   2. ArduinoJson (by Benoit Blanchon, v6+)
 * Thư viện tích hợp sẵn ESP32 Core:
 *   WiFi, WiFiClientSecure, WebServer, DNSServer, HTTPClient, Preferences, esp_task_wdt, time
 */

#include "ecogrow_state.h"
#include "01_hw_io.h"
#include "02_storage_nvs.h"
#include "03_wifi_portal.h"
#include "04_mqtt_bridge.h"
#include "05_scheduler_weather.h"
#include <esp_task_wdt.h>

/* -------------------------------------------------------------------------- */
/* Định nghĩa duy nhất các biến trạng thái dùng chung (khai báo extern ở .h)  */
/* -------------------------------------------------------------------------- */

WiFiClient s_esp_client;
WiFiClientSecure s_tls_client;
PubSubClient s_mqtt(s_tls_client);
Preferences s_prefs;
irrigation_ctrl_t s_ctrl;
irrigation_history_t s_history;

uint8_t s_relay_pins[IRRIGATION_ZONE_COUNT] =
{
    GPIO_RELAY_VALVE_1,
    GPIO_RELAY_VALVE_2,
    GPIO_RELAY_VALVE_3,
    GPIO_RELAY_VALVE_4,
    GPIO_RELAY_VALVE_5,
    GPIO_RELAY_VALVE_6
};

uint8_t s_sensor_pins[IRRIGATION_ZONE_COUNT] =
{
    GPIO_SOIL_SENSOR_1,
    GPIO_SOIL_SENSOR_2,
    GPIO_SOIL_SENSOR_3,
    GPIO_SOIL_SENSOR_4,
    GPIO_SOIL_SENSOR_5,
    GPIO_SOIL_SENSOR_6
};

bool s_zone_enabled[IRRIGATION_ZONE_COUNT] =
{
    true, true, true, true, true, true
};

bool s_zone_has_sensor[IRRIGATION_ZONE_COUNT] =
{
    true, true, true, true, true, true
};

bool s_soil_sensor_valid[IRRIGATION_ZONE_COUNT] = { false, false, false, false, false, false };
uint16_t s_soil_raw_last[IRRIGATION_ZONE_COUNT] = { 0U, 0U, 0U, 0U, 0U, 0U };

op_mode_t s_op_mode = OP_MODE_AUTO;
local_schedule_t s_schedules[MAX_LOCAL_SCHEDULES];
uint8_t s_schedule_count = 0U;

float s_weather_lat = 21.0285f;
float s_weather_lon = 105.8542f;
uint32_t s_last_weather_ms = 0UL;
bool s_force_state_publish = false;

char s_wifi_ssid[WIFI_SSID_BUF_SIZE];
char s_wifi_pass[WIFI_PASS_BUF_SIZE];
bool s_wifi_has_creds = false;
bool s_wifi_begin_called = false;
uint32_t s_wifi_offline_since_ms = 0UL;
bool s_portal_active = false;

char s_mqtt_host[MQTT_HOST_BUF_SIZE];
uint16_t s_mqtt_port = DEFAULT_MQTT_PORT;
char s_mqtt_user[MQTT_USER_BUF_SIZE];
char s_mqtt_pass[MQTT_PASS_BUF_SIZE];

char s_mqtt_tx_buf[MQTT_PAYLOAD_BUF_SIZE];

/* Biến định thời nội bộ chỉ dùng trong vòng lặp chính loop() */
static uint32_t s_last_telemetry_ms = 0UL;
static uint32_t s_last_hist_live_pub_ms = 0UL;

/* -------------------------------------------------------------------------- */
/* Khởi tạo & Vòng lặp điều phối chính của Arduino                            */
/* -------------------------------------------------------------------------- */

// Khởi tạo Serial, lõi MISRA-C, nạp cấu hình từ NVS, cấu hình GPIO, MQTT và Watchdog 8s.
void setup(void)
{
    uint8_t zone_idx = 0U;

    Serial.begin(115200UL);
    delay(200U);
    Serial.println("\n=== EcoGrow Smart Care ESP32 v2 Booting ===");

    (void)irrigation_ctrl_init(&s_ctrl);
    (void)irrigation_history_init(&s_history);
    load_config_from_nvs();
    load_schedules_from_nvs();
    load_history_from_nvs();
    load_wifi_creds_from_nvs();
    load_mqtt_creds_from_nvs();

    pinMode(GPIO_WIFI_RESET_BTN, INPUT_PULLUP);
    for (zone_idx = 0U; zone_idx < IRRIGATION_ZONE_COUNT; zone_idx++)
    {
        if (s_zone_enabled[zone_idx] && is_valid_relay_gpio(s_relay_pins[zone_idx]))
        {
            pinMode(s_relay_pins[zone_idx], OUTPUT);
            apply_valve_gpio(zone_idx, false);
        }
    }

    if (s_wifi_has_creds)
    {
        Serial.printf("[WIFI] Da nap cau hinh Wi-Fi tu NVS: '%s'\n", s_wifi_ssid);
    }
    else
    {
        Serial.println("[WIFI] Chua co Wi-Fi trong NVS -> Se mo Captive Portal.");
    }
    Serial.printf("[MQTT] Broker: %s:%u (User: %s)\n",
                  s_mqtt_host,
                  (unsigned int)s_mqtt_port,
                  (s_mqtt_user[0] != '\0') ? s_mqtt_user : "(khong co)");

    apply_mqtt_client_config();

    setup_hardware_watchdog();
}

// Vòng lặp không chặn (non-blocking): reset Watchdog, mạng/portal, lịch, máy trạng thái v2,
// xuất telemetry/state mỗi 5s (hoặc ngay khi đổi trạng thái) và ghi lịch sử tưới/độ ẩm.
void loop(void)
{
    static uint32_t s_last_water_hist_ms = 0UL;
    uint32_t now_ms = (uint32_t)millis();
    uint8_t soils[IRRIGATION_ZONE_COUNT];
    uint8_t valve_changed = 0U;
    uint8_t fault_events = 0U;
    uint8_t expired_mask = 0U;
    uint8_t idx = 0U;
    uint32_t cur_ymd = 0UL;
    uint8_t cur_hour = 0U;
    bool has_ntp = false;

    (void)esp_task_wdt_reset();

    poll_wifi_reset_button(now_ms);
    poll_wifi_portal(now_ms);
    ensure_network_nonblocking(now_ms);
    if (s_mqtt.connected())
    {
        (void)s_mqtt.loop();
    }
    maybe_fetch_weather(now_ms);
    evaluate_local_schedules(now_ms);

    bool estop_expired = false;
    bool valve_edge = false;
    if ((irrigation_update_emergency_stop(&s_ctrl, now_ms, &estop_expired) == IRRIGATION_OK) &&
        estop_expired)
    {
        queue_alert("INFO", "EMERGENCY_STOP_EXPIRED", (uint8_t)IRRIGATION_NO_ACTIVE_ZONE, now_ms);
        s_force_state_publish = true;
    }

    if (irrigation_update_timers(&s_ctrl, now_ms, &expired_mask) == IRRIGATION_OK)
    {
        if (expired_mask != 0U)
        {
            sync_all_valve_gpios();
            s_force_state_publish = true;
            valve_edge = true;
        }
    }

    if (s_force_state_publish ||
        ((uint32_t)(now_ms - s_last_telemetry_ms) >= TELEMETRY_INTERVAL_MS))
    {
        bool hist_valid[IRRIGATION_ZONE_COUNT];
        bool should_persist_soil = false;

        if (s_force_state_publish)
        {
            valve_edge = true;
        }
        s_force_state_publish = false;
        s_last_telemetry_ms = now_ms;

        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            bool adc_fault = false;
            soils[idx] = sample_soil_moisture_and_health(idx, &adc_fault);
            hist_valid[idx] = s_zone_enabled[idx] && s_zone_has_sensor[idx] && s_soil_sensor_valid[idx];
            if (adc_fault)
            {
                queue_alert("LOCKED", fault_to_str(s_ctrl.zones[idx].fault_code), idx, now_ms);
                sync_all_valve_gpios();
                valve_edge = true;
            }
        }

        if (s_op_mode != OP_MODE_MANUAL)
        {
            if (irrigation_step(&s_ctrl, soils, now_ms, &valve_changed, &fault_events) == IRRIGATION_OK)
            {
                if (valve_changed != 0U)
                {
                    sync_all_valve_gpios();
                    valve_edge = true;
                }
                for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
                {
                    if ((fault_events & (uint8_t)(1U << idx)) != 0U)
                    {
                        const char *lvl = (s_ctrl.zones[idx].phase == PHASE_FAULT_LOCKED)
                                              ? "LOCKED"
                                              : "WARN";
                        queue_alert(lvl, fault_to_str(s_ctrl.zones[idx].fault_code), idx, now_ms);
                    }
                }
            }
        }

        has_ntp = get_current_local_ymd_hour(&cur_ymd, &cur_hour);
        if (has_ntp &&
            (irrigation_history_record_soil(&s_history,
                                            cur_ymd,
                                            cur_hour,
                                            soils,
                                            hist_valid,
                                            &should_persist_soil) == IRRIGATION_OK) &&
            should_persist_soil)
        {
            save_history_to_nvs();
        }

        publish_telemetry_and_state(now_ms, soils);
    }

    if (valve_edge ||
        ((uint32_t)(now_ms - s_last_water_hist_ms) >= MS_PER_SECOND))
    {
        bool closed_ev = false;
        bool any_open = false;

        s_last_water_hist_ms = now_ms;
        if (!has_ntp)
        {
            has_ntp = get_current_local_ymd_hour(&cur_ymd, &cur_hour);
        }

        if (irrigation_history_tick_watering(&s_history,
                                             &s_ctrl,
                                             now_ms,
                                             has_ntp,
                                             cur_ymd,
                                             &closed_ev,
                                             &any_open) == IRRIGATION_OK)
        {
            if (closed_ev)
            {
                save_history_to_nvs();
                s_last_hist_live_pub_ms = now_ms;
                publish_one_dirty_history_day();
            }
            else if (any_open && has_ntp &&
                     ((uint32_t)(now_ms - s_last_hist_live_pub_ms) >= HISTORY_LIVE_PUBLISH_MS))
            {
                uint8_t d_idx = 0U;
                s_last_hist_live_pub_ms = now_ms;
                if (irrigation_history_find_or_create_day(&s_history, cur_ymd, &d_idx) == IRRIGATION_OK)
                {
                    s_history.days[d_idx].dirty_sync = 1U;
                }
            }
            else
            {
                /* Keep accumulating without hammering NVS */
            }
        }
    }

    if (s_mqtt.connected())
    {
        publish_one_dirty_history_day();
    }
}
