/**
 * @file    02_storage_nvs.h
 * @brief   MODULE 02: Lưu trữ bền vững trong bộ nhớ Flash NVS (Preferences).
 * @details Đảm bảo ESP32 giữ nguyên cấu hình ngưỡng ẩm, tham số an toàn v2,
 *          cờ quy tắc thời tiết, chế độ vận hành, lịch tưới, lịch sử 7 ngày
 *          cũng như thông tin Wi-Fi / MQTT sau khi mất điện hoặc khởi động lại.
 */

#ifndef ECOGROW_STORAGE_NVS_H
#define ECOGROW_STORAGE_NVS_H

#include "ecogrow_state.h"

/** @brief Ghi ring-buffer lịch sử tưới và độ ẩm 7 ngày vào namespace "ecogrow_hist". */
void save_history_to_nvs(void);

/** @brief Khôi phục lịch sử 7 ngày từ NVS và đánh dấu đồng bộ lại lên MQTT broker. */
void load_history_from_nvs(void);

/** @brief Lưu cấu hình v2, chế độ vận hành, tọa độ thời tiết, ngưỡng ẩm & chân GPIO. */
void save_config_to_nvs(void);

/** @brief Đọc toàn bộ cấu hình hệ thống và từng vùng tưới từ NVS khi khởi động. */
void load_config_from_nvs(void);

/** @brief Lưu tối đa MAX_LOCAL_SCHEDULES lịch tưới cục bộ vào namespace "ecogrow_sch". */
void save_schedules_to_nvs(void);

/** @brief Nạp lại danh sách lịch tưới cục bộ từ NVS khi ESP32 khởi động. */
void load_schedules_from_nvs(void);

/** @brief Đọc SSID và mật khẩu Wi-Fi đã lưu từ namespace "ecogrow_wifi". */
void load_wifi_creds_from_nvs(void);

/** @brief Ghi thông tin Wi-Fi mới vào NVS sau khi người dùng lưu trên Captive Portal. */
void save_wifi_creds_to_nvs(const char *ssid, const char *pass);

/** @brief Xóa trắng thông tin Wi-Fi trong NVS (dùng khi giữ nút BOOT 3 giây). */
void clear_wifi_creds_in_nvs(void);

/** @brief Đọc địa chỉ host/port/user/pass của MQTT Broker (EMQX) từ NVS. */
void load_mqtt_creds_from_nvs(void);

/** @brief Ghi cấu hình MQTT Broker (EMQX) mới vào namespace "ecogrow_mqtt". */
void save_mqtt_creds_to_nvs(const char *host,
                            uint16_t port,
                            const char *user,
                            const char *pass);

#endif /* ECOGROW_STORAGE_NVS_H */
