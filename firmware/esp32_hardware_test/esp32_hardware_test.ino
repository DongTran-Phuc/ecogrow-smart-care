/**
 * @file    esp32_hardware_test.ino
 * @brief   Standalone ESP32 hardware & connectivity diagnostic sketch for
 *          EcoGrow Smart Care (Serial Monitor @ 115200 baud, No-Heap char buffers).
 *
 * Tests covered:
 *   - Chip & Memory Info (Model, Revision, CPU MHz, Flash, MAC, Free Heap)
 *   - Onboard LED heartbeat (GPIO 2)
 *   - 3x Relay outputs (GPIO 26, 27, 14, Active-LOW) + safe non-overlapping SWEEP
 *   - 3x Soil Moisture ADC1 inputs (GPIO 34, 35, 32) with Raw, mV, % & floating check
 *   - Wi-Fi Radio Scan (no credentials needed)
 *   - Optional MQTT test publish to broker.hivemq.com:1883
 *
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-09
 * @copyright MIT License
 */

#include <WiFi.h>
#include <ctype.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#if defined(__has_include)
#if __has_include("../include/irrigation_config.h")
#include "../include/irrigation_config.h"
#endif
#if __has_include(<PubSubClient.h>)
#include <PubSubClient.h>
#define HAS_PUBSUB_CLIENT (1)
#else
#define HAS_PUBSUB_CLIENT (0)
#endif
#else
#define HAS_PUBSUB_CLIENT (0)
#endif

/* Fallback pin/calibration definitions if sketch is copied outside repo */
#ifndef IRRIGATION_ZONE_COUNT
#define IRRIGATION_ZONE_COUNT (6U)
#endif
#ifndef GPIO_RELAY_VALVE_1
#define GPIO_RELAY_VALVE_1    (26U)
#endif
#ifndef GPIO_RELAY_VALVE_2
#define GPIO_RELAY_VALVE_2    (27U)
#endif
#ifndef GPIO_RELAY_VALVE_3
#define GPIO_RELAY_VALVE_3    (14U)
#endif
#ifndef GPIO_RELAY_VALVE_4
#define GPIO_RELAY_VALVE_4    (25U)
#endif
#ifndef GPIO_RELAY_VALVE_5
#define GPIO_RELAY_VALVE_5    (13U)
#endif
#ifndef GPIO_RELAY_VALVE_6
#define GPIO_RELAY_VALVE_6    (18U)
#endif
#ifndef GPIO_SOIL_SENSOR_1
#define GPIO_SOIL_SENSOR_1    (34U)
#endif
#ifndef GPIO_SOIL_SENSOR_2
#define GPIO_SOIL_SENSOR_2    (35U)
#endif
#ifndef GPIO_SOIL_SENSOR_3
#define GPIO_SOIL_SENSOR_3    (32U)
#endif
#ifndef GPIO_SOIL_SENSOR_4
#define GPIO_SOIL_SENSOR_4    (33U)
#endif
#ifndef GPIO_SOIL_SENSOR_5
#define GPIO_SOIL_SENSOR_5    (36U)
#endif
#ifndef GPIO_SOIL_SENSOR_6
#define GPIO_SOIL_SENSOR_6    (39U)
#endif
#ifndef RELAY_ACTIVE_LEVEL
#define RELAY_ACTIVE_LEVEL    (0U)
#endif
#ifndef RELAY_INACTIVE_LEVEL
#define RELAY_INACTIVE_LEVEL  (1U)
#endif
#ifndef SOIL_DRY_RAW
#define SOIL_DRY_RAW          (3200U)
#endif
#ifndef SOIL_WET_RAW
#define SOIL_WET_RAW          (1200U)
#endif
#ifndef SOIL_SAMPLE_COUNT
#define SOIL_SAMPLE_COUNT     (5U)
#endif

/* -------------------------------------------------------------------------- */
/* Hardware & Diagnostic Constants                                            */
/* -------------------------------------------------------------------------- */

#define GPIO_ONBOARD_LED      (2U)
#define SERIAL_CMD_BUF_SIZE   (64U)
#define STREAM_INTERVAL_MS    (2000UL)
#define SWEEP_HOLD_MS         (1500UL)
#define ADC_FLOAT_LOW_RAW     (50U)
#define ADC_FLOAT_HIGH_RAW    (4050U)

/* Optional Wi-Fi + MQTT test credentials (only used when typing 'MQTT') */
static const char TEST_WIFI_SSID[]   = "TEN_WIFI_NHA_BAN";
static const char TEST_WIFI_PASS[]   = "MAT_KHAU_WIFI";
static const char TEST_MQTT_BROKER[] = "broker.hivemq.com";
static const uint16_t TEST_MQTT_PORT = 1883U;
static const char TEST_TOPIC_PREFIX[] = "ecogrow/esp32";

static const uint8_t RELAY_PINS[IRRIGATION_ZONE_COUNT] =
{
    GPIO_RELAY_VALVE_1,
    GPIO_RELAY_VALVE_2,
    GPIO_RELAY_VALVE_3,
    GPIO_RELAY_VALVE_4,
    GPIO_RELAY_VALVE_5,
    GPIO_RELAY_VALVE_6
};

static const uint8_t SOIL_PINS[IRRIGATION_ZONE_COUNT] =
{
    GPIO_SOIL_SENSOR_1,
    GPIO_SOIL_SENSOR_2,
    GPIO_SOIL_SENSOR_3,
    GPIO_SOIL_SENSOR_4,
    GPIO_SOIL_SENSOR_5,
    GPIO_SOIL_SENSOR_6
};

/* -------------------------------------------------------------------------- */
/* Module Static State                                                        */
/* -------------------------------------------------------------------------- */

static bool s_relay_open[IRRIGATION_ZONE_COUNT] = { false, false, false, false, false, false };
static bool s_stream_enabled = false;
static uint32_t s_last_stream_ms = 0UL;
static char s_cmd_buf[SERIAL_CMD_BUF_SIZE];
static uint8_t s_cmd_len = 0U;

/* -------------------------------------------------------------------------- */
/* Helper Functions                                                           */
/* -------------------------------------------------------------------------- */

static uint8_t raw_to_moisture_pct(uint16_t raw_adc)
{
    uint32_t span = 0UL;
    uint32_t delta = 0UL;
    uint8_t pct = 0U;

    if (raw_adc >= (uint16_t)SOIL_DRY_RAW)
    {
        pct = 0U;
    }
    else if (raw_adc <= (uint16_t)SOIL_WET_RAW)
    {
        pct = 100U;
    }
    else
    {
        span = (uint32_t)SOIL_DRY_RAW - (uint32_t)SOIL_WET_RAW;
        delta = (uint32_t)SOIL_DRY_RAW - (uint32_t)raw_adc;
        pct = (uint8_t)((delta * 100UL) / span);
    }

    return pct;
}

static void set_relay(uint8_t zone_idx, bool open)
{
    if (zone_idx < IRRIGATION_ZONE_COUNT)
    {
        s_relay_open[zone_idx] = open;
        uint8_t level = open ? (uint8_t)RELAY_ACTIVE_LEVEL : (uint8_t)RELAY_INACTIVE_LEVEL;
        digitalWrite(RELAY_PINS[zone_idx], level);
    }
}

static void stop_all_relays(void)
{
    uint8_t idx = 0U;
    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        set_relay(idx, false);
    }
}

static void print_help(void)
{
    Serial.println("\n--- DANH SACH LENH TEST ESP32 (115200 baud, 6 kenh) ---");
    Serial.println("  HELP | ?        : Hien thi huong dan lenh");
    Serial.println("  INFO            : Thong tin chip ESP32, Flash, MAC, Free Heap");
    Serial.println("  ADC             : Doc 6 cam bien do am dat (GPIO 34,35,32,33,36,39)");
    Serial.println("  STREAM ON/OFF   : Bat/Tat tu dong in ADC moi 2 giay");
    Serial.println("  R1..R6 ON / OFF : Bat/Tat tung Relay (mac dinh: 26,27,14,25,13,18)");
    Serial.println("  SWEEP           : Test lan luot tung Relay (1.5s/kenh, an toan)");
    Serial.println("  STOP            : Tat khan cap TAT CA Relay");
    Serial.println("  WIFI            : Quet mang Wi-Fi kiem tra anten ESP32");
    Serial.println("  MQTT            : Thu ket noi Wi-Fi & gui goi tin MQTT mau");
    Serial.println("------------------------------------------------------\n");
}

static void print_chip_info(void)
{
    uint64_t mac = ESP.getEfuseMac();
    uint32_t now_s = (uint32_t)(millis() / 1000UL);
    uint8_t idx = 0U;

    Serial.println("\n=== ECOGROW ESP32 HARDWARE INFO ===");
    Serial.printf("Chip Model   : %s (Rev %u)\n",
                  ESP.getChipModel(),
                  (unsigned int)ESP.getChipRevision());
    Serial.printf("CPU Cores    : %u @ %lu MHz\n",
                  (unsigned int)ESP.getChipCores(),
                  (unsigned long)ESP.getCpuFreqMHz());
    Serial.printf("Flash Size   : %lu KB\n",
                  (unsigned long)(ESP.getFlashChipSize() / 1024UL));
    Serial.printf("Free Heap    : %lu bytes\n", (unsigned long)ESP.getFreeHeap());
    Serial.printf("Efuse MAC    : %02X:%02X:%02X:%02X:%02X:%02X\n",
                  (unsigned int)(mac & 0xFFU),
                  (unsigned int)((mac >> 8U) & 0xFFU),
                  (unsigned int)((mac >> 16U) & 0xFFU),
                  (unsigned int)((mac >> 24U) & 0xFFU),
                  (unsigned int)((mac >> 32U) & 0xFFU),
                  (unsigned int)((mac >> 40U) & 0xFFU));
    Serial.printf("Uptime       : %lu s\n", (unsigned long)now_s);
    Serial.print("Relays State : ");
    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        Serial.printf("R%u=%s%s",
                      (unsigned int)(idx + 1U),
                      s_relay_open[idx] ? "ON" : "OFF",
                      (idx + 1U < IRRIGATION_ZONE_COUNT) ? "  " : "\n");
    }
    Serial.println("===================================\n");
}

static void print_adc_readings(void)
{
    uint8_t idx = 0U;
    uint8_t sample_idx = 0U;
    uint32_t raw_sum = 0UL;
    uint32_t mv_sum = 0UL;
    uint16_t raw_avg = 0U;
    uint16_t mv_avg = 0U;
    uint8_t pct = 0U;
    const char *note = "OK";

    Serial.printf("\n[ADC] Doc %u cam bien do am dat (trung binh %u mau):\n",
                  (unsigned int)IRRIGATION_ZONE_COUNT,
                  (unsigned int)SOIL_SAMPLE_COUNT);
    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        raw_sum = 0UL;
        mv_sum = 0UL;
        for (sample_idx = 0U; sample_idx < SOIL_SAMPLE_COUNT; sample_idx++)
        {
            raw_sum += (uint32_t)analogRead(SOIL_PINS[idx]);
            mv_sum += (uint32_t)analogReadMilliVolts(SOIL_PINS[idx]);
            delay(4U);
        }

        raw_avg = (uint16_t)(raw_sum / SOIL_SAMPLE_COUNT);
        mv_avg = (uint16_t)(mv_sum / SOIL_SAMPLE_COUNT);
        pct = raw_to_moisture_pct(raw_avg);

        if ((raw_avg < ADC_FLOAT_LOW_RAW) || (raw_avg > ADC_FLOAT_HIGH_RAW))
        {
            note = "Chua cam cam bien / Chan noi (floating)";
        }
        else
        {
            note = "Tin hieu hop le";
        }

        Serial.printf("  Zone %u (GPIO %u): Raw=%4u | %4u mV | Do am=%3u%% | Relay=%s | %s\n",
                      (unsigned int)(idx + 1U),
                      (unsigned int)SOIL_PINS[idx],
                      (unsigned int)raw_avg,
                      (unsigned int)mv_avg,
                      (unsigned int)pct,
                      s_relay_open[idx] ? "ON " : "OFF",
                      note);
    }
}

static void run_relay_sweep(void)
{
    uint8_t idx = 0U;

    Serial.printf("\n[SWEEP] Bat dau kiem tra lan luot %u kenh Relay (1.5s/kenh)...\n",
                  (unsigned int)IRRIGATION_ZONE_COUNT);
    stop_all_relays();
    delay(200U);

    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        Serial.printf("  -> Relay %u (GPIO %u) ON\n",
                      (unsigned int)(idx + 1U),
                      (unsigned int)RELAY_PINS[idx]);
        set_relay(idx, true);
        digitalWrite(GPIO_ONBOARD_LED, HIGH);
        delay(SWEEP_HOLD_MS);

        set_relay(idx, false);
        digitalWrite(GPIO_ONBOARD_LED, LOW);
        Serial.printf("  -> Relay %u OFF\n", (unsigned int)(idx + 1U));
        delay(300U);
    }

    Serial.println("[SWEEP] Hoan tat! Tat ca Relay da tat an toan.\n");
}

static void run_wifi_scan(void)
{
    int16_t count = 0;
    int16_t idx = 0;

    Serial.println("\n[WIFI] Dang quet mang Wi-Fi xung quanh...");
    WiFi.mode(WIFI_STA);
    WiFi.disconnect(false);
    delay(100U);

    count = WiFi.scanNetworks();
    if (count <= 0)
    {
        Serial.println("[WIFI] Khong tim thay mang Wi-Fi nao.");
    }
    else
    {
        Serial.printf("[WIFI] Tim thay %d mang:\n", (int)count);
        for (idx = 0; (idx < count) && (idx < 10); idx++)
        {
            Serial.printf("  %2d) %-28s | RSSI: %4d dBm | Ch %2ld\n",
                          (int)(idx + 1),
                          WiFi.SSID((uint8_t)idx).c_str(),
                          (int)WiFi.RSSI((uint8_t)idx),
                          (long)WiFi.channel((uint8_t)idx));
        }
    }
    WiFi.scanDelete();
    Serial.println();
}

static void run_mqtt_test(void)
{
#if HAS_PUBSUB_CLIENT
    WiFiClient wifi_client;
    PubSubClient mqtt(wifi_client);
    char client_id[40];
    char topic[64];
    char payload[128];
    uint32_t t0 = 0UL;

    if (strncmp(TEST_WIFI_SSID, "TEN_WIFI_NHA_BAN", sizeof(TEST_WIFI_SSID)) == 0)
    {
        Serial.println("[MQTT] Hay sua TEST_WIFI_SSID va TEST_WIFI_PASS trong code truoc khi chay lenh MQTT.");
        return;
    }

    Serial.printf("[MQTT] Ket noi Wi-Fi %s ...\n", TEST_WIFI_SSID);
    WiFi.mode(WIFI_STA);
    WiFi.begin(TEST_WIFI_SSID, TEST_WIFI_PASS);
    t0 = (uint32_t)millis();
    while ((WiFi.status() != WL_CONNECTED) && ((uint32_t)((uint32_t)millis() - t0) < 10000UL))
    {
        delay(250U);
        Serial.print(".");
    }
    Serial.println();

    if (WiFi.status() != WL_CONNECTED)
    {
        Serial.println("[MQTT] Ket noi Wi-Fi that bai (timeout 10s).");
        return;
    }

    Serial.printf("[MQTT] Wi-Fi OK (%s). Ket noi Broker %s:%u ...\n",
                  WiFi.localIP().toString().c_str(),
                  TEST_MQTT_BROKER,
                  (unsigned int)TEST_MQTT_PORT);

    mqtt.setServer(TEST_MQTT_BROKER, TEST_MQTT_PORT);
    (void)snprintf(client_id, sizeof(client_id), "ecogrow-test-%08lx", (unsigned long)ESP.getEfuseMac());

    if (mqtt.connect(client_id))
    {
        (void)snprintf(topic, sizeof(topic), "%s/status", TEST_TOPIC_PREFIX);
        (void)snprintf(payload, sizeof(payload), "{\"online\":true,\"rssi\":%d,\"uptime\":%lu}",
                       (int)WiFi.RSSI(),
                       (unsigned long)(millis() / 1000UL));
        (void)mqtt.publish(topic, payload, false);
        mqtt.loop();
        Serial.printf("[MQTT] Da gui thanh cong len topic %s -> %s\n", topic, payload);
        mqtt.disconnect();
    }
    else
    {
        Serial.printf("[MQTT] Ket noi Broker that bai, rc=%d\n", mqtt.state());
    }
#else
    Serial.println("[MQTT] Chua cai thu vien PubSubClient trong Arduino IDE (chi can khi test MQTT).");
#endif
}

static void handle_command(const char *raw_cmd)
{
    char cmd[SERIAL_CMD_BUF_SIZE];
    uint8_t idx = 0U;

    while ((idx < (SERIAL_CMD_BUF_SIZE - 1U)) && (raw_cmd[idx] != '\0'))
    {
        cmd[idx] = (char)toupper((unsigned char)raw_cmd[idx]);
        idx++;
    }
    cmd[idx] = '\0';

    if ((strcmp(cmd, "HELP") == 0) || (strcmp(cmd, "?") == 0))
    {
        print_help();
    }
    else if (strcmp(cmd, "INFO") == 0)
    {
        print_chip_info();
    }
    else if (strcmp(cmd, "ADC") == 0)
    {
        print_adc_readings();
    }
    else if (strcmp(cmd, "STREAM ON") == 0)
    {
        s_stream_enabled = true;
        Serial.println("[STREAM] Da BAT tu dong doc ADC moi 2 giay.");
    }
    else if (strcmp(cmd, "STREAM OFF") == 0)
    {
        s_stream_enabled = false;
        Serial.println("[STREAM] Da TAT doc ADC tu dong.");
    }
    else if ((cmd[0] == 'R') &&
             (cmd[1] >= '1') &&
             (cmd[1] <= (char)('0' + IRRIGATION_ZONE_COUNT)) &&
             ((strcmp(&cmd[2], " ON") == 0) || (strcmp(&cmd[2], " OFF") == 0)))
    {
        uint8_t z_idx = (uint8_t)(cmd[1] - '1');
        bool turn_on = (strcmp(&cmd[2], " ON") == 0);
        set_relay(z_idx, turn_on);
        Serial.printf("[RELAY] Relay %u (GPIO %u) -> %s\n",
                      (unsigned int)(z_idx + 1U),
                      (unsigned int)RELAY_PINS[z_idx],
                      turn_on ? "ON" : "OFF");
    }
    else if (strcmp(cmd, "SWEEP") == 0)
    {
        run_relay_sweep();
    }
    else if (strcmp(cmd, "STOP") == 0)
    {
        stop_all_relays();
        Serial.println("[RELAY] STOP: Da tat tat ca Relay.");
    }
    else if (strcmp(cmd, "WIFI") == 0)
    {
        run_wifi_scan();
    }
    else if (strcmp(cmd, "MQTT") == 0)
    {
        run_mqtt_test();
    }
    else if (cmd[0] != '\0')
    {
        Serial.printf("[ERR] Lenh khong hop le: '%s'. Go HELP de xem danh sach.\n", cmd);
    }
}

/* -------------------------------------------------------------------------- */
/* Arduino Entry Points                                                       */
/* -------------------------------------------------------------------------- */

void setup(void)
{
    uint8_t idx = 0U;

    Serial.begin(115200UL);
    delay(300U);

    pinMode(GPIO_ONBOARD_LED, OUTPUT);
    digitalWrite(GPIO_ONBOARD_LED, LOW);

    for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
    {
        pinMode(RELAY_PINS[idx], OUTPUT);
        set_relay(idx, false);
        pinMode(SOIL_PINS[idx], INPUT);
    }

    analogReadResolution(12);

    Serial.println("\n================================================");
    Serial.println("  ECOGROW SMART CARE - ESP32 HARDWARE TEST SUITE");
    Serial.println("================================================");
    print_chip_info();
    print_adc_readings();
    print_help();
}

void loop(void)
{
    uint32_t now_ms = (uint32_t)millis();

    while (Serial.available() > 0)
    {
        char ch = (char)Serial.read();
        if ((ch == '\n') || (ch == '\r'))
        {
            if (s_cmd_len > 0U)
            {
                s_cmd_buf[s_cmd_len] = '\0';
                handle_command(s_cmd_buf);
                s_cmd_len = 0U;
            }
        }
        else if (s_cmd_len < (SERIAL_CMD_BUF_SIZE - 1U))
        {
            s_cmd_buf[s_cmd_len] = ch;
            s_cmd_len++;
        }
    }

    if (s_stream_enabled &&
        ((uint32_t)(now_ms - s_last_stream_ms) >= STREAM_INTERVAL_MS))
    {
        s_last_stream_ms = now_ms;
        print_adc_readings();
    }
}
