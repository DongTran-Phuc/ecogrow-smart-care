/**
 * @file    esp32_firmware_sample.ino
 * @brief   ESP32 Arduino target adapter for EcoGrow Smart Care v2 (MISRA-C core).
 *          Offline-first: non-blocking Wi-Fi/MQTT, Wi-Fi Captive Portal
 *          (EcoGrow-Setup) with NVS credential persistence & BOOT button reset,
 *          Hardware Watchdog (8s), NTP schedule engine, NVS config/schedule
 *          persistence, direct Open-Meteo fetch + cache, and offline alert ring-buffer.
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-15
 * @copyright MIT License
 *
 * Required Arduino IDE libraries:
 *   1. PubSubClient (by Nick O'Leary)
 *   2. ArduinoJson (by Benoit Blanchon, v6+)
 * Built-in ESP32 Core libraries: WiFi, WiFiClientSecure, WebServer, DNSServer,
 *   HTTPClient, Preferences, esp_task_wdt, time
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <esp_idf_version.h>
#include <esp_task_wdt.h>
#include <stdlib.h>
#include <time.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "include/irrigation_config.h"
#include "include/irrigation_ctrl.h"

/* -------------------------------------------------------------------------- */
/* MQTT & Timing Configuration (Wi-Fi + EMQX TLS via NVS / Captive Portal)    */
/* -------------------------------------------------------------------------- */

static const char TOPIC_PREFIX[] = "ecogrow/esp32";

#define MAX_LOCAL_SCHEDULES        (12U)
#define WIFI_RETRY_INTERVAL_MS     (15000UL)
#define MQTT_RETRY_INTERVAL_MS     (10000UL)
#define WEATHER_FETCH_INTERVAL_MS  (1800000UL) /* 30 minutes */
#define SCHEDULE_CHECK_INTERVAL_MS (15000UL)
#define NTP_GMT_OFFSET_SEC         (25200L)    /* UTC+7 (Asia/Bangkok) */

/* -------------------------------------------------------------------------- */
/* Dynamic Hardware Pin Mapping Tables (Up to 6 Zones, Synced via MQTT)       */
/* -------------------------------------------------------------------------- */

static uint8_t s_relay_pins[IRRIGATION_ZONE_COUNT] =
{
    GPIO_RELAY_VALVE_1,
    GPIO_RELAY_VALVE_2,
    GPIO_RELAY_VALVE_3,
    GPIO_RELAY_VALVE_4,
    GPIO_RELAY_VALVE_5,
    GPIO_RELAY_VALVE_6
};

static uint8_t s_sensor_pins[IRRIGATION_ZONE_COUNT] =
{
    GPIO_SOIL_SENSOR_1,
    GPIO_SOIL_SENSOR_2,
    GPIO_SOIL_SENSOR_3,
    GPIO_SOIL_SENSOR_4,
    GPIO_SOIL_SENSOR_5,
    GPIO_SOIL_SENSOR_6
};

static bool s_zone_enabled[IRRIGATION_ZONE_COUNT] =
{
    true, true, true, true, true, true
};

static bool s_zone_has_sensor[IRRIGATION_ZONE_COUNT] =
{
    true, true, true, true, true, true
};

/* -------------------------------------------------------------------------- */
/* Local Schedule & Offline Alert Ring Buffer (No Heap Allocation)            */
/* -------------------------------------------------------------------------- */

typedef struct
{
    bool     enabled;
    uint8_t  zone_id;
    uint8_t  hour;
    uint8_t  minute;
    uint8_t  days_mask; /* bit 0=Sun .. bit 6=Sat */
    uint16_t duration_min;
    int16_t  last_triggered_yday;
} local_schedule_t;

typedef struct
{
    char     level[12];
    char     code[32];
    uint8_t  zone_id;
    uint32_t uptime_sec;
} offline_alert_t;

static WiFiClient s_esp_client;
static WiFiClientSecure s_tls_client;
static PubSubClient s_mqtt(s_tls_client);
static Preferences s_prefs;
static WebServer s_portal_http(WIFI_PORTAL_HTTP_PORT);
static DNSServer s_portal_dns;
static irrigation_ctrl_t s_ctrl;

static char s_wifi_ssid[WIFI_SSID_BUF_SIZE];
static char s_wifi_pass[WIFI_PASS_BUF_SIZE];
static char s_mqtt_host[MQTT_HOST_BUF_SIZE];
static uint16_t s_mqtt_port = DEFAULT_MQTT_PORT;
static char s_mqtt_user[MQTT_USER_BUF_SIZE];
static char s_mqtt_pass[MQTT_PASS_BUF_SIZE];
static bool s_wifi_has_creds = false;
static bool s_portal_active = false;
static uint32_t s_wifi_offline_since_ms = 0UL;
static bool s_reset_btn_pressed = false;
static uint32_t s_reset_btn_press_ms = 0UL;
static bool s_reset_btn_handled = false;
static char s_scanned_ssids[WIFI_PORTAL_MAX_SCAN_NETS][WIFI_SSID_BUF_SIZE];
static int32_t s_scanned_rssi[WIFI_PORTAL_MAX_SCAN_NETS];
static uint8_t s_scanned_count = 0U;
static bool s_portal_reboot_pending = false;
static uint32_t s_portal_reboot_start_ms = 0UL;

static local_schedule_t s_schedules[MAX_LOCAL_SCHEDULES];
static uint8_t s_schedule_count = 0U;

static offline_alert_t s_alert_queue[OFFLINE_ALERT_QUEUE_SIZE];
static uint8_t s_alert_head = 0U;
static uint8_t s_alert_tail = 0U;
static uint8_t s_alert_count = 0U;

static float s_weather_lat = 21.0285f;
static float s_weather_lon = 105.8542f;

static uint32_t s_last_telemetry_ms = 0UL;
static uint32_t s_last_hist_live_pub_ms = 0UL;
static bool s_force_state_publish = false;
static uint32_t s_last_wifi_retry_ms = 0UL;
static uint32_t s_last_mqtt_retry_ms = 0UL;
static uint32_t s_last_weather_ms = 0UL;
static uint32_t s_last_sched_check_ms = 0UL;

typedef enum
{
    OP_MODE_AUTO = 0,
    OP_MODE_SCHEDULE = 1,
    OP_MODE_MANUAL = 2
} op_mode_t;

static op_mode_t s_op_mode = OP_MODE_AUTO;
static bool s_wifi_begin_called = false;
static bool s_ntp_configured = false;
static bool s_was_offline = false;
static bool s_soil_sensor_valid[IRRIGATION_ZONE_COUNT] = { false, false, false, false, false, false };
static uint16_t s_soil_raw_last[IRRIGATION_ZONE_COUNT] = { 0U, 0U, 0U, 0U, 0U, 0U };

static irrigation_history_t s_history;
static char s_mqtt_tx_buf[MQTT_PAYLOAD_BUF_SIZE];
static char s_portal_html_buf[WIFI_PORTAL_HTML_BUF_SIZE];
static char s_portal_esc_a[MQTT_USER_BUF_SIZE * 6U];
static char s_portal_esc_b[MQTT_HOST_BUF_SIZE * 6U];

/* -------------------------------------------------------------------------- */
/* Private Helper Prototypes                                                  */
/* -------------------------------------------------------------------------- */

static void setup_hardware_watchdog(void);
static bool is_valid_relay_gpio(uint8_t pin);
static bool is_valid_sensor_gpio(uint8_t pin);
static void apply_valve_gpio(uint8_t zone_id, bool is_open);
static void sync_all_valve_gpios(void);
static bool sample_zone_raw_adc(uint8_t zone_id, uint16_t * const samples_out, uint16_t * const avg_raw_out);
static uint8_t sample_soil_moisture_and_health(uint8_t zone_id, bool * const fault_out);
static bool get_current_local_ymd_hour(uint32_t * const ymd_out, uint8_t * const hour_out);
static void save_history_to_nvs(void);
static void load_history_from_nvs(void);
static void publish_one_dirty_history_day(void);
static void queue_alert(const char *level, const char *code, uint8_t zone_id, uint32_t now_ms);
static void flush_alert_queue(void);
static void save_config_to_nvs(void);
static void load_config_from_nvs(void);
static void save_schedules_to_nvs(void);
static void load_schedules_from_nvs(void);
static void load_wifi_creds_from_nvs(void);
static void save_wifi_creds_to_nvs(const char *ssid, const char *pass);
static void clear_wifi_creds_in_nvs(void);
static void load_mqtt_creds_from_nvs(void);
static void save_mqtt_creds_to_nvs(const char *host, uint16_t port, const char *user, const char *pass);
static void apply_mqtt_client_config(void);
static void html_escape_copy(char *dst, size_t dst_size, const char *src);
static void scan_wifi_networks_for_portal(void);
static void handle_portal_root(void);
static void handle_portal_scan(void);
static void handle_portal_save(void);
static void handle_portal_not_found(void);
static void start_wifi_portal(void);
static void stop_wifi_portal(void);
static void poll_wifi_reset_button(uint32_t now_ms);
static void poll_wifi_portal(uint32_t now_ms);
static const char *op_mode_to_str(op_mode_t mode);
static const char *phase_to_str(zone_phase_t phase);
static const char *fault_to_str(fault_code_t fault);
static void mqtt_message_callback(char *topic, byte *payload, unsigned int length);
static void ensure_network_nonblocking(uint32_t now_ms);
static void maybe_fetch_weather(uint32_t now_ms);
static void evaluate_local_schedules(uint32_t now_ms);
static void publish_telemetry_and_state(uint32_t now_ms, const uint8_t * const soils);

/* -------------------------------------------------------------------------- */
/* Helper Implementations                                                     */
/* -------------------------------------------------------------------------- */

static void setup_hardware_watchdog(void)
{
#if ESP_IDF_VERSION_MAJOR >= 5
    esp_task_wdt_config_t wdt_cfg = {
        .timeout_ms = (uint32_t)WATCHDOG_TIMEOUT_SEC * MS_PER_SECOND,
        .idle_core_mask = 0U,
        .trigger_panic = true
    };
    (void)esp_task_wdt_init(&wdt_cfg);
    (void)esp_task_wdt_add(NULL);
#else
    (void)esp_task_wdt_init((uint32_t)WATCHDOG_TIMEOUT_SEC, true);
    (void)esp_task_wdt_add(NULL);
#endif
}

static bool is_valid_relay_gpio(uint8_t pin)
{
    static const uint8_t allowed[] = { 26U, 27U, 14U, 25U, 13U, 18U, 19U, 21U, 22U, 23U };
    size_t i = 0U;

    for (i = 0U; i < (sizeof(allowed) / sizeof(allowed[0])); i++)
    {
        if (allowed[i] == pin)
        {
            return true;
        }
    }
    return false;
}

static bool is_valid_sensor_gpio(uint8_t pin)
{
    static const uint8_t allowed[] = { 34U, 35U, 32U, 33U, 36U, 39U };
    size_t i = 0U;

    for (i = 0U; i < (sizeof(allowed) / sizeof(allowed[0])); i++)
    {
        if (allowed[i] == pin)
        {
            return true;
        }
    }
    return false;
}

static void apply_valve_gpio(uint8_t zone_id, bool is_open)
{
    if ((zone_id < IRRIGATION_ZONE_COUNT) &&
        s_zone_enabled[zone_id] &&
        is_valid_relay_gpio(s_relay_pins[zone_id]))
    {
        uint8_t level = is_open ? (uint8_t)RELAY_ACTIVE_LEVEL : (uint8_t)RELAY_INACTIVE_LEVEL;
        digitalWrite(s_relay_pins[zone_id], level);
    }
}

static void sync_all_valve_gpios(void)
{
    uint8_t idx = 0U;
    bool is_open = false;

    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        if (irrigation_is_valve_open(&s_ctrl, idx, &is_open) == IRRIGATION_OK)
        {
            apply_valve_gpio(idx, is_open);
        }
    }
}

static bool sample_zone_raw_adc(uint8_t zone_id, uint16_t * const samples_out, uint16_t * const avg_raw_out)
{
    uint32_t raw_sum = 0UL;
    uint8_t idx = 0U;

    if ((zone_id >= IRRIGATION_ZONE_COUNT) ||
        (avg_raw_out == NULL) ||
        (!s_zone_enabled[zone_id]) ||
        (!s_zone_has_sensor[zone_id]) ||
        (!is_valid_sensor_gpio(s_sensor_pins[zone_id])))
    {
        return false;
    }

    for (idx = 0U; idx < SOIL_SAMPLE_COUNT; idx++)
    {
        uint16_t reading = (uint16_t)analogRead(s_sensor_pins[zone_id]);
        if (samples_out != NULL)
        {
            samples_out[idx] = reading;
        }
        raw_sum += (uint32_t)reading;
        delay(4U);
    }

    *avg_raw_out = (uint16_t)(raw_sum / (uint32_t)SOIL_SAMPLE_COUNT);
    return true;
}

static uint8_t sample_soil_moisture_and_health(uint8_t zone_id, bool * const fault_out)
{
    uint16_t samples[SOIL_SAMPLE_COUNT];
    uint16_t avg_raw = 0U;
    uint8_t pct = 0U;
    bool adc_fault = false;

    if (zone_id < IRRIGATION_ZONE_COUNT)
    {
        if (!sample_zone_raw_adc(zone_id, samples, &avg_raw))
        {
            s_soil_sensor_valid[zone_id] = false;
            s_soil_raw_last[zone_id] = 0U;
            if (fault_out != NULL)
            {
                *fault_out = false;
            }
            return 50U;
        }

        s_soil_raw_last[zone_id] = avg_raw;
        s_soil_sensor_valid[zone_id] = (avg_raw >= (uint16_t)SOIL_ADC_FAULT_LOW) &&
                                       (avg_raw <= (uint16_t)SOIL_ADC_FAULT_HIGH);
        (void)irrigation_check_adc_health(&s_ctrl, zone_id, avg_raw, &adc_fault);
        (void)irrigation_soil_average_pct_zone(&s_ctrl, zone_id, samples, (uint8_t)SOIL_SAMPLE_COUNT, &pct);
    }

    if (fault_out != NULL)
    {
        *fault_out = adc_fault;
    }
    return pct;
}

static bool get_current_local_ymd_hour(uint32_t * const ymd_out, uint8_t * const hour_out)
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

static void save_history_to_nvs(void)
{
    if (s_prefs.begin("ecogrow_hist", false))
    {
        (void)s_prefs.putUInt("magic", (uint32_t)HISTORY_NVS_MAGIC);
        (void)s_prefs.putBytes("days", s_history.days, sizeof(s_history.days));
        s_prefs.end();
    }
}

static void load_history_from_nvs(void)
{
    uint8_t d = 0U;

    if (s_prefs.begin("ecogrow_hist", true))
    {
        uint32_t magic = s_prefs.getUInt("magic", 0UL);
        if (magic == (uint32_t)HISTORY_NVS_MAGIC)
        {
            size_t got = s_prefs.getBytes("days", s_history.days, sizeof(s_history.days));
            if (got != sizeof(s_history.days))
            {
                (void)irrigation_history_init(&s_history);
            }
            else
            {
                for (d = 0U; d < HISTORY_LOCAL_DAYS; d++)
                {
                    if (s_history.days[d].date_ymd != 0UL)
                    {
                        s_history.days[d].dirty_sync = 1U;
                    }
                }
            }
        }
        s_prefs.end();
    }
}

static void publish_one_dirty_history_day(void)
{
    char topic[MQTT_TOPIC_BUF_SIZE];
    uint8_t d = 0U;

    if (!s_mqtt.connected())
    {
        return;
    }

    for (d = 0U; d < HISTORY_LOCAL_DAYS; d++)
    {
        if ((s_history.days[d].date_ymd != 0UL) && (s_history.days[d].dirty_sync != 0U))
        {
            size_t out_len = 0U;
            if (irrigation_history_format_day_json(&s_history.days[d],
                                                   s_mqtt_tx_buf,
                                                   sizeof(s_mqtt_tx_buf),
                                                   &out_len) == IRRIGATION_OK)
            {
                uint32_t dom = s_history.days[d].date_ymd % 100UL;
                (void)snprintf(topic,
                               sizeof(topic),
                               "%s/history/d/%02lu",
                               TOPIC_PREFIX,
                               (unsigned long)dom);
                if (s_mqtt.publish(topic, (const uint8_t *)s_mqtt_tx_buf, (unsigned int)out_len, true))
                {
                    s_history.days[d].dirty_sync = 0U;
                }
            }
            else
            {
                s_history.days[d].dirty_sync = 0U;
            }
            break;
        }
    }
}

static void queue_alert(const char *level, const char *code, uint8_t zone_id, uint32_t now_ms)
{
    uint8_t slot = s_alert_tail;

    (void)snprintf(s_alert_queue[slot].level, sizeof(s_alert_queue[slot].level), "%s", level);
    (void)snprintf(s_alert_queue[slot].code, sizeof(s_alert_queue[slot].code), "%s", code);
    s_alert_queue[slot].zone_id = zone_id;
    s_alert_queue[slot].uptime_sec = now_ms / MS_PER_SECOND;

    s_alert_tail = (uint8_t)((s_alert_tail + 1U) % OFFLINE_ALERT_QUEUE_SIZE);
    if (s_alert_count == OFFLINE_ALERT_QUEUE_SIZE)
    {
        s_alert_head = (uint8_t)((s_alert_head + 1U) % OFFLINE_ALERT_QUEUE_SIZE);
    }
    else
    {
        s_alert_count++;
    }
}

static void flush_alert_queue(void)
{
    char alert_topic[MQTT_TOPIC_BUF_SIZE];

    if (!s_mqtt.connected())
    {
        return;
    }

    (void)snprintf(alert_topic, sizeof(alert_topic), "%s/alert", TOPIC_PREFIX);

    while (s_alert_count > 0U)
    {
        int written = snprintf(s_mqtt_tx_buf,
                               sizeof(s_mqtt_tx_buf),
                               "{\"level\":\"%s\",\"code\":\"%s\",\"zone\":%u,\"uptime\":%lu}",
                               s_alert_queue[s_alert_head].level,
                               s_alert_queue[s_alert_head].code,
                               (s_alert_queue[s_alert_head].zone_id == (uint8_t)IRRIGATION_NO_ACTIVE_ZONE)
                                   ? 0U
                                   : (unsigned int)(s_alert_queue[s_alert_head].zone_id + 1U),
                               (unsigned long)s_alert_queue[s_alert_head].uptime_sec);
        if ((written <= 0) || ((size_t)written >= sizeof(s_mqtt_tx_buf)))
        {
            s_alert_head = (uint8_t)((s_alert_head + 1U) % OFFLINE_ALERT_QUEUE_SIZE);
            s_alert_count--;
            continue;
        }
        if (!s_mqtt.publish(alert_topic, s_mqtt_tx_buf))
        {
            break;
        }
        s_alert_head = (uint8_t)((s_alert_head + 1U) % OFFLINE_ALERT_QUEUE_SIZE);
        s_alert_count--;
    }
}

static void save_config_to_nvs(void)
{
    uint8_t idx = 0U;
    char key[16];

    if (s_prefs.begin("ecogrow_cfg", false))
    {
        s_prefs.putUInt("inf_sec", s_ctrl.sys_cfg.infiltration_delay_sec);
        s_prefs.putUInt("rain_sec", s_ctrl.sys_cfg.wait_rain_sec);
        s_prefs.putUInt("retry_sec", s_ctrl.sys_cfg.fault_retry_sec);
        s_prefs.putUInt("maxv_sec", s_ctrl.sys_cfg.max_valve_on_sec);
        s_prefs.putUChar("min_delta", s_ctrl.sys_cfg.min_moisture_delta_pct);
        s_prefs.putUChar("rain_th", s_ctrl.sys_cfg.rain_prob_threshold_pct);
        s_prefs.putUChar("emg_dry", s_ctrl.sys_cfg.emergency_dry_pct);
        s_prefs.putBool("seq_q", s_ctrl.sys_cfg.sequential_queue);
        s_prefs.putBool("mid_grd", s_ctrl.sys_cfg.midday_guard);
        s_prefs.putBool("skip_rn", s_ctrl.sys_cfg.skip_rain);
        s_prefs.putBool("hot_bst", s_ctrl.sys_cfg.hot_boost);
        s_prefs.putBool("cool_rd", s_ctrl.sys_cfg.cool_reduce);
        s_prefs.putUChar("op_mode", (uint8_t)s_op_mode);
        s_prefs.putFloat("lat", s_weather_lat);
        s_prefs.putFloat("lon", s_weather_lon);

        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            (void)snprintf(key, sizeof(key), "z%u_min", (unsigned int)idx);
            s_prefs.putUChar(key, s_ctrl.zones[idx].min_moisture_pct);
            (void)snprintf(key, sizeof(key), "z%u_max", (unsigned int)idx);
            s_prefs.putUChar(key, s_ctrl.zones[idx].max_moisture_pct);
            (void)snprintf(key, sizeof(key), "z%u_dur", (unsigned int)idx);
            s_prefs.putUShort(key, s_ctrl.zones[idx].auto_duration_min);
            (void)snprintf(key, sizeof(key), "z%u_smt", (unsigned int)idx);
            s_prefs.putBool(key, s_ctrl.zones[idx].smart_mode);
            (void)snprintf(key, sizeof(key), "z%u_dry", (unsigned int)idx);
            s_prefs.putUShort(key, s_ctrl.zones[idx].soil_dry_raw);
            (void)snprintf(key, sizeof(key), "z%u_wet", (unsigned int)idx);
            s_prefs.putUShort(key, s_ctrl.zones[idx].soil_wet_raw);
            (void)snprintf(key, sizeof(key), "z%u_en", (unsigned int)idx);
            s_prefs.putBool(key, s_zone_enabled[idx]);
            (void)snprintf(key, sizeof(key), "z%u_rel", (unsigned int)idx);
            s_prefs.putUChar(key, s_relay_pins[idx]);
            (void)snprintf(key, sizeof(key), "z%u_hsen", (unsigned int)idx);
            s_prefs.putBool(key, s_zone_has_sensor[idx]);
            (void)snprintf(key, sizeof(key), "z%u_sen", (unsigned int)idx);
            s_prefs.putUChar(key, s_sensor_pins[idx]);
        }
        s_prefs.end();
    }
}

static void load_config_from_nvs(void)
{
    irrigation_sys_config_t cfg = s_ctrl.sys_cfg;
    uint8_t idx = 0U;
    char key[16];

    if (s_prefs.begin("ecogrow_cfg", true))
    {
        cfg.infiltration_delay_sec = s_prefs.getUInt("inf_sec", cfg.infiltration_delay_sec);
        cfg.wait_rain_sec = s_prefs.getUInt("rain_sec", cfg.wait_rain_sec);
        cfg.fault_retry_sec = s_prefs.getUInt("retry_sec", cfg.fault_retry_sec);
        cfg.max_valve_on_sec = s_prefs.getUInt("maxv_sec", cfg.max_valve_on_sec);
        cfg.min_moisture_delta_pct = s_prefs.getUChar("min_delta", cfg.min_moisture_delta_pct);
        cfg.rain_prob_threshold_pct = s_prefs.getUChar("rain_th", cfg.rain_prob_threshold_pct);
        cfg.emergency_dry_pct = s_prefs.getUChar("emg_dry", cfg.emergency_dry_pct);
        cfg.sequential_queue = s_prefs.getBool("seq_q", cfg.sequential_queue);
        cfg.midday_guard = s_prefs.getBool("mid_grd", cfg.midday_guard);
        cfg.skip_rain = s_prefs.getBool("skip_rn", cfg.skip_rain);
        cfg.hot_boost = s_prefs.getBool("hot_bst", cfg.hot_boost);
        cfg.cool_reduce = s_prefs.getBool("cool_rd", cfg.cool_reduce);
        {
            uint8_t saved_mode = s_prefs.getUChar("op_mode", (uint8_t)OP_MODE_AUTO);
            s_op_mode = (saved_mode <= (uint8_t)OP_MODE_MANUAL)
                            ? (op_mode_t)saved_mode
                            : OP_MODE_AUTO;
        }
        s_weather_lat = s_prefs.getFloat("lat", s_weather_lat);
        s_weather_lon = s_prefs.getFloat("lon", s_weather_lon);
        (void)irrigation_set_sys_config(&s_ctrl, &cfg);

        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            uint8_t min_p;
            uint8_t max_p;
            uint16_t dur_m;
            bool smart_m;
            uint16_t dry_r;
            uint16_t wet_r;
            (void)snprintf(key, sizeof(key), "z%u_min", (unsigned int)idx);
            min_p = s_prefs.getUChar(key, (uint8_t)DEFAULT_MIN_MOISTURE_PCT);
            (void)snprintf(key, sizeof(key), "z%u_max", (unsigned int)idx);
            max_p = s_prefs.getUChar(key, (uint8_t)DEFAULT_MAX_MOISTURE_PCT);
            (void)snprintf(key, sizeof(key), "z%u_dur", (unsigned int)idx);
            dur_m = s_prefs.getUShort(key, (uint16_t)DEFAULT_WATERING_MIN);
            (void)irrigation_set_zone_thresholds(&s_ctrl, idx, min_p, max_p, dur_m);

            (void)snprintf(key, sizeof(key), "z%u_smt", (unsigned int)idx);
            smart_m = s_prefs.getBool(key, true);
            (void)snprintf(key, sizeof(key), "z%u_dry", (unsigned int)idx);
            dry_r = s_prefs.getUShort(key, (uint16_t)SOIL_DRY_RAW);
            (void)snprintf(key, sizeof(key), "z%u_wet", (unsigned int)idx);
            wet_r = s_prefs.getUShort(key, (uint16_t)SOIL_WET_RAW);
            (void)irrigation_set_zone_soil_calibration(&s_ctrl, idx, dry_r, wet_r);

            (void)snprintf(key, sizeof(key), "z%u_en", (unsigned int)idx);
            s_zone_enabled[idx] = s_prefs.getBool(key, true);
            (void)snprintf(key, sizeof(key), "z%u_rel", (unsigned int)idx);
            {
                uint8_t rel_pin = s_prefs.getUChar(key, s_relay_pins[idx]);
                if (is_valid_relay_gpio(rel_pin))
                {
                    s_relay_pins[idx] = rel_pin;
                }
            }
            (void)snprintf(key, sizeof(key), "z%u_hsen", (unsigned int)idx);
            s_zone_has_sensor[idx] = s_prefs.getBool(key, true);
            (void)snprintf(key, sizeof(key), "z%u_sen", (unsigned int)idx);
            {
                uint8_t sen_pin = s_prefs.getUChar(key, s_sensor_pins[idx]);
                s_sensor_pins[idx] = is_valid_sensor_gpio(sen_pin) ? sen_pin : 0U;
                if (s_sensor_pins[idx] == 0U)
                {
                    s_zone_has_sensor[idx] = false;
                }
            }
            (void)irrigation_set_zone_mode(&s_ctrl, idx, smart_m, s_zone_has_sensor[idx]);
        }
        s_prefs.end();
    }
}

static void save_schedules_to_nvs(void)
{
    if (s_prefs.begin("ecogrow_sch", false))
    {
        s_prefs.putUChar("count", s_schedule_count);
        if (s_schedule_count > 0U)
        {
            s_prefs.putBytes("list", s_schedules, (size_t)s_schedule_count * sizeof(local_schedule_t));
        }
        s_prefs.end();
    }
}

static void load_schedules_from_nvs(void)
{
    if (s_prefs.begin("ecogrow_sch", true))
    {
        uint8_t cnt = s_prefs.getUChar("count", 0U);
        if (cnt > MAX_LOCAL_SCHEDULES)
        {
            cnt = MAX_LOCAL_SCHEDULES;
        }
        if (cnt > 0U)
        {
            (void)s_prefs.getBytes("list", s_schedules, (size_t)cnt * sizeof(local_schedule_t));
        }
        s_schedule_count = cnt;
        s_prefs.end();
    }
}

static void load_wifi_creds_from_nvs(void)
{
    (void)memset(s_wifi_ssid, 0, sizeof(s_wifi_ssid));
    (void)memset(s_wifi_pass, 0, sizeof(s_wifi_pass));

    if (s_prefs.begin("ecogrow_wifi", true))
    {
        (void)s_prefs.getString("ssid", s_wifi_ssid, sizeof(s_wifi_ssid));
        (void)s_prefs.getString("pass", s_wifi_pass, sizeof(s_wifi_pass));
        s_prefs.end();
    }

    s_wifi_has_creds = (s_wifi_ssid[0] != '\0');
}

static void save_wifi_creds_to_nvs(const char *ssid, const char *pass)
{
    if ((ssid == NULL) || (ssid[0] == '\0'))
    {
        return;
    }

    (void)snprintf(s_wifi_ssid, sizeof(s_wifi_ssid), "%s", ssid);
    if (pass != NULL)
    {
        (void)snprintf(s_wifi_pass, sizeof(s_wifi_pass), "%s", pass);
    }
    else
    {
        (void)memset(s_wifi_pass, 0, sizeof(s_wifi_pass));
    }

    if (s_prefs.begin("ecogrow_wifi", false))
    {
        (void)s_prefs.putString("ssid", s_wifi_ssid);
        (void)s_prefs.putString("pass", s_wifi_pass);
        s_prefs.end();
    }

    s_wifi_has_creds = true;
}

static void clear_wifi_creds_in_nvs(void)
{
    if (s_prefs.begin("ecogrow_wifi", false))
    {
        (void)s_prefs.clear();
        s_prefs.end();
    }

    (void)memset(s_wifi_ssid, 0, sizeof(s_wifi_ssid));
    (void)memset(s_wifi_pass, 0, sizeof(s_wifi_pass));
    s_wifi_has_creds = false;
}

static void load_mqtt_creds_from_nvs(void)
{
    (void)memset(s_mqtt_host, 0, sizeof(s_mqtt_host));
    (void)memset(s_mqtt_user, 0, sizeof(s_mqtt_user));
    (void)memset(s_mqtt_pass, 0, sizeof(s_mqtt_pass));
    s_mqtt_port = (uint16_t)DEFAULT_MQTT_PORT;

    if (s_prefs.begin("ecogrow_mqtt", true))
    {
        (void)s_prefs.getString("host", s_mqtt_host, sizeof(s_mqtt_host));
        s_mqtt_port = s_prefs.getUShort("port", (uint16_t)DEFAULT_MQTT_PORT);
        (void)s_prefs.getString("user", s_mqtt_user, sizeof(s_mqtt_user));
        (void)s_prefs.getString("pass", s_mqtt_pass, sizeof(s_mqtt_pass));
        s_prefs.end();
    }

    if (s_mqtt_host[0] == '\0')
    {
        (void)snprintf(s_mqtt_host, sizeof(s_mqtt_host), "%s", DEFAULT_MQTT_BROKER);
    }
    if (s_mqtt_port == 0U)
    {
        s_mqtt_port = (uint16_t)DEFAULT_MQTT_PORT;
    }
}

static void save_mqtt_creds_to_nvs(const char *host, uint16_t port, const char *user, const char *pass)
{
    if ((host != NULL) && (host[0] != '\0'))
    {
        (void)snprintf(s_mqtt_host, sizeof(s_mqtt_host), "%s", host);
    }
    else
    {
        (void)snprintf(s_mqtt_host, sizeof(s_mqtt_host), "%s", DEFAULT_MQTT_BROKER);
    }

    s_mqtt_port = (port != 0U) ? port : (uint16_t)DEFAULT_MQTT_PORT;

    if (user != NULL)
    {
        (void)snprintf(s_mqtt_user, sizeof(s_mqtt_user), "%s", user);
    }
    else
    {
        (void)memset(s_mqtt_user, 0, sizeof(s_mqtt_user));
    }

    if (pass != NULL)
    {
        (void)snprintf(s_mqtt_pass, sizeof(s_mqtt_pass), "%s", pass);
    }
    else
    {
        (void)memset(s_mqtt_pass, 0, sizeof(s_mqtt_pass));
    }

    if (s_prefs.begin("ecogrow_mqtt", false))
    {
        (void)s_prefs.putString("host", s_mqtt_host);
        (void)s_prefs.putUShort("port", s_mqtt_port);
        (void)s_prefs.putString("user", s_mqtt_user);
        (void)s_prefs.putString("pass", s_mqtt_pass);
        s_prefs.end();
    }
}

static void apply_mqtt_client_config(void)
{
    if (s_mqtt_port == (uint16_t)MQTT_TLS_PORT)
    {
        s_tls_client.setInsecure();
        s_tls_client.setTimeout(5U);
        (void)s_mqtt.setClient(s_tls_client);
    }
    else
    {
        (void)s_mqtt.setClient(s_esp_client);
    }

    (void)s_mqtt.setServer(s_mqtt_host, s_mqtt_port);
    (void)s_mqtt.setBufferSize(MQTT_PAYLOAD_BUF_SIZE);
    (void)s_mqtt.setCallback(mqtt_message_callback);
}

static void html_escape_copy(char *dst, size_t dst_size, const char *src)
{
    size_t out_idx = 0U;
    size_t in_idx = 0U;

    if ((dst == NULL) || (dst_size == 0U))
    {
        return;
    }

    if (src == NULL)
    {
        dst[0] = '\0';
        return;
    }

    while ((src[in_idx] != '\0') && (out_idx < (dst_size - 1U)))
    {
        const char *entity = NULL;
        size_t entity_len = 0U;
        char ch = src[in_idx];

        if (ch == '&')
        {
            entity = "&amp;";
            entity_len = 5U;
        }
        else if (ch == '<')
        {
            entity = "&lt;";
            entity_len = 4U;
        }
        else if (ch == '>')
        {
            entity = "&gt;";
            entity_len = 4U;
        }
        else if (ch == '"')
        {
            entity = "&quot;";
            entity_len = 6U;
        }
        else if (ch == '\'')
        {
            entity = "&#39;";
            entity_len = 5U;
        }
        else
        {
            dst[out_idx] = ch;
            out_idx++;
            in_idx++;
            continue;
        }

        if ((out_idx + entity_len) >= dst_size)
        {
            break;
        }

        (void)memcpy(&dst[out_idx], entity, entity_len);
        out_idx += entity_len;
        in_idx++;
    }

    dst[out_idx] = '\0';
}

static void scan_wifi_networks_for_portal(void)
{
    int16_t found = 0;
    int16_t idx = 0;
    uint8_t j = 0U;

    s_scanned_count = 0U;
    (void)memset(s_scanned_ssids, 0, sizeof(s_scanned_ssids));
    (void)memset(s_scanned_rssi, 0, sizeof(s_scanned_rssi));

    (void)esp_task_wdt_reset();
    found = WiFi.scanNetworks(false, false);
    (void)esp_task_wdt_reset();

    if (found > 0)
    {
        for (idx = 0; (idx < found) && (s_scanned_count < WIFI_PORTAL_MAX_SCAN_NETS); idx++)
        {
            char cand_ssid[WIFI_SSID_BUF_SIZE];
            bool duplicate = false;

            (void)snprintf(cand_ssid, sizeof(cand_ssid), "%s", WiFi.SSID((uint8_t)idx).c_str());
            if (cand_ssid[0] == '\0')
            {
                continue;
            }

            for (j = 0U; j < s_scanned_count; j++)
            {
                if (strncmp(s_scanned_ssids[j], cand_ssid, WIFI_SSID_BUF_SIZE) == 0)
                {
                    duplicate = true;
                    break;
                }
            }

            if (!duplicate)
            {
                (void)snprintf(s_scanned_ssids[s_scanned_count],
                               sizeof(s_scanned_ssids[s_scanned_count]),
                               "%s",
                               cand_ssid);
                s_scanned_rssi[s_scanned_count] = (int32_t)WiFi.RSSI((uint8_t)idx);
                s_scanned_count++;
            }
        }
    }

    WiFi.scanDelete();
}

static void handle_portal_root(void)
{
    char * const html_buf = s_portal_html_buf;
    const size_t html_buf_size = sizeof(s_portal_html_buf);
    char * const escaped_ssid = s_portal_esc_a;
    const size_t escaped_ssid_size = sizeof(s_portal_esc_a);
    char * const escaped_host = s_portal_esc_b;
    const size_t escaped_host_size = sizeof(s_portal_esc_b);
    char * const escaped_user = s_portal_esc_a;
    const size_t escaped_user_size = sizeof(s_portal_esc_a);
    const char *mpass_ph = (s_mqtt_pass[0] != '\0')
                               ? "&#272;&#227; l&#432;u (&#273;&#7875; tr&#7889;ng gi&#7919; nguy&#234;n)"
                               : "Nh&#7853;p m&#7853;t kh&#7849;u EMQX";
    size_t offset = 0U;
    int written = 0;
    uint8_t idx = 0U;

    written = snprintf(
        &html_buf[offset],
        html_buf_size - offset,
        "<!DOCTYPE html><html lang=\"vi\"><head><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        "<title>EcoGrow Setup</title><style>"
        "*{box-sizing:border-box}"
        "body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:linear-gradient(160deg,#ecfdf5,#f0fdf4,#e2f8ec);color:#0f291e;margin:0;padding:16px;min-height:100vh}"
        ".card{max-width:420px;margin:10px auto;background:#fff;border:1px solid #d1fae5;border-radius:18px;padding:20px;box-shadow:0 12px 30px rgba(6,95,70,.09)}"
        ".hdr{display:flex;align-items:center;gap:12px;margin-bottom:14px}"
        ".logo{width:42px;height:42px;border-radius:12px;background:linear-gradient(135deg,#16a34a,#059669);display:flex;align-items:center;justify-content:center;flex-shrink:0}"
        "h1{font-size:18px;margin:0;color:#064e3b}.sub{font-size:12px;color:#4b5563;margin:2px 0 0}"
        ".pill{display:inline-block;margin-left:auto;font-size:11px;font-weight:700;padding:3px 8px;border-radius:99px;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0}"
        ".sec{font-size:12px;font-weight:800;color:#047857;text-transform:uppercase;letter-spacing:.4px;margin:14px 0 6px;padding-top:12px;border-top:1px dashed #d1fae5}"
        ".nets{margin:10px 0;max-height:170px;overflow-y:auto;border:1px solid #e5e7eb;border-radius:12px;background:#fafafa}"
        ".net{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%%;padding:10px 12px;border:0;border-bottom:1px solid #f1f5f9;background:#fff;text-align:left;font-size:13px;color:#111827;cursor:pointer}"
        ".net:last-child{border-bottom:0}.net:hover{background:#f0fdf4}.net.sel{background:#dcfce7;font-weight:700}"
        ".sig{font-size:11px;font-weight:700;padding:2px 7px;border-radius:99px;white-space:nowrap}"
        ".s1{background:#dcfce7;color:#15803d}.s2{background:#fef3c7;color:#b45309}.s3{background:#f1f5f9;color:#475569}"
        ".scan{display:block;text-align:center;margin:8px 0 12px;padding:9px;border:1px solid #10b981;border-radius:10px;color:#047857;background:#ecfdf5;text-decoration:none;font-size:13px;font-weight:700}"
        "label{display:block;font-size:12px;font-weight:700;color:#374151;margin:9px 0 4px}"
        "input{width:100%%;padding:10px 12px;border:1px solid #d1d5db;border-radius:10px;font-size:14px;outline:none;transition:.15s}"
        "input:focus{border-color:#10b981;box-shadow:0 0 0 3px rgba(16,185,129,.18)}"
        ".row{display:flex;gap:8px}.row>div:first-child{flex:1}.row>div:last-child{width:92px}"
        ".pw{position:relative}.pw input{padding-right:56px}"
        ".eye{position:absolute;right:6px;top:50%%;transform:translateY(-50%%);border:0;background:transparent;color:#059669;font-size:12px;font-weight:700;padding:6px 8px;cursor:pointer}"
        ".btn{width:100%%;margin-top:16px;padding:12px;border:0;border-radius:11px;background:linear-gradient(135deg,#16a34a,#059669);color:#fff;font-size:15px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(22,163,74,.25)}"
        ".tip{margin:12px 0 0;font-size:11px;color:#6b7280;text-align:center}"
        "</style></head><body><div class=\"card\">"
        "<div class=\"hdr\"><div class=\"logo\">"
        "<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">"
        "<path d=\"M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z\"/>"
        "<path d=\"M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12\"/></svg></div>"
        "<div><h1>EcoGrow Smart Care</h1><p class=\"sub\">C&#224;i Wi-Fi &amp; EMQX Cloud (1 l&#7847;n)</p></div>"
        "<span class=\"pill\">192.168.4.1</span></div>"
        "<div class=\"nets\">");
    if ((written > 0) && ((size_t)written < (html_buf_size - offset)))
    {
        offset += (size_t)written;
    }

    if (s_scanned_count == 0U)
    {
        written = snprintf(
            &html_buf[offset],
            html_buf_size - offset,
            "<div style=\"padding:12px;font-size:13px;color:#6b7280;text-align:center\">"
            "Ch&#432;a t&#236;m th&#7845;y m&#7841;ng Wi-Fi. H&#227;y b&#7845;m Qu&#233;t l&#7841;i.</div>");
        if ((written > 0) && ((size_t)written < (html_buf_size - offset)))
        {
            offset += (size_t)written;
        }
    }
    else
    {
        for (idx = 0U; idx < s_scanned_count; idx++)
        {
            int32_t rssi = s_scanned_rssi[idx];
            const char *sig_cls = "s3";
            const char *sig_lbl = "Y&#7871;u";

            if ((html_buf_size - offset) <= WIFI_PORTAL_FOOTER_RESERVE)
            {
                break;
            }

            if (rssi >= -60)
            {
                sig_cls = "s1";
                sig_lbl = "M&#7841;nh";
            }
            else if (rssi >= -75)
            {
                sig_cls = "s2";
                sig_lbl = "Kh&#225;";
            }

            html_escape_copy(escaped_ssid, escaped_ssid_size, s_scanned_ssids[idx]);
            written = snprintf(
                &html_buf[offset],
                html_buf_size - offset,
                "<button type=\"button\" class=\"net\" onclick=\"pick(this)\" data-s=\"%s\">"
                "<span>%s</span><span class=\"sig %s\">%s (%ld)</span></button>",
                escaped_ssid,
                escaped_ssid,
                sig_cls,
                sig_lbl,
                (long)rssi);
            if ((written > 0) && ((size_t)written < (html_buf_size - offset)))
            {
                offset += (size_t)written;
            }
            else
            {
                break;
            }
        }
    }

    html_escape_copy(escaped_host, escaped_host_size, s_mqtt_host);
    html_escape_copy(escaped_user, escaped_user_size, s_mqtt_user);

    written = snprintf(
        &html_buf[offset],
        html_buf_size - offset,
        "</div><a class=\"scan\" href=\"/scan\">&#8635; Qu&#233;t l&#7841;i Wi-Fi</a>"
        "<form method=\"POST\" action=\"/save\" onsubmit=\"var b=document.getElementById('sb');b.disabled=true;b.innerHTML='&#272;ang l&#432;u...';\">"
        "<label for=\"ssid\">T&#234;n Wi-Fi (SSID 2.4GHz)</label>"
        "<input id=\"ssid\" name=\"ssid\" maxlength=\"32\" required placeholder=\"Ch&#7885;n &#7903; tr&#234;n ho&#7863;c nh&#7853;p tay\">"
        "<label for=\"pass\">M&#7853;t kh&#7849;u Wi-Fi</label>"
        "<div class=\"pw\"><input id=\"pass\" name=\"pass\" type=\"password\" maxlength=\"64\" placeholder=\"&#272;&#7875; tr&#7889;ng n&#7871;u Wi-Fi m&#7903;\">"
        "<button type=\"button\" class=\"eye\" onclick=\"tog(this,'pass')\">Hi&#7879;n</button></div>"
        "<div class=\"sec\">MQTT Broker (EMQX Cloud TLS)</div>"
        "<div class=\"row\"><div><label for=\"mhost\">Broker Host</label>"
        "<input id=\"mhost\" name=\"mhost\" maxlength=\"95\" value=\"%s\" required></div>"
        "<div><label for=\"mport\">Port</label>"
        "<input id=\"mport\" name=\"mport\" type=\"number\" min=\"1\" max=\"65535\" value=\"%u\" required></div></div>"
        "<label for=\"muser\">MQTT Username</label>"
        "<input id=\"muser\" name=\"muser\" maxlength=\"47\" value=\"%s\" placeholder=\"V&#237; d&#7909;: ecogrow\">"
        "<label for=\"mpass\">MQTT Password</label>"
        "<div class=\"pw\"><input id=\"mpass\" name=\"mpass\" type=\"password\" maxlength=\"64\" placeholder=\"%s\">"
        "<button type=\"button\" class=\"eye\" onclick=\"tog(this,'mpass')\">Hi&#7879;n</button></div>"
        "<button id=\"sb\" class=\"btn\" type=\"submit\">L&#432;u &amp; K&#7871;t n&#7889;i</button></form>"
        "<p class=\"tip\">M&#7865;o: Gi&#7919; n&#250;t BOOT 3 gi&#226;y &#273;&#7875; &#273;&#7893;i Wi-Fi / MQTT.</p>"
        "</div><script>"
        "function pick(b){document.getElementById('ssid').value=b.getAttribute('data-s');var a=document.getElementsByClassName('net');for(var k=0;k<a.length;k++){a[k].className='net';}b.className='net sel';document.getElementById('pass').focus();}"
        "function tog(b,id){var i=document.getElementById(id);var s=(i.type==='password');i.type=s?'text':'password';b.innerHTML=s?'&#7848;n':'Hi&#7879;n';}"
        "</script></body></html>",
        escaped_host,
        (unsigned int)s_mqtt_port,
        escaped_user,
        mpass_ph);
    if ((written > 0) && ((size_t)written < (html_buf_size - offset)))
    {
        offset += (size_t)written;
    }

    s_portal_http.send(200, "text/html; charset=utf-8", html_buf);
}

static void handle_portal_scan(void)
{
    scan_wifi_networks_for_portal();
    s_portal_http.sendHeader("Location", "/", true);
    s_portal_http.send(302, "text/plain", "");
}

static void handle_portal_save(void)
{
    char * const body_buf = s_portal_html_buf;
    const size_t body_buf_size = sizeof(s_portal_html_buf);
    char * const escaped_ssid = s_portal_esc_a;
    const size_t escaped_ssid_size = sizeof(s_portal_esc_a);
    char * const escaped_host = s_portal_esc_b;
    const size_t escaped_host_size = sizeof(s_portal_esc_b);
    char new_ssid[WIFI_SSID_BUF_SIZE];
    char new_pass[WIFI_PASS_BUF_SIZE];
    char new_mhost[MQTT_HOST_BUF_SIZE];
    char new_muser[MQTT_USER_BUF_SIZE];
    char new_mpass[MQTT_PASS_BUF_SIZE];
    uint16_t new_mport = (uint16_t)DEFAULT_MQTT_PORT;

    (void)memset(new_ssid, 0, sizeof(new_ssid));
    (void)memset(new_pass, 0, sizeof(new_pass));
    (void)memset(new_mhost, 0, sizeof(new_mhost));
    (void)memset(new_muser, 0, sizeof(new_muser));
    (void)memset(new_mpass, 0, sizeof(new_mpass));

    if (s_portal_http.hasArg("ssid"))
    {
        (void)snprintf(new_ssid, sizeof(new_ssid), "%s", s_portal_http.arg("ssid").c_str());
    }
    if (s_portal_http.hasArg("pass"))
    {
        (void)snprintf(new_pass, sizeof(new_pass), "%s", s_portal_http.arg("pass").c_str());
    }
    if (s_portal_http.hasArg("mhost"))
    {
        (void)snprintf(new_mhost, sizeof(new_mhost), "%s", s_portal_http.arg("mhost").c_str());
    }
    if (s_portal_http.hasArg("mport"))
    {
        unsigned long parsed_port = strtoul(s_portal_http.arg("mport").c_str(), NULL, 10);
        if ((parsed_port > 0UL) && (parsed_port <= 65535UL))
        {
            new_mport = (uint16_t)parsed_port;
        }
    }
    if (s_portal_http.hasArg("muser"))
    {
        (void)snprintf(new_muser, sizeof(new_muser), "%s", s_portal_http.arg("muser").c_str());
    }
    if (s_portal_http.hasArg("mpass"))
    {
        (void)snprintf(new_mpass, sizeof(new_mpass), "%s", s_portal_http.arg("mpass").c_str());
    }

    if (new_ssid[0] == '\0')
    {
        s_portal_http.send(400, "text/plain; charset=utf-8", "Thieu ten Wi-Fi (SSID).");
        return;
    }

    if (new_mhost[0] == '\0')
    {
        (void)snprintf(new_mhost, sizeof(new_mhost), "%s", s_mqtt_host);
    }
    if ((new_mpass[0] == '\0') &&
        (new_muser[0] != '\0') &&
        (strncmp(new_muser, s_mqtt_user, sizeof(new_muser)) == 0))
    {
        (void)snprintf(new_mpass, sizeof(new_mpass), "%s", s_mqtt_pass);
    }

    save_wifi_creds_to_nvs(new_ssid, new_pass);
    save_mqtt_creds_to_nvs(new_mhost, new_mport, new_muser, new_mpass);
    html_escape_copy(escaped_ssid, escaped_ssid_size, s_wifi_ssid);
    html_escape_copy(escaped_host, escaped_host_size, s_mqtt_host);

    (void)snprintf(
        body_buf,
        body_buf_size,
        "<!DOCTYPE html><html lang=\"vi\"><head><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        "<title>EcoGrow &#272;&#227; L&#432;u</title><style>"
        "body{font-family:system-ui,-apple-system,sans-serif;background:linear-gradient(160deg,#ecfdf5,#f0fdf4);margin:0;padding:24px;color:#064e3b}"
        ".card{max-width:380px;margin:24px auto;background:#fff;border:1px solid #d1fae5;border-radius:18px;padding:26px;text-align:center;box-shadow:0 12px 28px rgba(6,95,70,.09)}"
        ".ok{width:52px;height:52px;margin:0 auto 12px;border-radius:50%%;background:#dcfce7;display:flex;align-items:center;justify-content:center}"
        ".sp{width:22px;height:22px;margin:16px auto 0;border:3px solid #d1fae5;border-top-color:#16a34a;border-radius:50%%;animation:r .8s linear infinite}"
        "@keyframes r{to{transform:rotate(360deg)}}"
        "</style></head><body><div class=\"card\"><div class=\"ok\">"
        "<svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#16a34a\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\">"
        "<polyline points=\"20 6 9 17 4 12\"/></svg></div>"
        "<h2 style=\"margin:0 0 8px;font-size:18px\">&#272;&#227; l&#432;u Wi-Fi: %s</h2>"
        "<p style=\"margin:0 0 6px;font-size:12px;color:#047857\">MQTT: %s:%u</p>"
        "<p style=\"margin:0;font-size:13px;color:#4b5563\">ESP32 &#273;ang kh&#7903;i &#273;&#7897;ng l&#7841;i v&#224; k&#7871;t n&#7889;i...</p>"
        "<div class=\"sp\"></div></div></body></html>",
        escaped_ssid,
        escaped_host,
        (unsigned int)s_mqtt_port);

    s_portal_http.send(200, "text/html; charset=utf-8", body_buf);
    Serial.printf("[PORTAL] Da luu Wi-Fi '%s' & MQTT '%s:%u' vao NVS. Dang khoi dong lai...\n",
                  s_wifi_ssid,
                  s_mqtt_host,
                  (unsigned int)s_mqtt_port);
    s_portal_reboot_pending = true;
    s_portal_reboot_start_ms = (uint32_t)millis();
}

static void handle_portal_not_found(void)
{
    s_portal_http.sendHeader("Location", "http://192.168.4.1/", true);
    s_portal_http.send(302, "text/plain", "");
}

static void start_wifi_portal(void)
{
    if (s_portal_active)
    {
        return;
    }

    WiFi.mode(s_wifi_has_creds ? WIFI_AP_STA : WIFI_AP);
    (void)WiFi.softAP(WIFI_PORTAL_AP_SSID, WIFI_PORTAL_AP_PASS);
    scan_wifi_networks_for_portal();

    (void)s_portal_dns.start(WIFI_PORTAL_DNS_PORT, "*", WiFi.softAPIP());
    s_portal_http.on("/", HTTP_GET, handle_portal_root);
    s_portal_http.on("/scan", HTTP_GET, handle_portal_scan);
    s_portal_http.on("/save", HTTP_ANY, handle_portal_save);
    s_portal_http.onNotFound(handle_portal_not_found);
    s_portal_http.begin();

    s_portal_active = true;
    Serial.printf("[WIFI] Captive Portal BAT! Ket noi Wi-Fi '%s' (MK: %s) -> http://%s\n",
                  WIFI_PORTAL_AP_SSID,
                  WIFI_PORTAL_AP_PASS,
                  WiFi.softAPIP().toString().c_str());
}

static void stop_wifi_portal(void)
{
    if (!s_portal_active)
    {
        return;
    }

    s_portal_http.stop();
    s_portal_dns.stop();
    (void)WiFi.softAPdisconnect(true);
    WiFi.mode(WIFI_STA);
    s_portal_active = false;
    Serial.println("[WIFI] Captive Portal da TAT (da ket noi Wi-Fi thanh cong).");
}

static void poll_wifi_reset_button(uint32_t now_ms)
{
    bool is_pressed = (digitalRead(GPIO_WIFI_RESET_BTN) == LOW);

    if (is_pressed)
    {
        if (!s_reset_btn_pressed)
        {
            s_reset_btn_pressed = true;
            s_reset_btn_press_ms = now_ms;
        }
        else if ((!s_reset_btn_handled) &&
                 ((uint32_t)(now_ms - s_reset_btn_press_ms) >= WIFI_RESET_HOLD_MS))
        {
            s_reset_btn_handled = true;
            Serial.println("[WIFI] Nut BOOT duoc giu 3s -> Xoa Wi-Fi cu & mo Captive Portal...");
            clear_wifi_creds_in_nvs();
            (void)WiFi.disconnect(false);
            s_wifi_begin_called = false;
            s_wifi_offline_since_ms = 0UL;
            start_wifi_portal();
        }
    }
    else
    {
        s_reset_btn_pressed = false;
        s_reset_btn_handled = false;
    }
}

static void poll_wifi_portal(uint32_t now_ms)
{
    if (s_portal_active)
    {
        s_portal_dns.processNextRequest();
        s_portal_http.handleClient();
    }

    if (s_portal_reboot_pending &&
        ((uint32_t)(now_ms - s_portal_reboot_start_ms) >= WIFI_PORTAL_REBOOT_DELAY_MS))
    {
        ESP.restart();
    }
}

static const char *op_mode_to_str(op_mode_t mode)
{
    switch (mode)
    {
        case OP_MODE_SCHEDULE: return "schedule";
        case OP_MODE_MANUAL:   return "manual";
        case OP_MODE_AUTO:
        default:               return "auto";
    }
}

static const char *phase_to_str(zone_phase_t phase)
{
    switch (phase)
    {
        case PHASE_QUEUED:             return "QUEUED";
        case PHASE_WATER_FULL:         return "WATER_FULL";
        case PHASE_WATER_PRIME:        return "WATER_PRIME";
        case PHASE_CHECK_INFILTRATION: return "CHECK_INFILTRATION";
        case PHASE_WAIT_RAIN:          return "WAIT_RAIN";
        case PHASE_WATER_REMAIN:       return "WATER_REMAIN";
        case PHASE_FAULT_RETRY_WAIT:   return "FAULT_RETRY_WAIT";
        case PHASE_FAULT_LOCKED:       return "FAULT_LOCKED";
        case PHASE_IDLE:
        default:                       return "IDLE";
    }
}

static const char *fault_to_str(fault_code_t fault)
{
    switch (fault)
    {
        case FAULT_SENSOR_ADC_LOW:        return "ADC_LOW";
        case FAULT_SENSOR_ADC_HIGH:       return "ADC_HIGH";
        case FAULT_NO_MOISTURE_RISE_WARN: return "NO_MOISTURE_RISE_WARN";
        case FAULT_NO_MOISTURE_RISE_LOCKED: return "NO_MOISTURE_RISE_LOCKED";
        case FAULT_NONE:
        default:                          return "NONE";
    }
}

static void mqtt_message_callback(char *topic, byte *payload, unsigned int length)
{
    static char msg_buf[MQTT_PAYLOAD_BUF_SIZE];
    uint16_t copy_len = 0U;
    uint32_t now_ms = (uint32_t)millis();
    size_t prefix_len = strlen(TOPIC_PREFIX);

    if ((topic != NULL) && (payload != NULL) && (length > 0U) &&
        (strncmp(topic, TOPIC_PREFIX, prefix_len) == 0) &&
        (topic[prefix_len] == '/'))
    {
        const char *sub = &topic[prefix_len + 1U];
        unsigned int parsed_zone = 0U;
        char zone_action[16];
        bool is_valve_set = false;
        bool is_zone_cfg = false;
        bool is_zone_mode = false;
        bool is_zone_cal = false;
        uint8_t zone_idx = 0U;

        (void)memset(zone_action, 0, sizeof(zone_action));
        if (sscanf(sub, "valve/%u/%15s", &parsed_zone, zone_action) == 2)
        {
            if ((parsed_zone >= 1U) && (parsed_zone <= IRRIGATION_ZONE_COUNT) &&
                (strncmp(zone_action, "set", 4U) == 0))
            {
                zone_idx = (uint8_t)(parsed_zone - 1U);
                is_valve_set = true;
            }
        }
        else if (sscanf(sub, "zone/%u/%15s", &parsed_zone, zone_action) == 2)
        {
            if ((parsed_zone >= 1U) && (parsed_zone <= IRRIGATION_ZONE_COUNT))
            {
                zone_idx = (uint8_t)(parsed_zone - 1U);
                if (strncmp(zone_action, "config", 7U) == 0)
                {
                    is_zone_cfg = true;
                }
                else if (strncmp(zone_action, "mode", 5U) == 0)
                {
                    is_zone_mode = true;
                }
                else if (strncmp(zone_action, "calibrate", 10U) == 0)
                {
                    is_zone_cal = true;
                }
                else
                {
                    /* Unhandled zone subtopic */
                }
            }
        }
        else
        {
            /* Non-zone system topic handled below */
        }

        copy_len = (length < (MQTT_PAYLOAD_BUF_SIZE - 1U))
                       ? (uint16_t)length
                       : (uint16_t)(MQTT_PAYLOAD_BUF_SIZE - 1U);
        (void)memcpy(msg_buf, payload, copy_len);
        msg_buf[copy_len] = '\0';

#if ARDUINOJSON_VERSION_MAJOR >= 7
        JsonDocument doc;
#else
        StaticJsonDocument<1536> doc;
#endif
        DeserializationError err = deserializeJson(doc, msg_buf);
        if (err == DeserializationError::Ok)
        {
            if (is_valve_set)
            {
                const char *state_str = doc["state"] | "OFF";
                uint16_t dur_min = (uint16_t)(doc["durationMin"] | DEFAULT_WATERING_MIN);
                valve_state_t target = (strncmp(state_str, "ON", 3U) == 0)
                                           ? VALVE_OPEN
                                           : VALVE_CLOSED;

                if (irrigation_set_valve(&s_ctrl, zone_idx, target, dur_min, now_ms) == IRRIGATION_OK)
                {
                    apply_valve_gpio(zone_idx, (target == VALVE_OPEN));
                    s_force_state_publish = true;
                }
            }
            else if (is_zone_cfg)
            {
                uint8_t min_pct = (uint8_t)(doc["minMoisture"] | DEFAULT_MIN_MOISTURE_PCT);
                uint8_t max_pct = (uint8_t)(doc["maxMoisture"] | DEFAULT_MAX_MOISTURE_PCT);
                uint16_t dur_min = (uint16_t)(doc["durationMin"] | DEFAULT_WATERING_MIN);
                bool changed_mode = false;

                if (doc.containsKey("relayGpio"))
                {
                    uint8_t r_pin = (uint8_t)(doc["relayGpio"] | 0U);
                    if (is_valid_relay_gpio(r_pin) && (r_pin != s_relay_pins[zone_idx]))
                    {
                        (void)irrigation_set_valve(&s_ctrl, zone_idx, VALVE_CLOSED, 0U, now_ms);
                        apply_valve_gpio(zone_idx, false);
                        s_relay_pins[zone_idx] = r_pin;
                        pinMode(r_pin, OUTPUT);
                        digitalWrite(r_pin, (uint8_t)RELAY_INACTIVE_LEVEL);
                    }
                    if (is_valid_relay_gpio(r_pin))
                    {
                        s_zone_enabled[zone_idx] = true;
                    }
                }
                if (doc.containsKey("hasSensor"))
                {
                    s_zone_has_sensor[zone_idx] = doc["hasSensor"].as<bool>();
                    if (!s_zone_has_sensor[zone_idx])
                    {
                        s_sensor_pins[zone_idx] = 0U;
                        s_soil_sensor_valid[zone_idx] = false;
                        s_soil_raw_last[zone_idx] = 0U;
                    }
                    changed_mode = true;
                }
                if (doc.containsKey("sensorGpio") && s_zone_has_sensor[zone_idx])
                {
                    uint8_t s_pin = (uint8_t)(doc["sensorGpio"] | 0U);
                    if (is_valid_sensor_gpio(s_pin))
                    {
                        s_sensor_pins[zone_idx] = s_pin;
                    }
                }
                if (doc.containsKey("smartMode") || changed_mode)
                {
                    bool smart_m = doc.containsKey("smartMode")
                                       ? doc["smartMode"].as<bool>()
                                       : s_ctrl.zones[zone_idx].smart_mode;
                    (void)irrigation_set_zone_mode(&s_ctrl, zone_idx, smart_m, s_zone_has_sensor[zone_idx]);
                }

                if (irrigation_set_zone_thresholds(&s_ctrl, zone_idx, min_pct, max_pct, dur_min) == IRRIGATION_OK)
                {
                    save_config_to_nvs();
                    s_force_state_publish = true;
                }
                else
                {
                    queue_alert("WARN", "INVALID_THRESHOLD_GAP", zone_idx, now_ms);
                }
            }

            else if (is_zone_mode)
            {
                bool smart_m = doc["smartMode"] | true;
                (void)irrigation_set_zone_mode(&s_ctrl, zone_idx, smart_m, s_zone_has_sensor[zone_idx]);
                save_config_to_nvs();
                s_force_state_publish = true;
            }
            else if (is_zone_cal)
            {
                    const char *action = doc["action"] | "";
                    if (strncmp(action, "reset", 6U) == 0)
                    {
                        (void)irrigation_reset_zone_soil_calibration(&s_ctrl, zone_idx);
                        save_config_to_nvs();
                        queue_alert("INFO", "CAL_RESET_DEFAULT", zone_idx, now_ms);
                        s_force_state_publish = true;
                    }
                    else if (strncmp(action, "set", 4U) == 0)
                    {
                        uint16_t dry_r = (uint16_t)(doc["dryRaw"] | SOIL_DRY_RAW);
                        uint16_t wet_r = (uint16_t)(doc["wetRaw"] | SOIL_WET_RAW);
                        if (irrigation_set_zone_soil_calibration(&s_ctrl, zone_idx, dry_r, wet_r) == IRRIGATION_OK)
                        {
                            save_config_to_nvs();
                            queue_alert("INFO", "CAL_SAVED", zone_idx, now_ms);
                            s_force_state_publish = true;
                        }
                        else
                        {
                            queue_alert("WARN", "CAL_INVALID_RANGE", zone_idx, now_ms);
                        }
                    }
                    else if (strncmp(action, "capture_dry", 12U) == 0)
                    {
                        uint16_t raw_now = 0U;
                        if (sample_zone_raw_adc(zone_idx, NULL, &raw_now))
                        {
                            s_soil_raw_last[zone_idx] = raw_now;
                            if (irrigation_set_zone_soil_calibration(&s_ctrl,
                                                                     zone_idx,
                                                                     raw_now,
                                                                     s_ctrl.zones[zone_idx].soil_wet_raw) == IRRIGATION_OK)
                            {
                                save_config_to_nvs();
                                queue_alert("INFO", "CAL_DRY_SAVED", zone_idx, now_ms);
                                s_force_state_publish = true;
                            }
                            else
                            {
                                queue_alert("WARN", "CAL_INVALID_RANGE", zone_idx, now_ms);
                            }
                        }
                        else
                        {
                            queue_alert("WARN", "CAL_INVALID_RANGE", zone_idx, now_ms);
                        }
                    }
                    else if (strncmp(action, "capture_wet", 12U) == 0)
                    {
                        uint16_t raw_now = 0U;
                        if (sample_zone_raw_adc(zone_idx, NULL, &raw_now))
                        {
                            s_soil_raw_last[zone_idx] = raw_now;
                            if (irrigation_set_zone_soil_calibration(&s_ctrl,
                                                                     zone_idx,
                                                                     s_ctrl.zones[zone_idx].soil_dry_raw,
                                                                     raw_now) == IRRIGATION_OK)
                            {
                                save_config_to_nvs();
                                queue_alert("INFO", "CAL_WET_SAVED", zone_idx, now_ms);
                                s_force_state_publish = true;
                            }
                            else
                            {
                                queue_alert("WARN", "CAL_INVALID_RANGE", zone_idx, now_ms);
                            }
                        }
                        else
                        {
                            queue_alert("WARN", "CAL_INVALID_RANGE", zone_idx, now_ms);
                        }
                    }
                }
            if (strcmp(sub, "mode/set") == 0)
            {
                const char *mode_str = doc["mode"] | "auto";
                if (strncmp(mode_str, "manual", 7U) == 0)
                {
                    s_op_mode = OP_MODE_MANUAL;
                }
                else if (strncmp(mode_str, "schedule", 9U) == 0)
                {
                    s_op_mode = OP_MODE_SCHEDULE;
                }
                else
                {
                    s_op_mode = OP_MODE_AUTO;
                }
                save_config_to_nvs();
                s_force_state_publish = true;
            }

            if (strcmp(sub, "system/config") == 0)
            {
                irrigation_sys_config_t cfg = s_ctrl.sys_cfg;
                cfg.infiltration_delay_sec = (uint32_t)(doc["infiltrationDelayMin"] | DEFAULT_INFILTRATION_DELAY_MIN) * SEC_PER_MINUTE;
                cfg.wait_rain_sec = (uint32_t)(doc["waitRainMin"] | DEFAULT_WAIT_RAIN_TIME_MIN) * SEC_PER_MINUTE;
                cfg.fault_retry_sec = (uint32_t)(doc["faultRetryMin"] | DEFAULT_FAULT_RETRY_DELAY_MIN) * SEC_PER_MINUTE;
                cfg.max_valve_on_sec = (uint32_t)(doc["maxValveOnMin"] | DEFAULT_MAX_VALVE_ON_MIN) * SEC_PER_MINUTE;
                cfg.min_moisture_delta_pct = (uint8_t)(doc["minMoistureDelta"] | DEFAULT_MIN_MOISTURE_DELTA_PCT);
                cfg.rain_prob_threshold_pct = (uint8_t)(doc["rainProbThreshold"] | DEFAULT_RAIN_PROB_THRESHOLD_PCT);
                cfg.emergency_dry_pct = (uint8_t)(doc["emergencyDryPct"] | DEFAULT_EMERGENCY_DRY_PCT);
                cfg.sequential_queue = doc["sequentialQueue"] | true;
                cfg.midday_guard = doc["middayGuard"] | true;
                cfg.skip_rain = doc["skipRain"] | cfg.skip_rain;
                cfg.hot_boost = doc["hotBoost"] | cfg.hot_boost;
                cfg.cool_reduce = doc["coolReduce"] | cfg.cool_reduce;

                bool coords_changed = false;
                if (doc.containsKey("lat"))
                {
                    float next_lat = doc["lat"].as<float>();
                    if ((next_lat > s_weather_lat + 0.0005f) || (next_lat < s_weather_lat - 0.0005f))
                    {
                        s_weather_lat = next_lat;
                        coords_changed = true;
                    }
                }
                if (doc.containsKey("lon"))
                {
                    float next_lon = doc["lon"].as<float>();
                    if ((next_lon > s_weather_lon + 0.0005f) || (next_lon < s_weather_lon - 0.0005f))
                    {
                        s_weather_lon = next_lon;
                        coords_changed = true;
                    }
                }
                if (coords_changed)
                {
                    s_last_weather_ms = 0UL;
                }

                if (irrigation_set_sys_config(&s_ctrl, &cfg) == IRRIGATION_OK)
                {
                    save_config_to_nvs();
                }
                else
                {
                    queue_alert("WARN", "INVALID_SYS_CONFIG", (uint8_t)IRRIGATION_NO_ACTIVE_ZONE, now_ms);
                }
            }

            if (strcmp(sub, "emergency/stop") == 0)
            {
                bool active = doc["active"] | true;
                if (active)
                {
                    uint32_t dur_sec = (uint32_t)(doc["durationSec"] |
                                                  ((uint32_t)DEFAULT_EMERGENCY_STOP_MIN * SEC_PER_MINUTE));
                    uint8_t changed_mask = 0U;
                    (void)irrigation_emergency_stop_all(&s_ctrl, dur_sec, now_ms, &changed_mask);
                    sync_all_valve_gpios();
                    queue_alert("WARN", "EMERGENCY_STOP", (uint8_t)IRRIGATION_NO_ACTIVE_ZONE, now_ms);
                    s_force_state_publish = true;
                }
                else
                {
                    (void)irrigation_clear_emergency_stop(&s_ctrl);
                    queue_alert("INFO", "EMERGENCY_STOP_CLEARED", (uint8_t)IRRIGATION_NO_ACTIVE_ZONE, now_ms);
                    s_force_state_publish = true;
                }
            }

            if (strcmp(sub, "fault/reset") == 0)
            {
                bool reset_all = doc["all"] | false;
                uint8_t z_num = (uint8_t)(doc["zone"] | 1U);
                uint8_t z_idx = (z_num > 0U) ? (uint8_t)(z_num - 1U) : 0U;

                if (irrigation_reset_fault(&s_ctrl, z_idx, reset_all) == IRRIGATION_OK)
                {
                    sync_all_valve_gpios();
                    queue_alert("INFO",
                                "FAULT_RESET",
                                reset_all ? (uint8_t)IRRIGATION_NO_ACTIVE_ZONE : z_idx,
                                now_ms);
                    s_force_state_publish = true;
                }
            }

            if ((strcmp(sub, "hardware/config") == 0) && doc["zones"].is<JsonArray>())
            {
                bool next_enabled[IRRIGATION_ZONE_COUNT] = { false, false, false, false, false, false };
                uint8_t next_relay[IRRIGATION_ZONE_COUNT] = { 0U, 0U, 0U, 0U, 0U, 0U };
                bool next_has_sensor[IRRIGATION_ZONE_COUNT] = { false, false, false, false, false, false };
                uint8_t next_sensor[IRRIGATION_ZONE_COUNT] = { 0U, 0U, 0U, 0U, 0U, 0U };
                uint8_t z_i = 0U;

                JsonArray zarr = doc["zones"].as<JsonArray>();
                for (JsonObject item : zarr)
                {
                    uint8_t z_id = (uint8_t)(item["id"] | 0U);
                    if ((z_id >= 1U) && (z_id <= IRRIGATION_ZONE_COUNT))
                    {
                        uint8_t idx = (uint8_t)(z_id - 1U);
                        uint8_t r_pin = (uint8_t)(item["r"] | 0U);
                        uint8_t s_pin = (uint8_t)(item["s"] | 0U);
                        if (is_valid_relay_gpio(r_pin))
                        {
                            next_enabled[idx] = true;
                            next_relay[idx] = r_pin;
                            if (is_valid_sensor_gpio(s_pin))
                            {
                                next_has_sensor[idx] = true;
                                next_sensor[idx] = s_pin;
                            }
                        }
                    }
                }

                for (z_i = 0U; z_i < IRRIGATION_ZONE_COUNT; z_i++)
                {
                    bool was_enabled = s_zone_enabled[z_i];
                    uint8_t old_relay = s_relay_pins[z_i];
                    bool relay_changed = (!next_enabled[z_i]) || (next_relay[z_i] != old_relay);

                    if (relay_changed)
                    {
                        (void)irrigation_set_valve(&s_ctrl, z_i, VALVE_CLOSED, 0U, now_ms);
                        apply_valve_gpio(z_i, false);
                    }

                    s_zone_enabled[z_i] = next_enabled[z_i];
                    if (next_enabled[z_i])
                    {
                        s_relay_pins[z_i] = next_relay[z_i];
                        if ((!was_enabled) || (next_relay[z_i] != old_relay))
                        {
                            pinMode(next_relay[z_i], OUTPUT);
                            digitalWrite(next_relay[z_i], (uint8_t)RELAY_INACTIVE_LEVEL);
                        }
                    }

                    s_zone_has_sensor[z_i] = next_has_sensor[z_i];
                    s_sensor_pins[z_i] = next_has_sensor[z_i] ? next_sensor[z_i] : 0U;
                    if (!next_has_sensor[z_i])
                    {
                        s_soil_sensor_valid[z_i] = false;
                        s_soil_raw_last[z_i] = 0U;
                    }

                    (void)irrigation_set_zone_mode(&s_ctrl,
                                                   z_i,
                                                   s_ctrl.zones[z_i].smart_mode,
                                                   s_zone_has_sensor[z_i]);
                }
                save_config_to_nvs();
                s_force_state_publish = true;
                Serial.println("[HW] Da cap nhat cau hinh chan GPIO tu Web va luu vao NVS.");
            }

            if ((strcmp(sub, "schedule/set") == 0) && doc.is<JsonArray>())
            {
                JsonArray arr = doc.as<JsonArray>();
                uint8_t count = 0U;
                for (JsonObject item : arr)
                {
                    if (count >= MAX_LOCAL_SCHEDULES)
                    {
                        break;
                    }
                    uint8_t z_num = item.containsKey("zone")
                                        ? (uint8_t)(item["zone"] | 1U)
                                        : (uint8_t)(item["zoneId"] | 1U);
                    uint8_t sch_hour = 6U;
                    uint8_t sch_min = 0U;
                    uint8_t sch_mask = 0x7FU;
                    uint16_t sch_dur = (uint16_t)DEFAULT_WATERING_MIN;

                    if (item.containsKey("hour"))
                    {
                        unsigned int h_val = (unsigned int)(item["hour"] | 6U);
                        unsigned int m_val = (unsigned int)(item["minute"] | 0U);
                        sch_hour = (h_val < 24U) ? (uint8_t)h_val : 6U;
                        sch_min = (m_val < 60U) ? (uint8_t)m_val : 0U;
                    }
                    else if (item["time"].is<const char *>())
                    {
                        const char *time_str = item["time"].as<const char *>();
                        unsigned int h_val = 6U;
                        unsigned int m_val = 0U;
                        if ((time_str != NULL) && (sscanf(time_str, "%u:%u", &h_val, &m_val) == 2))
                        {
                            sch_hour = (h_val < 24U) ? (uint8_t)h_val : 6U;
                            sch_min = (m_val < 60U) ? (uint8_t)m_val : 0U;
                        }
                    }

                    if (item.containsKey("daysMask"))
                    {
                        sch_mask = (uint8_t)(item["daysMask"] | 0x7FU);
                    }
                    else if (item["days"].is<JsonArray>())
                    {
                        uint8_t parsed_mask = 0U;
                        JsonArray darr = item["days"].as<JsonArray>();
                        for (JsonVariant dv : darr)
                        {
                            const char *d = dv.as<const char *>();
                            if (d != NULL)
                            {
                                if (strncmp(d, "CN", 3U) == 0) { parsed_mask |= (uint8_t)(1U << 0U); }
                                else if (strncmp(d, "T2", 3U) == 0) { parsed_mask |= (uint8_t)(1U << 1U); }
                                else if (strncmp(d, "T3", 3U) == 0) { parsed_mask |= (uint8_t)(1U << 2U); }
                                else if (strncmp(d, "T4", 3U) == 0) { parsed_mask |= (uint8_t)(1U << 3U); }
                                else if (strncmp(d, "T5", 3U) == 0) { parsed_mask |= (uint8_t)(1U << 4U); }
                                else if (strncmp(d, "T6", 3U) == 0) { parsed_mask |= (uint8_t)(1U << 5U); }
                                else if (strncmp(d, "T7", 3U) == 0) { parsed_mask |= (uint8_t)(1U << 6U); }
                            }
                        }
                        sch_mask = (parsed_mask != 0U) ? parsed_mask : 0x7FU;
                    }

                    if (item.containsKey("durationMin"))
                    {
                        sch_dur = (uint16_t)(item["durationMin"] | DEFAULT_WATERING_MIN);
                    }
                    else if (item.containsKey("duration"))
                    {
                        sch_dur = (uint16_t)(item["duration"] | DEFAULT_WATERING_MIN);
                    }

                    s_schedules[count].enabled = item["enabled"] | true;
                    s_schedules[count].zone_id = ((z_num > 0U) && (z_num <= IRRIGATION_ZONE_COUNT))
                                                     ? (uint8_t)(z_num - 1U)
                                                     : 0U;
                    s_schedules[count].hour = sch_hour;
                    s_schedules[count].minute = sch_min;
                    s_schedules[count].days_mask = sch_mask;
                    s_schedules[count].duration_min = sch_dur;
                    s_schedules[count].last_triggered_yday = -1;
                    count++;
                }
                s_schedule_count = count;
                save_schedules_to_nvs();
            }
        }
    }
}

static void ensure_network_nonblocking(uint32_t now_ms)
{
    char client_id[MQTT_CLIENT_ID_BUF_SIZE];
    char sub_topic[MQTT_TOPIC_BUF_SIZE];
    char status_topic[MQTT_TOPIC_BUF_SIZE];

    if (!s_wifi_has_creds)
    {
        if (!s_portal_active)
        {
            start_wifi_portal();
        }
        return;
    }

    if (WiFi.status() != WL_CONNECTED)
    {
        if (s_wifi_offline_since_ms == 0UL)
        {
            s_wifi_offline_since_ms = now_ms;
        }
        if (!s_was_offline)
        {
            s_was_offline = true;
            queue_alert("WARN", "NETWORK_OFFLINE", (uint8_t)IRRIGATION_NO_ACTIVE_ZONE, now_ms);
        }
        if ((!s_portal_active) &&
            ((uint32_t)(now_ms - s_wifi_offline_since_ms) >= WIFI_PORTAL_FAIL_FALLBACK_MS))
        {
            start_wifi_portal();
        }
        if ((!s_wifi_begin_called) ||
            ((uint32_t)(now_ms - s_last_wifi_retry_ms) >= WIFI_RETRY_INTERVAL_MS))
        {
            s_last_wifi_retry_ms = now_ms;
            s_wifi_begin_called = true;
            WiFi.mode(s_portal_active ? WIFI_AP_STA : WIFI_STA);
            WiFi.begin(s_wifi_ssid, s_wifi_pass);
        }
        return;
    }

    s_wifi_offline_since_ms = 0UL;
    if (s_portal_active)
    {
        stop_wifi_portal();
        Serial.printf("[WIFI] Da ket noi '%s' -> IP: %s\n",
                      s_wifi_ssid,
                      WiFi.localIP().toString().c_str());
    }

    if (!s_ntp_configured)
    {
        s_ntp_configured = true;
        configTime(NTP_GMT_OFFSET_SEC, 0L, "pool.ntp.org", "time.nist.gov");
    }

    if (!s_mqtt.connected())
    {
        if ((s_last_mqtt_retry_ms != 0UL) &&
            ((uint32_t)(now_ms - s_last_mqtt_retry_ms) < MQTT_RETRY_INTERVAL_MS))
        {
            return;
        }
        s_last_mqtt_retry_ms = now_ms;

        (void)snprintf(client_id,
                       sizeof(client_id),
                       "ecogrow-esp32-%08lx",
                       (unsigned long)ESP.getEfuseMac());

        bool mqtt_ok = false;
        (void)snprintf(status_topic, sizeof(status_topic), "%s/status", TOPIC_PREFIX);
        (void)esp_task_wdt_reset();
        if (s_mqtt_user[0] != '\0')
        {
            mqtt_ok = s_mqtt.connect(client_id,
                                     s_mqtt_user,
                                     s_mqtt_pass,
                                     status_topic,
                                     1U,
                                     true,
                                     "{\"online\":false}");
        }
        else
        {
            mqtt_ok = s_mqtt.connect(client_id,
                                     status_topic,
                                     1U,
                                     true,
                                     "{\"online\":false}");
        }
        (void)esp_task_wdt_reset();

        if (mqtt_ok)
        {
            Serial.printf("[MQTT] Ket noi thanh cong toi %s:%u\n",
                          s_mqtt_host,
                          (unsigned int)s_mqtt_port);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/valve/+/set", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/zone/+/+", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/mode/set", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/system/config", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/schedule/set", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/emergency/stop", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/fault/reset", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/hardware/config", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);

            (void)snprintf(status_topic, sizeof(status_topic), "%s/status", TOPIC_PREFIX);
            (void)s_mqtt.publish(status_topic, "{\"online\":true}", true);

            if (s_was_offline)
            {
                s_was_offline = false;
                queue_alert("INFO", "NETWORK_RESTORED", (uint8_t)IRRIGATION_NO_ACTIVE_ZONE, now_ms);
            }
            flush_alert_queue();
        }
        else
        {
            Serial.printf("[MQTT] Ket noi %s:%u that bai, rc=%d\n",
                          s_mqtt_host,
                          (unsigned int)s_mqtt_port,
                          s_mqtt.state());
        }
    }
    else
    {
        flush_alert_queue();
    }
}

static void maybe_fetch_weather(uint32_t now_ms)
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

static void evaluate_local_schedules(uint32_t now_ms)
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

static void publish_telemetry_and_state(uint32_t now_ms, const uint8_t * const soils)
{
    char topic[MQTT_TOPIC_BUF_SIZE];
    uint8_t idx = 0U;
    size_t offset = 0U;
    int written = 0;

    if (!s_mqtt.connected())
    {
        return;
    }

    written = snprintf(s_mqtt_tx_buf, sizeof(s_mqtt_tx_buf), "{\"soil\":[");
    offset = ((written > 0) && ((size_t)written < sizeof(s_mqtt_tx_buf))) ? (size_t)written : 0U;
    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        if (idx > 0U)
        {
            written = snprintf(&s_mqtt_tx_buf[offset], sizeof(s_mqtt_tx_buf) - offset, ",");
            if ((written > 0) && ((size_t)written < (sizeof(s_mqtt_tx_buf) - offset)))
            {
                offset += (size_t)written;
            }
        }
        if (s_zone_enabled[idx] && s_zone_has_sensor[idx] && s_soil_sensor_valid[idx])
        {
            written = snprintf(&s_mqtt_tx_buf[offset], sizeof(s_mqtt_tx_buf) - offset, "%u", (unsigned int)soils[idx]);
        }
        else
        {
            written = snprintf(&s_mqtt_tx_buf[offset], sizeof(s_mqtt_tx_buf) - offset, "null");
        }
        if ((written > 0) && ((size_t)written < (sizeof(s_mqtt_tx_buf) - offset)))
        {
            offset += (size_t)written;
        }
    }
    written = snprintf(&s_mqtt_tx_buf[offset], sizeof(s_mqtt_tx_buf) - offset, "],\"soilRaw\":[");
    if ((written > 0) && ((size_t)written < (sizeof(s_mqtt_tx_buf) - offset)))
    {
        offset += (size_t)written;
    }
    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        if (idx > 0U)
        {
            written = snprintf(&s_mqtt_tx_buf[offset], sizeof(s_mqtt_tx_buf) - offset, ",");
            if ((written > 0) && ((size_t)written < (sizeof(s_mqtt_tx_buf) - offset)))
            {
                offset += (size_t)written;
            }
        }
        if (s_zone_enabled[idx] && s_zone_has_sensor[idx])
        {
            written = snprintf(&s_mqtt_tx_buf[offset], sizeof(s_mqtt_tx_buf) - offset, "%u", (unsigned int)s_soil_raw_last[idx]);
        }
        else
        {
            written = snprintf(&s_mqtt_tx_buf[offset], sizeof(s_mqtt_tx_buf) - offset, "null");
        }
        if ((written > 0) && ((size_t)written < (sizeof(s_mqtt_tx_buf) - offset)))
        {
            offset += (size_t)written;
        }
    }
    written = snprintf(&s_mqtt_tx_buf[offset], sizeof(s_mqtt_tx_buf) - offset, "]}");
    if ((written > 0) && ((size_t)written < (sizeof(s_mqtt_tx_buf) - offset)))
    {
        (void)snprintf(topic, sizeof(topic), "%s/sensors", TOPIC_PREFIX);
        (void)s_mqtt.publish(topic, s_mqtt_tx_buf);
    }

    written = snprintf(
        s_mqtt_tx_buf,
        sizeof(s_mqtt_tx_buf),
        "{\"mode\":\"%s\",\"uptime\":%lu,\"weatherValid\":%s,\"rainProb\":%u,"
        "\"emergencyStop\":%s,\"emergencyRemainingSec\":%lu,"
        "\"activeQueueZone\":%u,\"zones\":[",
        op_mode_to_str(s_op_mode),
        (unsigned long)(now_ms / MS_PER_SECOND),
        s_ctrl.weather.valid ? "true" : "false",
        (unsigned int)s_ctrl.weather.rain_prob_pct,
        s_ctrl.emergency_stop_active ? "true" : "false",
        (unsigned long)irrigation_get_emergency_remaining_sec(&s_ctrl, now_ms),
        (s_ctrl.active_queue_zone == IRRIGATION_NO_ACTIVE_ZONE)
            ? 0U
            : (unsigned int)(s_ctrl.active_queue_zone + 1U));
    offset = ((written > 0) && ((size_t)written < sizeof(s_mqtt_tx_buf))) ? (size_t)written : 0U;
    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        uint32_t rem_sec = irrigation_get_zone_remaining_sec(&s_ctrl, idx, now_ms);
        uint32_t phase_rem_sec = irrigation_get_zone_phase_remaining_sec(&s_ctrl, idx, now_ms);
        written = snprintf(
            &s_mqtt_tx_buf[offset],
            sizeof(s_mqtt_tx_buf) - offset,
            "%s{\"id\":%u,\"open\":%s,\"remainingSec\":%lu,\"phaseRemainingSec\":%lu,"
            "\"phase\":\"%s\",\"fault\":\"%s\","
            "\"faultCount\":%u,\"rainDetected\":%s,\"smart\":%s,"
            "\"dryRaw\":%u,\"wetRaw\":%u}",
            (idx > 0U) ? "," : "",
            (unsigned int)(idx + 1U),
            (s_ctrl.zones[idx].state == VALVE_OPEN) ? "true" : "false",
            (unsigned long)rem_sec,
            (unsigned long)phase_rem_sec,
            phase_to_str(s_ctrl.zones[idx].phase),
            fault_to_str(s_ctrl.zones[idx].fault_code),
            (unsigned int)s_ctrl.zones[idx].fault_count,
            s_ctrl.zones[idx].rain_detected ? "true" : "false",
            s_ctrl.zones[idx].smart_mode ? "true" : "false",
            (unsigned int)s_ctrl.zones[idx].soil_dry_raw,
            (unsigned int)s_ctrl.zones[idx].soil_wet_raw);
        if ((written > 0) && ((size_t)written < (sizeof(s_mqtt_tx_buf) - offset)))
        {
            offset += (size_t)written;
        }
    }
    written = snprintf(&s_mqtt_tx_buf[offset], sizeof(s_mqtt_tx_buf) - offset, "]}");
    if ((written > 0) && ((size_t)written < (sizeof(s_mqtt_tx_buf) - offset)))
    {
        (void)snprintf(topic, sizeof(topic), "%s/state", TOPIC_PREFIX);
        (void)s_mqtt.publish(topic, s_mqtt_tx_buf);
    }

    written = snprintf(s_mqtt_tx_buf,
                       sizeof(s_mqtt_tx_buf),
                       "{\"online\":true,\"rssi\":%ld,\"uptime\":%lu}",
                       (long)WiFi.RSSI(),
                       (unsigned long)(now_ms / MS_PER_SECOND));
    if ((written > 0) && ((size_t)written < sizeof(s_mqtt_tx_buf)))
    {
        (void)snprintf(topic, sizeof(topic), "%s/status", TOPIC_PREFIX);
        (void)s_mqtt.publish(topic, s_mqtt_tx_buf);
    }
}

/* -------------------------------------------------------------------------- */
/* Arduino Entry Points                                                       */
/* -------------------------------------------------------------------------- */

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
