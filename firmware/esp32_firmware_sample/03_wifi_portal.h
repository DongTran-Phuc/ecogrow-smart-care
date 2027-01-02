/**
 * @file    03_wifi_portal.h
 * @brief   MODULE 03: Wi-Fi Captive Portal (EcoGrow-Setup) & nút BOOT reset.
 * @details Khi ESP32 chưa có Wi-Fi, mất mạng quá 30 giây, hoặc người dùng giữ
 *          nút BOOT 3 giây, module sẽ phát điểm phát Wi-Fi "EcoGrow-Setup"
 *          và mở trang cấu hình tại http://192.168.4.1 để nhập Wi-Fi & EMQX.
 */

#ifndef ECOGROW_WIFI_PORTAL_H
#define ECOGROW_WIFI_PORTAL_H

#include "ecogrow_state.h"

/** @brief Khởi chạy SoftAP "EcoGrow-Setup", DNS chuyển hướng và WebServer cấu hình. */
void start_wifi_portal(void);

/** @brief Tắt Captive Portal và quay về chế độ Wi-Fi Station sau khi kết nối thành công. */
void stop_wifi_portal(void);

/** @brief Theo dõi nút BOOT (giữ 3s) để xóa Wi-Fi cũ và bật lại Captive Portal. */
void poll_wifi_reset_button(uint32_t now_ms);

/** @brief Xử lý request DNS/HTTP của portal và tự reboot sau khi lưu cấu hình mới. */
void poll_wifi_portal(uint32_t now_ms);

#endif /* ECOGROW_WIFI_PORTAL_H */
