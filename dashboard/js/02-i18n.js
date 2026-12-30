/* =========================================================
 * MODULE 02: ĐA NGÔN NGỮ (VIỆT / ANH) & DANH MỤC THÀNH PHỐ
 * Nhiệm vụ: Lưu danh sách thành phố (CITIES, CITY_ALIASES),
 * từ điển giao diện song ngữ I18N, nội dung hướng dẫn sử dụng
 * và các hàm dịch, chọn ngôn ngữ, hiển thị tên vùng/cây/nhật ký.
 * ========================================================= */

const CITIES = {
  angiang: { name: 'An Giang', enName: 'An Giang', lat: 10.0125, lon: 105.0809 },
  bacninh: { name: 'Bắc Ninh', enName: 'Bac Ninh', lat: 21.2731, lon: 106.1946 },
  camau: { name: 'Cà Mau', enName: 'Ca Mau', lat: 9.1768, lon: 105.1524 },
  cantho: { name: 'Cần Thơ', enName: 'Can Tho', lat: 10.0452, lon: 105.7469 },
  caobang: { name: 'Cao Bằng', enName: 'Cao Bang', lat: 22.6657, lon: 106.2579 },
  danang: { name: 'Đà Nẵng', enName: 'Da Nang', lat: 16.0544, lon: 108.2022 },
  daklak: { name: 'Đắk Lắk', enName: 'Dak Lak', lat: 12.6667, lon: 108.0378 },
  dienbien: { name: 'Điện Biên', enName: 'Dien Bien', lat: 21.386, lon: 103.023 },
  dongnai: { name: 'Đồng Nai', enName: 'Dong Nai', lat: 10.9574, lon: 106.8427 },
  dongthap: { name: 'Đồng Tháp', enName: 'Dong Thap', lat: 10.36, lon: 106.36 },
  gialai: { name: 'Gia Lai', enName: 'Gia Lai', lat: 13.782, lon: 109.2197 },
  hanoi: { name: 'Hà Nội', enName: 'Hanoi', lat: 21.0285, lon: 105.8542 },
  hatinh: { name: 'Hà Tĩnh', enName: 'Ha Tinh', lat: 18.3428, lon: 105.9057 },
  haiphong: { name: 'Hải Phòng', enName: 'Hai Phong', lat: 20.8449, lon: 106.6881 },
  hcm: { name: 'TP. Hồ Chí Minh', enName: 'Ho Chi Minh City', lat: 10.8231, lon: 106.6297 },
  hue: { name: 'Huế', enName: 'Hue', lat: 16.4637, lon: 107.5909 },
  hungyen: { name: 'Hưng Yên', enName: 'Hung Yen', lat: 20.6464, lon: 106.0511 },
  khanhhoa: { name: 'Khánh Hòa', enName: 'Khanh Hoa', lat: 12.2388, lon: 109.1967 },
  laichau: { name: 'Lai Châu', enName: 'Lai Chau', lat: 22.3964, lon: 103.4582 },
  lamdong: { name: 'Lâm Đồng', enName: 'Lam Dong', lat: 11.9404, lon: 108.4583 },
  langson: { name: 'Lạng Sơn', enName: 'Lang Son', lat: 21.8537, lon: 106.7615 },
  laocai: { name: 'Lào Cai', enName: 'Lao Cai', lat: 21.7229, lon: 104.9113 },
  nghean: { name: 'Nghệ An', enName: 'Nghe An', lat: 18.6796, lon: 105.6813 },
  ninhbinh: { name: 'Ninh Bình', enName: 'Ninh Binh', lat: 20.2506, lon: 105.9745 },
  phutho: { name: 'Phú Thọ', enName: 'Phu Tho', lat: 21.3227, lon: 105.4019 },
  quangngai: { name: 'Quảng Ngãi', enName: 'Quang Ngai', lat: 15.1214, lon: 108.8044 },
  quangninh: { name: 'Quảng Ninh', enName: 'Quang Ninh', lat: 20.9599, lon: 107.0425 },
  quangtri: { name: 'Quảng Trị', enName: 'Quang Tri', lat: 17.4689, lon: 106.6223 },
  sonla: { name: 'Sơn La', enName: 'Son La', lat: 21.3256, lon: 103.9188 },
  tayninh: { name: 'Tây Ninh', enName: 'Tay Ninh', lat: 10.5359, lon: 106.4137 },
  thainguyen: { name: 'Thái Nguyên', enName: 'Thai Nguyen', lat: 21.5942, lon: 105.8482 },
  thanhhoa: { name: 'Thanh Hóa', enName: 'Thanh Hoa', lat: 19.8067, lon: 105.7852 },
  tuyenquang: { name: 'Tuyên Quang', enName: 'Tuyen Quang', lat: 21.8236, lon: 105.2142 },
  vinhlong: { name: 'Vĩnh Long', enName: 'Vinh Long', lat: 10.2537, lon: 105.9722 },
};

const CITY_ALIASES = {
  dalat: 'lamdong',
};

const I18N = {
  vi: {
    'nav.overview': 'Trang chủ',
    'nav.valves': 'Điều khiển van',
    'nav.schedules': 'Lịch tưới',
    'nav.weather': 'Thời tiết',
    'nav.analytics': 'Biểu đồ & Nhật ký',
    'nav.mqtt': 'Chế độ Giả lập',
    'nav.settings': 'Cài đặt',
    'nav.guide': 'Cẩm nang chăm sóc',
    'mnav.overview': 'Trang chủ',
    'mnav.valves': 'Van nước',
    'mnav.schedules': 'Lịch tưới',
    'mnav.weather': 'Thời tiết',
    'mnav.guide': 'Cẩm nang',
    'views.overview': 'Trang chủ',
    'views.valves': 'Điều khiển van nước & Ngưỡng ẩm',
    'views.schedules': 'Lịch tưới tự động',
    'views.weather': 'Dự báo thời tiết',
    'views.analytics': 'Biểu đồ & Nhật ký hoạt động',
    'views.mqtt': 'Chế độ Giả lập & Kết nối ESP32',
    'views.settings': 'Cài đặt hệ thống',
    'views.guide': 'Cẩm nang chăm sóc cây',
    'action.installApp': 'Cài App điện thoại',
    'action.installAppSettings': 'Cài đặt App lên điện thoại',
    'action.emergencyStop': 'Dừng tất cả',
    'action.emergencyStopped': 'Đang dừng',
    'estop.confirmStopTitle': 'Dừng khẩn cấp toàn bộ van (15 phút)?',
    'estop.confirmStopMsg': 'Tất cả van đang mở sẽ đóng ngay và khóa toàn hệ thống (kể cả bật tay, lịch và cứu hạn ≤25%) trong 15 phút. ESP32 tự đếm ngược ngay cả khi mất mạng. Các lệnh đang tưới/chờ sẽ tạm giữ và kiểm tra lại độ ẩm khi hết giờ.',
    'estop.slideStop': 'Trượt để dừng tất cả (15p)',
    'estop.confirmResumeTitle': 'Tắt chế độ Dừng tất cả?',
    'estop.confirmResumeMsg': 'Hệ thống sẽ mở lại quyền tưới ngay. Các van đang bơm dở hoặc nằm trong hàng đợi sẽ được kiểm tra lại độ ẩm, mưa và khóa trưa nắng trước khi chạy tiếp.',
    'estop.slideResume': 'Trượt để tắt dừng & mở lại',
    'estop.blockedToast': 'Đang Dừng khẩn cấp — hãy tắt dừng tất cả trước khi mở van.',
    'estop.activatedToast': 'ĐÃ DỪNG KHẨN CẤP toàn bộ van trong 15 phút!',
    'estop.resumedToast': 'Đã tắt dừng khẩn cấp — đang kiểm tra điều kiện để chạy tiếp.',
    'estop.expiredToast': 'Đã hết 15 phút dừng khẩn cấp — đang kiểm tra điều kiện để chạy tiếp.',
    'action.details': 'Chi tiết',
    'action.manage': 'Quản lý',
    'action.viewAll': 'Xem tất cả',
    'action.addSchedule': 'Cài lịch tưới',
    'action.weatherRules': 'Cài đặt quy tắc tự chỉnh',
    'action.clearLogs': 'Xóa nhật ký',
    'action.reset': 'Đặt lại',
    'action.resetFault': 'Xác nhận & Reset lỗi',
    'action.clearAlerts': 'Xóa cảnh báo đã xem',
    'card.zoneMoisture': 'Độ ẩm đất theo từng vùng',
    'card.quickControl': 'Điều khiển nhanh',
    'card.moistureChart24h': 'Biểu đồ độ ẩm đất (24h)',
    'card.upcomingSchedules': 'Lịch tưới sắp tới',
    'card.recentLogs': 'Nhật ký gần đây',
    'card.alertCenter': 'Trung tâm Cảnh báo & Lỗi thiết bị',
    'card.operatingMode': 'Chế độ vận hành',
    'card.scheduleList': 'Danh sách lịch tưới',
    'card.waterUsage7d': 'Tổng thời gian tưới 7 ngày qua (Phút)',
    'card.moistureZones24h': 'Độ ẩm đất theo từng khu vực (24h)',
    'card.systemLogs': 'Nhật ký hệ thống',
    'card.simControl': 'Chế độ Giả lập ESP32',
    'card.mqttTopics': 'Gói tin & Topic ESP32',
    'card.weatherRules': 'Quy tắc tự chỉnh theo thời tiết',
    'card.v2Safety': 'Tham số An toàn & Tưới 2 giai đoạn',
    'card.pwaApp': 'Ứng dụng điện thoại',
    'card.system': 'Hệ thống',
    'mode.auto': 'Tự động thông minh',
    'mode.schedule': 'Theo lịch hẹn',
    'mode.manual': 'Thủ công',
    'mode.custom': 'Tùy chỉnh từng van',
    'mode.smartShort': 'Thông minh',
    'mode.schedShort': 'Theo lịch',
    'sched.sortTime': 'Sắp xếp: Theo giờ',
    'sched.sortZone': 'Sắp xếp: Theo van',
    'sched.unit': 'lịch',
    'sched.empty': 'Chưa có lịch tưới nào.',
    'sched.rainSkip': 'Tránh mưa',
    'weather.wind': 'Gió',
    'weather.airHum': 'Độ ẩm KK',
    'weather.factor': 'Hệ số tưới:',
    'weather.impactTitle': 'Ảnh hưởng thời tiết đến tưới tiêu:',
    'weather.decisionTitle': 'Quyết định tự chỉnh hiện tại:',
    'weather.overcast': 'U ám',
    'weather.now': 'Bây giờ',
    'weather.today': 'Hôm nay',
    'weather.tomorrow': 'Ngày mai',
    'weather.multiDay': 'Dự báo 7 ngày',
    'weather.rainShort': 'Tỉ lệ mưa',
    'weather.shortClear': 'Quang',
    'weather.shortCloudy': 'Có mây',
    'weather.shortOvercast': 'U ám',
    'weather.shortFog': 'Sương mù',
    'weather.shortDrizzle': 'Mưa nhỏ',
    'weather.shortRain': 'Mưa nhẹ',
    'weather.shortModerateRain': 'Mưa vừa',
    'weather.shortHeavyRain': 'Mưa lớn',
    'weather.shortShowerLight': 'Rào nhẹ',
    'weather.shortShowerMod': 'Rào vừa',
    'weather.shortShowerHeavy': 'Rào lớn',
    'weather.shortSnow': 'Tuyết',
    'weather.shortStorm': 'Dông',
    'logs.all': 'Tất cả sự kiện',
    'logs.filterLabel': 'Lọc nhật ký hệ thống',
    'a11y.skipToMain': 'Chuyển tới nội dung chính',
    'logs.valve': 'Van nước',
    'logs.auto': 'Tự động / Thời tiết',
    'logs.mqtt': 'MQTT / ESP32',
    'logs.empty': 'Không có nhật ký phù hợp.',
    'table.time': 'Thời gian',
    'table.type': 'Loại',
    'table.content': 'Nội dung',
    'mqtt.simMode': 'Bật / Tắt Chế độ Giả lập ESP32',
    'mqtt.simDesc': 'Bật để chạy thử hệ thống tưới trên trình duyệt; tắt để điều khiển ESP32 thật qua MQTT.',
    'mqtt.quickTest': 'Kịch bản kiểm thử nhanh:',
    'mqtt.simDry': 'Đất khô 22% (Tưới thường)',
    'mqtt.simPrime': 'Mưa 80% + Khô (Mồi 1/3)',
    'mqtt.simRainDrop': '% Mưa tụt 20% (Xả 2/3)',
    'mqtt.simRealRain': 'Mưa thật (Ẩm tự tăng)',
    'mqtt.simFaultNoWater': 'Lỗi tắc van / Hết nước',
    'mqtt.simFaultAdc': 'Lỗi đứt dây ADC (= 0)',
    'mqtt.simFastForward': 'Tua nhanh +15 phút',
    'mqtt.simOnBadge': 'Đang bật Giả lập',
    'mqtt.simOffBadge': 'Đang dùng ESP32 thật',
    'mqtt.statusLabel': 'Trạng thái kết nối:',
    'mqtt.topicList': 'Danh sách MQTT Topic',
    'mqtt.liveStream': 'Luồng gói tin trực tiếp',
    'v2.infiltrationDelay': 'Thời gian chờ ngấm (phút)',
    'v2.minDelta': 'Độ tăng ẩm tối thiểu Δ (%)',
    'v2.waitRainTime': 'Thời gian chờ mưa tối đa (phút)',
    'v2.faultRetryDelay': 'Chờ tự thử lại sau lỗi 1 (phút)',
    'v2.maxValveOn': 'Giới hạn cứng mở van (phút)',
    'v2.emergencyDry': 'Ngưỡng khô khẩn cấp (%)',
    'v2.seqQueue': 'Hàng đợi van tuần tự (1 van / lúc)',
    'v2.seqQueueDesc': 'Giữ áp lực nước ổn định và bảo vệ nguồn 12V khi nhiều vùng cùng đến lịch',
    'v2.saveSync': 'Lưu & Đồng bộ xuống ESP32',
    'phase.IDLE': 'Sẵn sàng',
    'phase.QUEUED': 'Trong hàng đợi',
    'phase.WATER_FULL': 'Đang tưới đủ 100%',
    'phase.WATER_PRIME': 'Tưới mồi 1/3',
    'phase.CHECK_INFILTRATION': 'Chờ nước ngấm',
    'phase.WAIT_RAIN': 'Chờ mưa (Rain Headroom)',
    'phase.WATER_REMAIN': 'Xả nốt 2/3',
    'phase.FAULT_RETRY_WAIT': 'Lỗi 1 — Chờ thử lại',
    'phase.FAULT_LOCKED': 'KHÓA LỖI — Cần kiểm tra',
    'rule.skipRain': 'Hoãn tưới khi khả năng mưa cao',
    'rule.skipRainDesc': 'Bỏ qua nếu dự báo xác suất mưa ≥',
    'rule.hotBoost': 'Tăng nước khi nắng nóng (> 34°C)',
    'rule.hotBoostDesc': 'Tăng thêm +25% thời lượng tưới',
    'rule.coolReduce': 'Giảm nước khi trời mát / ẩm cao',
    'rule.coolReduceDesc': 'Giảm -30% khi < 22°C và độ ẩm KK > 80%',
    'rule.middayGuard': 'Tránh tưới giữa trưa nắng gắt (11h–14h)',
    'rule.middayGuardDesc': 'Tạm hoãn khi nhiệt độ buổi trưa > 33°C',
    'rule.resetTitle': 'Khôi phục dữ liệu mặc định',
    'rule.resetDesc': 'Đặt lại cấu hình van và lịch tưới gốc',
    'pwa.androidHint': '<strong>Android (Chrome / Edge):</strong> Menu <code>⋮</code> → <em>Cài đặt ứng dụng</em>.',
    'pwa.iosHint': '<strong>iPhone / iPad (Safari):</strong> <em>Chia sẻ (Share)</em> → <em>Thêm vào MH chính</em>.',
    'pwa.standalone': 'Đang chạy dạng App',
    'pwa.quick': 'Cài nhanh 1 chạm',
    'pwa.guide': 'Hướng dẫn cài đặt',
    'guide.all': 'Tất cả',
    'guide.timing': 'Thời điểm tưới',
    'guide.technique': 'Kỹ thuật tưới',
    'guide.health': 'Dấu hiệu & Thời tiết',
    'guide.plants': 'Bảng tra nhóm cây',
    'status.closed': 'Đang đóng',
    'status.closedShort': 'Đóng',
    'status.remaining': 'Còn',
    'status.dry': 'Thiếu ẩm — Cần tưới',
    'status.high': 'Ẩm cao',
    'status.ideal': 'Lý tưởng',
    'status.threshold': 'Ngưỡng',
    'status.soilMoisture': 'Độ ẩm đất',
    'status.minute': 'phút',
    'status.enabled': 'Đang bật',
    'esp.online': 'ESP32 trực tuyến',
    'esp.offline': 'ESP32 ngoại tuyến',
    'esp.checking': 'Đang kiểm tra ESP32...',
    'esp.brokerDisconnected': 'Mất kết nối Broker',
    'esp.simBadge': 'Chế độ Giả lập',
    'esp.offlineBannerTitle': 'MẤT KẾT NỐI ESP32 (NGOẠI TUYẾN)',
    'esp.offlineBannerDescTimeout': 'Không nhận được gói tin mới từ ESP32 trong {sec}s (bình thường mỗi 5s). Điều khiển van đã bị khóa để tránh sai lệch trạng thái.',
    'esp.offlineBannerDescProbe': 'Đã kết nối Broker nhưng chưa nhận được tín hiệu sống từ ESP32 sau {sec}s. Hãy kiểm tra nguồn điện và Wi-Fi của ESP32.',
    'esp.offlineBannerDescLwt': 'ESP32 vừa ngắt kết nối đột ngột (mất nguồn hoặc mất mạng Wi-Fi). Điều khiển van đã bị khóa.',
    'esp.offlineBannerDescBroker': 'Không thể kết nối tới MQTT Broker. Hãy kiểm tra mạng Internet hoặc thử kết nối lại.',
    'esp.reconnectBtn': 'Thử kết nối lại',
    'esp.backOnlineToast': 'ESP32 đã trực tuyến trở lại!',
    'esp.wentOfflineToast': 'CẢNH BÁO: ESP32 đã ngoại tuyến (mất kết nối)!',
    'valve.sending': 'Đang gửi lệnh...',
    'valve.ackTimeoutToast': 'ESP32 không phản hồi lệnh bật/tắt van — đã hoàn tác trạng thái.',
    'valve.offlineBlockToast': 'ESP32 đang ngoại tuyến — không thể điều khiển van khi mất kết nối.',
    'theme.toDark': 'Chuyển sang chế độ tối',
    'theme.toLight': 'Chuyển sang chế độ sáng',
    'lang.label': 'Chọn ngôn ngữ',
    'doc.title': 'EcoGrow ESP32 — Hệ thống Tưới Cây Thông Minh',
    'action.cancel': 'Hủy',
    'action.gotIt': 'Đã hiểu',
    'action.undo': 'Hoàn tác',
    'action.confirmSwitch': 'Xác nhận chuyển',
    'action.confirm': 'Xác nhận',
    'mqtt.simState': 'Đang chạy chế độ Mô phỏng',
    'mqtt.disconnectedState': 'Chưa kết nối Broker',
    'mqtt.waitingEsp': 'Đã nối Broker — Chờ tín hiệu ESP32...',
    'mqtt.topicSensors': 'ESP32 → Web (Cảm biến)',
    'mqtt.topicStatus': 'ESP32 → Web (Trạng thái)',
    'mqtt.topicEmergencyStop': 'Web → ESP32 (Dừng khẩn cấp 15p)',
    'mqtt.topicZoneMode': 'Web → ESP32 (Chế độ Thông minh / Theo lịch)',
    'mqtt.topicZoneCal': 'Web → ESP32 (Hiệu chuẩn cảm biến ẩm 2 điểm)',
    'mqtt.topicValveSet': 'Web → ESP32 (Đóng/Mở van 1..3)',
    'mqtt.topicZoneConfig': 'Web → ESP32 (Ngưỡng ẩm theo giống cây)',
    'mqtt.topicScheduleSet': 'Web → ESP32 (Đồng bộ lịch)',
    'schedModal.titleNew': 'Cài lịch tưới mới',
    'schedModal.subNew': 'Chọn cài thông minh theo giống cây hoặc tự đặt giờ thủ công',
    'schedModal.titleEdit': 'Chỉnh sửa lịch tưới',
    'schedModal.saveChanges': 'Lưu thay đổi',
    'schedModal.tabSmart': 'Thông minh (Theo giống cây)',
    'schedModal.tabManual': 'Thủ công (Tự chọn giờ)',
    'schedModal.zoneApply': 'Khu vực áp dụng',
    'schedModal.plantType': 'Giống cây / cỏ',
    'schedModal.customName': 'Tên cây / cỏ của bạn',
    'schedModal.customPlaceholder': 'VD: Rau má, Hoa mai vàng, Sen đá...',
    'schedModal.identify': 'Nhận diện',
    'schedModal.archetype': 'Nhóm độ ẩm (tự nhận diện / chỉnh tay)',
    'schedModal.applySmart': 'Nhận diện & Tạo lịch thông minh',
    'schedModal.selectZone': 'Chọn khu vực / van nước',
    'schedModal.startTime': 'Giờ bắt đầu',
    'schedModal.duration': 'Thời lượng (phút)',
    'schedModal.repeatDays': 'Lặp lại các ngày trong tuần',
    'schedModal.smartSkip': 'Tự bỏ qua nếu trời mưa hoặc độ ẩm đất đã đạt ngưỡng tối đa',
    'schedModal.save': 'Lưu lịch tưới',
    'pwaModal.title': 'Tạo App EcoGrow trên điện thoại',
    'pwaModal.sub': 'Mở trực tiếp từ màn hình chính như ứng dụng gốc',
    'pwaModal.appName': 'EcoGrow — Tưới Cây Thông Minh',
    'pwaModal.installNow': 'Cài đặt App ngay (1 chạm)',
    'pwaModal.step1': '<strong>1. Trên Android (Chrome / Edge / Samsung Internet):</strong> Mở bằng <code>http://</code> hoặc <code>https://</code>, bấm biểu tượng <code>⋮</code> (góc trên phải) → chọn <strong>Cài đặt ứng dụng</strong> hoặc <strong>Thêm vào màn hình chính</strong>.',
    'pwaModal.step2': '<strong>2. Trên iPhone / iPad (Safari):</strong> Bấm nút <strong>Chia sẻ (Share)</strong> ở giữa thanh dưới → cuộn xuống chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong> → bấm <strong>Thêm</strong>.',
    'pwaModal.hintStandalone': 'Bạn đang sử dụng EcoGrow ở chế độ ứng dụng độc lập.',
    'pwaModal.hintQuick': 'Trình duyệt hỗ trợ cài đặt EcoGrow trực tiếp về màn hình chính.',
    'pwaModal.hintGuide': 'Làm theo hướng dẫn bên dưới cho Android hoặc iPhone.',
    'slide.confirm': 'Trượt để xác nhận',
    'slide.done': 'Đã xác nhận',
    'chart.waterUsed': 'Thời gian tưới (Phút)',
    'hist.pickRange': 'Chọn lịch',
    'hist.last7d': '7 ngày gần nhất',
    'hist.hasData': 'Có dữ liệu',
    'hist.noData': 'Mất / chưa có dữ liệu',
    'hist.clickBarHint': 'Bấm vào cột ngày để xem chi tiết độ ẩm 24h',
    'hist.calHintIdle': 'Chọn tối đa 7 ngày liên tiếp (ngày đậm còn dữ liệu)',
    'hist.calHintEnd': 'Chọn ngày kết thúc (tối đa 7 ngày)',
    'hist.calClampedToast': 'Biểu đồ hiển thị tối đa 7 ngày (đã tự chọn 7 ngày).',
    'hist.noMoistureForDay': 'Không có dữ liệu độ ẩm cho ngày',
    'hist.noDataTooltip': 'Chưa có / đã mất dữ liệu',
    'hist.waterRangeTitle': 'Tổng thời gian tưới',
    'hist.daysUnit': 'ngày',
    'hist.hourlySub': '1 giờ / lần (00h–23h)',
    'hist.minUnit': 'phút',
    'hist.mqttTopicHistory': 'ESP32 → Web (Lịch sử 31 ngày Retained)',
    'hist.offlineBlockToast': 'ESP32 đang ngoại tuyến — không thể mở van khi mất kết nối.',
    'weather.clear': 'Trời quang đãng',
    'weather.partlyCloudy': 'Có mây rải rác',
    'weather.fog': 'Sương mù',
    'weather.drizzle': 'Mưa nhỏ',
    'weather.lightRain': 'Mưa nhẹ',
    'weather.moderateRain': 'Mưa vừa',
    'weather.heavyRain': 'Mưa lớn',
    'weather.showers': 'Mưa rào nhẹ',
    'weather.moderateShowers': 'Mưa rào vừa',
    'weather.violentShowers': 'Mưa rào lớn',
    'weather.snow': 'Tuyết rơi',
    'weather.thunder': 'Mưa dông',
    'status.valvePrefix': 'Van',
    'status.daily': 'Hàng ngày',
    'valveModal.toggleLabel': 'Trạng thái đóng/mở van',
    'valveModal.modePrefix': 'Chế độ van:',
    'valveModal.smartHint': 'Chạy theo lịch hẹn kết hợp tự chỉnh theo độ ẩm đất & thời tiết (tránh trưa nắng & ban đêm)',
    'valveModal.schedHint': 'Chạy đúng giờ & thời lượng lịch cố định (không tự chỉnh theo thời tiết)',
    'valveModal.currentMoisture': 'Độ ẩm đất hiện tại',
    'valveModal.quickDur': 'Thời lượng mở nhanh:',
    'valveModal.autoWaterBelow': 'Tự tưới khi ẩm dưới:',
    'valveModal.autoStopAt': 'Tự ngắt khi đạt ẩm:',
    'valveModal.plantBoxTitle': 'Giống cây & Ngưỡng ẩm đất',
    'valveModal.customPlaceholder': 'Nhập tên cây/cỏ (VD: Rau má, Hoa mai, Sen đá...)',
    'valveModal.identifyBtn': 'Nhận diện',
    'valveModal.autoSchedChk': 'Tự động tạo lịch tưới cho vùng này khi áp dụng',
    'valveModal.thresholdTitle': 'Ngưỡng độ ẩm thực tế',
    'valveModal.badgePreset': 'Theo gợi ý cây',
    'valveModal.badgeCustom': 'Ngưỡng tùy chỉnh',
    'valveModal.resetToPreset': 'Đặt lại theo cây',
    'valveModal.gapHint': 'Khoảng cách tối thiểu giữa Tự tưới và Tự ngắt là 10% (đồng bộ ESP32, chống nhiễu cảm biến).',
    'valveModal.gapMinToast': 'Ngưỡng Tự tưới và Tự ngắt phải chênh nhau tối thiểu 10%!',
    'valveModal.tabCare': 'Cây trồng & Ngưỡng ẩm',
    'valveModal.tabHardware': 'Phần cứng & Hiệu chuẩn',
    'valveModal.hwCardTitle': 'Kết nối chân ESP32',
    'valveModal.calDirectNote': 'Các nút đo gửi lệnh trực tiếp & lưu ngay vào NVS ESP32 (không cần bấm Áp dụng).',
    'valveModal.calTitle': 'Hiệu chuẩn cảm biến độ ẩm (2 điểm)',
    'valveModal.calHint': 'Bước 1: Để đầu dò khô ngoài không khí → Đo 0%. Bước 2: Nhúng vào cốc nước đến vạch trắng (tránh ướt mạch trên) → Đo 100%. Bỏ qua sẽ dùng mặc định 3200 / 1200.',
    'valveModal.calBadgeDefault': 'Mặc định',
    'valveModal.calBadgeCalibrated': 'Đã hiệu chuẩn',
    'valveModal.calRawLabel': 'ADC hiện tại',
    'valveModal.calDryLabel': 'Mốc khô (0%)',
    'valveModal.calWetLabel': 'Mốc ướt (100%)',
    'valveModal.calDryBtn': 'Đo không khí (0%)',
    'valveModal.calWetBtn': 'Đo cốc nước (100%)',
    'valveModal.calResetBtn': 'Bỏ qua / Mặc định',
    'valveModal.calResetToast': 'Đã dùng mốc mặc định 3200 / 1200 (bỏ qua hiệu chuẩn).',
    'valveModal.applyBtn': 'Áp dụng cài đặt van',
    'valveModal.nameLabel': 'Tên van / Khu vực',
    'valveModal.relayLabel': 'Chân Relay (GPIO)',
    'valveModal.hasSensorLabel': 'Gắn cảm biến độ ẩm đất',
    'valveModal.sensorLabel': 'Chân cảm biến ẩm (ADC1 GPIO)',
    'valveModal.noSensorNote': 'Chưa có cảm biến độ ẩm: van chạy theo lịch mặc định và không bật được chế độ Thông minh.',
    'valveModal.deleteBtn': 'Xóa van này',
    'action.addValve': 'Thêm van',
    'addValve.title': 'Thêm van tưới mới',
    'addValve.sub': 'Đặt tên van, chọn chân điều khiển Relay và cảm biến ẩm (nếu có)',
    'addValve.nameLabel': 'Tên van / Khu vực tưới',
    'addValve.relayLabel': 'Chân điều khiển Relay (ESP32 GPIO)',
    'addValve.hasSensorLabel': 'Van này có gắn cảm biến độ ẩm đất',
    'addValve.sensorLabel': 'Chân cảm biến độ ẩm (ADC1 GPIO)',
    'addValve.noSensorNote': 'Van không có cảm biến sẽ hiển thị "Không có cảm biến", tự động chạy theo lịch mặc định và không bật được chế độ Thông minh trừ khi gắn thêm cảm biến.',
    'addValve.durLabel': 'Thời lượng tưới mặc định (phút)',
    'auth.userLabel': 'Tài khoản',
    'auth.passLabel': 'Mật khẩu',
    'auth.showPass': 'Hiện',
    'auth.hidePass': 'Ẩn',
    'auth.submit': 'Đăng nhập',
    'auth.connecting': 'Đang kết nối...',
    'auth.or': 'hoặc',
    'auth.demoBtn': 'Dùng thử Chế độ Giả lập',
    'auth.logout': 'Đăng xuất',
    'auth.logoutDesc': 'Thoát tài khoản hiện tại và quay về trang đăng nhập',
  },
  en: {
    'nav.overview': 'Home',
    'nav.valves': 'Valve Control',
    'nav.schedules': 'Schedules',
    'nav.weather': 'Weather',
    'nav.analytics': 'Charts & Logs',
    'nav.mqtt': 'Simulation Mode',
    'nav.settings': 'Settings',
    'nav.guide': 'Plant Care Guide',
    'mnav.overview': 'Home',
    'mnav.valves': 'Valves',
    'mnav.schedules': 'Schedules',
    'mnav.weather': 'Weather',
    'mnav.guide': 'Guide',
    'views.overview': 'Home',
    'views.valves': 'Valve Control & Thresholds',
    'views.schedules': 'Irrigation Schedules',
    'views.weather': 'Weather Forecast',
    'views.analytics': 'Analytics & Activity Logs',
    'views.mqtt': 'Simulation Mode & ESP32 Link',
    'views.settings': 'System Settings',
    'views.guide': 'Plant Care Guide',
    'action.installApp': 'Install Mobile App',
    'action.installAppSettings': 'Install App on Phone',
    'action.emergencyStop': 'Stop All',
    'action.emergencyStopped': 'Stopped',
    'estop.confirmStopTitle': 'Emergency stop all valves (15 min)?',
    'estop.confirmStopMsg': 'All open valves will close immediately and the system will lock out all watering (manual, schedules, and ≤25% rescue) for 15 minutes. ESP32 counts down offline. Active/queued cycles are paused and re-checked before resuming.',
    'estop.slideStop': 'Slide to stop all (15m)',
    'estop.confirmResumeTitle': 'Disable Emergency Stop?',
    'estop.confirmResumeMsg': 'Watering will be re-enabled now. Paused mid-watering and queued zones will be re-checked for soil moisture, rain, and midday guard before resuming.',
    'estop.slideResume': 'Slide to resume system',
    'estop.blockedToast': 'Emergency Stop is active — disable it before opening any valve.',
    'estop.activatedToast': 'EMERGENCY STOP active — all valves locked for 15 minutes!',
    'estop.resumedToast': 'Emergency Stop cleared — re-checking conditions to resume.',
    'estop.expiredToast': '15-minute Emergency Stop ended — re-checking conditions to resume.',
    'action.details': 'Details',
    'action.manage': 'Manage',
    'action.viewAll': 'View All',
    'action.addSchedule': 'Add Schedule',
    'action.weatherRules': 'Configure Auto Rules',
    'action.clearLogs': 'Clear Logs',
    'action.reset': 'Reset',
    'action.resetFault': 'Acknowledge & Reset Fault',
    'action.clearAlerts': 'Clear Alerts',
    'card.zoneMoisture': 'Soil Moisture by Zone',
    'card.quickControl': 'Quick Control',
    'card.moistureChart24h': 'Soil Moisture Chart (24h)',
    'card.upcomingSchedules': 'Upcoming Schedules',
    'card.recentLogs': 'Recent Logs',
    'card.alertCenter': 'Alert & Device Diagnostics Center',
    'card.operatingMode': 'Operating Mode',
    'card.scheduleList': 'Irrigation Schedule List',
    'card.waterUsage7d': 'Total Watering Time — Last 7 Days (Min)',
    'card.moistureZones24h': 'Zone Soil Moisture History (24h)',
    'card.systemLogs': 'System Logs',
    'card.simControl': 'ESP32 Simulation Mode',
    'card.mqttTopics': 'ESP32 Packets & Topics',
    'card.weatherRules': 'Weather Auto-Adjust Rules',
    'card.v2Safety': 'Safety & 2-Stage Priming Parameters',
    'card.pwaApp': 'Mobile App',
    'card.system': 'System',
    'mode.auto': 'Smart Auto',
    'mode.schedule': 'Scheduled',
    'mode.manual': 'Manual',
    'mode.custom': 'Per-Zone Custom',
    'mode.smartShort': 'Smart',
    'mode.schedShort': 'Scheduled',
    'sched.sortTime': 'Sort: By Time',
    'sched.sortZone': 'Sort: By Valve',
    'sched.unit': 'items',
    'sched.empty': 'No irrigation schedules yet.',
    'sched.rainSkip': 'Rain skip',
    'weather.wind': 'Wind',
    'weather.airHum': 'Air Humidity',
    'weather.factor': 'Irrigation factor:',
    'weather.impactTitle': 'Weather impact on irrigation:',
    'weather.decisionTitle': 'Current auto-adjust decision:',
    'weather.overcast': 'Overcast',
    'weather.now': 'Now',
    'weather.today': 'Today',
    'weather.tomorrow': 'Tomorrow',
    'weather.multiDay': '7-day forecast',
    'weather.rainShort': 'Rain',
    'weather.shortClear': 'Clear',
    'weather.shortCloudy': 'Cloudy',
    'weather.shortOvercast': 'Overcast',
    'weather.shortFog': 'Fog',
    'weather.shortDrizzle': 'Drizzle',
    'weather.shortRain': 'Light rain',
    'weather.shortModerateRain': 'Rain',
    'weather.shortHeavyRain': 'Heavy',
    'weather.shortShowerLight': 'Showers',
    'weather.shortShowerMod': 'Showers',
    'weather.shortShowerHeavy': 'Heavy',
    'weather.shortSnow': 'Snow',
    'weather.shortStorm': 'Storm',
    'logs.all': 'All Events',
    'logs.filterLabel': 'Filter system logs',
    'a11y.skipToMain': 'Skip to main content',
    'logs.valve': 'Water Valves',
    'logs.auto': 'Auto / Weather',
    'logs.mqtt': 'MQTT / ESP32',
    'logs.empty': 'No matching logs.',
    'table.time': 'Time',
    'table.type': 'Type',
    'table.content': 'Details',
    'mqtt.simMode': 'Toggle ESP32 Simulation Mode',
    'mqtt.simDesc': 'Enable to test the irrigation system in browser; disable to control a real ESP32 via MQTT.',
    'mqtt.quickTest': 'Quick test scenarios:',
    'mqtt.simDry': 'Dry Soil 22% (Normal Watering)',
    'mqtt.simPrime': 'Rain 80% + Dry (1/3 Priming)',
    'mqtt.simRainDrop': 'Rain Drops 20% (Release 2/3)',
    'mqtt.simRealRain': 'Real Rain (Moisture Rises)',
    'mqtt.simFaultNoWater': 'Fault: Valve Jam / No Water',
    'mqtt.simFaultAdc': 'Fault: Sensor Wire Cut (ADC=0)',
    'mqtt.simFastForward': 'Fast-Forward +15 min',
    'mqtt.simOnBadge': 'Simulation Active',
    'mqtt.simOffBadge': 'Real ESP32 Mode',
    'mqtt.statusLabel': 'Connection status:',
    'mqtt.topicList': 'MQTT Topics',
    'mqtt.liveStream': 'Live Packet Stream',
    'v2.infiltrationDelay': 'Infiltration Delay (min)',
    'v2.minDelta': 'Min Moisture Rise Δ (%)',
    'v2.waitRainTime': 'Max Rain Wait Time (min)',
    'v2.faultRetryDelay': 'Fault #1 Auto-Retry Delay (min)',
    'v2.maxValveOn': 'Hard Max Valve On Time (min)',
    'v2.emergencyDry': 'Emergency Dry Threshold (%)',
    'v2.seqQueue': 'Sequential Valve Queue (1 at a time)',
    'v2.seqQueueDesc': 'Keeps water pressure steady and protects 12V supply across concurrent schedules',
    'v2.saveSync': 'Save & Sync to ESP32',
    'phase.IDLE': 'Idle',
    'phase.QUEUED': 'Queued',
    'phase.WATER_FULL': 'Watering 100%',
    'phase.WATER_PRIME': 'Priming 1/3',
    'phase.CHECK_INFILTRATION': 'Infiltration Check',
    'phase.WAIT_RAIN': 'Waiting for Rain',
    'phase.WATER_REMAIN': 'Releasing 2/3',
    'phase.FAULT_RETRY_WAIT': 'Fault #1 — Retry Wait',
    'phase.FAULT_LOCKED': 'FAULT LOCKED',
    'rule.skipRain': 'Skip watering on high rain chance',
    'rule.skipRainDesc': 'Skip when forecast rain probability ≥',
    'rule.hotBoost': 'Boost watering in hot weather (> 34°C)',
    'rule.hotBoostDesc': 'Add +25% watering duration',
    'rule.coolReduce': 'Reduce watering when cool & humid',
    'rule.coolReduceDesc': 'Reduce -30% when < 22°C and humidity > 80%',
    'rule.middayGuard': 'Avoid midday peak heat (11:00–14:00)',
    'rule.middayGuardDesc': 'Pause watering when midday temp > 33°C',
    'rule.resetTitle': 'Restore Default Data',
    'rule.resetDesc': 'Reset valve settings and default schedules',
    'pwa.androidHint': '<strong>Android (Chrome / Edge):</strong> Menu <code>⋮</code> → <em>Install app</em>.',
    'pwa.iosHint': '<strong>iPhone / iPad (Safari):</strong> <em>Share</em> → <em>Add to Home Screen</em>.',
    'pwa.standalone': 'Running as App',
    'pwa.quick': '1-Tap Install',
    'pwa.guide': 'Install Guide',
    'guide.all': 'All',
    'guide.timing': 'Timing',
    'guide.technique': 'Techniques',
    'guide.health': 'Signs & Weather',
    'guide.plants': 'Plant Lookup',
    'status.closed': 'Closed',
    'status.closedShort': 'Closed',
    'status.remaining': 'Left',
    'status.dry': 'Low moisture — Water needed',
    'status.high': 'High moisture',
    'status.ideal': 'Optimal',
    'status.threshold': 'Target',
    'status.soilMoisture': 'Soil moisture',
    'status.minute': 'min',
    'status.enabled': 'Active',
    'esp.online': 'ESP32 Online',
    'esp.offline': 'ESP32 Offline',
    'esp.checking': 'Checking ESP32...',
    'esp.brokerDisconnected': 'Broker Disconnected',
    'esp.simBadge': 'Simulation Mode',
    'esp.offlineBannerTitle': 'ESP32 DISCONNECTED (OFFLINE)',
    'esp.offlineBannerDescTimeout': 'No live heartbeat from ESP32 for {sec}s (expected every 5s). Valve controls are locked to prevent state mismatch.',
    'esp.offlineBannerDescProbe': 'Connected to broker but no live ESP32 packet arrived after {sec}s. Check ESP32 power and Wi-Fi.',
    'esp.offlineBannerDescLwt': 'ESP32 dropped off the broker unexpectedly (power loss or Wi-Fi disconnect). Valve controls are locked.',
    'esp.offlineBannerDescBroker': 'Cannot reach the MQTT Broker. Check your internet connection or reconnect.',
    'esp.reconnectBtn': 'Reconnect',
    'esp.backOnlineToast': 'ESP32 is back online!',
    'esp.wentOfflineToast': 'ALERT: ESP32 went offline (disconnected)!',
    'valve.sending': 'Sending...',
    'valve.ackTimeoutToast': 'ESP32 did not acknowledge valve command — reverted switch.',
    'valve.offlineBlockToast': 'ESP32 is offline — cannot control valve while disconnected.',
    'theme.toDark': 'Switch to dark mode',
    'theme.toLight': 'Switch to light mode',
    'lang.label': 'Choose language',
    'doc.title': 'EcoGrow ESP32 — Smart Irrigation Dashboard',
    'action.cancel': 'Cancel',
    'action.gotIt': 'Got it',
    'action.undo': 'Undo',
    'action.confirmSwitch': 'Confirm Switch',
    'action.confirm': 'Confirm',
    'mqtt.simState': 'Running in Simulation Mode',
    'mqtt.disconnectedState': 'Broker Disconnected',
    'mqtt.waitingEsp': 'Broker Connected — Waiting for ESP32...',
    'mqtt.topicSensors': 'ESP32 → Web (Sensors)',
    'mqtt.topicStatus': 'ESP32 → Web (Status)',
    'mqtt.topicEmergencyStop': 'Web → ESP32 (15m Emergency Stop)',
    'mqtt.topicZoneMode': 'Web → ESP32 (Smart Auto / Scheduled Mode)',
    'mqtt.topicZoneCal': 'Web → ESP32 (2-Point Soil Sensor Calibration)',
    'mqtt.topicValveSet': 'Web → ESP32 (Open/Close Valve 1..3)',
    'mqtt.topicZoneConfig': 'Web → ESP32 (Zone Soil Thresholds)',
    'mqtt.topicScheduleSet': 'Web → ESP32 (Sync Schedules)',
    'schedModal.titleNew': 'New Irrigation Schedule',
    'schedModal.subNew': 'Pick a smart plant preset or set a custom time manually',
    'schedModal.titleEdit': 'Edit Irrigation Schedule',
    'schedModal.saveChanges': 'Save Changes',
    'schedModal.tabSmart': 'Smart (By Plant Type)',
    'schedModal.tabManual': 'Manual (Pick Time)',
    'schedModal.zoneApply': 'Target Zone',
    'schedModal.plantType': 'Plant / Grass Type',
    'schedModal.customName': 'Your plant / grass name',
    'schedModal.customPlaceholder': 'e.g. Pennywort, Marigold, Succulent...',
    'schedModal.identify': 'Identify',
    'schedModal.archetype': 'Moisture Group (auto / manual)',
    'schedModal.applySmart': 'Identify & Create Smart Schedule',
    'schedModal.selectZone': 'Select Zone / Valve',
    'schedModal.startTime': 'Start Time',
    'schedModal.duration': 'Duration (min)',
    'schedModal.repeatDays': 'Repeat Days',
    'schedModal.smartSkip': 'Auto-skip if raining or soil moisture is already at target max',
    'schedModal.save': 'Save Schedule',
    'pwaModal.title': 'Install EcoGrow Mobile App',
    'pwaModal.sub': 'Launch directly from your home screen like a native app',
    'pwaModal.appName': 'EcoGrow — Smart Irrigation',
    'pwaModal.installNow': 'Install App Now (1-Tap)',
    'pwaModal.step1': '<strong>1. Android (Chrome / Edge / Samsung Internet):</strong> Open via <code>http://</code> or <code>https://</code>, tap <code>⋮</code> (top-right) → choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.',
    'pwaModal.step2': '<strong>2. iPhone / iPad (Safari):</strong> Tap <strong>Share</strong> at the bottom → scroll down and choose <strong>Add to Home Screen</strong> → tap <strong>Add</strong>.',
    'pwaModal.hintStandalone': 'You are using EcoGrow in standalone app mode.',
    'pwaModal.hintQuick': 'Your browser supports direct 1-tap installation of EcoGrow.',
    'pwaModal.hintGuide': 'Follow the instructions below for Android or iPhone.',
    'slide.confirm': 'Slide to confirm',
    'slide.done': 'Confirmed',
    'chart.waterUsed': 'Watering Time (Min)',
    'hist.pickRange': 'Pick Dates',
    'hist.last7d': 'Last 7 Days',
    'hist.hasData': 'Has Data',
    'hist.noData': 'Missing / No Data',
    'hist.clickBarHint': 'Click a bar to inspect its 24h moisture curve',
    'hist.calHintIdle': 'Select up to 7 consecutive days (bold = available)',
    'hist.calHintEnd': 'Pick end date (max 7 days)',
    'hist.calClampedToast': 'Charts show at most 7 days (clamped to 7 days).',
    'hist.noMoistureForDay': 'No moisture data for',
    'hist.noDataTooltip': 'Missing / no data',
    'hist.waterRangeTitle': 'Total Watering Time',
    'hist.daysUnit': 'days',
    'hist.hourlySub': 'Hourly (00h–23h)',
    'hist.minUnit': 'min',
    'hist.mqttTopicHistory': 'ESP32 → Web (31-Day Retained History)',
    'hist.offlineBlockToast': 'ESP32 is offline — cannot open valve while disconnected.',
    'weather.clear': 'Clear sky',
    'weather.partlyCloudy': 'Partly cloudy',
    'weather.fog': 'Fog',
    'weather.drizzle': 'Drizzle',
    'weather.lightRain': 'Slight rain',
    'weather.moderateRain': 'Moderate rain',
    'weather.heavyRain': 'Heavy rain',
    'weather.showers': 'Slight showers',
    'weather.moderateShowers': 'Moderate showers',
    'weather.violentShowers': 'Violent showers',
    'weather.snow': 'Snow',
    'weather.thunder': 'Thunderstorm',
    'status.valvePrefix': 'Valve',
    'status.daily': 'Daily',
    'valveModal.toggleLabel': 'Valve Status',
    'valveModal.modePrefix': 'Valve mode:',
    'valveModal.smartHint': 'Runs on schedules combined with soil moisture & weather adjustments (avoids midday heat & night)',
    'valveModal.schedHint': 'Runs strictly at fixed scheduled times and durations (no weather scaling)',
    'valveModal.currentMoisture': 'Current Soil Moisture',
    'valveModal.quickDur': 'Quick Open Duration:',
    'valveModal.autoWaterBelow': 'Auto-water below:',
    'valveModal.autoStopAt': 'Auto-stop at:',
    'valveModal.plantBoxTitle': 'Plant Type & Soil Thresholds',
    'valveModal.customPlaceholder': 'Enter plant name (e.g. Tomato, Mint, Succulent...)',
    'valveModal.identifyBtn': 'Identify',
    'valveModal.autoSchedChk': 'Auto-create watering schedule for this zone on apply',
    'valveModal.thresholdTitle': 'Active Moisture Thresholds',
    'valveModal.badgePreset': 'Matches preset',
    'valveModal.badgeCustom': 'Custom threshold',
    'valveModal.resetToPreset': 'Reset to preset',
    'valveModal.gapHint': 'Minimum gap between Auto-water and Auto-stop is 10% (synced with ESP32, filters sensor noise).',
    'valveModal.gapMinToast': 'Auto-water and Auto-stop thresholds must be at least 10% apart!',
    'valveModal.tabCare': 'Plant & Thresholds',
    'valveModal.tabHardware': 'Hardware & Calibration',
    'valveModal.hwCardTitle': 'ESP32 Pin Mapping',
    'valveModal.calDirectNote': 'Measure buttons save directly to ESP32 NVS immediately (no need to click Apply).',
    'valveModal.calTitle': 'Soil Sensor Calibration (2-Point)',
    'valveModal.calHint': 'Step 1: Hold probe dry in open air → Measure 0%. Step 2: Dip probe in water up to the white line only (keep electronics dry) → Measure 100%. Skip to use defaults 3200 / 1200.',
    'valveModal.calBadgeDefault': 'Default',
    'valveModal.calBadgeCalibrated': 'Calibrated',
    'valveModal.calRawLabel': 'Live ADC',
    'valveModal.calDryLabel': 'Dry (0%)',
    'valveModal.calWetLabel': 'Wet (100%)',
    'valveModal.calDryBtn': 'Measure Air (0%)',
    'valveModal.calWetBtn': 'Measure Water (100%)',
    'valveModal.calResetBtn': 'Skip / Default',
    'valveModal.calResetToast': 'Using default calibration 3200 / 1200 (calibration skipped).',
    'valveModal.applyBtn': 'Apply Valve Settings',
    'valveModal.nameLabel': 'Valve / Zone Name',
    'valveModal.relayLabel': 'Relay Pin (GPIO)',
    'valveModal.hasSensorLabel': 'Soil moisture sensor attached',
    'valveModal.sensorLabel': 'Moisture Sensor Pin (ADC1 GPIO)',
    'valveModal.noSensorNote': 'No moisture sensor attached: valve runs on default schedule and cannot enable Smart Auto.',
    'valveModal.deleteBtn': 'Delete This Valve',
    'action.addValve': 'Add Valve',
    'addValve.title': 'Add New Irrigation Valve',
    'addValve.sub': 'Set valve name, Relay GPIO pin, and optional soil moisture sensor',
    'addValve.nameLabel': 'Valve / Zone Name',
    'addValve.relayLabel': 'Relay Control Pin (ESP32 GPIO)',
    'addValve.hasSensorLabel': 'This valve has a soil moisture sensor',
    'addValve.sensorLabel': 'Soil Moisture Sensor Pin (ADC1 GPIO)',
    'addValve.noSensorNote': 'Valves without a sensor show "No sensor", run on default schedule, and cannot switch to Smart Auto until a sensor is attached.',
    'addValve.durLabel': 'Default Watering Duration (min)',
    'auth.userLabel': 'Username',
    'auth.passLabel': 'Password',
    'auth.showPass': 'Show',
    'auth.hidePass': 'Hide',
    'auth.submit': 'Sign In',
    'auth.connecting': 'Connecting...',
    'auth.or': 'or',
    'auth.demoBtn': 'Try Simulation Mode',
    'auth.logout': 'Log Out',
    'auth.logoutDesc': 'Sign out and return to the login screen',
  },
};

const ZONE_NAME_EN = {
  'Bãi cỏ sân trước': 'Front Lawn',
  'Vườn rau sạch': 'Vegetable Garden',
  'Cây cảnh & Giàn hoa': 'Ornamental & Flower Trellis',
};

const PLANT_NAME_EN = {
  'Cỏ nhung Nhật': 'Zoysia Lawn Grass',
  'Rau ăn quả (Cà chua, Dưa leo, Ớt, Dâu tây)': 'Fruiting Vegetables (Tomato, Cucumber, Chili, Strawberry)',
  'Cây Bonsai (Sanh, Si, Tùng La Hán, Lộc vừng)': 'Bonsai & Ornamental Trees',
};

const DAY_EN_MAP = { T2: 'Mon', T3: 'Tue', T4: 'Wed', T5: 'Thu', T6: 'Fri', T7: 'Sat', CN: 'Sun' };

const GUIDE_GRID_EN_HTML = `
  <article class="card green-frame guide-card" data-guide-cat="timing">
    <div class="guide-card-head">
      <span class="badge badge-amber"><i data-lucide="sun"></i> Midday Heat Alert</span>
      <span class="muted">11:00 – 14:00</span>
    </div>
    <h2>Should you water plants under strong midday sun (11:00–14:00)?</h2>
    <p><strong>Avoid if possible.</strong> On hot midday soil, water can lose <strong>30–50% to evaporation</strong> before reaching the root zone.</p>
    <ul class="guide-bullets">
      <li><strong>Root thermal shock:</strong> Cold water poured onto 38–42°C heated soil shocks fine feeder roots and worsens wilting.</li>
      <li><strong>Leaf scorch on fuzzy foliage:</strong> Pubescent leaves (tomato, squash, young roses) hold hot droplets that can scorch tissue.</li>
      <li><em>Exception:</em> If a plant wilts critically at noon, gently water only the base soil to cool the roots, avoiding leaves.</li>
    </ul>
  </article>

  <article class="card green-frame guide-card" data-guide-cat="timing">
    <div class="guide-card-head">
      <span class="badge badge-green"><i data-lucide="sunrise"></i> Golden Window</span>
      <span class="muted">Priority #1</span>
    </div>
    <h2>Water early morning (5:30–8:00) &amp; late afternoon (16:30–18:00)</h2>
    <p><strong>Early morning (5:30–8:00) is ideal</strong> because air is cool and calm, letting moisture soak deep before peak sunlight.</p>
    <ul class="guide-bullets">
      <li><strong>Early morning:</strong> Supplies full hydration before photosynthesis peaks; surface droplets dry rapidly to curb fungal disease.</li>
      <li><strong>Late afternoon (16:30–18:00):</strong> Great for a second light cycle for leafy greens, orchids, or &gt;34°C heatwaves—finish before dusk.</li>
    </ul>
  </article>

  <article class="card green-frame guide-card" data-guide-cat="timing">
    <div class="guide-card-head">
      <span class="badge badge-danger"><i data-lucide="moon"></i> Avoid Late Night</span>
      <span class="muted">After 19:00</span>
    </div>
    <h2>Avoid heavy watering late at night</h2>
    <p>At night plants close stomata and air humidity rises. Leaving foliage and crowns soaked for 8–10 hours invites pathogens:</p>
    <ul class="guide-bullets">
      <li>Encourages <strong>powdery mildew, anthracnose, leaf spot, and root collar rot</strong> (especially on roses, greens, succulents).</li>
      <li>Wrap up scheduled irrigation cycles before <strong>18:30</strong> so surfaces dry out by nightfall.</li>
    </ul>
  </article>

  <article class="card green-frame guide-card" data-guide-cat="technique">
    <div class="guide-card-head">
      <span class="badge badge-cyan"><i data-lucide="droplets"></i> Root Zone Target</span>
      <span class="muted">Direct to Roots</span>
    </div>
    <h2>Water the root base rather than drenching flowers and foliage</h2>
    <p>Plants absorb water through <strong>root hairs</strong>, not leaf blades.</p>
    <ul class="guide-bullets">
      <li>Place drip emitters or low sprinklers near the soil crown to minimize wind drift and protect blooms.</li>
      <li>Only mist foliage lightly for epiphytes like orchids or morning dust rinsing.</li>
    </ul>
  </article>

  <article class="card green-frame guide-card" data-guide-cat="technique">
    <div class="guide-card-head">
      <span class="badge badge-green"><i data-lucide="layers"></i> Deep Soak</span>
      <span class="muted">Deeper Root Growth</span>
    </div>
    <h2>Water deeply &amp; less frequently instead of shallow sprinkles</h2>
    <p>Light surface sprinkles wet only the top 2–3 cm: water evaporates quickly and roots stay shallow, making plants vulnerable to drought.</p>
    <ul class="guide-bullets">
      <li>Run ESP32 cycles long enough (typically 6–12 min) to soak 10–15 cm deep, then wait until soil approaches the lower threshold.</li>
      <li>Mulching with straw, coco coir, or pine bark cuts evaporation by 40–50% and buffers soil temperature.</li>
    </ul>
  </article>

  <article class="card green-frame guide-card" data-guide-cat="technique">
    <div class="guide-card-head">
      <span class="badge badge-outline"><i data-lucide="cpu"></i> Multi-Zone Sensors</span>
      <span class="muted">EcoGrow ESP32</span>
    </div>
    <h2>Avoid using a single average moisture value across zones</h2>
    <p>Sun exposure, wind, soil mix, and plant species vary: an exposed lawn dries twice as fast as shaded bonsai pots.</p>
    <ul class="guide-bullets">
      <li>Insert moisture probes <strong>5–10 cm</strong> deep in the active root zone, 5–8 cm away from drip emitters for true readings.</li>
      <li>Tune independent <em>Auto-Water / Auto-Stop</em> thresholds for each valve under <strong>Valve Control</strong>.</li>
    </ul>
  </article>

  <article class="card green-frame guide-card guide-card-wide" data-guide-cat="health">
    <div class="guide-card-head">
      <span class="badge badge-amber"><i data-lucide="heart-pulse"></i> Quick Diagnosis</span>
      <span class="muted">Know the Signs</span>
    </div>
    <h2>Distinguishing Underwatering vs. Overwatering (Root Rot)</h2>
    <p>Both conditions cause wilting because damaged roots cannot transport water. Adding water to waterlogged roots accelerates decline.</p>
    <div class="compare-grid">
      <div class="compare-box compare-dry">
        <strong>UNDERWATERING Signs</strong>
        <ul>
          <li>Surface soil is hard, cracked, and pots feel light when lifted.</li>
          <li>Leaves droop in afternoon heat; older lower leaves crisp and dry from the edges.</li>
          <li><em>Fix:</em> Soak thoroughly and slowly in early morning or cool afternoon.</li>
        </ul>
      </div>
      <div class="compare-box compare-wet">
        <strong>OVERWATERING / ROOT ROT Signs</strong>
        <ul>
          <li>Soil remains soggy for days with green algae or sour odor near drainage holes.</li>
          <li>Both young and old leaves droop softly, turning yellow and mushy rather than crispy.</li>
          <li><em>Fix:</em> Shut valve off immediately, clear drainage, pause watering until topsoil airs out.</li>
        </ul>
      </div>
    </div>
  </article>

  <article class="card green-frame guide-card" data-guide-cat="health">
    <div class="guide-card-head">
      <span class="badge badge-cyan"><i data-lucide="cloud-sun-rain"></i> Weather Adaptive</span>
      <span class="muted">Automation</span>
    </div>
    <h2>Adapting irrigation volume to rain, wind, and temperature</h2>
    <ul class="guide-bullets">
      <li><strong>Rain / Air Humidity &gt; 80%:</strong> Pause cycles or reduce duration by 30–50% as transpiration slows sharply.</li>
      <li><strong>Heatwaves &gt; 34°C or dry winds:</strong> Boost early-morning duration +25%; add a brief 17:00 cycle for leafy greens.</li>
      <li><strong>Chlorinated tap / well water:</strong> Rest water in an intermediate tank 12–24 hours to off-gas chlorine and equalize temperature.</li>
    </ul>
  </article>

  <article class="card green-frame guide-card guide-card-wide" data-guide-cat="plants">
    <div class="guide-card-head">
      <span class="badge badge-green"><i data-lucide="sprout"></i> Reference Table</span>
      <span class="muted">Recommended Thresholds</span>
    </div>
    <h2>Soil Moisture Thresholds &amp; Watering Rhythm by Plant Group</h2>
    <div class="guide-table-wrap">
      <table class="log-table">
        <thead>
          <tr>
            <th>Plant Group</th>
            <th>Target Moisture</th>
            <th>Suggested Rhythm</th>
            <th>Key Care Notes</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Lawn Turf (Zoysia / Bermuda)</strong></td>
            <td>40% – 72%</td>
            <td>Alternate days (06:00, 10m)</td>
            <td>Morning soak builds dense green turf and curbs fungal rings.</td>
          </tr>
          <tr>
            <td><strong>Leafy Greens (Lettuce, Bok Choy...)</strong></td>
            <td>55% – 82%</td>
            <td>06:00 AM &amp; 17:00 PM</td>
            <td>Shallow roots dry fast; keep top 10 cm consistently moist.</td>
          </tr>
          <tr>
            <td><strong>Fruiting Veg (Tomato, Cucumber...)</strong></td>
            <td>50% – 76%</td>
            <td>Daily (06:15 &amp; 17:15)</td>
            <td>Steady moisture prevents blossom drop and fruit cracking.</td>
          </tr>
          <tr>
            <td><strong>Roses &amp; Bonsai Trees</strong></td>
            <td>42% – 72%</td>
            <td>Early morning (06:15 – 06:30)</td>
            <td>Water root zone directly; ensure fast-draining potting mix.</td>
          </tr>
          <tr>
            <td><strong>Orchids (Bark Substrate)</strong></td>
            <td>45% – 70%</td>
            <td>06:30 AM &amp; 16:30 PM (4m)</td>
            <td>Short frequent mists with high airflow around roots.</td>
          </tr>
          <tr>
            <td><strong>Succulents, Cacti &amp; ZZ Plant</strong></td>
            <td>18% – 48%</td>
            <td>1–2 times/week (07:00)</td>
            <td>Wait until substrate dries deeply to prevent stem rot.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </article>`;

let cachedGuideViHtml = null;

// Hiển thị nội dung hướng dẫn sử dụng theo ngôn ngữ hiện tại (Việt hoặc Anh).
function renderGuide() {
  const grid = document.getElementById('guideGrid');
  if (!grid) return;
  if (cachedGuideViHtml === null) {
    cachedGuideViHtml = grid.innerHTML;
  }
  grid.innerHTML = getLang() === 'en' ? GUIDE_GRID_EN_HTML : cachedGuideViHtml;
  const activeChip = document.querySelector('[data-guide-filter].active');
  const cat = activeChip ? activeChip.dataset.guideFilter : 'all';
  grid.querySelectorAll('.guide-card').forEach((card) => {
    card.hidden = cat !== 'all' && card.dataset.guideCat !== cat;
  });
  lucide.createIcons();
}

// Chuẩn hóa khóa thành phố (hỗ trợ cả tên gọi cũ/alias) về khóa hợp lệ trong CITIES.
function resolveCityKey(cityKey) {
  const raw = String(cityKey || '').trim().toLowerCase();
  const mapped = CITY_ALIASES[raw] || raw;
  return CITIES[mapped] ? mapped : 'hanoi';
}

// Lấy tên hiển thị của thành phố theo ngôn ngữ đang chọn.
function getCityName(cityKey) {
  const c = CITIES[resolveCityKey(cityKey)] || CITIES.hanoi;
  return getLang() === 'en' && c.enName ? c.enName : c.name;
}

// Trả về danh sách thành phố đã sắp xếp theo bảng chữ cái của ngôn ngữ hiện tại.
function getSortedCityEntries(lang = getLang()) {
  const isEn = lang === 'en';
  const sortKey = (entry) => (isEn ? entry[1].enName : entry[1].name.replace(/^TP\.\s*/i, ''));
  return Object.entries(CITIES).sort((a, b) => sortKey(a).localeCompare(sortKey(b), isEn ? 'en' : 'vi'));
}

// Đổ danh sách tùy chọn thành phố vào các thẻ select trên giao diện.
function renderCitySelectOptions() {
  const sel = document.getElementById('citySelect');
  if (!sel) return;
  const lang = getLang();
  const activeKey = resolveCityKey(state.city);
  const entries = getSortedCityEntries(lang);
  sel.innerHTML = '';
  entries.forEach(([key, city]) => {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = lang === 'en' && city.enName ? city.enName : city.name;
    sel.appendChild(opt);
  });
  sel.value = activeKey;
  const lbl = document.getElementById('citySelectLabel');
  if (lbl) lbl.textContent = getCityName(activeKey);
}

// Trả về tên hiển thị của vùng tưới (ưu tiên dịch tự động sang tiếng Anh khi cần).
function getZoneDisplayName(zone) {
  if (!zone) return '';
  if (getLang() === 'en' && ZONE_NAME_EN[zone.name]) return ZONE_NAME_EN[zone.name];
  return zone.name;
}

// Trả về tên loại cây trồng của vùng tưới theo ngôn ngữ giao diện.
function getZonePlantDisplayName(zone) {
  if (!zone) return '';
  if (getLang() === 'en' && PLANT_NAME_EN[zone.plantType]) return PLANT_NAME_EN[zone.plantType];
  return zone.plantType;
}

// Định dạng nội dung dòng nhật ký hoạt động theo ngôn ngữ hiện tại.
function formatLogText(log) {
  if (!log) return '';
  if (getLang() !== 'en') return log.text || '';
  if (log.textEn) return log.textEn;

  const txt = String(log.text || '');
  const exactMap = {
    'Chạy lịch sáng: Mở Van 1 (Bãi cỏ sân trước) 12 phút.': 'Morning schedule: Opened Valve 1 (Front Lawn) for 12 min.',
    'Tự động đóng Van 1 khi hoàn tất chu kỳ.': 'Auto-closed Valve 1 upon cycle completion.',
    'Đồng bộ cảm biến ESP32 thành công (RSSI -58 dBm).': 'ESP32 sensors synced successfully (RSSI -58 dBm).',
    'Giả lập đất khô 22% tại Bãi cỏ sân trước.': 'Simulated dry soil (22%) at Front Lawn.',
  };
  if (exactMap[txt]) return exactMap[txt];

  let m = txt.match(/^Mở Van (\d+) \(([^)]+)\) — (\d+) phút \[([^\]]+)\]\.$/);
  if (m) {
    const src = m[4] === 'Thủ công' ? 'Manual' : m[4] === 'Lịch tưới' ? 'Schedule' : m[4] === 'Tự động thông minh' ? 'Smart Auto' : m[4];
    const zName = ZONE_NAME_EN[m[2]] || m[2];
    return `Opened Valve ${m[1]} (${zName}) — ${m[3]} min [${src}].`;
  }
  m = txt.match(/^Đóng Van (\d+) \(([^)]+)\) \[([^\]]+)\]\.$/);
  if (m) {
    const src = m[3] === 'Thủ công' ? 'Manual' : m[3] === 'Lịch tưới' ? 'Schedule' : m[3] === 'Tự động thông minh' ? 'Smart Auto' : m[3];
    const zName = ZONE_NAME_EN[m[2]] || m[2];
    return `Closed Valve ${m[1]} (${zName}) [${src}].`;
  }
  m = txt.match(/^DỪNG KHẨN CẤP toàn bộ van \((\d+) van đã đóng\)\.$/);
  if (m) return `EMERGENCY STOP on all valves (${m[1]} closed).`;
  m = txt.match(/^Đã thêm lịch mới: Van (\d+) lúc (\S+) \((\d+) phút\)\.$/);
  if (m) return `Added schedule: Valve ${m[1]} at ${m[2]} (${m[3]} min).`;
  m = txt.match(/^Đã sửa lịch tưới: Van (\d+) lúc (\S+) \((\d+) phút\)\.$/);
  if (m) return `Updated schedule: Valve ${m[1]} at ${m[2]} (${m[3]} min).`;
  return txt;
}

// Định dạng nội dung cảnh báo thiết bị trong Trung tâm chẩn đoán lỗi theo ngôn ngữ hiện tại.
function formatAlertText(al) {
  if (!al) return '';
  if (getLang() !== 'en') return al.message || '';
  if (al.messageEn) return al.messageEn;

  const msg = String(al.message || '');
  if (msg === 'Đã xác nhận & mở khóa lỗi toàn hệ thống.') {
    return 'Acknowledged & unlocked all system faults.';
  }
  let m = msg.match(/^Đã mở khóa lỗi cho Van (\d+)/);
  if (m) return `Unlocked fault for Valve ${m[1]}.`;
  m = msg.match(/^Lỗi phần cứng Tầng 1 tại ([^:]+): giá trị ADC chạm biên 0/);
  if (m) {
    const zName = ZONE_NAME_EN[m[1].trim()] || m[1].trim();
    return `Stage 1 hardware fault at ${zName}: ADC reading hit 0 (possible disconnected/shorted sensor wire).`;
  }
  m = msg.match(/^Phát hiện mưa thật từ cảm biến ẩm đất tại ([^(]+)\(([^)]+)\)/);
  if (m) {
    const zName = ZONE_NAME_EN[m[1].trim()] || m[1].trim();
    return `Real rain detected by soil moisture sensor at ${zName} (${m[2]}).`;
  }
  m = msg.match(/Lỗi phần cứng Tầng 1.*Van (\d+)/) || msg.match(/Van (\d+).*ADC/);
  if (m) {
    return `Stage 1 hardware fault on Valve ${m[1]}: sensor reading out of range (possible disconnected/shorted wire).`;
  }
  m = msg.match(/^Cảnh báo Van (\d+):/);
  if (m) {
    return `Warning Valve ${m[1]}: soil moisture did not rise sufficiently after infiltration check (possible blockage or no water).`;
  }
  m = msg.match(/^KHÓA LỖI Van (\d+):/);
  if (m) {
    return `FAULT LOCKED Valve ${m[1]}: second retry still failed to raise soil moisture. Valve shut down for safety.`;
  }
  m = msg.match(/Van (\d+).*không tăng độ ẩm/) || msg.match(/Van (\d+).*tắc van/);
  if (m) {
    return `Valve ${m[1]}: soil moisture did not rise after priming (possible valve blockage or no water).`;
  }
  if (msg.includes('Kích hoạt DỪNG KHẨN CẤP')) {
    return 'Emergency Stop activated for all valves.';
  }
  if (msg.includes('ESP32 mất kết nối')) {
    return 'ESP32 connection lost.';
  }
  return msg;
}

const LANG_OPTIONS = [
  { id: 'vi', code: 'VI', name: 'Tiếng Việt' },
  { id: 'en', code: 'EN', name: 'English' },
];

const HTML_I18N_KEYS = new Set(['pwa.androidHint', 'pwa.iosHint', 'pwaModal.step1', 'pwaModal.step2']);

// Lấy mã ngôn ngữ đang sử dụng ('vi' hoặc 'en').
function getLang() {
  return state && state.lang === 'en' ? 'en' : 'vi';
}

// Dịch một khóa văn bản (i18n key) sang ngôn ngữ hiện tại, fallback về tiếng Việt nếu thiếu.
function t(key) {
  const lang = getLang();
  return (I18N[lang] && I18N[lang][key]) || I18N.vi[key] || key;
}

