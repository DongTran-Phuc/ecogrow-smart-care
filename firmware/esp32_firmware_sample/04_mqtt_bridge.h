/**
 * @file    04_mqtt_bridge.h
 * @brief   MODULE 04: Kết nối Wi-Fi/MQTT TLS, nhận lệnh Web & gửi Telemetry/Alert.
 * @details Đóng gói toàn bộ giao thức MQTT giữa ESP32 và Web Dashboard:
 *          cấu hình TLS 8883, tự kết nối lại non-blocking, LWT online/offline,
 *          nhận lệnh điều khiển/cấu hình, hàng đợi cảnh báo offline và gửi
 *          dữ liệu /sensors, /state, /status, /alert, /history/d/XX.
 */

#ifndef ECOGROW_MQTT_BRIDGE_H
#define ECOGROW_MQTT_BRIDGE_H

#include "ecogrow_state.h"

/** @brief Thiết lập client TLS/TCP, host, port, buffer và callback nhận gói MQTT. */
void apply_mqtt_client_config(void);

/** @brief Duy trì Wi-Fi, đồng bộ NTP và kết nối MQTT theo kiểu non-blocking. */
void ensure_network_nonblocking(uint32_t now_ms);

/** @brief Đưa một cảnh báo vào ring-buffer để gửi ngay khi online (hoặc gửi bù). */
void queue_alert(const char *level, const char *code, uint8_t zone_id, uint32_t now_ms);

/** @brief Xả toàn bộ cảnh báo đang nằm trong hàng đợi offline lên topic /alert. */
void flush_alert_queue(void);

/** @brief Đóng gói và gửi 1 ngày lịch sử có cờ dirty_sync lên /history/d/XX (retained). */
void publish_one_dirty_history_day(void);

/** @brief Gửi định kỳ gói /sensors, /state (kèm mode/countdown/phase) và /status. */
void publish_telemetry_and_state(uint32_t now_ms, const uint8_t * const soils);

/** @brief Đổi enum chế độ vận hành sang chuỗi ("auto" / "schedule" / "manual"). */
const char *op_mode_to_str(op_mode_t mode);

/** @brief Đổi enum pha máy trạng thái v2 sang chuỗi gửi lên Web Dashboard. */
const char *phase_to_str(zone_phase_t phase);

/** @brief Đổi enum mã lỗi sang chuỗi gửi lên Web Dashboard. */
const char *fault_to_str(fault_code_t fault);

#endif /* ECOGROW_MQTT_BRIDGE_H */
