/**
 * @file    esp32_firmware_sample.ino
 * @brief   ESP32 Arduino target adapter for EcoGrow Smart Care (MISRA-C core).
 *          Hardware: 3x 12V solenoid valves + 3x capacitive soil sensors.
 *          Weather: Fetched via Open-Meteo API on the Netlify Web Dashboard.
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-08
 * @copyright MIT License
 *
 * Required Arduino IDE libraries:
 *   1. PubSubClient (by Nick O'Leary)
 *   2. ArduinoJson (by Benoit Blanchon, v6+)
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "include/irrigation_config.h"
#include "include/irrigation_ctrl.h"

/* -------------------------------------------------------------------------- */
/* Wi-Fi & MQTT Configuration                                                 */
/* -------------------------------------------------------------------------- */

static const char WIFI_SSID[]    = "TEN_WIFI_NHA_BAN";
static const char WIFI_PASS[]    = "MAT_KHAU_WIFI";
static const char MQTT_BROKER[]  = "broker.hivemq.com";
static const uint16_t MQTT_PORT  = 1883U;
static const char TOPIC_PREFIX[] = "ecogrow/esp32";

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
/* Module Static State (No Dynamic Heap Allocation)                           */
/* -------------------------------------------------------------------------- */

static WiFiClient s_esp_client;
static PubSubClient s_mqtt(s_esp_client);
static irrigation_ctrl_t s_ctrl;
static uint32_t s_last_telemetry_ms = 0UL;
static uint32_t s_last_net_retry_ms = 0UL;
static bool s_auto_mode = true;

#define WIFI_CONNECT_TIMEOUT_MS   (10000UL)
#define NET_RETRY_INTERVAL_MS     (15000UL)

/* -------------------------------------------------------------------------- */
/* Private Helper Prototypes                                                  */
/* -------------------------------------------------------------------------- */

static void apply_valve_gpio(uint8_t zone_id, bool is_open);
static uint8_t sample_soil_moisture(uint8_t zone_id);
static void mqtt_message_callback(char *topic, byte *payload, unsigned int length);
static void ensure_network_connected(void);
static void publish_telemetry(uint32_t now_ms);

/* -------------------------------------------------------------------------- */
/* Helper Implementations                                                     */
/* -------------------------------------------------------------------------- */

static void apply_valve_gpio(uint8_t zone_id, bool is_open)
{
    if (zone_id < IRRIGATION_ZONE_COUNT)
    {
        uint8_t level = is_open ? (uint8_t)RELAY_ACTIVE_LEVEL : (uint8_t)RELAY_INACTIVE_LEVEL;
        digitalWrite(RELAY_PINS[zone_id], level);
    }
}

static uint8_t sample_soil_moisture(uint8_t zone_id)
{
    uint16_t samples[SOIL_SAMPLE_COUNT];
    uint8_t pct = 0U;
    uint8_t idx = 0U;

    if (zone_id < IRRIGATION_ZONE_COUNT)
    {
        for (idx = 0U; idx < SOIL_SAMPLE_COUNT; idx++)
        {
            samples[idx] = (uint16_t)analogRead(SOIL_PINS[zone_id]);
            delay(5U);
        }
        (void)irrigation_soil_average_pct(samples, (uint8_t)SOIL_SAMPLE_COUNT, &pct);
    }

    return pct;
}

static void mqtt_message_callback(char *topic, byte *payload, unsigned int length)
{
    char msg_buf[MQTT_PAYLOAD_BUF_SIZE];
    char expected_topic[MQTT_TOPIC_BUF_SIZE];
    uint16_t copy_len = 0U;
    uint8_t zone_idx = 0U;

    if ((topic != NULL) && (payload != NULL) && (length > 0U))
    {
        copy_len = (length < (MQTT_PAYLOAD_BUF_SIZE - 1U))
                       ? (uint16_t)length
                       : (uint16_t)(MQTT_PAYLOAD_BUF_SIZE - 1U);
        (void)memcpy(msg_buf, payload, copy_len);
        msg_buf[copy_len] = '\0';

        StaticJsonDocument<256> doc;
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

                    if (irrigation_set_valve(&s_ctrl,
                                             zone_idx,
                                             target,
                                             dur_min,
                                             (uint32_t)millis()) == IRRIGATION_OK)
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

                    if (irrigation_set_zone_thresholds(&s_ctrl,
                                                       zone_idx,
                                                       min_pct,
                                                       max_pct,
                                                       dur_min) == IRRIGATION_OK)
                    {
                        Serial.printf("[CFG] Zone %u thresholds updated: %u%% - %u%% (%u min)\n",
                                      (unsigned int)(zone_idx + 1U),
                                      (unsigned int)min_pct,
                                      (unsigned int)max_pct,
                                      (unsigned int)dur_min);
                    }
                }
            }

            (void)snprintf(expected_topic, sizeof(expected_topic), "%s/mode/set", TOPIC_PREFIX);
            if (strncmp(topic, expected_topic, sizeof(expected_topic)) == 0)
            {
                const char *mode_str = doc["mode"] | "auto";
                s_auto_mode = (strncmp(mode_str, "auto", 5U) == 0);
                Serial.printf("[MODE] Operating mode: %s\n", s_auto_mode ? "auto" : mode_str);
            }
        }
    }
}

static void ensure_network_connected(void)
{
    char client_id[MQTT_CLIENT_ID_BUF_SIZE];
    char sub_topic[MQTT_TOPIC_BUF_SIZE];
    char status_topic[MQTT_TOPIC_BUF_SIZE];
    uint8_t zone_idx = 0U;
    uint32_t now_ms = (uint32_t)millis();
    uint32_t start_ms = 0UL;

    if (strncmp(WIFI_SSID, "TEN_WIFI_NHA_BAN", sizeof(WIFI_SSID)) == 0)
    {
        if ((s_last_net_retry_ms == 0UL) ||
            ((uint32_t)(now_ms - s_last_net_retry_ms) >= NET_RETRY_INTERVAL_MS))
        {
            s_last_net_retry_ms = now_ms;
            Serial.println("[WIFI] Placeholder SSID 'TEN_WIFI_NHA_BAN' detected; running local timer/threshold control.");
        }
        return;
    }

    if (WiFi.status() != WL_CONNECTED)
    {
        if ((s_last_net_retry_ms != 0UL) &&
            ((uint32_t)(now_ms - s_last_net_retry_ms) < NET_RETRY_INTERVAL_MS))
        {
            return;
        }

        s_last_net_retry_ms = now_ms;
        Serial.printf("[WIFI] Connecting to %s ...\n", WIFI_SSID);
        WiFi.begin(WIFI_SSID, WIFI_PASS);
        start_ms = (uint32_t)millis();
        while ((WiFi.status() != WL_CONNECTED) &&
               ((uint32_t)((uint32_t)millis() - start_ms) < WIFI_CONNECT_TIMEOUT_MS))
        {
            delay(250U);
        }

        if (WiFi.status() != WL_CONNECTED)
        {
            Serial.println("[WIFI] Connection timeout; will retry in background.");
            return;
        }
        Serial.printf("[WIFI] Connected, IP: %s, RSSI: %d dBm\n",
                      WiFi.localIP().toString().c_str(),
                      WiFi.RSSI());
    }

    if (!s_mqtt.connected())
    {
        (void)snprintf(client_id,
                       sizeof(client_id),
                       "ecogrow-esp32-%08lx",
                       (unsigned long)ESP.getEfuseMac());

        Serial.printf("[MQTT] Connecting to %s:%u as %s ...\n",
                      MQTT_BROKER,
                      (unsigned int)MQTT_PORT,
                      client_id);

        if (s_mqtt.connect(client_id))
        {
            for (zone_idx = 0U; zone_idx < IRRIGATION_ZONE_COUNT; zone_idx++)
            {
                (void)snprintf(sub_topic,
                               sizeof(sub_topic),
                               "%s/valve/%u/set",
                               TOPIC_PREFIX,
                               (unsigned int)(zone_idx + 1U));
                (void)s_mqtt.subscribe(sub_topic);

                (void)snprintf(sub_topic,
                               sizeof(sub_topic),
                               "%s/zone/%u/config",
                               TOPIC_PREFIX,
                               (unsigned int)(zone_idx + 1U));
                (void)s_mqtt.subscribe(sub_topic);
            }

            (void)snprintf(sub_topic, sizeof(sub_topic), "%s/mode/set", TOPIC_PREFIX);
            (void)s_mqtt.subscribe(sub_topic);

            (void)snprintf(status_topic, sizeof(status_topic), "%s/status", TOPIC_PREFIX);
            (void)s_mqtt.publish(status_topic, "{\"online\":true}", true);
            Serial.println("[MQTT] Connected and subscribed.");
        }
        else
        {
            Serial.printf("[MQTT] Connect failed, rc=%d\n", s_mqtt.state());
        }
    }
}

static void publish_telemetry(uint32_t now_ms)
{
    char sensor_topic[MQTT_TOPIC_BUF_SIZE];
    char status_topic[MQTT_TOPIC_BUF_SIZE];
    char payload[MQTT_PAYLOAD_BUF_SIZE];
    uint8_t zone_idx = 0U;
    uint8_t soil_pct = 0U;
    bool state_changed = false;
    bool is_open = false;

    StaticJsonDocument<192> sensor_doc;
    JsonArray soil = sensor_doc.createNestedArray("soil");
    for (zone_idx = 0U; zone_idx < IRRIGATION_ZONE_COUNT; zone_idx++)
    {
        soil_pct = sample_soil_moisture(zone_idx);
        s_ctrl.zones[zone_idx].soil_pct = soil_pct;
        if (s_auto_mode)
        {
            if (irrigation_evaluate_auto_zone(&s_ctrl,
                                              zone_idx,
                                              soil_pct,
                                              now_ms,
                                              &state_changed) == IRRIGATION_OK)
            {
                if (state_changed &&
                    (irrigation_is_valve_open(&s_ctrl, zone_idx, &is_open) == IRRIGATION_OK))
                {
                    apply_valve_gpio(zone_idx, is_open);
                }
            }
        }
        (void)soil.add(s_ctrl.zones[zone_idx].soil_pct);
    }

    if (s_mqtt.connected())
    {
        (void)serializeJson(sensor_doc, payload, sizeof(payload));
        (void)snprintf(sensor_topic, sizeof(sensor_topic), "%s/sensors", TOPIC_PREFIX);
        (void)s_mqtt.publish(sensor_topic, payload);

        StaticJsonDocument<128> status_doc;
        status_doc["online"] = true;
        status_doc["rssi"] = WiFi.RSSI();
        status_doc["uptime"] = (uint32_t)(now_ms / 1000UL);

        (void)serializeJson(status_doc, payload, sizeof(payload));
        (void)snprintf(status_topic, sizeof(status_topic), "%s/status", TOPIC_PREFIX);
        (void)s_mqtt.publish(status_topic, payload);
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
    Serial.println("\n=== EcoGrow Smart Care ESP32 Booting ===");
    (void)irrigation_ctrl_init(&s_ctrl);

    for (zone_idx = 0U; zone_idx < IRRIGATION_ZONE_COUNT; zone_idx++)
    {
        pinMode(RELAY_PINS[zone_idx], OUTPUT);
        apply_valve_gpio(zone_idx, false);
    }

    s_mqtt.setServer(MQTT_BROKER, MQTT_PORT);
    s_mqtt.setCallback(mqtt_message_callback);
}

void loop(void)
{
    uint32_t now_ms = 0UL;
    uint8_t expired_mask = 0U;
    uint8_t zone_idx = 0U;

    ensure_network_connected();
    if (s_mqtt.connected())
    {
        (void)s_mqtt.loop();
    }

    now_ms = (uint32_t)millis();
    if (irrigation_update_timers(&s_ctrl, now_ms, &expired_mask) == IRRIGATION_OK)
    {
        for (zone_idx = 0U; zone_idx < IRRIGATION_ZONE_COUNT; zone_idx++)
        {
            if ((expired_mask & (uint8_t)(1U << zone_idx)) != 0U)
            {
                apply_valve_gpio(zone_idx, false);
            }
        }
    }

    if ((uint32_t)(now_ms - s_last_telemetry_ms) >= TELEMETRY_INTERVAL_MS)
    {
        s_last_telemetry_ms = now_ms;
        publish_telemetry(now_ms);
    }
}
