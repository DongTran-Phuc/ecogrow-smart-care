/* ==========================================================================
 * MODULE 01: PHẦN CỨNG GPIO, RELAY, CẢM BIẾN ADC & WATCHDOG (01_hw_io.cpp)
 * Nhiệm vụ: Cách ly toàn bộ thao tác trực tiếp với phần cứng ESP32 gồm
 * Watchdog 8s, xuất mức điện áp Relay, đọc & lọc nhiễu ADC cảm biến độ ẩm
 * đất và kiểm tra lỗi Tầng 1 (đứt/chập dây).
 * ========================================================================== */

#include "01_hw_io.h"
#include <esp_idf_version.h>
#include <esp_task_wdt.h>

// Khởi tạo Hardware Watchdog 8s (tương thích cả ESP-IDF v4 và v5).
void setup_hardware_watchdog(void)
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

// Kiểm tra chân GPIO có được phép điều khiển Relay van điện từ hay không.
bool is_valid_relay_gpio(uint8_t pin)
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

// Kiểm tra chân GPIO có thuộc kênh ADC1 (không xung đột với Wi-Fi) hay không.
bool is_valid_sensor_gpio(uint8_t pin)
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

// Điều khiển trực tiếp mức logic chân Relay của một van (tôn trọng RELAY_ACTIVE_LEVEL).
void apply_valve_gpio(uint8_t zone_id, bool is_open)
{
    if ((zone_id < IRRIGATION_ZONE_COUNT) &&
        s_zone_enabled[zone_id] &&
        is_valid_relay_gpio(s_relay_pins[zone_id]))
    {
        uint8_t level = is_open ? (uint8_t)RELAY_ACTIVE_LEVEL : (uint8_t)RELAY_INACTIVE_LEVEL;
        digitalWrite(s_relay_pins[zone_id], level);
    }
}

// Đồng bộ trạng thái vật lý của cả 6 chân Relay theo máy trạng thái s_ctrl.
void sync_all_valve_gpios(void)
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

// Đọc SOIL_SAMPLE_COUNT lần ADC thô trên một vùng và tính giá trị trung bình.
bool sample_zone_raw_adc(uint8_t zone_id, uint16_t * const samples_out, uint16_t * const avg_raw_out)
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

// Quy đổi ADC sang % ẩm theo điểm hiệu chuẩn riêng của vùng và kiểm tra lỗi ADC Tầng 1.
uint8_t sample_soil_moisture_and_health(uint8_t zone_id, bool * const fault_out)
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
