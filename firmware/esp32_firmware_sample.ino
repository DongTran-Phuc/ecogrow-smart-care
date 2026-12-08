/*
 * EcoGrow Smart Care — Firmware ESP32 tinh gọn
 * Cấu hình phần cứng cốt lõi:
 *   - 3 Van điện từ 12V (qua Relay 5V)
 *   - 3 Cảm biến độ ẩm đất điện dung (chân ADC1)
 *   - Thời tiết (nhiệt độ, độ ẩm không khí, mưa) lấy tự động từ Open-Meteo trên Web Dashboard
 *
 * Thư viện cần cài trong Arduino IDE:
 *   1. PubSubClient (by Nick O'Leary)
 *   2. ArduinoJson (by Benoit Blanchon, v6+)
 *
 * Lưu ý: Web trên Netlify dùng WSS (port 8884), còn ESP32 kết nối MQTT TCP (port 1883)
 * trên cùng một Broker (ví dụ broker.hivemq.com).
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

// -------- CẤU HÌNH WI-FI & MQTT --------
const char* WIFI_SSID     = "TEN_WIFI_NHA_BAN";
const char* WIFI_PASS     = "MAT_KHAU_WIFI";
const char* MQTT_BROKER   = "broker.hivemq.com";
const int   MQTT_PORT     = 1883;
const char* TOPIC_PREFIX  = "ecogrow/esp32";

// -------- CHÂN KẾT NỐI PHẦN CỨNG --------
#define RELAY_VALVE_1   26   // Bãi cỏ sân trước
#define RELAY_VALVE_2   27   // Vườn rau sạch
#define RELAY_VALVE_3   14   // Cây cảnh & Giàn hoa

// Cảm biến độ ẩm đất (đều dùng nhóm chân ADC1 để không xung đột Wi-Fi)
#define SOIL_PIN_1      34   // Cảm biến độ ẩm đất 1
#define SOIL_PIN_2      35   // Cảm biến độ ẩm đất 2
#define SOIL_PIN_3      32   // Cảm biến độ ẩm đất 3

// Mốc hiệu chuẩn cảm biến độ ẩm đất (đo thực tế khô/nhúng nước rồi chỉnh lại cho chuẩn)
const int SOIL_DRY_RAW = 3200; // Giá trị khi cảm biến khô hoàn toàn
const int SOIL_WET_RAW = 1200; // Giá trị khi nhúng vào nước / đất bão hòa

// Relay kích mức LOW (nếu module relay của bạn kích HIGH thì đảo ngược 2 dòng dưới)
#define RELAY_ON        LOW
#define RELAY_OFF       HIGH

WiFiClient espClient;
PubSubClient mqtt(espClient);

const int relayPins[3] = { RELAY_VALVE_1, RELAY_VALVE_2, RELAY_VALVE_3 };
const int soilPins[3]  = { SOIL_PIN_1, SOIL_PIN_2, SOIL_PIN_3 };
bool valveState[3] = { false, false, false };
unsigned long valveStopMillis[3] = { 0, 0, 0 };
unsigned long lastTelemetryMs = 0;

int readSoilPercent(int pin) {
  // Đọc trung bình 5 lần để giảm nhiễu ADC
  long sum = 0;
  for (int i = 0; i < 5; i++) {
    sum += analogRead(pin);
    delay(5);
  }
  int raw = sum / 5;
  int pct = map(raw, SOIL_DRY_RAW, SOIL_WET_RAW, 0, 100);
  return constrain(pct, 0, 100);
}

void setValve(int index, bool open, int durationMin) {
  if (index < 0 || index > 2) return;
  valveState[index] = open;
  digitalWrite(relayPins[index], open ? RELAY_ON : RELAY_OFF);
  if (open && durationMin > 0) {
    valveStopMillis[index] = millis() + (unsigned long)durationMin * 60000UL;
  } else {
    valveStopMillis[index] = 0;
  }
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
  String msg;
  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];

  StaticJsonDocument<256> doc;
  if (deserializeJson(doc, msg)) return;

  String t = String(topic);
  for (int i = 0; i < 3; i++) {
    String expected = String(TOPIC_PREFIX) + "/valve/" + String(i + 1) + "/set";
    if (t == expected) {
      const char* st = doc["state"] | "OFF";
      int dur = doc["durationMin"] | 10;
      setValve(i, strcmp(st, "ON") == 0, dur);
    }
  }
}

void ensureConnections() {
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    while (WiFi.status() != WL_CONNECTED) delay(500);
  }
  while (!mqtt.connected()) {
    String clientId = "ecogrow-esp32-" + String((uint32_t)ESP.getEfuseMac(), HEX);
    if (mqtt.connect(clientId.c_str())) {
      for (int i = 1; i <= 3; i++) {
        String subTopic = String(TOPIC_PREFIX) + "/valve/" + String(i) + "/set";
        mqtt.subscribe(subTopic.c_str());
      }
      String stTopic = String(TOPIC_PREFIX) + "/status";
      mqtt.publish(stTopic.c_str(), "{\"online\":true}", true);
    } else {
      delay(2000);
    }
  }
}

void publishSensors() {
  StaticJsonDocument<192> doc;
  JsonArray soil = doc.createNestedArray("soil");
  for (int i = 0; i < 3; i++) {
    soil.add(readSoilPercent(soilPins[i]));
  }

  char buf[192];
  serializeJson(doc, buf);
  mqtt.publish((String(TOPIC_PREFIX) + "/sensors").c_str(), buf);

  // Gửi trạng thái thiết bị
  StaticJsonDocument<128> st;
  st["online"] = true;
  st["rssi"]   = WiFi.RSSI();
  st["uptime"] = millis() / 1000;
  char stBuf[128];
  serializeJson(st, stBuf);
  mqtt.publish((String(TOPIC_PREFIX) + "/status").c_str(), stBuf);
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 3; i++) {
    pinMode(relayPins[i], OUTPUT);
    digitalWrite(relayPins[i], RELAY_OFF);
  }
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  mqtt.setCallback(mqttCallback);
}

void loop() {
  ensureConnections();
  mqtt.loop();

  unsigned long now = millis();
  for (int i = 0; i < 3; i++) {
    if (valveState[i] && valveStopMillis[i] > 0 && now >= valveStopMillis[i]) {
      setValve(i, false, 0);
    }
  }

  if (now - lastTelemetryMs >= 5000) {
    lastTelemetryMs = now;
    publishSensors();
  }
}
