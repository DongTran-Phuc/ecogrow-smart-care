/**
 * @file    esp32_firmware_sample.ino
 * @brief   ESP32 Arduino target adapter for EcoGrow Smart Care v2 (MISRA-C core).
 *          Offline-first: non-blocking Wi-Fi/MQTT, Hardware Watchdog (8s),
 *          NTP schedule engine, NVS persistence, direct Open-Meteo fetch + cache,
 *          and offline alert ring-buffer.
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-15
 * @copyright MIT License
 *
 * Required Arduino IDE libraries:
 *   1. PubSubClient (by Nick O'Leary)
 *   2. ArduinoJson (by Benoit Blanchon, v6+)
 * Built-in ESP32 Core libraries: WiFi, HTTPClient, Preferences, esp_task_wdt, time
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <esp_idf_version.h>
#include <esp_task_wdt.h>
#include <time.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "include/irrigation_config.h"
#include "include/irrigation_ctrl.h"

/* -------------------------------------------------------------------------- */
/* Wi-Fi, MQTT & Weather Configuration                                        */
/* -------------------------------------------------------------------------- */

static const char WIFI_SSID[]    = "TEN_WIFI_NHA_BAN";
static const char WIFI_PASS[]    = "MAT_KHAU_WIFI";
static const char MQTT_BROKER[]  = "broker.hivemq.com";
static const uint16_t MQTT_PORT  = 1883U;
static const char TOPIC_PREFIX[] = "ecogrow/esp32";

#define MAX_LOCAL_SCHEDULES        (12U)
#define WIFI_RETRY_INTERVAL_MS     (15000UL)
#define MQTT_RETRY_INTERVAL_MS     (10000UL)
#define WEATHER_FETCH_INTERVAL_MS  (1800000UL) /* 30 minutes */
#define SCHEDULE_CHECK_INTERVAL_MS (15000UL)
#define NTP_GMT_OFFSET_SEC         (25200L)    /* UTC+7 (Asia/Bangkok) */

/* -------------------------------------------------------------------------- */
/* Hardware Pin Lookup Tables                                                 */
/* -------------------------------------------------------------------------- */

static const uint8_t RELAY_PINS[IRRIGATION_ZONE_COUNT] =
{
    GPIO_RELAY_VALVE_1,
    GPIO_RELAY_VALVE_2,
    GPIO_RELAY_VALVE_3
};

static const uint8_t SOIL_PINS[IRRIGATION_ZONE_COUNT] =
{
    GPIO_SOIL_SENSOR_1,
    GPIO_SOIL_SENSOR_2,
    GPIO_SOIL_SENSOR_3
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
static PubSubClient s_mqtt(s_esp_client);
static Preferences s_prefs;
static irrigation_ctrl_t s_ctrl;

static local_schedule_t s_schedules[MAX_LOCAL_SCHEDULES];
static uint8_t s_schedule_count = 0U;

static offline_alert_t s_alert_queue[OFFLINE_ALERT_QUEUE_SIZE];
static uint8_t s_alert_head = 0U;
static uint8_t s_alert_tail = 0U;
static uint8_t s_alert_count = 0U;

static float s_weather_lat = 21.0285f;
static float s_weather_lon = 105.8542f;

static uint32_t s_last_telemetry_ms = 0UL;
static uint32_t s_last_wifi_retry_ms = 0UL;
static uint32_t s_last_mqtt_retry_ms = 0UL;
static uint32_t s_last_weather_ms = 0UL;
static uint32_t s_last_sched_check_ms = 0UL;

static bool s_auto_mode = true;
static bool s_wifi_begin_called = false;
static bool s_ntp_configured = false;
static bool s_was_offline = false;

/* -------------------------------------------------------------------------- */
/* Private Helper Prototypes                                                  */
/* -------------------------------------------------------------------------- */

static void setup_hardware_watchdog(void);
static void apply_valve_gpio(uint8_t zone_id, bool is_open);
static void sync_all_valve_gpios(void);
static uint8_t sample_soil_moisture_and_health(uint8_t zone_id, bool * const fault_out);
static void queue_alert(const char *level, const char *code, uint8_t zone_id, uint32_t now_ms);
static void flush_alert_queue(void);
static void save_config_to_nvs(void);
static void load_config_from_nvs(void);
static void save_schedules_to_nvs(void);
static void load_schedules_from_nvs(void);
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

static void apply_valve_gpio(uint8_t zone_id, bool is_open)
{
    if (zone_id < IRRIGATION_ZONE_COUNT)
    {
        uint8_t level = is_open ? (uint8_t)RELAY_ACTIVE_LEVEL : (uint8_t)RELAY_INACTIVE_LEVEL;
        digitalWrite(RELAY_PINS[zone_id], level);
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

static uint8_t sample_soil_moisture_and_health(uint8_t zone_id, bool * const fault_out)
{
    uint16_t samples[SOIL_SAMPLE_COUNT];
    uint32_t raw_sum = 0UL;
    uint16_t avg_raw = 0U;
    uint8_t pct = 0U;
    uint8_t idx = 0U;
    bool adc_fault = false;

    if (zone_id < IRRIGATION_ZONE_COUNT)
    {
        for (idx = 0U; idx < SOIL_SAMPLE_COUNT; idx++)
        {
            samples[idx] = (uint16_t)analogRead(SOIL_PINS[zone_id]);
            raw_sum += (uint32_t)samples[idx];
            delay(4U);
        }
        avg_raw = (uint16_t)(raw_sum / (uint32_t)SOIL_SAMPLE_COUNT);
        (void)irrigation_check_adc_health(&s_ctrl, zone_id, avg_raw, &adc_fault);
        (void)irrigation_soil_average_pct(samples, (uint8_t)SOIL_SAMPLE_COUNT, &pct);
    }

    if (fault_out != NULL)
    {
        *fault_out = adc_fault;
    }
    return pct;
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
    char payload[MQTT_PAYLOAD_BUF_SIZE];

    if (!s_mqtt.connected())
    {
        return;
    }

    (void)snprintf(alert_topic, sizeof(alert_topic), "%s/alert", TOPIC_PREFIX);

    while (s_alert_count > 0U)
    {
        StaticJsonDocument<192> doc;
        doc["level"] = s_alert_queue[s_alert_head].level;
        doc["code"] = s_alert_queue[s_alert_head].code;
        doc["zone"] = (unsigned int)(s_alert_queue[s_alert_head].zone_id + 1U);
        doc["uptime"] = s_alert_queue[s_alert_head].uptime_sec;

        (void)serializeJson(doc, payload, sizeof(payload));
        if (!s_mqtt.publish(alert_topic, payload))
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
        s_weather_lat = s_prefs.getFloat("lat", s_weather_lat);
        s_weather_lon = s_prefs.getFloat("lon", s_weather_lon);
        (void)irrigation_set_sys_config(&s_ctrl, &cfg);

        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            uint8_t min_p;
            uint8_t max_p;
            uint16_t dur_m;
            (void)snprintf(key, sizeof(key), "z%u_min", (unsigned int)idx);
            min_p = s_prefs.getUChar(key, (uint8_t)DEFAULT_MIN_MOISTURE_PCT);
            (void)snprintf(key, sizeof(key), "z%u_max", (unsigned int)idx);
            max_p = s_prefs.getUChar(key, (uint8_t)DEFAULT_MAX_MOISTURE_PCT);
            (void)snprintf(key, sizeof(key), "z%u_dur", (unsigned int)idx);
            dur_m = s_prefs.getUShort(key, (uint16_t)DEFAULT_WATERING_MIN);
            (void)irrigation_set_zone_thresholds(&s_ctrl, idx, min_p, max_p, dur_m);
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
    char msg_buf[MQTT_PAYLOAD_BUF_SIZE];
    char expected_topic[MQTT_TOPIC_BUF_SIZE];
    uint16_t copy_len = 0U;
    uint8_t zone_idx = 0U;
    uint32_t now_ms = (uint32_t)millis();

    if ((topic != NULL) && (payload != NULL) && (length > 0U))
    {
        copy_len = (length < (MQTT_PAYLOAD_BUF_SIZE - 1U))
                       ? (uint16_t)length
                       : (uint16_t)(MQTT_PAYLOAD_BUF_SIZE - 1U);
        (void)memcpy(msg_buf, payload, copy_len);
        msg_buf[copy_len] = '\0';

        StaticJsonDocument<512> doc;
        DeserializationError err = deserializeJson(doc, msg_buf);
        if (err == DeserializationError::Ok)
        {
            for (zone_idx = 0U; zone_idx < IRRIGATION_ZONE_COUNT; zone_idx++)
            {
                (void)snprintf(expected_topic,
                               sizeof(expected_topic),
                               "%s/valve/%u/set",
                               TOPIC_PREFIX,
                               (unsigned int)(zone_idx + 1U));

                if (strncmp(topic, expected_topic, sizeof(expected_topic)) == 0)
                {
                    const char *state_str = doc["state"] | "OFF";
                    uint16_t dur_min = (uint16_t)(doc["durationMin"] | DEFAULT_WATERING_MIN);
                    valve_state_t target = (strncmp(state_str, "ON", 3U) == 0)
                                               ? VALVE_OPEN
                                               : VALVE_CLOSED;

                    if (irrigation_set_valve(&s_ctrl, zone_idx, target, dur_min, now_ms) == IRRIGATION_OK)
                    {
                        apply_valve_gpio(zone_idx, (target == VALVE_OPEN));
                    }
                }

                (void)snprintf(expected_topic,
                               sizeof(expected_topic),
                               "%s/zone/%u/config",
                               TOPIC_PREFIX,
                               (unsigned int)(zone_idx + 1U));

                if (strncmp(topic, expected_topic, sizeof(expected_topic)) == 0)
                {
                    uint8_t min_pct = (uint8_t)(doc["minMoisture"] | DEFAULT_MIN_MOISTURE_PCT);
                    uint8_t max_pct = (uint8_t)(doc["maxMoisture"] | DEFAULT_MAX_MOISTURE_PCT);
                    uint16_t dur_min = (uint16_t)(doc["durationMin"] | DEFAULT_WATERING_MIN);

                    if (irrigation_set_zone_thresholds(&s_ctrl, zone_idx, min_pct, max_pct, dur_min) == IRRIGATION_OK)
                    {
                        save_config_to_nvs();
                    }
                }
            }

            (void)snprintf(expected_topic, sizeof(expected_topic), "%s/mode/set", TOPIC_PREFIX);
            if (strncmp(topic, expected_topic, sizeof(expected_topic)) == 0)
            {
                const char *mode_str = doc["mode"] | "auto";
                s_auto_mode = (strncmp(mode_str, "auto", 5U) == 0);
            }

            (void)snprintf(expected_topic, sizeof(expected_topic), "%s/system/config", TOPIC_PREFIX);
            if (strncmp(topic, expected_topic, sizeof(expected_topic)) == 0)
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
                cfg.night_guard = doc["nightGuard"] | true;

                if (doc.containsKey("lat"))
                {
                    s_weather_lat = doc["lat"].as<float>();
                }
                if (doc.containsKey("lon"))
                {
                    s_weather_lon = doc["lon"].as<float>();
                }

                if (irrigation_set_sys_config(&s_ctrl, &cfg) == IRRIGATION_OK)
                {
                    save_config_to_nvs();
                }
            }

            (void)snprintf(expected_topic, sizeof(expected_topic), "%s/fault/reset", TOPIC_PREFIX);
            if (strncmp(topic, expected_topic, sizeof(expected_topic)) == 0)
            {
                bool reset_all = doc["all"] | false;
                uint8_t z_num = (uint8_t)(doc["zone"] | 1U);
                uint8_t z_idx = (z_num > 0U) ? (uint8_t)(z_num - 1U) : 0U;

                if (irrigation_reset_fault(&s_ctrl, z_idx, reset_all) == IRRIGATION_OK)
                {
                    sync_all_valve_gpios();
                    queue_alert("INFO", "FAULT_RESET", z_idx, now_ms);
                }
            }

            (void)snprintf(expected_topic, sizeof(expected_topic), "%s/schedule/set", TOPIC_PREFIX);
            if ((strncmp(topic, expected_topic, sizeof(expected_topic)) == 0) && doc.is<JsonArray>())
            {
                JsonArray arr = doc.as<JsonArray>();
                uint8_t count = 0U;
                for (JsonObject item : arr)
                {
                    if (count >= MAX_LOCAL_SCHEDULES)
                    {
                        break;
                    }
                    uint8_t z_num = (uint8_t)(item["zone"] | 1U);
                    s_schedules[count].enabled = item["enabled"] | true;
                    s_schedules[count].zone_id = (z_num > 0U && z_num <= IRRIGATION_ZONE_COUNT)
                                                     ? (uint8_t)(z_num - 1U)
                                                     : 0U;
                    s_schedules[count].hour = (uint8_t)(item["hour"] | 6U);
                    s_schedules[count].minute = (uint8_t)(item["minute"] | 0U);
                    s_schedules[count].days_mask = (uint8_t)(item["daysMask"] | 0x7FU);
                    s_schedules[count].duration_min = (uint16_t)(item["durationMin"] | DEFAULT_WATERING_MIN);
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
    uint8_t zone_idx = 0U;

    if (strncmp(WIFI_SSID, "TEN_WIFI_NHA_BAN", sizeof(WIFI_SSID)) == 0)
    {
        return;
    }

    if (WiFi.status() != WL_CONNECTED)
    {
        if (!s_was_offline)
        {
            s_was_offline = true;
            queue_alert("WARN", "NETWORK_OFFLINE", 0U, now_ms);
        }
        if ((!s_wifi_begin_called) ||
            ((uint32_t)(now_ms - s_last_wifi_retry_ms) >= WIFI_RETRY_INTERVAL_MS))
        {
            s_last_wifi_retry_ms = now_ms;
            s_wifi_begin_called = true;
            WiFi.mode(WIFI_STA);
            WiFi.begin(WIFI_SSID, WIFI_PASS);
        }
        return;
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

        if (s_mqtt.connect(client_id))
        {
            for (zone_idx = 0U; zone_idx < IRRIGATION_ZONE_COUNT; zone_idx++)
            {
                (void)snprintf(sub_topic, sizeof(sub_topic), "%s/valve/%u/set", TOPIC_PREFIX, (unsigned int)(zone_idx + 1U));
                (void)s_mqtt.subscribe(sub_topic);

                (void)snprintf(sub_topic, sizeof(sub_topic), "%s/zone/%u/config", TOPIC_PREFIX, (unsigned int)(zone_idx + 1U));
                (void)s_mqtt.subscribe(sub_topic);
            }

            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/mode/set", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/system/config", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/schedule/set", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);
            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/fault/reset", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);

            (void)snprintf(status_topic, sizeof(status_topic), "%s/status", TOPIC_PREFIX);
            (void)s_mqtt.publish(status_topic, "{\"online\":true}", true);

            if (s_was_offline)
            {
                s_was_offline = false;
                queue_alert("INFO", "NETWORK_RESTORED", 0U, now_ms);
            }
            flush_alert_queue();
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

    HTTPClient http;
    http.setTimeout(3500U);
    if (http.begin(url))
    {
        int code = http.GET();
        if (code == 200)
        {
            StaticJsonDocument<512> doc;
            if (deserializeJson(doc, http.getStream()) == DeserializationError::Ok)
            {
                int16_t temp_c = (int16_t)(doc["current"]["temperature_2m"] | 26);
                uint8_t air_hum = (uint8_t)(doc["current"]["relative_humidity_2m"] | 70);
                uint8_t rain_prob = (uint8_t)(doc["daily"]["precipitation_probability_max"][0] | 15);
                (void)irrigation_update_weather(&s_ctrl, true, rain_prob, temp_c, air_hum, now_ms);
            }
        }
        http.end();
    }
}

static void evaluate_local_schedules(uint32_t now_ms)
{
    struct tm timeinfo;
    uint8_t idx = 0U;

    if ((!s_auto_mode) || ((uint32_t)(now_ms - s_last_sched_check_ms) < SCHEDULE_CHECK_INTERVAL_MS))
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
    char payload[MQTT_PAYLOAD_BUF_SIZE];
    uint8_t idx = 0U;

    if (!s_mqtt.connected())
    {
        return;
    }

    StaticJsonDocument<192> sensor_doc;
    JsonArray soil_arr = sensor_doc.createNestedArray("soil");
    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        (void)soil_arr.add(soils[idx]);
    }
    (void)serializeJson(sensor_doc, payload, sizeof(payload));
    (void)snprintf(topic, sizeof(topic), "%s/sensors", TOPIC_PREFIX);
    (void)s_mqtt.publish(topic, payload);

    StaticJsonDocument<512> state_doc;
    state_doc["uptime"] = now_ms / MS_PER_SECOND;
    state_doc["weatherValid"] = s_ctrl.weather.valid;
    state_doc["rainProb"] = s_ctrl.weather.rain_prob_pct;
    state_doc["activeQueueZone"] = (s_ctrl.active_queue_zone == IRRIGATION_NO_ACTIVE_ZONE)
                                       ? 0U
                                       : (unsigned int)(s_ctrl.active_queue_zone + 1U);
    JsonArray z_arr = state_doc.createNestedArray("zones");
    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        JsonObject zo = z_arr.createNestedObject();
        zo["id"] = (unsigned int)(idx + 1U);
        zo["open"] = (s_ctrl.zones[idx].state == VALVE_OPEN);
        zo["phase"] = phase_to_str(s_ctrl.zones[idx].phase);
        zo["fault"] = fault_to_str(s_ctrl.zones[idx].fault_code);
        zo["faultCount"] = s_ctrl.zones[idx].fault_count;
        zo["rainDetected"] = s_ctrl.zones[idx].rain_detected;
    }
    (void)serializeJson(state_doc, payload, sizeof(payload));
    (void)snprintf(topic, sizeof(topic), "%s/state", TOPIC_PREFIX);
    (void)s_mqtt.publish(topic, payload);

    StaticJsonDocument<128> status_doc;
    status_doc["online"] = true;
    status_doc["rssi"] = WiFi.RSSI();
    status_doc["uptime"] = now_ms / MS_PER_SECOND;
    (void)serializeJson(status_doc, payload, sizeof(payload));
    (void)snprintf(topic, sizeof(topic), "%s/status", TOPIC_PREFIX);
    (void)s_mqtt.publish(topic, payload);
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
    load_config_from_nvs();
    load_schedules_from_nvs();

    for (zone_idx = 0U; zone_idx < IRRIGATION_ZONE_COUNT; zone_idx++)
    {
        pinMode(RELAY_PINS[zone_idx], OUTPUT);
        apply_valve_gpio(zone_idx, false);
    }

    s_mqtt.setServer(MQTT_BROKER, MQTT_PORT);
    s_mqtt.setBufferSize(MQTT_PAYLOAD_BUF_SIZE);
    s_mqtt.setCallback(mqtt_message_callback);

    setup_hardware_watchdog();
}

void loop(void)
{
    uint32_t now_ms = (uint32_t)millis();
    uint8_t soils[IRRIGATION_ZONE_COUNT];
    uint8_t valve_changed = 0U;
    uint8_t fault_events = 0U;
    uint8_t expired_mask = 0U;
    uint8_t idx = 0U;

    (void)esp_task_wdt_reset();

    ensure_network_nonblocking(now_ms);
    if (s_mqtt.connected())
    {
        (void)s_mqtt.loop();
    }
    maybe_fetch_weather(now_ms);
    evaluate_local_schedules(now_ms);

    if (irrigation_update_timers(&s_ctrl, now_ms, &expired_mask) == IRRIGATION_OK)
    {
        if (expired_mask != 0U)
        {
            sync_all_valve_gpios();
        }
    }

    if ((uint32_t)(now_ms - s_last_telemetry_ms) >= TELEMETRY_INTERVAL_MS)
    {
        s_last_telemetry_ms = now_ms;

        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            bool adc_fault = false;
            soils[idx] = sample_soil_moisture_and_health(idx, &adc_fault);
            if (adc_fault)
            {
                queue_alert("LOCKED", fault_to_str(s_ctrl.zones[idx].fault_code), idx, now_ms);
                sync_all_valve_gpios();
            }
        }

        if (s_auto_mode)
        {
            if (irrigation_step(&s_ctrl, soils, now_ms, &valve_changed, &fault_events) == IRRIGATION_OK)
            {
                if (valve_changed != 0U)
                {
                    sync_all_valve_gpios();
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

        publish_telemetry_and_state(now_ms, soils);
    }
}
