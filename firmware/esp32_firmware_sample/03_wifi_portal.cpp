/* ==========================================================================
 * MODULE 03: WI-FI CAPTIVE PORTAL & NÚT RESET BOOT (03_wifi_portal.cpp)
 * Nhiệm vụ: Cung cấp giao diện cấu hình Wi-Fi 2.4GHz và EMQX Cloud ngay trên
 * điện thoại thông qua SoftAP "EcoGrow-Setup" (192.168.4.1), kèm quét mạng
 * xung quanh, chống XSS khi render HTML và tự khởi động lại sau khi lưu.
 * ========================================================================== */

#include "03_wifi_portal.h"
#include "02_storage_nvs.h"
#include <DNSServer.h>
#include <WebServer.h>
#include <esp_task_wdt.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Biến trạng thái nội bộ chỉ dùng trong module Captive Portal */
static WebServer s_portal_http(WIFI_PORTAL_HTTP_PORT);
static DNSServer s_portal_dns;
static bool s_reset_btn_pressed = false;
static uint32_t s_reset_btn_press_ms = 0UL;
static bool s_reset_btn_handled = false;
static char s_scanned_ssids[WIFI_PORTAL_MAX_SCAN_NETS][WIFI_SSID_BUF_SIZE];
static int32_t s_scanned_rssi[WIFI_PORTAL_MAX_SCAN_NETS];
static uint8_t s_scanned_count = 0U;
static bool s_portal_reboot_pending = false;
static uint32_t s_portal_reboot_start_ms = 0UL;
static char s_portal_html_buf[WIFI_PORTAL_HTML_BUF_SIZE];
static char s_portal_esc_a[MQTT_USER_BUF_SIZE * 6U];
static char s_portal_esc_b[MQTT_HOST_BUF_SIZE * 6U];

// Escape các ký tự đặc biệt HTML (&, <, >, ", ') để chống XSS khi nhúng SSID/Host.
static void html_escape_copy(char *dst, size_t dst_size, const char *src)
{
    size_t out_idx = 0U;
    size_t in_idx = 0U;

    if ((dst == NULL) || (dst_size == 0U))
    {
        return;
    }

    if (src == NULL)
    {
        dst[0] = '\0';
        return;
    }

    while ((src[in_idx] != '\0') && (out_idx < (dst_size - 1U)))
    {
        const char *entity = NULL;
        size_t entity_len = 0U;
        char ch = src[in_idx];

        if (ch == '&')
        {
            entity = "&amp;";
            entity_len = 5U;
        }
        else if (ch == '<')
        {
            entity = "&lt;";
            entity_len = 4U;
        }
        else if (ch == '>')
        {
            entity = "&gt;";
            entity_len = 4U;
        }
        else if (ch == '"')
        {
            entity = "&quot;";
            entity_len = 6U;
        }
        else if (ch == '\'')
        {
            entity = "&#39;";
            entity_len = 5U;
        }
        else
        {
            dst[out_idx] = ch;
            out_idx++;
            in_idx++;
            continue;
        }

        if ((out_idx + entity_len) >= dst_size)
        {
            break;
        }

        (void)memcpy(&dst[out_idx], entity, entity_len);
        out_idx += entity_len;
        in_idx++;
    }

    dst[out_idx] = '\0';
}

// Quét tối đa WIFI_PORTAL_MAX_SCAN_NETS mạng Wi-Fi xung quanh (lọc trùng SSID).
static void scan_wifi_networks_for_portal(void)
{
    int16_t found = 0;
    int16_t idx = 0;
    uint8_t j = 0U;

    s_scanned_count = 0U;
    (void)memset(s_scanned_ssids, 0, sizeof(s_scanned_ssids));
    (void)memset(s_scanned_rssi, 0, sizeof(s_scanned_rssi));

    (void)esp_task_wdt_reset();
    found = WiFi.scanNetworks(false, false);
    (void)esp_task_wdt_reset();

    if (found > 0)
    {
        for (idx = 0; (idx < found) && (s_scanned_count < WIFI_PORTAL_MAX_SCAN_NETS); idx++)
        {
            char cand_ssid[WIFI_SSID_BUF_SIZE];
            bool duplicate = false;

            (void)snprintf(cand_ssid, sizeof(cand_ssid), "%s", WiFi.SSID((uint8_t)idx).c_str());
            if (cand_ssid[0] == '\0')
            {
                continue;
            }

            for (j = 0U; j < s_scanned_count; j++)
            {
                if (strncmp(s_scanned_ssids[j], cand_ssid, WIFI_SSID_BUF_SIZE) == 0)
                {
                    duplicate = true;
                    break;
                }
            }

            if (!duplicate)
            {
                (void)snprintf(s_scanned_ssids[s_scanned_count],
                               sizeof(s_scanned_ssids[s_scanned_count]),
                               "%s",
                               cand_ssid);
                s_scanned_rssi[s_scanned_count] = (int32_t)WiFi.RSSI((uint8_t)idx);
                s_scanned_count++;
            }
        }
    }

    WiFi.scanDelete();
}

// Phục vụ trang chủ HTML cấu hình Wi-Fi & EMQX tại GET /.
static void handle_portal_root(void)
{
    char * const html_buf = s_portal_html_buf;
    const size_t html_buf_size = sizeof(s_portal_html_buf);
    char * const escaped_ssid = s_portal_esc_a;
    const size_t escaped_ssid_size = sizeof(s_portal_esc_a);
    char * const escaped_host = s_portal_esc_b;
    const size_t escaped_host_size = sizeof(s_portal_esc_b);
    char * const escaped_user = s_portal_esc_a;
    const size_t escaped_user_size = sizeof(s_portal_esc_a);
    const char *mpass_ph = (s_mqtt_pass[0] != '\0')
                               ? "&#272;&#227; l&#432;u (&#273;&#7875; tr&#7889;ng gi&#7919; nguy&#234;n)"
                               : "Nh&#7853;p m&#7853;t kh&#7849;u EMQX";
    size_t offset = 0U;
    int written = 0;
    uint8_t idx = 0U;

    written = snprintf(
        &html_buf[offset],
        html_buf_size - offset,
        "<!DOCTYPE html><html lang=\"vi\"><head><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        "<title>EcoGrow Setup</title><style>"
        "*{box-sizing:border-box}"
        "body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:linear-gradient(160deg,#ecfdf5,#f0fdf4,#e2f8ec);color:#0f291e;margin:0;padding:16px;min-height:100vh}"
        ".card{max-width:420px;margin:10px auto;background:#fff;border:1px solid #d1fae5;border-radius:18px;padding:20px;box-shadow:0 12px 30px rgba(6,95,70,.09)}"
        ".hdr{display:flex;align-items:center;gap:12px;margin-bottom:14px}"
        ".logo{width:42px;height:42px;border-radius:12px;background:linear-gradient(135deg,#16a34a,#059669);display:flex;align-items:center;justify-content:center;flex-shrink:0}"
        "h1{font-size:18px;margin:0;color:#064e3b}.sub{font-size:12px;color:#4b5563;margin:2px 0 0}"
        ".pill{display:inline-block;margin-left:auto;font-size:11px;font-weight:700;padding:3px 8px;border-radius:99px;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0}"
        ".sec{font-size:12px;font-weight:800;color:#047857;text-transform:uppercase;letter-spacing:.4px;margin:14px 0 6px;padding-top:12px;border-top:1px dashed #d1fae5}"
        ".nets{margin:10px 0;max-height:170px;overflow-y:auto;border:1px solid #e5e7eb;border-radius:12px;background:#fafafa}"
        ".net{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%%;padding:10px 12px;border:0;border-bottom:1px solid #f1f5f9;background:#fff;text-align:left;font-size:13px;color:#111827;cursor:pointer}"
        ".net:last-child{border-bottom:0}.net:hover{background:#f0fdf4}.net.sel{background:#dcfce7;font-weight:700}"
        ".sig{font-size:11px;font-weight:700;padding:2px 7px;border-radius:99px;white-space:nowrap}"
        ".s1{background:#dcfce7;color:#15803d}.s2{background:#fef3c7;color:#b45309}.s3{background:#f1f5f9;color:#475569}"
        ".scan{display:block;text-align:center;margin:8px 0 12px;padding:9px;border:1px solid #10b981;border-radius:10px;color:#047857;background:#ecfdf5;text-decoration:none;font-size:13px;font-weight:700}"
        "label{display:block;font-size:12px;font-weight:700;color:#374151;margin:9px 0 4px}"
        "input{width:100%%;padding:10px 12px;border:1px solid #d1d5db;border-radius:10px;font-size:14px;outline:none;transition:.15s}"
        "input:focus{border-color:#10b981;box-shadow:0 0 0 3px rgba(16,185,129,.18)}"
        ".row{display:flex;gap:8px}.row>div:first-child{flex:1}.row>div:last-child{width:92px}"
        ".pw{position:relative}.pw input{padding-right:56px}"
        ".eye{position:absolute;right:6px;top:50%%;transform:translateY(-50%%);border:0;background:transparent;color:#059669;font-size:12px;font-weight:700;padding:6px 8px;cursor:pointer}"
        ".btn{width:100%%;margin-top:16px;padding:12px;border:0;border-radius:11px;background:linear-gradient(135deg,#16a34a,#059669);color:#fff;font-size:15px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(22,163,74,.25)}"
        ".tip{margin:12px 0 0;font-size:11px;color:#6b7280;text-align:center}"
        "</style></head><body><div class=\"card\">"
        "<div class=\"hdr\"><div class=\"logo\">"
        "<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">"
        "<path d=\"M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z\"/>"
        "<path d=\"M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12\"/></svg></div>"
        "<div><h1>EcoGrow Smart Care</h1><p class=\"sub\">C&#224;i Wi-Fi &amp; EMQX Cloud (1 l&#7847;n)</p></div>"
        "<span class=\"pill\">192.168.4.1</span></div>"
        "<div class=\"nets\">");
    if ((written > 0) && ((size_t)written < (html_buf_size - offset)))
    {
        offset += (size_t)written;
    }

    if (s_scanned_count == 0U)
    {
        written = snprintf(
            &html_buf[offset],
            html_buf_size - offset,
            "<div style=\"padding:12px;font-size:13px;color:#6b7280;text-align:center\">"
            "Ch&#432;a t&#236;m th&#7845;y m&#7841;ng Wi-Fi. H&#227;y b&#7845;m Qu&#233;t l&#7841;i.</div>");
        if ((written > 0) && ((size_t)written < (html_buf_size - offset)))
        {
            offset += (size_t)written;
        }
    }
    else
    {
        for (idx = 0U; idx < s_scanned_count; idx++)
        {
            int32_t rssi = s_scanned_rssi[idx];
            const char *sig_cls = "s3";
            const char *sig_lbl = "Y&#7871;u";

            if ((html_buf_size - offset) <= WIFI_PORTAL_FOOTER_RESERVE)
            {
                break;
            }

            if (rssi >= -60)
            {
                sig_cls = "s1";
                sig_lbl = "M&#7841;nh";
            }
            else if (rssi >= -75)
            {
                sig_cls = "s2";
                sig_lbl = "Kh&#225;";
            }

            html_escape_copy(escaped_ssid, escaped_ssid_size, s_scanned_ssids[idx]);
            written = snprintf(
                &html_buf[offset],
                html_buf_size - offset,
                "<button type=\"button\" class=\"net\" onclick=\"pick(this)\" data-s=\"%s\">"
                "<span>%s</span><span class=\"sig %s\">%s (%ld)</span></button>",
                escaped_ssid,
                escaped_ssid,
                sig_cls,
                sig_lbl,
                (long)rssi);
            if ((written > 0) && ((size_t)written < (html_buf_size - offset)))
            {
                offset += (size_t)written;
            }
            else
            {
                break;
            }
        }
    }

    html_escape_copy(escaped_host, escaped_host_size, s_mqtt_host);
    html_escape_copy(escaped_user, escaped_user_size, s_mqtt_user);

    written = snprintf(
        &html_buf[offset],
        html_buf_size - offset,
        "</div><a class=\"scan\" href=\"/scan\">&#8635; Qu&#233;t l&#7841;i Wi-Fi</a>"
        "<form method=\"POST\" action=\"/save\" onsubmit=\"var b=document.getElementById('sb');b.disabled=true;b.innerHTML='&#272;ang l&#432;u...';\">"
        "<label for=\"ssid\">T&#234;n Wi-Fi (SSID 2.4GHz)</label>"
        "<input id=\"ssid\" name=\"ssid\" maxlength=\"32\" required placeholder=\"Ch&#7885;n &#7903; tr&#234;n ho&#7863;c nh&#7853;p tay\">"
        "<label for=\"pass\">M&#7853;t kh&#7849;u Wi-Fi</label>"
        "<div class=\"pw\"><input id=\"pass\" name=\"pass\" type=\"password\" maxlength=\"64\" placeholder=\"&#272;&#7875; tr&#7889;ng n&#7871;u Wi-Fi m&#7903;\">"
        "<button type=\"button\" class=\"eye\" onclick=\"tog(this,'pass')\">Hi&#7879;n</button></div>"
        "<div class=\"sec\">MQTT Broker (EMQX Cloud TLS)</div>"
        "<div class=\"row\"><div><label for=\"mhost\">Broker Host</label>"
        "<input id=\"mhost\" name=\"mhost\" maxlength=\"95\" value=\"%s\" required></div>"
        "<div><label for=\"mport\">Port</label>"
        "<input id=\"mport\" name=\"mport\" type=\"number\" min=\"1\" max=\"65535\" value=\"%u\" required></div></div>"
        "<label for=\"muser\">MQTT Username</label>"
        "<input id=\"muser\" name=\"muser\" maxlength=\"47\" value=\"%s\" placeholder=\"V&#237; d&#7909;: ecogrow\">"
        "<label for=\"mpass\">MQTT Password</label>"
        "<div class=\"pw\"><input id=\"mpass\" name=\"mpass\" type=\"password\" maxlength=\"64\" placeholder=\"%s\">"
        "<button type=\"button\" class=\"eye\" onclick=\"tog(this,'mpass')\">Hi&#7879;n</button></div>"
        "<button id=\"sb\" class=\"btn\" type=\"submit\">L&#432;u &amp; K&#7871;t n&#7889;i</button></form>"
        "<p class=\"tip\">M&#7865;o: Gi&#7919; n&#250;t BOOT 3 gi&#226;y &#273;&#7875; &#273;&#7893;i Wi-Fi / MQTT.</p>"
        "</div><script>"
        "function pick(b){document.getElementById('ssid').value=b.getAttribute('data-s');var a=document.getElementsByClassName('net');for(var k=0;k<a.length;k++){a[k].className='net';}b.className='net sel';document.getElementById('pass').focus();}"
        "function tog(b,id){var i=document.getElementById(id);var s=(i.type==='password');i.type=s?'text':'password';b.innerHTML=s?'&#7848;n':'Hi&#7879;n';}"
        "</script></body></html>",
        escaped_host,
        (unsigned int)s_mqtt_port,
        escaped_user,
        mpass_ph);
    if ((written > 0) && ((size_t)written < (html_buf_size - offset)))
    {
        offset += (size_t)written;
    }

    s_portal_http.send(200, "text/html; charset=utf-8", html_buf);
}

// Quét lại danh sách Wi-Fi khi bấm "Quét lại" (GET /scan) rồi chuyển hướng về /.
static void handle_portal_scan(void)
{
    scan_wifi_networks_for_portal();
    s_portal_http.sendHeader("Location", "/", true);
    s_portal_http.send(302, "text/plain", "");
}

// Nhận dữ liệu form POST /save, lưu Wi-Fi + MQTT vào NVS và hẹn reboot sau 1.5s.
static void handle_portal_save(void)
{
    char * const body_buf = s_portal_html_buf;
    const size_t body_buf_size = sizeof(s_portal_html_buf);
    char * const escaped_ssid = s_portal_esc_a;
    const size_t escaped_ssid_size = sizeof(s_portal_esc_a);
    char * const escaped_host = s_portal_esc_b;
    const size_t escaped_host_size = sizeof(s_portal_esc_b);
    char new_ssid[WIFI_SSID_BUF_SIZE];
    char new_pass[WIFI_PASS_BUF_SIZE];
    char new_mhost[MQTT_HOST_BUF_SIZE];
    char new_muser[MQTT_USER_BUF_SIZE];
    char new_mpass[MQTT_PASS_BUF_SIZE];
    uint16_t new_mport = (uint16_t)DEFAULT_MQTT_PORT;

    (void)memset(new_ssid, 0, sizeof(new_ssid));
    (void)memset(new_pass, 0, sizeof(new_pass));
    (void)memset(new_mhost, 0, sizeof(new_mhost));
    (void)memset(new_muser, 0, sizeof(new_muser));
    (void)memset(new_mpass, 0, sizeof(new_mpass));

    if (s_portal_http.hasArg("ssid"))
    {
        (void)snprintf(new_ssid, sizeof(new_ssid), "%s", s_portal_http.arg("ssid").c_str());
    }
    if (s_portal_http.hasArg("pass"))
    {
        (void)snprintf(new_pass, sizeof(new_pass), "%s", s_portal_http.arg("pass").c_str());
    }
    if (s_portal_http.hasArg("mhost"))
    {
        (void)snprintf(new_mhost, sizeof(new_mhost), "%s", s_portal_http.arg("mhost").c_str());
    }
    if (s_portal_http.hasArg("mport"))
    {
        unsigned long parsed_port = strtoul(s_portal_http.arg("mport").c_str(), NULL, 10);
        if ((parsed_port > 0UL) && (parsed_port <= 65535UL))
        {
            new_mport = (uint16_t)parsed_port;
        }
    }
    if (s_portal_http.hasArg("muser"))
    {
        (void)snprintf(new_muser, sizeof(new_muser), "%s", s_portal_http.arg("muser").c_str());
    }
    if (s_portal_http.hasArg("mpass"))
    {
        (void)snprintf(new_mpass, sizeof(new_mpass), "%s", s_portal_http.arg("mpass").c_str());
    }

    if (new_ssid[0] == '\0')
    {
        s_portal_http.send(400, "text/plain; charset=utf-8", "Thieu ten Wi-Fi (SSID).");
        return;
    }

    if (new_mhost[0] == '\0')
    {
        (void)snprintf(new_mhost, sizeof(new_mhost), "%s", s_mqtt_host);
    }
    if ((new_mpass[0] == '\0') &&
        (new_muser[0] != '\0') &&
        (strncmp(new_muser, s_mqtt_user, sizeof(new_muser)) == 0))
    {
        (void)snprintf(new_mpass, sizeof(new_mpass), "%s", s_mqtt_pass);
    }

    save_wifi_creds_to_nvs(new_ssid, new_pass);
    save_mqtt_creds_to_nvs(new_mhost, new_mport, new_muser, new_mpass);
    html_escape_copy(escaped_ssid, escaped_ssid_size, s_wifi_ssid);
    html_escape_copy(escaped_host, escaped_host_size, s_mqtt_host);

    (void)snprintf(
        body_buf,
        body_buf_size,
        "<!DOCTYPE html><html lang=\"vi\"><head><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        "<title>EcoGrow &#272;&#227; L&#432;u</title><style>"
        "body{font-family:system-ui,-apple-system,sans-serif;background:linear-gradient(160deg,#ecfdf5,#f0fdf4);margin:0;padding:24px;color:#064e3b}"
        ".card{max-width:380px;margin:24px auto;background:#fff;border:1px solid #d1fae5;border-radius:18px;padding:26px;text-align:center;box-shadow:0 12px 28px rgba(6,95,70,.09)}"
        ".ok{width:52px;height:52px;margin:0 auto 12px;border-radius:50%%;background:#dcfce7;display:flex;align-items:center;justify-content:center}"
        ".sp{width:22px;height:22px;margin:16px auto 0;border:3px solid #d1fae5;border-top-color:#16a34a;border-radius:50%%;animation:r .8s linear infinite}"
        "@keyframes r{to{transform:rotate(360deg)}}"
        "</style></head><body><div class=\"card\"><div class=\"ok\">"
        "<svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#16a34a\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\">"
        "<polyline points=\"20 6 9 17 4 12\"/></svg></div>"
        "<h2 style=\"margin:0 0 8px;font-size:18px\">&#272;&#227; l&#432;u Wi-Fi: %s</h2>"
        "<p style=\"margin:0 0 6px;font-size:12px;color:#047857\">MQTT: %s:%u</p>"
        "<p style=\"margin:0;font-size:13px;color:#4b5563\">ESP32 &#273;ang kh&#7903;i &#273;&#7897;ng l&#7841;i v&#224; k&#7871;t n&#7889;i...</p>"
        "<div class=\"sp\"></div></div></body></html>",
        escaped_ssid,
        escaped_host,
        (unsigned int)s_mqtt_port);

    s_portal_http.send(200, "text/html; charset=utf-8", body_buf);
    Serial.printf("[PORTAL] Da luu Wi-Fi '%s' & MQTT '%s:%u' vao NVS. Dang khoi dong lai...\n",
                  s_wifi_ssid,
                  s_mqtt_host,
                  (unsigned int)s_mqtt_port);
    s_portal_reboot_pending = true;
    s_portal_reboot_start_ms = (uint32_t)millis();
}

// Chuyển hướng mọi URL lạ về http://192.168.4.1/ để kích hoạt Captive Portal.
static void handle_portal_not_found(void)
{
    s_portal_http.sendHeader("Location", "http://192.168.4.1/", true);
    s_portal_http.send(302, "text/plain", "");
}

// Bật SoftAP "EcoGrow-Setup", quét Wi-Fi, khởi động DNS và HTTP server cấu hình.
void start_wifi_portal(void)
{
    if (s_portal_active)
    {
        return;
    }

    WiFi.mode(s_wifi_has_creds ? WIFI_AP_STA : WIFI_AP);
    (void)WiFi.softAP(WIFI_PORTAL_AP_SSID, WIFI_PORTAL_AP_PASS);
    scan_wifi_networks_for_portal();

    (void)s_portal_dns.start(WIFI_PORTAL_DNS_PORT, "*", WiFi.softAPIP());
    s_portal_http.on("/", HTTP_GET, handle_portal_root);
    s_portal_http.on("/scan", HTTP_GET, handle_portal_scan);
    s_portal_http.on("/save", HTTP_ANY, handle_portal_save);
    s_portal_http.onNotFound(handle_portal_not_found);
    s_portal_http.begin();

    s_portal_active = true;
    Serial.printf("[WIFI] Captive Portal BAT! Ket noi Wi-Fi '%s' (MK: %s) -> http://%s\n",
                  WIFI_PORTAL_AP_SSID,
                  WIFI_PORTAL_AP_PASS,
                  WiFi.softAPIP().toString().c_str());
}

// Dừng Captive Portal, tắt SoftAP và chuyển hẳn về chế độ WIFI_STA.
void stop_wifi_portal(void)
{
    if (!s_portal_active)
    {
        return;
    }

    s_portal_http.stop();
    s_portal_dns.stop();
    (void)WiFi.softAPdisconnect(true);
    WiFi.mode(WIFI_STA);
    s_portal_active = false;
    Serial.println("[WIFI] Captive Portal da TAT (da ket noi Wi-Fi thanh cong).");
}

// Kiểm tra nút BOOT (GPIO 0): nhấn giữ 3s sẽ xóa Wi-Fi cũ và bật portal cấu hình.
void poll_wifi_reset_button(uint32_t now_ms)
{
    bool is_pressed = (digitalRead(GPIO_WIFI_RESET_BTN) == LOW);

    if (is_pressed)
    {
        if (!s_reset_btn_pressed)
        {
            s_reset_btn_pressed = true;
            s_reset_btn_press_ms = now_ms;
        }
        else if ((!s_reset_btn_handled) &&
                 ((uint32_t)(now_ms - s_reset_btn_press_ms) >= WIFI_RESET_HOLD_MS))
        {
            s_reset_btn_handled = true;
            Serial.println("[WIFI] Nut BOOT duoc giu 3s -> Xoa Wi-Fi cu & mo Captive Portal...");
            clear_wifi_creds_in_nvs();
            (void)WiFi.disconnect(false);
            s_wifi_begin_called = false;
            s_wifi_offline_since_ms = 0UL;
            start_wifi_portal();
        }
    }
    else
    {
        s_reset_btn_pressed = false;
        s_reset_btn_handled = false;
    }
}

// Phục vụ DNS/HTTP khi portal đang mở và thực hiện ESP.restart() khi lưu xong.
void poll_wifi_portal(uint32_t now_ms)
{
    if (s_portal_active)
    {
        s_portal_dns.processNextRequest();
        s_portal_http.handleClient();
    }

    if (s_portal_reboot_pending &&
        ((uint32_t)(now_ms - s_portal_reboot_start_ms) >= WIFI_PORTAL_REBOOT_DELAY_MS))
    {
        ESP.restart();
    }
}
