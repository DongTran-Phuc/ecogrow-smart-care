/**
 * @file    irrigation_config.h
 * @brief   Hardware pin mappings, calibration constants, and protocol limits
 *          for the EcoGrow Smart Care ESP32 irrigation controller.
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-15
 * @copyright MIT License
 */

#ifndef IRRIGATION_CONFIG_H
#define IRRIGATION_CONFIG_H

#include <stdint.h>

/* -------------------------------------------------------------------------- */
/* System Capacities & Timing Constants                                       */
/* -------------------------------------------------------------------------- */

/** @brief Number of independent solenoid irrigation zones. */
#define IRRIGATION_ZONE_COUNT           (6U)

/** @brief Sentinel index indicating no zone currently holds the queue lock. */
#define IRRIGATION_NO_ACTIVE_ZONE       (0xFFU)

/** @brief Number of ADC samples averaged per soil moisture reading. */
#define SOIL_SAMPLE_COUNT               (5U)

/** @brief Telemetry publish interval in milliseconds. */
#define TELEMETRY_INTERVAL_MS           (5000UL)

/** @brief Milliseconds in one second. */
#define MS_PER_SECOND                   (1000UL)

/** @brief Seconds in one minute. */
#define SEC_PER_MINUTE                  (60UL)

/** @brief Milliseconds in one minute. */
#define MS_PER_MINUTE                   (60000UL)

/** @brief Maximum watering duration allowed per command (minutes). */
#define MAX_WATERING_DURATION_MIN       (120U)

/** @brief Default watering duration if payload omits duration (minutes). */
#define DEFAULT_WATERING_MIN            (10U)

/* -------------------------------------------------------------------------- */
/* v2 Safety, Priming & Fault Detection Defaults                              */
/* -------------------------------------------------------------------------- */

/** @brief Default infiltration delay before checking delta moisture (minutes). */
#define DEFAULT_INFILTRATION_DELAY_MIN  (12U)

/** @brief Minimum configurable infiltration delay (minutes). */
#define MIN_INFILTRATION_DELAY_MIN      (5U)

/** @brief Maximum configurable infiltration delay (minutes). */
#define MAX_INFILTRATION_DELAY_MIN      (20U)

/** @brief Default minimum moisture increase expected after watering (%). */
#define DEFAULT_MIN_MOISTURE_DELTA_PCT  (4U)

/** @brief Minimum configurable moisture delta bound (%). */
#define MIN_MOISTURE_DELTA_BOUND_PCT    (1U)

/** @brief Maximum configurable moisture delta bound (%). */
#define MAX_MOISTURE_DELTA_BOUND_PCT    (20U)

/** @brief Default maximum time to wait for expected rain after 1/3 priming (min). */
#define DEFAULT_WAIT_RAIN_TIME_MIN      (60U)

/** @brief Minimum configurable rain wait time (minutes). */
#define MIN_WAIT_RAIN_TIME_MIN          (15U)

/** @brief Maximum configurable rain wait time (minutes). */
#define MAX_WAIT_RAIN_TIME_MIN          (120U)

/** @brief Default rain probability threshold (%) to enable 1/3 priming mode. */
#define DEFAULT_RAIN_PROB_THRESHOLD_PCT (70U)

/** @brief Minimum configurable rain probability threshold (%). */
#define MIN_RAIN_PROB_THRESHOLD_PCT     (30U)

/** @brief Maximum configurable rain probability threshold (%). */
#define MAX_RAIN_PROB_THRESHOLD_PCT     (95U)

/** @brief Default wait before automatic retry after Fault #1 (minutes). */
#define DEFAULT_FAULT_RETRY_DELAY_MIN   (30U)

/** @brief Minimum configurable fault retry delay (minutes). */
#define MIN_FAULT_RETRY_DELAY_MIN       (5U)

/** @brief Maximum configurable fault retry delay (minutes). */
#define MAX_FAULT_RETRY_DELAY_MIN       (60U)

/** @brief Default hard limit on continuous valve open time (minutes). */
#define DEFAULT_MAX_VALVE_ON_MIN        (30U)

/** @brief Minimum configurable max valve open time (minutes). */
#define MIN_MAX_VALVE_ON_MIN            (5U)

/** @brief Maximum configurable max valve open time (minutes). */
#define MAX_MAX_VALVE_ON_MIN            (60U)

/** @brief Minimum floor duration for 1/3 priming cycle (seconds). */
#define MIN_PRIMING_DURATION_SEC        (120UL)

/** @brief Default emergency dry moisture trigger outside schedules (%). */
#define DEFAULT_EMERGENCY_DRY_PCT       (25U)

/** @brief Minimum configurable emergency dry moisture threshold (%). */
#define MIN_EMERGENCY_DRY_PCT           (10U)

/** @brief Maximum configurable emergency dry moisture threshold (%). */
#define MAX_EMERGENCY_DRY_PCT           (40U)

/** @brief Default duration for highest-priority emergency stop lockout (minutes). */
#define DEFAULT_EMERGENCY_STOP_MIN      (15U)

/** @brief Maximum configurable emergency stop lockout duration (minutes). */
#define MAX_EMERGENCY_STOP_MIN          (120U)

/** @brief Hot ambient temperature threshold for weather duration boost (C). */
#define WEATHER_HOT_TEMP_C              (34)

/** @brief Extra watering duration percentage applied during hot weather (%). */
#define WEATHER_HOT_BOOST_PCT           (25U)

/** @brief Cool ambient temperature threshold for weather duration reduction (C). */
#define WEATHER_COOL_TEMP_C             (22)

/** @brief High air humidity threshold for weather duration reduction (%). */
#define WEATHER_COOL_HUM_PCT            (80U)

/** @brief Watering duration reduction percentage during cool/humid weather (%). */
#define WEATHER_COOL_REDUCE_PCT         (30U)

/** @brief Midday heat protection start hour (24h local time). */
#define MIDDAY_GUARD_START_HOUR         (11U)

/** @brief Midday heat protection end hour (24h local time). */
#define MIDDAY_GUARD_END_HOUR           (14U)

/** @brief Midday temperature threshold above which watering is blocked (C). */
#define MIDDAY_GUARD_TEMP_C             (33)

/** @brief Software rain detection moisture rise while valve is closed (%). */
#define RAIN_DETECT_DELTA_PCT           (4U)

/** @brief Settle period after closing valve before software rain detection (s). */
#define RAIN_DETECT_SETTLE_SEC          (1200UL)

/** @brief Hardware Task Watchdog timeout in seconds. */
#define WATCHDOG_TIMEOUT_SEC            (8U)

/** @brief Offline alert ring-buffer capacity on ESP32. */
#define OFFLINE_ALERT_QUEUE_SIZE        (16U)

/* -------------------------------------------------------------------------- */
/* Telemetry History Storage Constants (1h Soil + Exact Watering Seconds)     */
/* -------------------------------------------------------------------------- */

/** @brief Number of hourly soil moisture buckets per calendar day (00h..23h). */
#define HISTORY_HOURS_PER_DAY           (24U)

/** @brief Number of recent days kept locally in ESP32 NVS ring buffer. */
#define HISTORY_LOCAL_DAYS              (7U)

/** @brief Sentinel value indicating missing/disabled/invalid hourly soil reading. */
#define HISTORY_SOIL_UNSET              (-1)

/** @brief Interval for live MQTT history progress publish while a valve is open (ms). */
#define HISTORY_LIVE_PUBLISH_MS         (60000UL)

/** @brief Magic marker validating persisted NVS history layout ("EGH1"). */
#define HISTORY_NVS_MAGIC               (0x45474831UL)

/* -------------------------------------------------------------------------- */
/* ESP32 GPIO Pin Assignments                                                 */
/* -------------------------------------------------------------------------- */

/** @brief Relay control GPIO for Zone 1 (Front Lawn). */
#define GPIO_RELAY_VALVE_1              (26U)

/** @brief Relay control GPIO for Zone 2 (Vegetable Garden). */
#define GPIO_RELAY_VALVE_2              (27U)

/** @brief Relay control GPIO for Zone 3 (Ornamental Plants). */
#define GPIO_RELAY_VALVE_3              (14U)

/** @brief Relay control GPIO for Zone 4. */
#define GPIO_RELAY_VALVE_4              (25U)

/** @brief Relay control GPIO for Zone 5. */
#define GPIO_RELAY_VALVE_5              (13U)

/** @brief Relay control GPIO for Zone 6. */
#define GPIO_RELAY_VALVE_6              (18U)

/** @brief ADC1 GPIO for Soil Moisture Sensor 1 (safe while Wi-Fi active). */
#define GPIO_SOIL_SENSOR_1              (34U)

/** @brief ADC1 GPIO for Soil Moisture Sensor 2 (safe while Wi-Fi active). */
#define GPIO_SOIL_SENSOR_2              (35U)

/** @brief ADC1 GPIO for Soil Moisture Sensor 3 (safe while Wi-Fi active). */
#define GPIO_SOIL_SENSOR_3              (32U)

/** @brief ADC1 GPIO for Soil Moisture Sensor 4 (safe while Wi-Fi active). */
#define GPIO_SOIL_SENSOR_4              (33U)

/** @brief ADC1 GPIO for Soil Moisture Sensor 5 (safe while Wi-Fi active). */
#define GPIO_SOIL_SENSOR_5              (36U)

/** @brief ADC1 GPIO for Soil Moisture Sensor 6 (safe while Wi-Fi active). */
#define GPIO_SOIL_SENSOR_6              (39U)

/* -------------------------------------------------------------------------- */
/* Relay Polarity & Soil Calibration Constants                                */
/* -------------------------------------------------------------------------- */

/** @brief Logic level that energizes an active-LOW relay module. */
#define RELAY_ACTIVE_LEVEL              (0U)

/** @brief Logic level that de-energizes an active-LOW relay module. */
#define RELAY_INACTIVE_LEVEL            (1U)

/** @brief Raw 12-bit ADC value when sensor is dry in air (0% moisture). */
#define SOIL_DRY_RAW                    (3200U)

/** @brief Raw 12-bit ADC value when sensor is saturated in water (100%). */
#define SOIL_WET_RAW                    (1200U)

/** @brief Raw ADC lower bound indicating shorted/disconnected sensor wire. */
#define SOIL_ADC_FAULT_LOW              (100U)

/** @brief Raw ADC upper bound indicating open/floating sensor wire. */
#define SOIL_ADC_FAULT_HIGH             (4000U)

/** @brief Minimum required separation between calibrated dry and wet ADC values. */
#define SOIL_CAL_MIN_SPAN_RAW           (300U)

/** @brief Consecutive out-of-range ADC reads required to declare ADC fault. */
#define ADC_FAULT_CONSECUTIVE_LIMIT     (3U)

/** @brief Minimum percentage bound. */
#define SOIL_PCT_MIN                    (0U)

/** @brief Maximum percentage bound. */
#define SOIL_PCT_MAX                    (100U)

/** @brief Default minimum soil moisture threshold to trigger auto watering (%). */
#define DEFAULT_MIN_MOISTURE_PCT        (40U)

/** @brief Default maximum soil moisture threshold to auto-stop watering (%). */
#define DEFAULT_MAX_MOISTURE_PCT        (72U)

/** @brief Minimum required hysteresis gap between min and max thresholds (%). */
#define MIN_HYSTERESIS_GAP_PCT          (10U)

/* -------------------------------------------------------------------------- */
/* Fixed-Size Communication Buffer Lengths                                    */
/* -------------------------------------------------------------------------- */

/** @brief Maximum MQTT topic string buffer size (bytes). */
#define MQTT_TOPIC_BUF_SIZE             (64U)

/** @brief Maximum MQTT JSON payload buffer size (bytes). */
#define MQTT_PAYLOAD_BUF_SIZE           (1536U)

/** @brief Maximum MQTT client ID buffer size (bytes). */
#define MQTT_CLIENT_ID_BUF_SIZE         (40U)

/* -------------------------------------------------------------------------- */
/* Wi-Fi Provisioning & Captive Portal Constants                              */
/* -------------------------------------------------------------------------- */

/** @brief Active-LOW BOOT button GPIO used to reset saved Wi-Fi credentials. */
#define GPIO_WIFI_RESET_BTN             (0U)

/** @brief Hold duration in milliseconds to erase Wi-Fi credentials and open portal. */
#define WIFI_RESET_HOLD_MS              (3000UL)

/** @brief Maximum Wi-Fi SSID buffer length (IEEE 802.11 32 bytes + NUL). */
#define WIFI_SSID_BUF_SIZE              (33U)

/** @brief Maximum Wi-Fi passphrase buffer length (WPA2-PSK 64 bytes + NUL). */
#define WIFI_PASS_BUF_SIZE              (65U)

/** @brief SoftAP SSID broadcast when Wi-Fi provisioning portal is active. */
#define WIFI_PORTAL_AP_SSID             "EcoGrow-Setup"

/** @brief SoftAP WPA2 passphrase (minimum 8 characters). */
#define WIFI_PORTAL_AP_PASS             "ecogrow123"

/** @brief Time offline before automatically starting Captive Portal fallback (ms). */
#define WIFI_PORTAL_FAIL_FALLBACK_MS    (30000UL)

/** @brief DNS server port for Captive Portal redirection. */
#define WIFI_PORTAL_DNS_PORT            (53U)

/** @brief HTTP server port for Captive Portal configuration page. */
#define WIFI_PORTAL_HTTP_PORT           (80U)

/** @brief Maximum scanned Wi-Fi networks stored for portal selection. */
#define WIFI_PORTAL_MAX_SCAN_NETS       (10U)

/** @brief Delay before rebooting after saving new Wi-Fi credentials (ms). */
#define WIFI_PORTAL_REBOOT_DELAY_MS     (1500UL)

/** @brief Fixed HTML response buffer size for Captive Portal page (bytes). */
#define WIFI_PORTAL_HTML_BUF_SIZE       (8192U)

/** @brief Reserved trailing buffer bytes for portal form and script (bytes). */
#define WIFI_PORTAL_FOOTER_RESERVE      (2800U)

/* -------------------------------------------------------------------------- */
/* MQTT Broker Provisioning & TLS Constants                                   */
/* -------------------------------------------------------------------------- */

/** @brief Maximum MQTT broker hostname buffer size (bytes). */
#define MQTT_HOST_BUF_SIZE              (96U)

/** @brief Maximum MQTT username buffer size (bytes). */
#define MQTT_USER_BUF_SIZE              (48U)

/** @brief Maximum MQTT password buffer size (bytes). */
#define MQTT_PASS_BUF_SIZE              (65U)

/** @brief Standard MQTTS (TLS) port. */
#define MQTT_TLS_PORT                   (8883U)

/** @brief Default EMQX Cloud Serverless broker host (non-secret endpoint). */
#define DEFAULT_MQTT_BROKER             "m8f5efb6.ala.asia-southeast1.emqxsl.com"

/** @brief Default MQTT port (TLS 8883 for EMQX Serverless). */
#define DEFAULT_MQTT_PORT               (8883U)

#endif /* IRRIGATION_CONFIG_H */
