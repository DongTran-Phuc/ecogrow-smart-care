/**
 * @file    01_hw_io.h
 * @brief   MODULE 01: Giao tiếp phần cứng GPIO, Relay, ADC độ ẩm đất & Watchdog 8s.
 * @details Chịu trách nhiệm kiểm tra chân GPIO hợp lệ, đóng/ngắt relay theo
 *          mức kích active-LOW, lấy mẫu trung bình ADC cảm biến đất và phát
 *          hiện lỗi phần cứng Tầng 1 (đứt/chập dây).
 */

#ifndef ECOGROW_HW_IO_H
#define ECOGROW_HW_IO_H

#include "ecogrow_state.h"

/** @brief Khởi tạo Hardware Task Watchdog (8 giây) tự reset mạch nếu treo. */
void setup_hardware_watchdog(void);

/** @brief Kiểm tra chân GPIO có nằm trong danh sách an toàn cho Relay hay không. */
bool is_valid_relay_gpio(uint8_t pin);

/** @brief Kiểm tra chân GPIO có nằm trong nhóm ADC1 (an toàn khi bật Wi-Fi) hay không. */
bool is_valid_sensor_gpio(uint8_t pin);

/** @brief Xuất tín hiệu đóng/mở ra chân Relay của một vùng tưới (active-LOW). */
void apply_valve_gpio(uint8_t zone_id, bool is_open);

/** @brief Đồng bộ toàn bộ 6 chân Relay theo trạng thái logic trong s_ctrl. */
void sync_all_valve_gpios(void);

/** @brief Lấy mẫu trung bình nhiều lần ADC thô cho một vùng tưới có cảm biến. */
bool sample_zone_raw_adc(uint8_t zone_id,
                         uint16_t * const samples_out,
                         uint16_t * const avg_raw_out);

/** @brief Đọc độ ẩm đất (%), kiểm tra sức khỏe ADC Tầng 1 và báo cờ lỗi nếu vượt biên. */
uint8_t sample_soil_moisture_and_health(uint8_t zone_id, bool * const fault_out);

#endif /* ECOGROW_HW_IO_H */
