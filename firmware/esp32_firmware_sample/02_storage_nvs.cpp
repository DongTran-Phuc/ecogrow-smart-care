/* ==========================================================================
 * MODULE 02: LƯU TRỮ BỀN VỮNG TRÊN BỘ NHỚ NVS FLASH (02_storage_nvs.cpp)
 * Nhiệm vụ: Quản lý 5 namespace Preferences trên ESP32:
 *   - ecogrow_hist : Lịch sử độ ẩm 24h & giây tưới trong 7 ngày gần nhất.
 *   - ecogrow_cfg  : Tham số an toàn v2, cờ thời tiết, chế độ vận hành,
 *                    tọa độ thời tiết, ngưỡng ẩm, hiệu chuẩn & sơ đồ chân GPIO.
 *   - ecogrow_sch  : Danh sách tối đa 12 lịch tưới cục bộ.
 *   - ecogrow_wifi : SSID và mật khẩu Wi-Fi.
 *   - ecogrow_mqtt : Host, port, username và password của EMQX Cloud.
 * ========================================================================== */

#include "02_storage_nvs.h"
#include "01_hw_io.h"
#include <stdio.h>
#include <string.h>

// Ghi toàn bộ mảng 7 ngày lịch sử vào NVS kèm mã magic kiểm tra tính toàn vẹn.
void save_history_to_nvs(void)
{
    if (s_prefs.begin("ecogrow_hist", false))
    {
        (void)s_prefs.putUInt("magic", (uint32_t)HISTORY_NVS_MAGIC);
        (void)s_prefs.putBytes("days", s_history.days, sizeof(s_history.days));
        s_prefs.end();
    }
}

// Đọc lại lịch sử 7 ngày từ NVS; nếu khớp magic thì đánh dấu dirty_sync để gửi lên Web.
void load_history_from_nvs(void)
{
    uint8_t d = 0U;

    if (s_prefs.begin("ecogrow_hist", true))
    {
        uint32_t magic = s_prefs.getUInt("magic", 0UL);
        if (magic == (uint32_t)HISTORY_NVS_MAGIC)
        {
            size_t got = s_prefs.getBytes("days", s_history.days, sizeof(s_history.days));
            if (got != sizeof(s_history.days))
            {
                (void)irrigation_history_init(&s_history);
            }
            else
            {
                for (d = 0U; d < HISTORY_LOCAL_DAYS; d++)
                {
                    if (s_history.days[d].date_ymd != 0UL)
                    {
                        s_history.days[d].dirty_sync = 1U;
                    }
                }
            }
        }
        s_prefs.end();
    }
}

// Lưu tham số an toàn v2, cờ thời tiết, chế độ vận hành, tọa độ và cấu hình từng vùng.
void save_config_to_nvs(void)
{
    uint8_t idx = 0U;
    char key[16];

    if (s_prefs.begin("ecogrow_cfg", false))
    {
        s_prefs.putUInt("inf_sec", s_ctrl.sys_cfg.infiltration_delay_sec);
        s_prefs.putUInt("rain_sec", s_ctrl.sys_cfg.wait_rain_sec);
        s_prefs.putUInt("retry_sec", s_ctrl.sys_cfg.fault_retry_sec);
        s_prefs.putUInt("maxv_sec", s_ctrl.sys_cfg.max_valve_on_sec);
        s_prefs.putUChar("min_delta", s_ctrl.sys_cfg.min_moisture_delta_pct);
        s_prefs.putUChar("rain_th", s_ctrl.sys_cfg.rain_prob_threshold_pct);
        s_prefs.putUChar("emg_dry", s_ctrl.sys_cfg.emergency_dry_pct);
        s_prefs.putBool("seq_q", s_ctrl.sys_cfg.sequential_queue);
        s_prefs.putBool("mid_grd", s_ctrl.sys_cfg.midday_guard);
        s_prefs.putBool("skip_rn", s_ctrl.sys_cfg.skip_rain);
        s_prefs.putBool("hot_bst", s_ctrl.sys_cfg.hot_boost);
        s_prefs.putBool("cool_rd", s_ctrl.sys_cfg.cool_reduce);
        s_prefs.putUChar("op_mode", (uint8_t)s_op_mode);
        s_prefs.putFloat("lat", s_weather_lat);
        s_prefs.putFloat("lon", s_weather_lon);

        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            (void)snprintf(key, sizeof(key), "z%u_min", (unsigned int)idx);
            s_prefs.putUChar(key, s_ctrl.zones[idx].min_moisture_pct);
            (void)snprintf(key, sizeof(key), "z%u_max", (unsigned int)idx);
            s_prefs.putUChar(key, s_ctrl.zones[idx].max_moisture_pct);
            (void)snprintf(key, sizeof(key), "z%u_dur", (unsigned int)idx);
            s_prefs.putUShort(key, s_ctrl.zones[idx].auto_duration_min);
            (void)snprintf(key, sizeof(key), "z%u_smt", (unsigned int)idx);
            s_prefs.putBool(key, s_ctrl.zones[idx].smart_mode);
            (void)snprintf(key, sizeof(key), "z%u_dry", (unsigned int)idx);
            s_prefs.putUShort(key, s_ctrl.zones[idx].soil_dry_raw);
            (void)snprintf(key, sizeof(key), "z%u_wet", (unsigned int)idx);
            s_prefs.putUShort(key, s_ctrl.zones[idx].soil_wet_raw);
            (void)snprintf(key, sizeof(key), "z%u_en", (unsigned int)idx);
            s_prefs.putBool(key, s_zone_enabled[idx]);
            (void)snprintf(key, sizeof(key), "z%u_rel", (unsigned int)idx);
            s_prefs.putUChar(key, s_relay_pins[idx]);
            (void)snprintf(key, sizeof(key), "z%u_hsen", (unsigned int)idx);
            s_prefs.putBool(key, s_zone_has_sensor[idx]);
            (void)snprintf(key, sizeof(key), "z%u_sen", (unsigned int)idx);
            s_prefs.putUChar(key, s_sensor_pins[idx]);
        }
        s_prefs.end();
    }
}

// Nạp cấu hình an toàn v2, chế độ vận hành và cấu hình 6 vùng từ NVS lúc boot.
void load_config_from_nvs(void)
{
    irrigation_sys_config_t cfg = s_ctrl.sys_cfg;
    uint8_t idx = 0U;
    char key[16];

    if (s_prefs.begin("ecogrow_cfg", true))
    {
        cfg.infiltration_delay_sec = s_prefs.getUInt("inf_sec", cfg.infiltration_delay_sec);
        cfg.wait_rain_sec = s_prefs.getUInt("rain_sec", cfg.wait_rain_sec);
        cfg.fault_retry_sec = s_prefs.getUInt("retry_sec", cfg.fault_retry_sec);
        cfg.max_valve_on_sec = s_prefs.getUInt("maxv_sec", cfg.max_valve_on_sec);
        cfg.min_moisture_delta_pct = s_prefs.getUChar("min_delta", cfg.min_moisture_delta_pct);
        cfg.rain_prob_threshold_pct = s_prefs.getUChar("rain_th", cfg.rain_prob_threshold_pct);
        cfg.emergency_dry_pct = s_prefs.getUChar("emg_dry", cfg.emergency_dry_pct);
        cfg.sequential_queue = s_prefs.getBool("seq_q", cfg.sequential_queue);
        cfg.midday_guard = s_prefs.getBool("mid_grd", cfg.midday_guard);
        cfg.skip_rain = s_prefs.getBool("skip_rn", cfg.skip_rain);
        cfg.hot_boost = s_prefs.getBool("hot_bst", cfg.hot_boost);
        cfg.cool_reduce = s_prefs.getBool("cool_rd", cfg.cool_reduce);
        {
            uint8_t saved_mode = s_prefs.getUChar("op_mode", (uint8_t)OP_MODE_AUTO);
            s_op_mode = (saved_mode <= (uint8_t)OP_MODE_MANUAL)
                            ? (op_mode_t)saved_mode
                            : OP_MODE_AUTO;
        }
        s_weather_lat = s_prefs.getFloat("lat", s_weather_lat);
        s_weather_lon = s_prefs.getFloat("lon", s_weather_lon);
        (void)irrigation_set_sys_config(&s_ctrl, &cfg);

        for (idx = 0U; idx < IRRIGATION_ZONE_COUNT; idx++)
        {
            uint8_t min_p;
            uint8_t max_p;
            uint16_t dur_m;
            bool smart_m;
            uint16_t dry_r;
            uint16_t wet_r;
            (void)snprintf(key, sizeof(key), "z%u_min", (unsigned int)idx);
            min_p = s_prefs.getUChar(key, (uint8_t)DEFAULT_MIN_MOISTURE_PCT);
            (void)snprintf(key, sizeof(key), "z%u_max", (unsigned int)idx);
            max_p = s_prefs.getUChar(key, (uint8_t)DEFAULT_MAX_MOISTURE_PCT);
            (void)snprintf(key, sizeof(key), "z%u_dur", (unsigned int)idx);
            dur_m = s_prefs.getUShort(key, (uint16_t)DEFAULT_WATERING_MIN);
            (void)irrigation_set_zone_thresholds(&s_ctrl, idx, min_p, max_p, dur_m);

            (void)snprintf(key, sizeof(key), "z%u_smt", (unsigned int)idx);
            smart_m = s_prefs.getBool(key, true);
            (void)snprintf(key, sizeof(key), "z%u_dry", (unsigned int)idx);
            dry_r = s_prefs.getUShort(key, (uint16_t)SOIL_DRY_RAW);
            (void)snprintf(key, sizeof(key), "z%u_wet", (unsigned int)idx);
            wet_r = s_prefs.getUShort(key, (uint16_t)SOIL_WET_RAW);
            (void)irrigation_set_zone_soil_calibration(&s_ctrl, idx, dry_r, wet_r);

            (void)snprintf(key, sizeof(key), "z%u_en", (unsigned int)idx);
            s_zone_enabled[idx] = s_prefs.getBool(key, true);
            (void)snprintf(key, sizeof(key), "z%u_rel", (unsigned int)idx);
            {
                uint8_t rel_pin = s_prefs.getUChar(key, s_relay_pins[idx]);
                if (is_valid_relay_gpio(rel_pin))
                {
                    s_relay_pins[idx] = rel_pin;
                }
            }
            (void)snprintf(key, sizeof(key), "z%u_hsen", (unsigned int)idx);
            s_zone_has_sensor[idx] = s_prefs.getBool(key, true);
            (void)snprintf(key, sizeof(key), "z%u_sen", (unsigned int)idx);
            {
                uint8_t sen_pin = s_prefs.getUChar(key, s_sensor_pins[idx]);
                s_sensor_pins[idx] = is_valid_sensor_gpio(sen_pin) ? sen_pin : 0U;
                if (s_sensor_pins[idx] == 0U)
                {
                    s_zone_has_sensor[idx] = false;
                }
            }
            (void)irrigation_set_zone_mode(&s_ctrl, idx, smart_m, s_zone_has_sensor[idx]);
        }
        s_prefs.end();
    }
}

// Ghi danh sách lịch tưới cục bộ hiện tại xuống NVS.
void save_schedules_to_nvs(void)
{
    if (s_prefs.begin("ecogrow_sch", false))
    {
        s_prefs.putUChar("count", s_schedule_count);
        if (s_schedule_count > 0U)
        {
            s_prefs.putBytes("list", s_schedules, (size_t)s_schedule_count * sizeof(local_schedule_t));
        }
        s_prefs.end();
    }
}

// Đọc danh sách lịch tưới cục bộ từ NVS (giới hạn an toàn MAX_LOCAL_SCHEDULES).
void load_schedules_from_nvs(void)
{
    if (s_prefs.begin("ecogrow_sch", true))
    {
        uint8_t cnt = s_prefs.getUChar("count", 0U);
        if (cnt > MAX_LOCAL_SCHEDULES)
        {
            cnt = MAX_LOCAL_SCHEDULES;
        }
        if (cnt > 0U)
        {
            (void)s_prefs.getBytes("list", s_schedules, (size_t)cnt * sizeof(local_schedule_t));
        }
        s_schedule_count = cnt;
        s_prefs.end();
    }
}

// Nạp SSID/mật khẩu Wi-Fi từ NVS và cập nhật cờ s_wifi_has_creds.
void load_wifi_creds_from_nvs(void)
{
    (void)memset(s_wifi_ssid, 0, sizeof(s_wifi_ssid));
    (void)memset(s_wifi_pass, 0, sizeof(s_wifi_pass));

    if (s_prefs.begin("ecogrow_wifi", true))
    {
        (void)s_prefs.getString("ssid", s_wifi_ssid, sizeof(s_wifi_ssid));
        (void)s_prefs.getString("pass", s_wifi_pass, sizeof(s_wifi_pass));
        s_prefs.end();
    }

    s_wifi_has_creds = (s_wifi_ssid[0] != '\0');
}

// Lưu SSID/mật khẩu Wi-Fi mới vào NVS và RAM.
void save_wifi_creds_to_nvs(const char *ssid, const char *pass)
{
    if ((ssid == NULL) || (ssid[0] == '\0'))
    {
        return;
    }

    (void)snprintf(s_wifi_ssid, sizeof(s_wifi_ssid), "%s", ssid);
    if (pass != NULL)
    {
        (void)snprintf(s_wifi_pass, sizeof(s_wifi_pass), "%s", pass);
    }
    else
    {
        (void)memset(s_wifi_pass, 0, sizeof(s_wifi_pass));
    }

    if (s_prefs.begin("ecogrow_wifi", false))
    {
        (void)s_prefs.putString("ssid", s_wifi_ssid);
        (void)s_prefs.putString("pass", s_wifi_pass);
        s_prefs.end();
    }

    s_wifi_has_creds = true;
}

// Xóa thông tin Wi-Fi trong NVS (khi giữ nút BOOT 3 giây để đổi mạng).
void clear_wifi_creds_in_nvs(void)
{
    if (s_prefs.begin("ecogrow_wifi", false))
    {
        (void)s_prefs.clear();
        s_prefs.end();
    }

    (void)memset(s_wifi_ssid, 0, sizeof(s_wifi_ssid));
    (void)memset(s_wifi_pass, 0, sizeof(s_wifi_pass));
    s_wifi_has_creds = false;
}

// Đọc cấu hình MQTT Broker từ NVS; dùng DEFAULT_MQTT_BROKER/PORT nếu chưa có.
void load_mqtt_creds_from_nvs(void)
{
    (void)memset(s_mqtt_host, 0, sizeof(s_mqtt_host));
    (void)memset(s_mqtt_user, 0, sizeof(s_mqtt_user));
    (void)memset(s_mqtt_pass, 0, sizeof(s_mqtt_pass));
    s_mqtt_port = (uint16_t)DEFAULT_MQTT_PORT;

    if (s_prefs.begin("ecogrow_mqtt", true))
    {
        (void)s_prefs.getString("host", s_mqtt_host, sizeof(s_mqtt_host));
        s_mqtt_port = s_prefs.getUShort("port", (uint16_t)DEFAULT_MQTT_PORT);
        (void)s_prefs.getString("user", s_mqtt_user, sizeof(s_mqtt_user));
        (void)s_prefs.getString("pass", s_mqtt_pass, sizeof(s_mqtt_pass));
        s_prefs.end();
    }

    if (s_mqtt_host[0] == '\0')
    {
        (void)snprintf(s_mqtt_host, sizeof(s_mqtt_host), "%s", DEFAULT_MQTT_BROKER);
    }
    if (s_mqtt_port == 0U)
    {
        s_mqtt_port = (uint16_t)DEFAULT_MQTT_PORT;
    }
}

// Lưu cấu hình MQTT Broker mới vào NVS và cập nhật biến runtime.
void save_mqtt_creds_to_nvs(const char *host, uint16_t port, const char *user, const char *pass)
{
    if ((host != NULL) && (host[0] != '\0'))
    {
        (void)snprintf(s_mqtt_host, sizeof(s_mqtt_host), "%s", host);
    }
    else
    {
        (void)snprintf(s_mqtt_host, sizeof(s_mqtt_host), "%s", DEFAULT_MQTT_BROKER);
    }

    s_mqtt_port = (port != 0U) ? port : (uint16_t)DEFAULT_MQTT_PORT;

    if (user != NULL)
    {
        (void)snprintf(s_mqtt_user, sizeof(s_mqtt_user), "%s", user);
    }
    else
    {
        (void)memset(s_mqtt_user, 0, sizeof(s_mqtt_user));
    }

    if (pass != NULL)
    {
        (void)snprintf(s_mqtt_pass, sizeof(s_mqtt_pass), "%s", pass);
    }
    else
    {
        (void)memset(s_mqtt_pass, 0, sizeof(s_mqtt_pass));
    }

    if (s_prefs.begin("ecogrow_mqtt", false))
    {
        (void)s_prefs.putString("host", s_mqtt_host);
        (void)s_prefs.putUShort("port", s_mqtt_port);
        (void)s_prefs.putString("user", s_mqtt_user);
        (void)s_prefs.putString("pass", s_mqtt_pass);
        s_prefs.end();
    }
}
