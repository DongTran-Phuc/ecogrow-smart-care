/* ==========================================================================
 * MODULE 04: CẦU NỐI WI-FI / MQTT TLS & GIAO THỨC WEB (04_mqtt_bridge.cpp)
 * Nhiệm vụ: Xử lý toàn bộ các topic MQTT hai chiều với Web Dashboard:
 *   - Nhận (SUB): valve/+/set, zone/+/config, zone/+/mode, zone/+/calibrate,
 *                 mode/set, system/config, schedule/set, emergency/stop,
 *                 fault/reset, hardware/config.
 *   - Gửi  (PUB): sensors, state, status (kèm LWT), alert, history/d/01..31.
 * ========================================================================== */

#include "04_mqtt_bridge.h"
#include "01_hw_io.h"
#include "02_storage_nvs.h"
#include "03_wifi_portal.h"
#include <ArduinoJson.h>
#include <esp_task_wdt.h>
#include <stdio.h>
#include <string.h>

/* Hàng đợi cảnh báo offline và bộ đếm thử lại mạng (nội bộ module) */
static offline_alert_t s_alert_queue[OFFLINE_ALERT_QUEUE_SIZE];
static uint8_t s_alert_head = 0U;
static uint8_t s_alert_tail = 0U;
static uint8_t s_alert_count = 0U;
static uint32_t s_last_wifi_retry_ms = 0UL;
static uint32_t s_last_mqtt_retry_ms = 0UL;
static bool s_ntp_configured = false;
static bool s_was_offline = false;

static void mqtt_message_callback(char *topic, uint8_t *payload, unsigned int length);

// Gửi một bản ghi lịch sử ngày đang có dirty_sync = 1 lên topic retained /history/d/XX.
void publish_one_dirty_history_day(void)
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

// Đẩy một cảnh báo mới vào ring-buffer (ghi đè mục cũ nhất nếu đầy).
void queue_alert(const char *level, const char *code, uint8_t zone_id, uint32_t now_ms)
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

// Gửi lần lượt các cảnh báo đang chờ trong ring-buffer lên topic /alert.
void flush_alert_queue(void)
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

// Chọn client TLS (port 8883) hoặc TCP thường, cấu hình buffer & callback cho PubSubClient.
void apply_mqtt_client_config(void)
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

// Chuyển đổi enum chế độ vận hành sang chuỗi JSON.
const char *op_mode_to_str(op_mode_t mode)
{
    switch (mode)
    {
        case OP_MODE_SCHEDULE: return "schedule";
        case OP_MODE_MANUAL:   return "manual";
        case OP_MODE_AUTO:
        default:               return "auto";
    }
}

// Chuyển đổi enum pha máy trạng thái v2 sang chuỗi JSON.
const char *phase_to_str(zone_phase_t phase)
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

// Chuyển đổi enum mã lỗi phần cứng/tưới sang chuỗi JSON.
const char *fault_to_str(fault_code_t fault)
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

// Callback xử lý toàn bộ gói JSON nhận từ Web Dashboard qua MQTT.
static void mqtt_message_callback(char *topic, uint8_t *payload, unsigned int length)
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

                if (!doc["relayGpio"].isNull())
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
                if (!doc["hasSensor"].isNull())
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
                if (!doc["sensorGpio"].isNull() && s_zone_has_sensor[zone_idx])
                {
                    uint8_t s_pin = (uint8_t)(doc["sensorGpio"] | 0U);
                    if (is_valid_sensor_gpio(s_pin))
                    {
                        s_sensor_pins[zone_idx] = s_pin;
                    }
                }
                if (!doc["smartMode"].isNull() || changed_mode)
                {
                    bool smart_m = !doc["smartMode"].isNull()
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
                if (!doc["lat"].isNull())
                {
                    float next_lat = doc["lat"].as<float>();
                    if ((next_lat > s_weather_lat + 0.0005f) || (next_lat < s_weather_lat - 0.0005f))
                    {
                        s_weather_lat = next_lat;
                        coords_changed = true;
                    }
                }
                if (!doc["lon"].isNull())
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
                    uint8_t z_num = !item["zone"].isNull()
                                        ? (uint8_t)(item["zone"] | 1U)
                                        : (uint8_t)(item["zoneId"] | 1U);
                    uint8_t sch_hour = 6U;
                    uint8_t sch_min = 0U;
                    uint8_t sch_mask = 0x7FU;
                    uint16_t sch_dur = (uint16_t)DEFAULT_WATERING_MIN;

                    if (!item["hour"].isNull())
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

                    if (!item["daysMask"].isNull())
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

                    if (!item["durationMin"].isNull())
                    {
                        sch_dur = (uint16_t)(item["durationMin"] | DEFAULT_WATERING_MIN);
                    }
                    else if (!item["duration"].isNull())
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

// Duy trì kết nối Wi-Fi, tự bật Captive Portal nếu mất mạng quá 30s, NTP và MQTT TLS.
void ensure_network_nonblocking(uint32_t now_ms)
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

// Đóng gói và gửi 3 gói telemetry: /sensors, /state (kèm mode/countdown) và /status.
void publish_telemetry_and_state(uint32_t now_ms, const uint8_t * const soils)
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
