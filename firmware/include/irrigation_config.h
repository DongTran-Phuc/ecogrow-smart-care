/**
 * @file    irrigation_config.h
 * @brief   Hardware pin mappings, calibration constants, and protocol limits
 *          for the EcoGrow Smart Care ESP32 irrigation controller.
 * @author  EcoGrow Smart Care Team
 * @date    2026-12-08
 * @copyright MIT License
 */

#ifndef IRRIGATION_CONFIG_H
#define IRRIGATION_CONFIG_H

#include <stdint.h>

/* -------------------------------------------------------------------------- */
/* System Capacities & Timing Constants                                       */
/* -------------------------------------------------------------------------- */

/** @brief Number of independent solenoid irrigation zones. */
#define IRRIGATION_ZONE_COUNT      (3U)

/** @brief Number of ADC samples averaged per soil moisture reading. */
#define SOIL_SAMPLE_COUNT          (5U)

/** @brief Telemetry publish interval in milliseconds. */
#define TELEMETRY_INTERVAL_MS      (5000UL)

/** @brief Milliseconds in one minute. */
#define MS_PER_MINUTE              (60000UL)

/** @brief Maximum watering duration allowed per command (minutes). */
#define MAX_WATERING_DURATION_MIN  (120U)

/** @brief Default watering duration if payload omits duration (minutes). */
#define DEFAULT_WATERING_MIN       (10U)

/* -------------------------------------------------------------------------- */
/* ESP32 GPIO Pin Assignments                                                 */
/* -------------------------------------------------------------------------- */

/** @brief Relay control GPIO for Zone 1 (Front Lawn). */
#define GPIO_RELAY_VALVE_1         (26U)

/** @brief Relay control GPIO for Zone 2 (Vegetable Garden). */
#define GPIO_RELAY_VALVE_2         (27U)

/** @brief Relay control GPIO for Zone 3 (Ornamental Plants). */
#define GPIO_RELAY_VALVE_3         (14U)

/** @brief ADC1 GPIO for Soil Moisture Sensor 1 (safe while Wi-Fi active). */
#define GPIO_SOIL_SENSOR_1         (34U)

/** @brief ADC1 GPIO for Soil Moisture Sensor 2 (safe while Wi-Fi active). */
#define GPIO_SOIL_SENSOR_2         (35U)

/** @brief ADC1 GPIO for Soil Moisture Sensor 3 (safe while Wi-Fi active). */
#define GPIO_SOIL_SENSOR_3         (32U)

/* -------------------------------------------------------------------------- */
/* Relay Polarity & Soil Calibration Constants                                */
/* -------------------------------------------------------------------------- */

/** @brief Logic level that energizes an active-LOW relay module. */
#define RELAY_ACTIVE_LEVEL         (0U)

/** @brief Logic level that de-energizes an active-LOW relay module. */
#define RELAY_INACTIVE_LEVEL       (1U)

/** @brief Raw 12-bit ADC value when sensor is dry in air (0% moisture). */
#define SOIL_DRY_RAW               (3200U)

/** @brief Raw 12-bit ADC value when sensor is saturated in water (100%). */
#define SOIL_WET_RAW               (1200U)

/** @brief Minimum percentage bound. */
#define SOIL_PCT_MIN               (0U)

/** @brief Maximum percentage bound. */
#define SOIL_PCT_MAX               (100U)

/** @brief Default minimum soil moisture threshold to trigger auto watering (%). */
#define DEFAULT_MIN_MOISTURE_PCT   (40U)

/** @brief Default maximum soil moisture threshold to auto-stop watering (%). */
#define DEFAULT_MAX_MOISTURE_PCT   (72U)

/** @brief Minimum required hysteresis gap between min and max thresholds (%). */
#define MIN_HYSTERESIS_GAP_PCT     (5U)

/* -------------------------------------------------------------------------- */
/* Fixed-Size Communication Buffer Lengths                                    */
/* -------------------------------------------------------------------------- */

/** @brief Maximum MQTT topic string buffer size (bytes). */
#define MQTT_TOPIC_BUF_SIZE        (64U)

/** @brief Maximum MQTT JSON payload buffer size (bytes). */
#define MQTT_PAYLOAD_BUF_SIZE      (256U)

/** @brief Maximum MQTT client ID buffer size (bytes). */
#define MQTT_CLIENT_ID_BUF_SIZE    (40U)

#endif /* IRRIGATION_CONFIG_H */
