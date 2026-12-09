/* =========================================================
   EcoGrow ESP32 — Smart Irrigation Controller App
   ========================================================= */

const STORAGE_KEY = 'ecogrow_esp32_state_v1';

const PLANT_GROUPS = [
  { id: 'grass', label: 'Thảm cỏ sân vườn' },
  { id: 'veg', label: 'Rau sạch & Gia vị' },
  { id: 'flower', label: 'Hoa & Cây cảnh sân vườn' },
  { id: 'indoor', label: 'Cây nội thất & Mọng nước' },
  { id: 'fruit', label: 'Cây ăn quả' },
];

const PLANT_PRESETS = [
  {
    id: 'zoysia_grass',
    group: 'grass',
    name: 'Cỏ nhung Nhật',
    scientific: 'Zoysia japonica',
    categoryLabel: 'Thảm cỏ sân vườn',
    minMoisture: 40,
    maxMoisture: 72,
    duration: 10,
    schedules: [{ time: '06:00', duration: 10, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Ưa nắng, giữ ẩm vừa bề mặt, tưới sáng sớm tránh nấm rễ.',
  },
  {
    id: 'carpet_grass',
    group: 'grass',
    name: 'Cỏ lá gừng / Cỏ lá tre',
    scientific: 'Axonopus compressus',
    categoryLabel: 'Thảm cỏ sân vườn',
    minMoisture: 45,
    maxMoisture: 75,
    duration: 12,
    schedules: [{ time: '06:00', duration: 12, days: ['T2', 'T3', 'T5', 'T7'] }],
    careTip: 'Bản lá rộng, chịu bóng nhẹ, cần ẩm đều hơn cỏ nhung.',
  },
  {
    id: 'bermuda_grass',
    group: 'grass',
    name: 'Cỏ lông heo / Cỏ chỉ (Bermuda)',
    scientific: 'Cynodon dactylon',
    categoryLabel: 'Thảm cỏ sân vườn',
    minMoisture: 35,
    maxMoisture: 68,
    duration: 10,
    schedules: [{ time: '06:00', duration: 10, days: ['T2', 'T5', 'CN'] }],
    careTip: 'Rễ ăn sâu, chịu hạn và chịu giẫm đạp tốt.',
  },
  {
    id: 'peanut_grass',
    group: 'grass',
    name: 'Cỏ lạc / Cỏ đậu phộng',
    scientific: 'Arachis pintoi',
    categoryLabel: 'Thảm cỏ sân vườn',
    minMoisture: 45,
    maxMoisture: 74,
    duration: 10,
    schedules: [{ time: '06:15', duration: 10, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Thảm cỏ hoa vàng cố định đạm, ưa ẩm thoáng không ngập nước.',
  },
  {
    id: 'leafy_veg',
    group: 'veg',
    name: 'Rau ăn lá (Cải, Xà lách, Rau muống, Mồng tơi)',
    scientific: 'Brassica / Lactuca / Ipomoea',
    categoryLabel: 'Rau ăn lá',
    minMoisture: 55,
    maxMoisture: 82,
    duration: 8,
    schedules: [
      { time: '06:00', duration: 8, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      { time: '17:00', duration: 6, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
    ],
    careTip: 'Rễ chùm nông, lá bốc hơi mạnh nên cần tưới nhẹ 2 cử sáng – chiều.',
  },
  {
    id: 'fruiting_veg',
    group: 'veg',
    name: 'Rau ăn quả (Cà chua, Dưa leo, Ớt, Dâu tây)',
    scientific: 'Solanum / Cucumis / Fragaria',
    categoryLabel: 'Rau ăn quả',
    minMoisture: 50,
    maxMoisture: 76,
    duration: 10,
    schedules: [
      { time: '06:15', duration: 10, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      { time: '17:15', duration: 8, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
    ],
    careTip: 'Cần ẩm ổn định để đậu quả, tránh tưới quá đẫm gây nứt quả hoặc thối rễ.',
  },
  {
    id: 'herbs_spice',
    group: 'veg',
    name: 'Rau thơm & Gia vị (Húng, Hành, Ngò, Bạc hà)',
    scientific: 'Ocimum / Mentha / Coriandrum',
    categoryLabel: 'Rau thơm & Gia vị',
    minMoisture: 52,
    maxMoisture: 78,
    duration: 7,
    schedules: [{ time: '06:15', duration: 7, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] }],
    careTip: 'Ưa đất tơi xốp giữ ẩm mát, tránh nắng trưa gắt.',
  },
  {
    id: 'rose',
    group: 'flower',
    name: 'Hoa hồng',
    scientific: 'Rosa',
    categoryLabel: 'Hoa sân vườn',
    minMoisture: 45,
    maxMoisture: 72,
    duration: 10,
    schedules: [{ time: '06:15', duration: 10, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] }],
    careTip: 'Ưa ẩm vừa nhưng đất phải thoát nước nhanh, chỉ tưới gốc buổi sáng.',
  },
  {
    id: 'bougainvillea',
    group: 'flower',
    name: 'Hoa giấy',
    scientific: 'Bougainvillea',
    categoryLabel: 'Hoa chịu nắng',
    minMoisture: 30,
    maxMoisture: 60,
    duration: 6,
    schedules: [{ time: '06:30', duration: 6, days: ['T2', 'T5', 'CN'] }],
    careTip: 'Ưa nắng và hơi khô nhẹ để kích thích phân hóa mầm hoa rực rỡ.',
  },
  {
    id: 'orchid',
    group: 'flower',
    name: 'Phong lan & Địa lan',
    scientific: 'Orchidaceae',
    categoryLabel: 'Phong lan',
    minMoisture: 45,
    maxMoisture: 70,
    duration: 4,
    schedules: [
      { time: '06:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      { time: '16:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
    ],
    careTip: 'Giá thể thoáng khí nên cần phun tưới thời lượng ngắn sáng và chiều mát.',
  },
  {
    id: 'bonsai',
    group: 'flower',
    name: 'Cây Bonsai (Sanh, Si, Tùng La Hán, Lộc vừng)',
    scientific: 'Ficus / Podocarpus',
    categoryLabel: 'Cây cảnh & Bonsai',
    minMoisture: 42,
    maxMoisture: 70,
    duration: 7,
    schedules: [{ time: '06:30', duration: 7, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Chậu cạn ít đất, cần duy trì ẩm ổn định theo từng chậu.',
  },
  {
    id: 'bedding_flower',
    group: 'flower',
    name: 'Hoa thảm (Cúc, Dạ yến thảo, Đồng tiền, Dâm bụt)',
    scientific: 'Chrysanthemum / Petunia',
    categoryLabel: 'Hoa thảm & Cây bụi',
    minMoisture: 42,
    maxMoisture: 70,
    duration: 7,
    schedules: [{ time: '06:15', duration: 7, days: ['T2', 'T3', 'T5', 'T6', 'CN'] }],
    careTip: 'Giữ ẩm đều giúp hoa bền màu, tránh đọng nước ban đêm.',
  },
  {
    id: 'succulent',
    group: 'indoor',
    name: 'Sen đá, Xương rồng & Nha đam',
    scientific: 'Echeveria / Cactaceae / Aloe',
    categoryLabel: 'Cây mọng nước',
    minMoisture: 18,
    maxMoisture: 48,
    duration: 4,
    schedules: [{ time: '07:00', duration: 4, days: ['T4', 'CN'] }],
    careTip: 'Trữ nước trong thân lá, chỉ tưới khi đất đã khô hẳn để chống thối gốc.',
  },
  {
    id: 'drought_indoor',
    group: 'indoor',
    name: 'Kim tiền & Lưỡi hổ',
    scientific: 'Zamioculcas / Dracaena trifasciata',
    categoryLabel: 'Cây nội thất chịu hạn',
    minMoisture: 24,
    maxMoisture: 54,
    duration: 5,
    schedules: [{ time: '07:00', duration: 5, days: ['T3', 'T7'] }],
    careTip: 'Thân rễ mọng nước, chịu hạn rất tốt, kỵ đất sũng ẩm.',
  },
  {
    id: 'humid_indoor',
    group: 'indoor',
    name: 'Trầu bà, Monstera, Dương xỉ & Lan ý',
    scientific: 'Epipremnum / Monstera / Nephrolepis',
    categoryLabel: 'Cây lá nhiệt đới ưa ẩm',
    minMoisture: 50,
    maxMoisture: 76,
    duration: 6,
    schedules: [{ time: '06:45', duration: 6, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Cây lá nhiệt đới ưa ẩm mát đều và giá thể tơi thoáng.',
  },
  {
    id: 'fruit_tree',
    group: 'fruit',
    name: 'Cây ăn quả (Cam, Chanh, Quất/Tắc, Bưởi, Ổi, Sung)',
    scientific: 'Citrus / Psidium',
    categoryLabel: 'Cây ăn quả',
    minMoisture: 45,
    maxMoisture: 74,
    duration: 12,
    schedules: [{ time: '06:15', duration: 12, days: ['T2', 'T3', 'T5', 'T6', 'CN'] }],
    careTip: 'Tưới đẫm theo chu kỳ để rễ ăn sâu và nuôi trái tốt.',
  },
];

const SOIL_ARCHETYPES = {
  hydro_high: {
    key: 'hydro_high',
    label: 'Ưa ẩm cao / Rau ăn lá (55%–82%)',
    categoryLabel: 'Ưa ẩm cao / Rau ăn lá',
    minMoisture: 55,
    maxMoisture: 82,
    duration: 8,
    schedules: [
      { time: '06:00', duration: 8, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      { time: '17:00', duration: 6, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
    ],
    careTip: 'Nhóm cây ưa ẩm cao, bốc hơi nhanh; duy trì ẩm đều hai buổi sáng và chiều mát.',
  },
  moist_fruiting: {
    key: 'moist_fruiting',
    label: 'Ưa ẩm vừa / Rau quả & Lá nhiệt đới (50%–76%)',
    categoryLabel: 'Ưa ẩm vừa / Rau quả & Cây lá',
    minMoisture: 50,
    maxMoisture: 76,
    duration: 10,
    schedules: [{ time: '06:15', duration: 10, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] }],
    careTip: 'Giữ ẩm ổn định hàng ngày giúp cây nuôi lá, đậu quả tốt mà không bị úng.',
  },
  balanced_garden: {
    key: 'balanced_garden',
    label: 'Tiêu chuẩn sân vườn / Thảm cỏ & Cây ăn quả (42%–72%)',
    categoryLabel: 'Sân vườn tiêu chuẩn',
    minMoisture: 42,
    maxMoisture: 72,
    duration: 10,
    schedules: [{ time: '06:00', duration: 10, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Chế độ ẩm cân bằng, tưới sâu theo chu kỳ cách ngày vào sáng sớm.',
  },
  semi_dry_bloom: {
    key: 'semi_dry_bloom',
    label: 'Ưa thoáng khô nhẹ / Hoa chịu nắng (32%–62%)',
    categoryLabel: 'Ưa thoáng khô nhẹ',
    minMoisture: 32,
    maxMoisture: 62,
    duration: 6,
    schedules: [{ time: '06:30', duration: 6, days: ['T2', 'T5', 'CN'] }],
    careTip: 'Để bề mặt đất se nhẹ giữa các lần tưới giúp kích thích ra hoa và khỏe rễ.',
  },
  succulent_arid: {
    key: 'succulent_arid',
    label: 'Mọng nước / Rất chịu hạn (18%–48%)',
    categoryLabel: 'Mọng nước / Chịu hạn',
    minMoisture: 18,
    maxMoisture: 48,
    duration: 4,
    schedules: [{ time: '07:00', duration: 4, days: ['T4', 'CN'] }],
    careTip: 'Chỉ tưới lượng nhỏ khi đất khô sâu để bảo vệ rễ khỏi úng nước.',
  },
};

const CUSTOM_PLANT_RULES = [
  // Grasses & Turf
  {
    keywords: ['co nhung nhat', 'co nhung', 'zoysia'],
    archetype: 'balanced_garden',
    categoryLabel: 'Thảm cỏ sân vườn',
    minMoisture: 40,
    maxMoisture: 72,
    duration: 10,
    schedules: [{ time: '06:00', duration: 10, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Cỏ nhung Nhật ưa nắng, tưới sáng sớm và giữ ẩm vừa bề mặt.',
  },
  {
    keywords: ['co la gung', 'co la tre', 'axonopus', 'co gung'],
    archetype: 'balanced_garden',
    categoryLabel: 'Thảm cỏ sân vườn',
    minMoisture: 45,
    maxMoisture: 75,
    duration: 12,
    schedules: [{ time: '06:00', duration: 12, days: ['T2', 'T3', 'T5', 'T7'] }],
    careTip: 'Cỏ lá gừng bản lá rộng, cần độ ẩm đều hơn cỏ nhung.',
  },
  {
    keywords: ['co long heo', 'co chi', 'bermuda', 'cynodon', 'co san golf', 'bentgrass', 'paspalum'],
    archetype: 'balanced_garden',
    categoryLabel: 'Thảm cỏ chịu hạn / sân golf',
    minMoisture: 35,
    maxMoisture: 68,
    duration: 10,
    schedules: [{ time: '06:00', duration: 10, days: ['T2', 'T5', 'CN'] }],
    careTip: 'Thảm cỏ rễ sâu, chịu nắng và chịu giẫm đạp tốt.',
  },
  {
    keywords: ['co lac', 'co dau phong', 'arachis', 'co tai chuot', 'co ba la', 'clover'],
    archetype: 'balanced_garden',
    categoryLabel: 'Thảm cỏ phủ nền',
    minMoisture: 45,
    maxMoisture: 74,
    duration: 10,
    schedules: [{ time: '06:15', duration: 10, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Thảm cỏ phủ đất ưa ẩm thoáng, hạn chế úng đọng lâu.',
  },
  {
    keywords: ['co voi', 'co vetiver', 'co tranh', 'co my', 'co may', 'co sua'],
    archetype: 'balanced_garden',
    categoryLabel: 'Cỏ thân cao / cỏ chăn nuôi',
    minMoisture: 38,
    maxMoisture: 70,
    duration: 10,
    schedules: [{ time: '06:15', duration: 10, days: ['T2', 'T4', 'T6'] }],
    careTip: 'Bộ rễ khỏe, chịu hạn khá, tưới định kỳ để phát triển sinh khối.',
  },
  // Leafy Greens & Herbs
  {
    keywords: [
      'rau ma', 'centella', 'rau muong', 'xa lach', 'mong toi', 'rau den', 'rau day',
      'cai ngot', 'cai thia', 'cai xanh', 'cai cuc', 'cai be', 'cai xoong', 'rau ram',
      'rau ngo', 'can tay', 'bap cai', 'sup lo', 'rau thom', 'hung que', 'hung lui',
      'bac ha', 'mint', 'kinh gioi', 'tia to', 'hanh la', 'he', 'ngo ri', 'mui tau',
      'diep ca', 'la lot', 'rau ngot', 'spinach', 'lettuce', 'kale',
    ],
    archetype: 'hydro_high',
    categoryLabel: 'Rau ăn lá & Rau gia vị',
    minMoisture: 55,
    maxMoisture: 82,
    duration: 8,
    schedules: [
      { time: '06:00', duration: 8, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      { time: '17:00', duration: 6, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
    ],
    careTip: 'Rau thân mềm rễ nông, ưa ẩm cao và tưới mát 2 cử mỗi ngày.',
  },
  {
    keywords: ['huong thao', 'rosemary', 'xa huong', 'thyme', 'oai huong', 'lavender', 'sage'],
    archetype: 'semi_dry_bloom',
    categoryLabel: 'Thảo mộc Địa Trung Hải',
    minMoisture: 30,
    maxMoisture: 60,
    duration: 6,
    schedules: [{ time: '06:30', duration: 6, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Thảo mộc thân gỗ nhỏ ưa nắng và đất thoát nước nhanh, tránh sũng gốc.',
  },
  // Fruiting Vegetables & Root Crops
  {
    keywords: [
      'ca chua', 'dua leo', 'dua chuot', 'dua luoi', 'dua hau', 'dau tay', 'strawberry',
      'ca tim', 'ot', 'ot chuong', 'bau', 'bi do', 'bi xanh', 'muop', 'muop dang', 'kho qua',
      'dau bap', 'dau dua', 'dau cove', 'tomato', 'cucumber', 'melon', 'pepper',
    ],
    archetype: 'moist_fruiting',
    categoryLabel: 'Rau ăn quả & Dây leo',
    minMoisture: 50,
    maxMoisture: 76,
    duration: 10,
    schedules: [
      { time: '06:15', duration: 10, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      { time: '17:15', duration: 8, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
    ],
    careTip: 'Duy trì độ ẩm ổn định khi ra hoa đậu trái, tránh tưới đẫm đột ngột.',
  },
  {
    keywords: ['gung', 'sa', 'nghe', 'khoai lang', 'khoai tay', 'ca rot', 'cu cai', 'toi', 'cu hanh'],
    archetype: 'balanced_garden',
    categoryLabel: 'Cây gia vị & Cây lấy củ',
    minMoisture: 45,
    maxMoisture: 72,
    duration: 9,
    schedules: [{ time: '06:15', duration: 9, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Ưa đất tơi xốp thoáng khí, giữ ẩm vừa để củ phát triển không bị thối.',
  },
  // Flowers & Ornamentals
  {
    keywords: ['hoa hong', 'rose'],
    archetype: 'balanced_garden',
    categoryLabel: 'Hoa hồng',
    minMoisture: 45,
    maxMoisture: 72,
    duration: 10,
    schedules: [{ time: '06:15', duration: 10, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] }],
    careTip: 'Tưới trực tiếp vào gốc buổi sáng, tránh ướt lá ban đêm để ngừa nấm.',
  },
  {
    keywords: ['hoa giay', 'bougainvillea', 'muoi gio', 'hoa su', 'su thai', 'adenium'],
    archetype: 'semi_dry_bloom',
    categoryLabel: 'Hoa chịu nắng & Khô nhẹ',
    minMoisture: 28,
    maxMoisture: 58,
    duration: 6,
    schedules: [{ time: '06:30', duration: 6, days: ['T2', 'T5', 'CN'] }],
    careTip: 'Chịu nắng hạn rất tốt; giữ đất thoáng khô nhẹ giúp cây sai hoa.',
  },
  {
    keywords: [
      'phong lan', 'dia lan', 'lan ho diep', 'ho diep', 'phi diep', 'dendro', 'mokara',
      'ngoc diem', 'catleya', 'cattleya', 'cam cu', 'hoya', 'orchid',
    ],
    archetype: 'moist_fruiting',
    categoryLabel: 'Phong lan & Cây biểu sinh',
    minMoisture: 45,
    maxMoisture: 70,
    duration: 4,
    schedules: [
      { time: '06:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      { time: '16:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
    ],
    careTip: 'Giá thể vỏ thông/than củi thoát nước nhanh, cần tưới nhẹ 2 lần/ngày.',
  },
  {
    keywords: [
      'hoa mai', 'mai vang', 'mai tu quy', 'hoa dao', 'bonsai', 'sanh', 'si', 'tung la han',
      'linh sam', 'nguyet que', 'loc vung', 'chieu thuy', 'mai chieu thuy', 'tra mi',
      'mau don', 'tuong vi', 'bang lang', 'phuong vi', 'hoa nhai', 'hoa lai',
    ],
    archetype: 'balanced_garden',
    categoryLabel: 'Hoa gỗ & Cây cảnh Bonsai',
    minMoisture: 42,
    maxMoisture: 70,
    duration: 7,
    schedules: [{ time: '06:30', duration: 7, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Chậu cảnh/cây thân gỗ ưa ẩm ổn định, đất tơi thoát nước tốt.',
  },
  {
    keywords: ['cam tu cau', 'hydrangea', 'lan y', 'duong xi', 'trau ba', 'monstera', 'duoi cong', 'calathea', 'van nien thanh', 'thiet moc lan', 'bang singapore', 'kim ngan'],
    archetype: 'moist_fruiting',
    categoryLabel: 'Cây lá & Hoa ưa ẩm',
    minMoisture: 50,
    maxMoisture: 76,
    duration: 6,
    schedules: [{ time: '06:45', duration: 6, days: ['T2', 'T4', 'T6', 'CN'] }],
    careTip: 'Ưa ẩm mát đều, tránh để giá thể khô kiệt làm cháy mép lá.',
  },
  {
    keywords: ['hoa cuc', 'da yen thao', 'dong tien', 'dam but', 'huong duong', 'van tho', 'thuoc duoc', 'hoa ly', 'hoa hue', 'tulip', 'trang nguyen'],
    archetype: 'balanced_garden',
    categoryLabel: 'Hoa thảm & Hoa cắt cành',
    minMoisture: 42,
    maxMoisture: 70,
    duration: 7,
    schedules: [{ time: '06:15', duration: 7, days: ['T2', 'T3', 'T5', 'T6', 'CN'] }],
    careTip: 'Giữ ẩm đều cho rễ nông để hoa nở bền màu.',
  },
  // Succulents & Arid Indoor
  {
    keywords: ['sen da', 'xuong rong', 'nha dam', 'lo hoi', 'song doi', 'succulent', 'cactus', 'aloe', 'echeveria', 'haworthia'],
    archetype: 'succulent_arid',
    categoryLabel: 'Cây mọng nước',
    minMoisture: 18,
    maxMoisture: 48,
    duration: 4,
    schedules: [{ time: '07:00', duration: 4, days: ['T4', 'CN'] }],
    careTip: 'Đất phải khô hoàn toàn giữa các lần tưới để tránh thối nhũn thân rễ.',
  },
  {
    keywords: ['kim tien', 'luoi ho', 'sansevieria', 'zamioculcas', 'xuong ca', 'truc phat du'],
    archetype: 'succulent_arid',
    categoryLabel: 'Cây nội thất chịu hạn',
    minMoisture: 24,
    maxMoisture: 54,
    duration: 5,
    schedules: [{ time: '07:00', duration: 5, days: ['T3', 'T7'] }],
    careTip: 'Tích nước trong củ/lá dày, tưới thưa 1–2 lần/tuần là đủ.',
  },
  // Fruit Trees
  {
    keywords: [
      'cay cam', 'cay chanh', 'cay quat', 'cay tac', 'cay buoi', 'cay oi', 'cay sung',
      'cay xoai', 'cay mit', 'cay nho', 'cay luu', 'thanh long', 'sau rieng', 'cay bo',
      'cay tao', 'cay le', 'cay man', 'cay vai', 'cay nhan', 'du du', 'cay chuoi',
      'citrus', 'mango', 'guava', 'grape', 'fig',
    ],
    archetype: 'balanced_garden',
    categoryLabel: 'Cây ăn quả',
    minMoisture: 45,
    maxMoisture: 74,
    duration: 12,
    schedules: [{ time: '06:15', duration: 12, days: ['T2', 'T3', 'T5', 'T6', 'CN'] }],
    careTip: 'Tưới đủ sâu giúp rễ cọc ăn sâu và giữ ẩm nuôi hoa, đậu trái.',
  },
];

const CITIES = {
  hanoi: { name: 'Hà Nội', lat: 21.0285, lon: 105.8542 },
  hcm: { name: 'TP. Hồ Chí Minh', lat: 10.8231, lon: 106.6297 },
  danang: { name: 'Đà Nẵng', lat: 16.0544, lon: 108.2022 },
  dalat: { name: 'Đà Lạt', lat: 11.9404, lon: 108.4583 },
  cantho: { name: 'Cần Thơ', lat: 10.0452, lon: 105.7469 },
  haiphong: { name: 'Hải Phòng', lat: 20.8449, lon: 106.6881 },
};

const VIEW_TITLES = {
  overview: 'Tổng quan hệ thống',
  valves: 'Điều khiển van nước & Ngưỡng ẩm',
  schedules: 'Lịch tưới tự động',
  weather: 'Thời tiết & Tự chỉnh thông minh',
  analytics: 'Biểu đồ & Nhật ký hoạt động',
  mqtt: 'Kết nối ESP32 & MQTT',
};

const DEFAULT_STATE = {
  theme: 'light',
  mode: 'auto', // 'auto' | 'schedule' | 'manual'
  simMode: true,
  city: 'hanoi',
  esp: {
    online: true,
    rssi: -58,
    uptimeSec: 18420,
  },
  sensors: {
    airTemp: 28.4,
    airHum: 68,
    lightLux: 14200,
    isRaining: false,
    tankLevel: 84,
    flowRate: 0,
    dailyLiters: 42.5,
  },
  zones: [
    {
      id: 1,
      name: 'Bãi cỏ sân trước',
      plantType: 'Cỏ nhung Nhật',
      plantPresetId: 'zoysia_grass',
      plantCategory: 'Thảm cỏ sân vườn',
      plantCareTip: 'Ưa nắng, giữ ẩm vừa bề mặt, tưới sáng sớm tránh nấm rễ.',
      gpioPin: 'GPIO 26 (Relay 1)',
      soilMoisture: 48,
      minMoisture: 40,
      maxMoisture: 72,
      isOpen: false,
      selectedDuration: 10,
      remainingSec: 0,
      flowLpm: 6.5,
    },
    {
      id: 2,
      name: 'Vườn rau sạch',
      plantType: 'Rau ăn quả (Cà chua, Dưa leo, Ớt, Dâu tây)',
      plantPresetId: 'fruiting_veg',
      plantCategory: 'Rau ăn quả',
      plantCareTip: 'Cần ẩm ổn định để đậu quả, tránh tưới quá đẫm gây nứt quả hoặc thối rễ.',
      gpioPin: 'GPIO 27 (Relay 2)',
      soilMoisture: 55,
      minMoisture: 50,
      maxMoisture: 76,
      isOpen: false,
      selectedDuration: 10,
      remainingSec: 0,
      flowLpm: 5.2,
    },
    {
      id: 3,
      name: 'Cây cảnh & Giàn hoa',
      plantType: 'Cây Bonsai (Sanh, Si, Tùng La Hán, Lộc vừng)',
      plantPresetId: 'bonsai',
      plantCategory: 'Cây cảnh & Bonsai',
      plantCareTip: 'Chậu cạn ít đất, cần duy trì ẩm ổn định theo từng chậu.',
      gpioPin: 'GPIO 14 (Relay 3)',
      soilMoisture: 60,
      minMoisture: 42,
      maxMoisture: 70,
      isOpen: false,
      selectedDuration: 7,
      remainingSec: 0,
      flowLpm: 3.8,
    },
  ],
  schedules: [
    {
      id: 's1',
      zoneId: 1,
      time: '06:00',
      duration: 10,
      days: ['T2', 'T4', 'T6', 'CN'],
      smartSkip: true,
      enabled: true,
      autoGenerated: true,
      plantName: 'Cỏ nhung Nhật',
    },
    {
      id: 's2',
      zoneId: 2,
      time: '06:15',
      duration: 10,
      days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
      smartSkip: true,
      enabled: true,
      autoGenerated: true,
      plantName: 'Rau ăn quả (Cà chua, Dưa leo, Ớt, Dâu tây)',
    },
  ],
  rules: {
    skipRain: true,
    rainThreshold: 60,
    hotBoost: true,
    coolReduce: true,
    middayGuard: true,
  },
  weather: {
    temp: 29,
    rainProb: 20,
    code: 1,
    windSpeed: 11,
    summary: 'Trời nắng nhẹ, ít mây',
    lastSync: null,
    forecast: [],
  },
  mqttConfig: {
    brokerUrl: 'wss://broker.hivemq.com:8884/mqtt',
    topicPrefix: 'ecogrow/esp32',
    clientId: 'ecogrow_web_' + Math.random().toString(16).slice(2, 8),
    username: '',
    password: '',
  },
  logs: [
    { time: '06:00:02', type: 'auto', text: 'Chạy lịch sáng: Mở Van 1 (Bãi cỏ sân trước) 12 phút.' },
    { time: '06:12:00', type: 'valve', text: 'Tự động đóng Van 1 khi hoàn tất chu kỳ.' },
    { time: '14:20:15', type: 'mqtt', text: 'Đồng bộ cảm biến ESP32 thành công (RSSI -58 dBm).' },
  ],
};

let state = loadState();
let mqttClient = null;
let mqttConnected = false;
let charts = {};
let lastScheduleTriggerKey = '';
const plantUiDrafts = {};
const schedAutoDraft = {
  zoneId: 1,
  presetId: 'zoysia_grass',
  customName: '',
  archetypeKey: 'balanced_garden',
  recognition: null,
  loading: false,
};

// ---------------- Persistence ----------------
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    const mergedZones = DEFAULT_STATE.zones.map((defZone, idx) => {
      const savedZone = Array.isArray(parsed.zones)
        ? parsed.zones.find((item) => item.id === defZone.id) || parsed.zones[idx]
        : null;
      return savedZone ? { ...defZone, ...savedZone } : structuredClone(defZone);
    });
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      zones: mergedZones,
      esp: { ...DEFAULT_STATE.esp, ...(parsed.esp || {}) },
      sensors: { ...DEFAULT_STATE.sensors, ...(parsed.sensors || {}) },
      rules: { ...DEFAULT_STATE.rules, ...(parsed.rules || {}) },
      weather: { ...DEFAULT_STATE.weather, ...(parsed.weather || {}) },
      mqttConfig: { ...DEFAULT_STATE.mqttConfig, ...(parsed.mqttConfig || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

// ---------------- Helpers ----------------
function nowTimeStr() {
  return new Date().toLocaleTimeString('vi-VN', { hour12: false });
}

function formatUptime(sec) {
  const h = String(Math.floor(sec / 3600)).padStart(2, '0');
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatCountdown(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function addLog(type, text) {
  state.logs.unshift({ time: nowTimeStr(), type, text });
  if (state.logs.length > 80) state.logs.pop();
  saveState();
  renderLogs();
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3400);
}

function logMqttConsole(dir, topic, payload) {
  const box = document.getElementById('mqttConsole');
  if (!box) return;
  const line = document.createElement('div');
  line.textContent = `[${nowTimeStr()}] ${dir} ${topic} → ${payload}`;
  box.prepend(line);
  while (box.children.length > 40) {
    box.lastChild.remove();
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ---------------- Plant Recognition & Auto-Schedule Engine ----------------
function normalizeViText(str) {
  return String(str || '')
    .trim()
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getPresetById(presetId) {
  return PLANT_PRESETS.find((p) => p.id === presetId) || null;
}

function formatScheduleSummary(schedules) {
  if (!Array.isArray(schedules) || schedules.length === 0) return 'Chưa có lịch';
  return schedules
    .map((s) => `${s.time} (${s.duration}p • ${s.days.join(', ')})`)
    .join(' | ');
}

function recognizeCustomPlant(rawName) {
  const displayName = String(rawName || '').trim();
  const norm = normalizeViText(displayName);

  if (!norm) {
    const base = SOIL_ARCHETYPES.balanced_garden;
    return {
      ...base,
      id: 'custom',
      displayName: 'Cây trồng tùy chỉnh',
      confidence: 'low',
      sourceLabel: 'Mặc định tiêu chuẩn',
    };
  }

  // Layer 1: Exact / longest keyword phrase match in local botanical dictionary
  let bestRule = null;
  let bestScore = 0;
  for (const rule of CUSTOM_PLANT_RULES) {
    for (const kw of rule.keywords) {
      if (norm === kw) {
        bestRule = rule;
        bestScore = 1000 + kw.length;
        break;
      }
      const paddedNorm = ` ${norm} `;
      const paddedKw = ` ${kw} `;
      if (paddedNorm.includes(paddedKw) && kw.length > bestScore) {
        bestRule = rule;
        bestScore = kw.length;
      } else if (kw.length >= 5 && norm.includes(kw) && kw.length > bestScore) {
        bestRule = rule;
        bestScore = kw.length;
      }
    }
    if (bestScore >= 1000) break;
  }

  if (bestRule) {
    return {
      id: 'custom',
      archetypeKey: bestRule.archetype,
      categoryLabel: bestRule.categoryLabel,
      minMoisture: bestRule.minMoisture,
      maxMoisture: bestRule.maxMoisture,
      duration: bestRule.duration,
      schedules: structuredClone(bestRule.schedules),
      careTip: bestRule.careTip,
      displayName,
      confidence: 'high',
      sourceLabel: 'Nhận diện từ CSDL Thực vật',
    };
  }

  // Layer 2: Vietnamese botanical prefix heuristics
  if (norm.startsWith('co ') || norm.includes('tham co') || norm.includes('grass') || norm.includes('turf')) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Thảm cỏ sân vườn (Suy luận)',
      minMoisture: 40,
      maxMoisture: 72,
      duration: 10,
      schedules: [{ time: '06:00', duration: 10, days: ['T2', 'T4', 'T6', 'CN'] }],
      careTip: 'Nhận diện nhóm thảm cỏ: giữ ẩm bề mặt đều, tưới sáng sớm.',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.startsWith('rau ') || norm.startsWith('cai ') || norm.includes('xa lach')) {
    return {
      ...SOIL_ARCHETYPES.hydro_high,
      id: 'custom',
      archetypeKey: 'hydro_high',
      categoryLabel: 'Nhóm rau ăn lá (Suy luận)',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.startsWith('lan ') || norm.includes('phong lan') || norm.includes('orchid')) {
    return {
      ...SOIL_ARCHETYPES.moist_fruiting,
      id: 'custom',
      archetypeKey: 'moist_fruiting',
      categoryLabel: 'Nhóm phong lan (Suy luận)',
      minMoisture: 45,
      maxMoisture: 70,
      duration: 4,
      schedules: [
        { time: '06:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
        { time: '16:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      ],
      careTip: 'Nhóm lan ưa thoáng khí, tưới phun thời lượng ngắn sáng và chiều.',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.startsWith('hoa ') || norm.startsWith('bong ')) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Nhóm cây hoa (Suy luận)',
      minMoisture: 42,
      maxMoisture: 70,
      duration: 7,
      schedules: [{ time: '06:15', duration: 7, days: ['T2', 'T3', 'T5', 'T6', 'CN'] }],
      careTip: 'Nhóm cây hoa cảnh: tưới gốc buổi sáng, tránh úng kéo dài.',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.includes('xuong rong') || norm.includes('sen da') || norm.includes('mong nuoc')) {
    return {
      ...SOIL_ARCHETYPES.succulent_arid,
      id: 'custom',
      archetypeKey: 'succulent_arid',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.startsWith('cay ') || norm.includes('an qua')) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Cây thân gỗ / Sân vườn',
      minMoisture: 44,
      maxMoisture: 73,
      duration: 10,
      displayName,
      confidence: 'low',
      sourceLabel: 'Nhận diện theo nhóm cây',
    };
  }

  return {
    ...SOIL_ARCHETYPES.balanced_garden,
    id: 'custom',
    archetypeKey: 'balanced_garden',
    displayName,
    confidence: 'low',
    sourceLabel: 'Mặc định tiêu chuẩn (có thể chỉnh nhóm ẩm)',
  };
}

function classifyWikipediaExtract(extractText, displayName) {
  const norm = normalizeViText(extractText);
  if (!norm) return null;

  if (/(mong nuoc|xuong rong|succulent|cactaceae|cactus|xerophyte|crassulaceae|agave|aloe)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.succulent_arid,
      id: 'custom',
      archetypeKey: 'succulent_arid',
      categoryLabel: 'Cây mọng nước (Wikipedia)',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(phong lan|orchidaceae|bieu sinh|epiphyte)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.moist_fruiting,
      id: 'custom',
      archetypeKey: 'moist_fruiting',
      categoryLabel: 'Phong lan / Biểu sinh (Wikipedia)',
      minMoisture: 45,
      maxMoisture: 70,
      duration: 4,
      schedules: [
        { time: '06:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
        { time: '16:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      ],
      careTip: 'Thực vật biểu sinh/lan cần giá thể thoáng và tưới phun ngắn 2 cử.',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(chiu han|kho han|drought|arid|mediterranean)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.semi_dry_bloom,
      id: 'custom',
      archetypeKey: 'semi_dry_bloom',
      categoryLabel: 'Cây chịu nắng hạn (Wikipedia)',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(thuy sinh|dam lay|duong xi|wetland|fern|aquatic|ua am|ban can)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.hydro_high,
      id: 'custom',
      archetypeKey: 'hydro_high',
      categoryLabel: 'Cây ưa ẩm cao (Wikipedia)',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(hoa thao|poaceae|tham co|grass|turfgrass)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Họ Hòa thảo / Cỏ (Wikipedia)',
      minMoisture: 40,
      maxMoisture: 72,
      duration: 10,
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(rau|than thao|gia vi|vegetable|herb|apiaceae|brassicaceae|solanaceae|cucurbitaceae)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.moist_fruiting,
      id: 'custom',
      archetypeKey: 'moist_fruiting',
      categoryLabel: 'Rau & Thảo mộc (Wikipedia)',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(cay an qua|than go|cay bui|fruit|tree|shrub|rutaceae)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Cây thân gỗ / Ăn quả (Wikipedia)',
      minMoisture: 45,
      maxMoisture: 74,
      duration: 11,
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  return null;
}

async function fetchWikiSummaryByLang(lang, query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const searchUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=1&format=json&origin=*`;
    const searchRes = await fetch(searchUrl, { signal: controller.signal });
    if (!searchRes.ok) return '';
    const searchData = await searchRes.json();
    const hit = searchData?.query?.search?.[0];
    if (!hit?.pageid) return '';

    const extUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&pageids=${hit.pageid}&format=json&origin=*`;
    const extRes = await fetch(extUrl, { signal: controller.signal });
    if (!extRes.ok) return '';
    const extData = await extRes.json();
    return extData?.query?.pages?.[hit.pageid]?.extract || '';
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

async function lookupPlantWikipedia(rawName) {
  const query = String(rawName || '').trim();
  if (!query) return null;

  const viExtract = await fetchWikiSummaryByLang('vi', query);
  const viResult = classifyWikipediaExtract(viExtract, query);
  if (viResult) return viResult;

  const enExtract = await fetchWikiSummaryByLang('en', query);
  return classifyWikipediaExtract(enExtract, query);
}

async function recognizeCustomPlantAsync(rawName) {
  const local = recognizeCustomPlant(rawName);
  if (local.confidence === 'high') {
    return local;
  }
  const wiki = await lookupPlantWikipedia(rawName);
  return wiki || local;
}

function getZoneDraft(zone) {
  if (!plantUiDrafts[zone.id]) {
    const preset = getPresetById(zone.plantPresetId);
    plantUiDrafts[zone.id] = {
      selectedPreset: preset ? preset.id : 'custom',
      customName: preset ? '' : zone.plantType,
      archetypeKey: 'balanced_garden',
      recognition: preset ? null : recognizeCustomPlant(zone.plantType),
      autoSched: true,
      loading: false,
    };
  }
  return plantUiDrafts[zone.id];
}

function buildPlantSelectOptionsHtml(selectedValue) {
  const groupsHtml = PLANT_GROUPS.map((grp) => {
    const opts = PLANT_PRESETS.filter((p) => p.group === grp.id)
      .map(
        (p) =>
          `<option value="${p.id}" ${selectedValue === p.id ? 'selected' : ''}>${escapeHtml(p.name)} (${p.minMoisture}%–${p.maxMoisture}%)</option>`
      )
      .join('');
    return `<optgroup label="${escapeHtml(grp.label)}">${opts}</optgroup>`;
  }).join('');

  return `${groupsHtml}<option value="custom" ${selectedValue === 'custom' ? 'selected' : ''}>✏️ Tự cài tên cây / cỏ khác...</option>`;
}

function buildArchetypeOptionsHtml(selectedKey) {
  return Object.values(SOIL_ARCHETYPES)
    .map(
      (a) =>
        `<option value="${a.key}" ${selectedKey === a.key ? 'selected' : ''}>${escapeHtml(a.label)}</option>`
    )
    .join('');
}

function resolveDraftProfile(draft) {
  if (draft.selectedPreset !== 'custom') {
    const preset = getPresetById(draft.selectedPreset);
    if (preset) {
      return {
        ...preset,
        displayName: preset.name,
        sourceLabel: 'Giống cây phổ biến',
      };
    }
  }

  const customName = (draft.customName || '').trim() || 'Cây trồng tùy chỉnh';
  if (draft.recognition && normalizeViText(draft.recognition.displayName) === normalizeViText(customName)) {
    if (draft.archetypeOverride && SOIL_ARCHETYPES[draft.archetypeKey]) {
      const arch = SOIL_ARCHETYPES[draft.archetypeKey];
      return {
        ...arch,
        id: 'custom',
        displayName: customName,
        sourceLabel: 'Tùy chỉnh nhóm độ ẩm',
      };
    }
    return draft.recognition;
  }

  const arch = SOIL_ARCHETYPES[draft.archetypeKey] || SOIL_ARCHETYPES.balanced_garden;
  return {
    ...arch,
    id: 'custom',
    displayName: customName,
    sourceLabel: 'Suy luận tự động',
  };
}

function renderPlantPreviewHtml(profile, loading = false) {
  if (loading) {
    return `<div class="plant-tip">Đang tra cứu đặc tính sinh học &amp; độ ẩm đất cho giống cây...</div>`;
  }
  return `
    <div class="plant-preview-head">
      <span class="plant-badge">${escapeHtml(profile.categoryLabel)}</span>
      <span class="muted">${escapeHtml(profile.sourceLabel || '')}</span>
    </div>
    <div class="plant-preview-stats">
      <span>Độ ẩm đất mục tiêu: <strong>${profile.minMoisture}% – ${profile.maxMoisture}%</strong> (${profile.duration} phút/lần)</span>
      <span>Lịch đề xuất: <strong>${escapeHtml(formatScheduleSummary(profile.schedules))}</strong></span>
    </div>
    <div class="plant-tip">${escapeHtml(profile.careTip)}</div>
  `;
}

function applyPlantProfileToZone(zoneId, profile, displayName, autoCreateSchedule = true) {
  const zone = state.zones.find((z) => z.id === zoneId);
  if (!zone || !profile) return;

  const cleanName = String(displayName || profile.displayName || profile.name || '').trim() || zone.plantType;
  zone.plantType = cleanName;
  zone.plantPresetId = profile.id || 'custom';
  zone.plantCategory = profile.categoryLabel;
  zone.plantCareTip = profile.careTip;
  zone.minMoisture = profile.minMoisture;
  zone.maxMoisture = profile.maxMoisture;
  zone.selectedDuration = profile.duration;

  publishMqtt(`zone/${zone.id}/config`, {
    plantType: zone.plantType,
    minMoisture: zone.minMoisture,
    maxMoisture: zone.maxMoisture,
    durationMin: zone.selectedDuration,
  });

  let createdCount = 0;
  if (autoCreateSchedule && Array.isArray(profile.schedules) && profile.schedules.length > 0) {
    state.schedules = state.schedules.filter((s) => !(s.zoneId === zone.id && s.autoGenerated));
    const baseTs = Date.now();
    profile.schedules.forEach((slot, idx) => {
      state.schedules.push({
        id: `s_auto_${zone.id}_${idx}_${baseTs}`,
        zoneId: zone.id,
        time: slot.time,
        duration: slot.duration,
        days: [...slot.days],
        smartSkip: true,
        enabled: true,
        autoGenerated: true,
        plantName: cleanName,
      });
      createdCount++;
    });
    publishMqtt('schedule/set', state.schedules);
  }

  saveState();
  const schedSummary = createdCount > 0 ? ` & tạo ${createdCount} lịch tự động (${formatScheduleSummary(profile.schedules)})` : '';
  addLog('auto', `Cài đặt Van ${zone.id} (${zone.name}) cho "${cleanName}": ẩm ${zone.minMoisture}%–${zone.maxMoisture}%${schedSummary}.`);
  showToast(`Đã áp dụng "${cleanName}" (${zone.minMoisture}%–${zone.maxMoisture}%)${createdCount > 0 ? ' và tự lên lịch!' : '!'}`);
  renderAll();
}

// ---------------- Theme ----------------
function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  const icon = document.getElementById('themeIcon');
  const label = document.getElementById('themeLabel');
  if (theme === 'dark') {
    icon.setAttribute('data-lucide', 'sun');
    label.textContent = 'Chế độ sáng';
  } else {
    icon.setAttribute('data-lucide', 'moon');
    label.textContent = 'Chế độ tối';
  }
  lucide.createIcons();
  saveState();
  rebuildCharts();
}

// ---------------- Navigation ----------------
function switchView(viewId) {
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = document.getElementById(`view-${viewId}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-item, .m-nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewId);
  });

  document.getElementById('pageTitle').textContent = VIEW_TITLES[viewId] || 'EcoGrow';
  document.getElementById('sidebar').classList.remove('open');

  if (viewId === 'analytics' || viewId === 'overview') {
    setTimeout(() => Object.values(charts).forEach((c) => c && c.resize()), 60);
  }
}

// ---------------- Smart Weather Multiplier Logic ----------------
function computeSmartAdjustment() {
  const w = state.weather;
  const r = state.rules;
  const hour = new Date().getHours();

  if (state.sensors.isRaining && r.skipRain) {
    return {
      multiplier: 0,
      skip: true,
      badge: '0% — Đang mưa',
      reason: 'Cảm biến mưa đang kích hoạt: hệ thống tạm hoãn toàn bộ lịch tưới để tránh ngập úng.',
    };
  }

  if (r.skipRain && w.rainProb >= r.rainThreshold) {
    return {
      multiplier: 0,
      skip: true,
      badge: `0% — Dự báo mưa (${w.rainProb}%)`,
      reason: `Xác suất mưa ${w.rainProb}% vượt ngưỡng ${r.rainThreshold}%: tự động bỏ qua tưới để tiết kiệm nước.`,
    };
  }

  if (r.middayGuard && hour >= 11 && hour <= 14 && w.temp > 33) {
    return {
      multiplier: 0,
      skip: true,
      badge: 'Tạm hoãn buổi trưa',
      reason: 'Đang khung giờ nắng gắt 11h–14h (>33°C): tạm hoãn tưới để tránh sốc nhiệt cho lá.',
    };
  }

  if (r.hotBoost && w.temp > 34) {
    return {
      multiplier: 1.25,
      skip: false,
      badge: '125% — Trời nắng nóng',
      reason: `Nhiệt độ cao (${w.temp}°C): tự động tăng +25% thời lượng tưới để bù bay hơi.`,
    };
  }

  if (r.coolReduce && w.temp < 22 && state.sensors.airHum > 80) {
    return {
      multiplier: 0.7,
      skip: false,
      badge: '70% — Trời mát & ẩm',
      reason: 'Nhiệt độ thấp và độ ẩm không khí cao: giảm -30% lượng nước tưới.',
    };
  }

  return {
    multiplier: 1,
    skip: false,
    badge: '100% — Bình thường',
    reason: 'Điều kiện thời tiết thuận lợi: tưới đúng theo lịch và ngưỡng độ ẩm đất đã cài đặt.',
  };
}

// ---------------- Weather Fetch (Open-Meteo) ----------------
function weatherCodeToVi(code) {
  if (code === 0) return { text: 'Trời quang đãng', icon: 'sun' };
  if (code <= 3) return { text: 'Có mây rải rác', icon: 'cloud-sun' };
  if (code <= 48) return { text: 'Có sương mù nhẹ', icon: 'cloud' };
  if (code <= 67) return { text: 'Có mưa rào', icon: 'cloud-rain' };
  if (code <= 82) return { text: 'Mưa lớn / Mưa rào', icon: 'cloud-rain' };
  return { text: 'Mưa dông', icon: 'cloud-lightning' };
}

function buildFallbackForecast() {
  const days = [];
  const now = new Date();
  for (let i = 0; i < 5; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    days.push({
      date: d.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }),
      tMax: 29 + (i % 3),
      tMin: 22 + (i % 2),
      rainProb: [15, 25, 65, 30, 10][i],
      code: [1, 2, 61, 2, 0][i],
    });
  }
  return days;
}

async function fetchWeather() {
  const city = CITIES[state.city] || CITIES.hanoi;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FBangkok&forecast_days=5`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const cur = data.current;
    const daily = data.daily;
    const info = weatherCodeToVi(cur.weather_code);

    state.weather.temp = Math.round(cur.temperature_2m * 10) / 10;
    state.weather.windSpeed = Math.round(cur.wind_speed_10m);
    state.weather.code = cur.weather_code;
    state.weather.summary = info.text;
    state.weather.rainProb = daily.precipitation_probability_max?.[0] ?? 15;
    state.weather.lastSync = nowTimeStr();
    state.weather.forecast = (daily.time || []).map((t, idx) => ({
      date: new Date(t).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }),
      tMax: Math.round(daily.temperature_2m_max[idx]),
      tMin: Math.round(daily.temperature_2m_min[idx]),
      rainProb: daily.precipitation_probability_max[idx] ?? 0,
      code: daily.weather_code[idx],
    }));

    state.sensors.airTemp = state.weather.temp;
    state.sensors.airHum = cur.relative_humidity_2m ?? state.sensors.airHum;

    saveState();
    renderWeather();
    renderOverview();
  } catch {
    if (!state.weather.forecast || state.weather.forecast.length === 0) {
      state.weather.forecast = buildFallbackForecast();
    }
    state.weather.lastSync = nowTimeStr() + ' (ngoại tuyến)';
    renderWeather();
    renderOverview();
  }
}

// ---------------- Valve Control ----------------
function toggleValve(zoneId, forceOpen = null, customDuration = null, source = 'Thủ công') {
  const zone = state.zones.find((z) => z.id === zoneId);
  if (!zone) return;

  const targetOpen = forceOpen !== null ? forceOpen : !zone.isOpen;
  if (targetOpen && state.sensors.tankLevel < 8) {
    showToast('Cảnh báo: Mực nước bồn quá thấp (<8%), không thể mở van!');
    addLog('valve', `Từ chối mở ${zone.name} do bồn nước sắp cạn.`);
    return;
  }

  zone.isOpen = targetOpen;
  if (targetOpen) {
    const baseMin = customDuration ?? zone.selectedDuration;
    const adj = computeSmartAdjustment();
    const mult = source === 'Thủ công' ? 1 : adj.multiplier || 1;
    zone.remainingSec = Math.max(60, Math.round(baseMin * 60 * mult));
    addLog('valve', `Mở Van ${zone.id} (${zone.name}) — ${Math.round(zone.remainingSec / 60)} phút [${source}].`);
    showToast(`Đã mở ${zone.name}`);
  } else {
    zone.remainingSec = 0;
    addLog('valve', `Đóng Van ${zone.id} (${zone.name}) [${source}].`);
  }

  publishValveCommand(zone.id, zone.isOpen, Math.ceil(zone.remainingSec / 60));
  recalcFlow();
  saveState();
  renderAll();
}

function emergencyStopAll() {
  let stopped = 0;
  state.zones.forEach((z) => {
    if (z.isOpen) {
      z.isOpen = false;
      z.remainingSec = 0;
      stopped++;
      publishValveCommand(z.id, false, 0);
    }
  });
  recalcFlow();
  saveState();
  renderAll();
  addLog('valve', `DỪNG KHẨN CẤP toàn bộ van (${stopped} van đã đóng).`);
  showToast(stopped > 0 ? `Đã đóng khẩn cấp ${stopped} van!` : 'Tất cả van hiện đang đóng.');
}

function recalcFlow() {
  const totalFlow = state.zones.reduce((sum, z) => sum + (z.isOpen ? z.flowLpm : 0), 0);
  state.sensors.flowRate = Math.round(totalFlow * 10) / 10;
}

// ---------------- MQTT Integration ----------------
function publishMqtt(subtopic, payloadObj) {
  const prefix = state.mqttConfig.topicPrefix.replace(/\/+$/, '');
  const topic = `${prefix}/${subtopic}`;
  const payload = JSON.stringify(payloadObj);

  if (mqttClient && mqttConnected) {
    mqttClient.publish(topic, payload, { qos: 0 });
    logMqttConsole('PUB', topic, payload);
  } else if (!state.simMode) {
    logMqttConsole('QUEUE', topic, payload);
  } else {
    logMqttConsole('SIM-PUB', topic, payload);
  }
}

function publishValveCommand(zoneId, open, durationMin) {
  publishMqtt(`valve/${zoneId}/set`, { state: open ? 'ON' : 'OFF', durationMin });
}

function connectMqtt() {
  if (typeof mqtt === 'undefined') {
    showToast('Không tải được thư viện MQTT.js');
    return;
  }

  if (mqttClient) {
    mqttClient.end(true);
    mqttClient = null;
  }

  const cfg = state.mqttConfig;
  const statusEl = document.getElementById('mqttConnState');
  statusEl.textContent = 'Đang kết nối...';

  const opts = {
    clientId: cfg.clientId || 'ecogrow_web_' + Math.random().toString(16).slice(2, 8),
    clean: true,
    reconnectPeriod: 4000,
    connectTimeout: 8000,
  };
  if (cfg.username) opts.username = cfg.username;
  if (cfg.password) opts.password = cfg.password;

  try {
    mqttClient = mqtt.connect(cfg.brokerUrl, opts);
  } catch (err) {
    statusEl.textContent = 'Lỗi URL Broker: ' + err.message;
    return;
  }

  const prefix = cfg.topicPrefix.replace(/\/+$/, '');

  mqttClient.on('connect', () => {
    mqttConnected = true;
    state.simMode = false;
    document.getElementById('simModeToggle').checked = false;
    document.getElementById('mqttDisconnectBtn').disabled = false;
    statusEl.textContent = 'Đã kết nối Broker (' + cfg.brokerUrl + ')';
    mqttClient.subscribe(`${prefix}/sensors`);
    mqttClient.subscribe(`${prefix}/status`);
    addLog('mqtt', `Kết nối MQTT thành công tới ${cfg.brokerUrl}`);
    showToast('Đã kết nối MQTT Broker!');
    renderSidebarStatus();
  });

  mqttClient.on('message', (topic, message) => {
    const text = message.toString();
    logMqttConsole('SUB', topic, text);
    try {
      const data = JSON.parse(text);
      if (topic.endsWith('/sensors')) {
        if (typeof data.airTemp === 'number') state.sensors.airTemp = data.airTemp;
        if (typeof data.airHum === 'number') state.sensors.airHum = data.airHum;
        if (typeof data.lightLux === 'number') state.sensors.lightLux = data.lightLux;
        if (typeof data.isRaining === 'boolean') state.sensors.isRaining = data.isRaining;
        if (typeof data.tankLevel === 'number') state.sensors.tankLevel = data.tankLevel;
        if (typeof data.flowRate === 'number') state.sensors.flowRate = data.flowRate;
        if (Array.isArray(data.soil)) {
          data.soil.forEach((val, idx) => {
            if (state.zones[idx] && typeof val === 'number') {
              state.zones[idx].soilMoisture = val;
            }
          });
        }
        renderAll();
      } else if (topic.endsWith('/status')) {
        state.esp.online = data.online !== false;
        if (typeof data.rssi === 'number') state.esp.rssi = data.rssi;
        if (typeof data.uptime === 'number') state.esp.uptimeSec = data.uptime;
        renderSidebarStatus();
      }
    } catch {
      // ignore non-JSON payloads
    }
  });

  mqttClient.on('error', (err) => {
    statusEl.textContent = 'Lỗi kết nối: ' + err.message;
  });

  mqttClient.on('close', () => {
    mqttConnected = false;
    document.getElementById('mqttDisconnectBtn').disabled = true;
    if (!state.simMode) {
      statusEl.textContent = 'Đã ngắt kết nối';
    }
    renderSidebarStatus();
  });
}

function disconnectMqtt() {
  if (mqttClient) {
    mqttClient.end(true);
    mqttClient = null;
  }
  mqttConnected = false;
  document.getElementById('mqttDisconnectBtn').disabled = true;
  document.getElementById('mqttConnState').textContent = state.simMode
    ? 'Đang chạy chế độ Mô phỏng'
    : 'Đã ngắt kết nối';
  renderSidebarStatus();
}

// ---------------- Simulation & Auto Tick ----------------
function runTick() {
  state.esp.uptimeSec += 1;

  // Valve countdown & soil absorption
  state.zones.forEach((z) => {
    if (z.isOpen) {
      if (z.remainingSec > 0) z.remainingSec -= 1;

      if (state.simMode) {
        z.soilMoisture = Math.min(95, Math.round((z.soilMoisture + 0.18) * 10) / 10);
        const literTick = z.flowLpm / 60;
        state.sensors.dailyLiters = Math.round((state.sensors.dailyLiters + literTick) * 100) / 100;
        state.sensors.tankLevel = Math.max(0, Math.round((state.sensors.tankLevel - literTick / 5) * 10) / 10);
      }

      if (z.remainingSec <= 0) {
        toggleValve(z.id, false, null, 'Hết giờ');
      } else if (state.mode === 'auto' && z.soilMoisture >= z.maxMoisture) {
        toggleValve(z.id, false, null, 'Đạt độ ẩm tối đa');
      }
    } else if (state.simMode) {
      // Natural slow evaporation
      if (Math.random() < 0.08) {
        z.soilMoisture = Math.max(15, Math.round((z.soilMoisture - 0.1) * 10) / 10);
      }
    }
  });

  // Auto mode soil threshold trigger
  if (state.mode === 'auto') {
    const adj = computeSmartAdjustment();
    if (adj.skip) {
      state.zones.forEach((z) => {
        if (z.isOpen) toggleValve(z.id, false, null, 'Tạm hoãn do thời tiết');
      });
    } else {
      state.zones.forEach((z) => {
        if (!z.isOpen && z.soilMoisture < z.minMoisture && state.sensors.tankLevel >= 12) {
          toggleValve(z.id, true, z.selectedDuration, 'Tự động bù ẩm');
        }
      });
    }
  }

  // Schedule trigger check (once per minute)
  if (state.mode === 'auto' || state.mode === 'schedule') {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dayMap = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const today = dayMap[now.getDay()];
    const key = `${today}_${hhmm}`;
    if (key !== lastScheduleTriggerKey) {
      lastScheduleTriggerKey = key;
      const adj = computeSmartAdjustment();
      state.schedules.forEach((s) => {
        if (s.enabled && s.time === hhmm && s.days.includes(today)) {
          if (s.smartSkip && adj.skip) {
            addLog('auto', `Bỏ qua lịch ${s.time} (Van ${s.zoneId}): ${adj.badge}`);
          } else {
            const z = state.zones.find((item) => item.id === s.zoneId);
            if (z && !z.isOpen) toggleValve(z.id, true, s.duration, 'Theo lịch');
          }
        }
      });
    }
  }

  recalcFlow();
  updateLiveTelemetryDom();
}

// ---------------- Rendering ----------------
function updateLiveTelemetryDom() {
  const avgSoil = Math.round(state.zones.reduce((s, z) => s + z.soilMoisture, 0) / state.zones.length);
  const openCount = state.zones.filter((z) => z.isOpen).length;

  document.getElementById('kpiSoilAvg').textContent = `${avgSoil}%`;
  const soilStatus = document.getElementById('kpiSoilStatus');
  if (avgSoil < 35) {
    soilStatus.textContent = 'Đất khô — Cần tưới';
    soilStatus.className = 'badge badge-amber';
  } else if (avgSoil > 75) {
    soilStatus.textContent = 'Độ ẩm cao';
    soilStatus.className = 'badge badge-cyan';
  } else {
    soilStatus.textContent = 'Lý tưởng';
    soilStatus.className = 'badge badge-green';
  }

  document.getElementById('kpiAirTemp').textContent = state.sensors.airTemp.toFixed(1);
  document.getElementById('kpiAirHum').textContent = `${Math.round(state.sensors.airHum)}%`;
  document.getElementById('kpiLight').textContent = `${(state.sensors.lightLux / 1000).toFixed(1)}k lux`;
  document.getElementById('kpiFlow').textContent = state.sensors.flowRate.toFixed(1);
  document.getElementById('kpiDailyWater').textContent = `${state.sensors.dailyLiters.toFixed(1)} L`;
  document.getElementById('kpiActiveValvesText').textContent = `${openCount} van đang mở`;
  document.getElementById('kpiTankLevel').textContent = Math.round(state.sensors.tankLevel);

  const rainBadge = document.getElementById('kpiRainBadge');
  if (state.sensors.isRaining) {
    rainBadge.textContent = 'Đang có mưa';
    rainBadge.className = 'badge badge-cyan';
  } else {
    rainBadge.textContent = 'Không mưa';
    rainBadge.className = 'badge badge-green';
  }

  const badge = document.getElementById('activeValvesBadge');
  badge.textContent = openCount;
  badge.classList.toggle('visible', openCount > 0);

  document.getElementById('sidebarUptime').textContent = formatUptime(state.esp.uptimeSec);
  document.getElementById('currentDateTime').textContent = new Date().toLocaleString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // Update countdowns on open valves without full DOM rebuild
  state.zones.forEach((z) => {
    const timerEl = document.getElementById(`valveTimer-${z.id}`);
    if (timerEl) {
      timerEl.textContent = z.isOpen ? `Còn ${formatCountdown(z.remainingSec)}` : 'Đang đóng';
    }
    const moistEl = document.getElementById(`valveMoist-${z.id}`);
    if (moistEl) moistEl.textContent = `${Math.round(z.soilMoisture)}%`;
    const barEl = document.getElementById(`valveBar-${z.id}`);
    if (barEl) barEl.style.width = `${Math.min(100, Math.round(z.soilMoisture))}%`;
  });
}

function renderSidebarStatus() {
  const dot = document.getElementById('sidebarStatusDot');
  const txt = document.getElementById('sidebarStatusText');
  const rssi = document.getElementById('sidebarRssi');

  if (state.simMode) {
    dot.className = 'status-dot online';
    txt.textContent = 'Mô phỏng ESP32';
  } else if (mqttConnected) {
    dot.className = 'status-dot online';
    txt.textContent = 'ESP32 MQTT Live';
  } else {
    dot.className = 'status-dot offline';
    txt.textContent = 'Chưa kết nối MQTT';
  }
  rssi.textContent = `${state.esp.rssi} dBm`;
}

function renderOverview() {
  const city = CITIES[state.city] || CITIES.hanoi;
  const adj = computeSmartAdjustment();
  const wIconInfo = weatherCodeToVi(state.weather.code);

  document.getElementById('bannerCityBadge').textContent = city.name;
  document.getElementById('bannerMultiplierBadge').textContent = `Hệ số tưới: ${adj.badge}`;
  document.getElementById('bannerWeatherSummary').textContent = `${state.weather.temp}°C — ${state.weather.summary} (Mưa ${state.weather.rainProb}%)`;
  document.getElementById('bannerDecisionText').textContent = adj.reason;

  const iconEl = document.getElementById('bannerWeatherIcon');
  iconEl.innerHTML = `<i data-lucide="${wIconInfo.icon}"></i>`;

  // Quick valves
  const qvContainer = document.getElementById('quickValvesList');
  qvContainer.innerHTML = state.zones
    .map(
      (z) => `
      <div class="quick-valve-row ${z.isOpen ? 'is-open' : ''}">
        <div class="qv-left">
          <span class="qv-dot"></span>
          <div>
            <div class="qv-name">${z.name}</div>
            <div class="qv-meta">Độ ẩm đất: <strong>${Math.round(z.soilMoisture)}%</strong> • Ngưỡng ${z.minMoisture}%–${z.maxMoisture}%</div>
          </div>
        </div>
        <div class="qv-right">
          <span class="badge ${z.isOpen ? 'badge-green' : 'badge-outline'}">${z.isOpen ? formatCountdown(z.remainingSec) : 'Đóng'}</span>
          <label class="switch">
            <input type="checkbox" ${z.isOpen ? 'checked' : ''} data-quick-valve="${z.id}" />
            <span class="slider"></span>
          </label>
        </div>
      </div>`
    )
    .join('');

  qvContainer.querySelectorAll('[data-quick-valve]').forEach((el) => {
    el.addEventListener('change', (e) => {
      toggleValve(Number(e.target.dataset.quickValve), e.target.checked, null, 'Thủ công');
    });
  });

  // Overview schedules
  const osList = document.getElementById('overviewSchedulesList');
  const activeScheds = state.schedules.filter((s) => s.enabled).slice(0, 4);
  osList.innerHTML =
    activeScheds.length === 0
      ? '<p class="muted">Chưa có lịch tưới nào được bật.</p>'
      : activeScheds
          .map((s) => {
            const z = state.zones.find((item) => item.id === s.zoneId);
            const plantBadge = s.plantName
              ? ` <span class="plant-badge">🌱 ${escapeHtml(s.plantName)}</span>`
              : '';
            return `
            <div class="mini-item">
              <div>
                <strong>${s.time}</strong> — ${escapeHtml(z ? z.name : 'Van ' + s.zoneId)}${plantBadge}
                <div class="muted">${s.days.join(', ')} • ${s.duration} phút</div>
              </div>
              <span class="badge badge-green">Đang bật</span>
            </div>`;
          })
          .join('');

  // Overview logs
  const olList = document.getElementById('overviewLogsList');
  olList.innerHTML = state.logs
    .slice(0, 4)
    .map(
      (l) => `
      <div class="mini-item">
        <span>${escapeHtml(l.text)}</span>
        <span class="muted">${l.time}</span>
      </div>`
    )
    .join('');

  lucide.createIcons();
}

function renderValves() {
  const modeMap = { auto: 'Tự động thông minh', schedule: 'Theo lịch hẹn', manual: 'Thủ công' };
  document.getElementById('globalModeLabel').textContent = modeMap[state.mode];

  document.querySelectorAll('#modeSegmented .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === state.mode);
  });

  const grid = document.getElementById('valvesGrid');
  grid.innerHTML = state.zones
    .map((z) => {
      const draft = getZoneDraft(z);
      const isCustom = draft.selectedPreset === 'custom';
      const previewProfile = resolveDraftProfile(draft);
      return `
      <div class="card green-frame valve-card ${z.isOpen ? 'is-open' : ''}">
        <div class="valve-top">
          <div>
            <h3 class="card-title">${escapeHtml(z.name)}</h3>
            <p class="card-sub">${escapeHtml(z.plantType)}</p>
            <span class="valve-pin">${escapeHtml(z.gpioPin)}</span>
          </div>
          <label class="switch">
            <input type="checkbox" ${z.isOpen ? 'checked' : ''} data-valve-toggle="${z.id}" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="moisture-meter">
          <div class="moisture-row">
            <span>Độ ẩm đất hiện tại</span>
            <span class="moisture-val" id="valveMoist-${z.id}">${Math.round(z.soilMoisture)}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="valveBar-${z.id}" style="width:${Math.round(z.soilMoisture)}%"></div>
          </div>
        </div>

        <div class="valve-timer-pill">
          <span>Trạng thái van (${z.flowLpm} L/phút)</span>
          <span id="valveTimer-${z.id}">${z.isOpen ? 'Còn ' + formatCountdown(z.remainingSec) : 'Đang đóng'}</span>
        </div>

        <div>
          <div class="muted" style="margin-bottom:0.4rem">Thời lượng mở nhanh:</div>
          <div class="duration-chips">
            ${[5, 10, 15, 30]
              .map(
                (min) =>
                  `<button class="chip-btn ${z.selectedDuration === min ? 'active' : ''}" data-dur-zone="${z.id}" data-dur-min="${min}">${min} phút</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="threshold-box">
          <div class="threshold-row">
            <label><span>Tự tưới khi ẩm dưới:</span> <strong>${z.minMoisture}%</strong></label>
            <input type="range" min="15" max="65" value="${z.minMoisture}" data-min-zone="${z.id}" />
          </div>
          <div class="threshold-row">
            <label><span>Tự ngắt khi đạt ẩm:</span> <strong>${z.maxMoisture}%</strong></label>
            <input type="range" min="45" max="90" value="${z.maxMoisture}" data-max-zone="${z.id}" />
          </div>
        </div>

        <div class="plant-profile-box">
          <div class="plant-box-title">
            <span>🌱 Giống cây &amp; Tự lên lịch theo ẩm đất</span>
          </div>
          <select data-plant-select="${z.id}">
            ${buildPlantSelectOptionsHtml(draft.selectedPreset)}
          </select>

          <div class="custom-plant-panel" id="customPlantPanel-${z.id}" ${isCustom ? '' : 'hidden'}>
            <div class="custom-plant-row">
              <input
                type="text"
                data-custom-plant-input="${z.id}"
                value="${escapeHtml(draft.customName)}"
                placeholder="Nhập tên cây/cỏ (VD: Rau má, Hoa mai, Sen đá...)"
              />
              <button type="button" class="btn btn-secondary" data-identify-btn="${z.id}">
                Nhận diện
              </button>
            </div>
            <select data-archetype-select="${z.id}" id="plantArchetype-${z.id}">
              ${buildArchetypeOptionsHtml(draft.archetypeKey)}
            </select>
          </div>

          <div class="plant-preview-card" id="plantPreview-${z.id}">
            ${renderPlantPreviewHtml(previewProfile, draft.loading)}
          </div>

          <label class="checkbox-row">
            <input type="checkbox" data-auto-sched-chk="${z.id}" ${draft.autoSched ? 'checked' : ''} />
            <span>Tự động cập nhật lịch tưới cho vùng này</span>
          </label>

          <button type="button" class="btn btn-primary btn-full" data-apply-plant="${z.id}">
            Áp dụng ẩm đất &amp; Tự lên lịch
          </button>
        </div>
      </div>`;
    })
    .join('');

  grid.querySelectorAll('[data-valve-toggle]').forEach((el) => {
    el.addEventListener('change', (e) => {
      toggleValve(Number(e.target.dataset.valveToggle), e.target.checked, null, 'Thủ công');
    });
  });

  grid.querySelectorAll('[data-dur-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const z = state.zones.find((item) => item.id === Number(btn.dataset.durZone));
      if (!z) return;
      z.selectedDuration = Number(btn.dataset.durMin);
      saveState();
      renderValves();
    });
  });

  grid.querySelectorAll('[data-min-zone]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const z = state.zones.find((item) => item.id === Number(e.target.dataset.minZone));
      if (!z) return;
      z.minMoisture = Number(e.target.value);
      if (z.minMoisture >= z.maxMoisture) z.maxMoisture = Math.min(95, z.minMoisture + 10);
      saveState();
      renderValves();
    });
  });

  grid.querySelectorAll('[data-max-zone]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const z = state.zones.find((item) => item.id === Number(e.target.dataset.maxZone));
      if (!z) return;
      z.maxMoisture = Number(e.target.value);
      if (z.maxMoisture <= z.minMoisture) z.minMoisture = Math.max(15, z.maxMoisture - 10);
      saveState();
      renderValves();
    });
  });

  grid.querySelectorAll('[data-plant-select]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const zoneId = Number(e.target.dataset.plantSelect);
      const z = state.zones.find((item) => item.id === zoneId);
      if (!z) return;
      const draft = getZoneDraft(z);
      draft.selectedPreset = e.target.value;
      draft.archetypeOverride = false;
      if (draft.selectedPreset === 'custom' && draft.customName) {
        const rec = recognizeCustomPlant(draft.customName);
        draft.recognition = rec;
        draft.archetypeKey = rec.archetypeKey || 'balanced_garden';
      }
      renderValves();
    });
  });

  grid.querySelectorAll('[data-custom-plant-input]').forEach((inp) => {
    const syncCustomInput = (zoneId, value) => {
      const z = state.zones.find((item) => item.id === zoneId);
      if (!z) return;
      const draft = getZoneDraft(z);
      draft.customName = value;
      draft.archetypeOverride = false;
      const rec = recognizeCustomPlant(value);
      draft.recognition = rec;
      draft.archetypeKey = rec.archetypeKey || 'balanced_garden';

      const archEl = document.getElementById(`plantArchetype-${zoneId}`);
      if (archEl) archEl.value = draft.archetypeKey;
      const prevEl = document.getElementById(`plantPreview-${zoneId}`);
      if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolveDraftProfile(draft), false);
    };

    inp.addEventListener('input', (e) => {
      syncCustomInput(Number(e.target.dataset.customPlantInput), e.target.value);
    });

    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const zoneId = Number(e.target.dataset.customPlantInput);
        const btn = grid.querySelector(`[data-identify-btn="${zoneId}"]`);
        if (btn) btn.click();
      }
    });
  });

  grid.querySelectorAll('[data-archetype-select]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const zoneId = Number(e.target.dataset.archetypeSelect);
      const z = state.zones.find((item) => item.id === zoneId);
      if (!z) return;
      const draft = getZoneDraft(z);
      draft.archetypeKey = e.target.value;
      draft.archetypeOverride = true;
      const prevEl = document.getElementById(`plantPreview-${zoneId}`);
      if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolveDraftProfile(draft), false);
    });
  });

  grid.querySelectorAll('[data-identify-btn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const zoneId = Number(btn.dataset.identifyBtn);
      const z = state.zones.find((item) => item.id === zoneId);
      if (!z) return;
      const draft = getZoneDraft(z);
      if (!draft.customName.trim()) {
        showToast('Hãy nhập tên cây hoặc cỏ để hệ thống nhận diện.');
        return;
      }
      draft.loading = true;
      draft.archetypeOverride = false;
      const prevEl = document.getElementById(`plantPreview-${zoneId}`);
      if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolveDraftProfile(draft), true);

      const rec = await recognizeCustomPlantAsync(draft.customName);
      draft.loading = false;
      draft.recognition = rec;
      draft.archetypeKey = rec.archetypeKey || 'balanced_garden';
      const archEl = document.getElementById(`plantArchetype-${zoneId}`);
      if (archEl) archEl.value = draft.archetypeKey;
      if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolveDraftProfile(draft), false);
      showToast(`Đã nhận diện "${rec.displayName}": ${rec.minMoisture}%–${rec.maxMoisture}%`);
    });
  });

  grid.querySelectorAll('[data-auto-sched-chk]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      const zoneId = Number(e.target.dataset.autoSchedChk);
      const z = state.zones.find((item) => item.id === zoneId);
      if (!z) return;
      getZoneDraft(z).autoSched = e.target.checked;
    });
  });

  grid.querySelectorAll('[data-apply-plant]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const zoneId = Number(btn.dataset.applyPlant);
      const z = state.zones.find((item) => item.id === zoneId);
      if (!z) return;
      const draft = getZoneDraft(z);

      if (draft.selectedPreset === 'custom') {
        if (!draft.customName.trim()) {
          showToast('Vui lòng nhập tên cây/cỏ trước khi áp dụng.');
          return;
        }
        if (!draft.archetypeOverride &&
            (!draft.recognition || normalizeViText(draft.recognition.displayName) !== normalizeViText(draft.customName))) {
          draft.loading = true;
          const prevEl = document.getElementById(`plantPreview-${zoneId}`);
          if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolveDraftProfile(draft), true);
          const rec = await recognizeCustomPlantAsync(draft.customName);
          draft.loading = false;
          draft.recognition = rec;
          draft.archetypeKey = rec.archetypeKey || 'balanced_garden';
        }
      }

      const profile = resolveDraftProfile(draft);
      const displayName = draft.selectedPreset === 'custom' ? draft.customName.trim() : profile.name;
      applyPlantProfileToZone(zoneId, profile, displayName, draft.autoSched);
    });
  });
}

function renderAutoSchedulePanel() {
  const zoneSel = document.getElementById('autoSchedZone');
  const plantSel = document.getElementById('autoSchedPlantSelect');
  const customWrap = document.getElementById('autoSchedCustomWrap');
  const customInp = document.getElementById('autoSchedCustomName');
  const archSel = document.getElementById('autoSchedArchetype');
  const prevBox = document.getElementById('autoSchedPreview');
  if (!zoneSel || !plantSel || !customWrap || !customInp || !archSel || !prevBox) return;

  zoneSel.innerHTML = state.zones
    .map((z) => `<option value="${z.id}" ${schedAutoDraft.zoneId === z.id ? 'selected' : ''}>Van ${z.id}: ${escapeHtml(z.name)}</option>`)
    .join('');

  plantSel.innerHTML = buildPlantSelectOptionsHtml(schedAutoDraft.presetId);
  archSel.innerHTML = buildArchetypeOptionsHtml(schedAutoDraft.archetypeKey);

  const isCustom = schedAutoDraft.presetId === 'custom';
  customWrap.hidden = !isCustom;
  if (document.activeElement !== customInp) {
    customInp.value = schedAutoDraft.customName;
  }

  const profile = resolveDraftProfile({
    selectedPreset: schedAutoDraft.presetId,
    customName: schedAutoDraft.customName,
    archetypeKey: schedAutoDraft.archetypeKey,
    archetypeOverride: schedAutoDraft.archetypeOverride,
    recognition: schedAutoDraft.recognition,
  });
  prevBox.innerHTML = renderPlantPreviewHtml(profile, schedAutoDraft.loading);
}

function renderSchedules() {
  const select = document.getElementById('schedZone');
  if (select) {
    const prevVal = select.value;
    select.innerHTML = state.zones.map((z) => `<option value="${z.id}">Van ${z.id}: ${escapeHtml(z.name)}</option>`).join('');
    if (prevVal) select.value = prevVal;
  }

  renderAutoSchedulePanel();

  document.getElementById('scheduleCountBadge').textContent = `${state.schedules.length} lịch`;

  const list = document.getElementById('scheduleList');
  if (state.schedules.length === 0) {
    list.innerHTML = '<p class="muted">Chưa có lịch tưới nào. Hãy tạo tự động hoặc thêm lịch mới ở khung bên trái.</p>';
    return;
  }

  list.innerHTML = state.schedules
    .map((s) => {
      const z = state.zones.find((item) => item.id === s.zoneId);
      const plantBadge = s.plantName
        ? `<span class="plant-badge">🌱 ${escapeHtml(s.plantName)}</span>`
        : '';
      return `
      <div class="schedule-item">
        <div style="display:flex;align-items:center;gap:1rem;min-width:0">
          <div class="schedule-time">${s.time}</div>
          <div class="schedule-meta">
            <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap">
              <strong>${escapeHtml(z ? z.name : 'Van ' + s.zoneId)}</strong>
              ${plantBadge}
            </div>
            <span class="muted">${s.days.join(', ')} • ${s.duration} phút ${s.smartSkip ? '• Tránh mưa' : ''}</span>
          </div>
        </div>
        <div class="schedule-actions">
          <label class="switch">
            <input type="checkbox" ${s.enabled ? 'checked' : ''} data-toggle-sched="${s.id}" />
            <span class="slider"></span>
          </label>
          <button class="icon-btn" data-del-sched="${s.id}" aria-label="Xóa lịch">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>`;
    })
    .join('');

  list.querySelectorAll('[data-toggle-sched]').forEach((el) => {
    el.addEventListener('change', (e) => {
      const item = state.schedules.find((s) => s.id === e.target.dataset.toggleSched);
      if (item) {
        item.enabled = e.target.checked;
        saveState();
        publishMqtt('schedule/set', state.schedules);
        renderOverview();
      }
    });
  });

  list.querySelectorAll('[data-del-sched]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.schedules = state.schedules.filter((s) => s.id !== btn.dataset.delSched);
      saveState();
      publishMqtt('schedule/set', state.schedules);
      renderSchedules();
      renderOverview();
      showToast('Đã xóa lịch tưới.');
    });
  });

  lucide.createIcons();
}

function renderWeather() {
  document.getElementById('citySelect').value = state.city;
  document.getElementById('weatherLastSync').textContent = state.weather.lastSync
    ? `Cập nhật lúc ${state.weather.lastSync}`
    : 'Đang dùng dữ liệu mặc định';

  const info = weatherCodeToVi(state.weather.code);
  document.getElementById('weatherNowBox').innerHTML = `
    <div style="display:flex;align-items:center;gap:1rem">
      <div class="smart-weather-icon"><i data-lucide="${info.icon}"></i></div>
      <div>
        <div class="weather-now-temp">${state.weather.temp}°C</div>
        <div>${state.weather.summary}</div>
      </div>
    </div>
    <div style="text-align:right;font-size:0.86rem">
      <div>Khả năng mưa: <strong>${state.weather.rainProb}%</strong></div>
      <div>Gió: <strong>${state.weather.windSpeed} km/h</strong></div>
    </div>
  `;

  const forecast = state.weather.forecast && state.weather.forecast.length ? state.weather.forecast : buildFallbackForecast();
  document.getElementById('forecastGrid').innerHTML = forecast
    .map((d) => {
      const fInfo = weatherCodeToVi(d.code);
      return `
      <div class="forecast-day">
        <strong>${d.date}</strong>
        <i data-lucide="${fInfo.icon}"></i>
        <span>${d.tMin}° / <strong>${d.tMax}°</strong></span>
        <span class="badge badge-cyan">${d.rainProb}% mưa</span>
      </div>`;
    })
    .join('');

  // Sync rule controls
  document.getElementById('ruleSkipRain').checked = state.rules.skipRain;
  document.getElementById('rainThreshSlider').value = state.rules.rainThreshold;
  document.getElementById('rainThreshVal').textContent = state.rules.rainThreshold;
  document.getElementById('ruleHotBoost').checked = state.rules.hotBoost;
  document.getElementById('ruleCoolReduce').checked = state.rules.coolReduce;
  document.getElementById('ruleMiddayGuard').checked = state.rules.middayGuard;

  const adj = computeSmartAdjustment();
  document.getElementById('computedDecisionBox').innerHTML = `
    <strong>Quyết định tự chỉnh hiện tại: ${adj.badge}</strong>
    <p style="margin:0.25rem 0 0">${adj.reason}</p>
  `;

  lucide.createIcons();
}

function renderLogs() {
  const filter = document.getElementById('logFilter').value;
  const rows = state.logs.filter((l) => filter === 'all' || l.type === filter);
  const badgeMap = {
    valve: '<span class="badge badge-green">Van nước</span>',
    auto: '<span class="badge badge-amber">Tự động</span>',
    mqtt: '<span class="badge badge-cyan">MQTT</span>',
  };

  document.getElementById('fullLogsBody').innerHTML =
    rows.length === 0
      ? '<tr><td colspan="3" class="muted">Không có nhật ký phù hợp.</td></tr>'
      : rows
          .map(
            (l) => `
          <tr>
            <td><code>${l.time}</code></td>
            <td>${badgeMap[l.type] || l.type}</td>
            <td>${l.text}</td>
          </tr>`
          )
          .join('');
}

function renderMqttView() {
  document.getElementById('simModeToggle').checked = state.simMode;
  document.getElementById('mqttBrokerUrl').value = state.mqttConfig.brokerUrl;
  document.getElementById('mqttTopicPrefix').value = state.mqttConfig.topicPrefix;
  document.getElementById('mqttClientId').value = state.mqttConfig.clientId;
  document.getElementById('mqttUsername').value = state.mqttConfig.username;
  document.getElementById('mqttPassword').value = state.mqttConfig.password;

  const prefix = state.mqttConfig.topicPrefix.replace(/\/+$/, '');
  const topics = [
    { role: 'ESP32 → Web (Cảm biến)', topic: `${prefix}/sensors` },
    { role: 'ESP32 → Web (Trạng thái)', topic: `${prefix}/status` },
    { role: 'Web → ESP32 (Đóng/Mở van 1..3)', topic: `${prefix}/valve/{id}/set` },
    { role: 'Web → ESP32 (Ngưỡng ẩm theo giống cây)', topic: `${prefix}/zone/{id}/config` },
    { role: 'Web → ESP32 (Đồng bộ lịch)', topic: `${prefix}/schedule/set` },
  ];
  document.getElementById('topicList').innerHTML = topics
    .map(
      (t) => `
      <div class="topic-row">
        <span>${t.role}</span>
        <code>${t.topic}</code>
      </div>`
    )
    .join('');
}

function renderAll() {
  renderSidebarStatus();
  updateLiveTelemetryDom();
  renderOverview();
  renderValves();
  renderSchedules();
  renderWeather();
  renderLogs();
  renderMqttView();
}

// ---------------- Charts ----------------
function rebuildCharts() {
  if (typeof Chart === 'undefined') return;
  const styles = getComputedStyle(document.documentElement);
  const gridColor = styles.getPropertyValue('--chart-grid').trim();
  const textColor = styles.getPropertyValue('--chart-text').trim();
  const green = styles.getPropertyValue('--accent').trim();
  const amber = styles.getPropertyValue('--amber').trim();
  const cyan = styles.getPropertyValue('--cyan').trim();

  Object.values(charts).forEach((c) => c && c.destroy());
  charts = {};

  const hours = ['00h', '03h', '06h', '09h', '12h', '15h', '18h', '21h'];

  const ctx1 = document.getElementById('overviewChart');
  if (ctx1) {
    charts.overview = new Chart(ctx1, {
      type: 'line',
      data: {
        labels: hours,
        datasets: [
          {
            label: 'Độ ẩm đất TB (%)',
            data: [52, 50, 66, 61, 53, 47, 58, 55],
            borderColor: green,
            backgroundColor: 'rgba(34, 197, 94, 0.14)',
            fill: true,
            tension: 0.35,
          },
          {
            label: 'Nhiệt độ (°C)',
            data: [23, 22, 24, 28, 32, 31, 27, 25],
            borderColor: amber,
            tension: 0.35,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor } } },
        scales: {
          x: { ticks: { color: textColor }, grid: { color: gridColor } },
          y: { ticks: { color: textColor }, grid: { color: gridColor } },
        },
      },
    });
  }

  const ctx2 = document.getElementById('waterUsageChart');
  if (ctx2) {
    charts.usage = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
        datasets: [
          {
            label: 'Nước đã tưới (Lít)',
            data: [46, 42, 0, 48, 52, 38, 42.5],
            backgroundColor: green,
            borderRadius: 8,
          },
          {
            label: 'Tiết kiệm nhờ cảm biến mưa (Lít)',
            data: [0, 8, 48, 0, 5, 12, 6],
            backgroundColor: cyan,
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor } } },
        scales: {
          x: { ticks: { color: textColor }, grid: { color: gridColor } },
          y: { ticks: { color: textColor }, grid: { color: gridColor } },
        },
      },
    });
  }

  const ctx3 = document.getElementById('zonesMoistureChart');
  if (ctx3) {
    charts.zones = new Chart(ctx3, {
      type: 'line',
      data: {
        labels: hours,
        datasets: [
          { label: 'Bãi cỏ sân trước', data: [46, 44, 62, 57, 49, 43, 52, 48], borderColor: green, tension: 0.35 },
          { label: 'Vườn rau sạch', data: [54, 52, 68, 64, 56, 51, 61, 55], borderColor: cyan, tension: 0.35 },
          { label: 'Cây cảnh & Giàn hoa', data: [58, 57, 65, 62, 59, 56, 62, 60], borderColor: amber, tension: 0.35 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor } } },
        scales: {
          x: { ticks: { color: textColor }, grid: { color: gridColor } },
          y: { ticks: { color: textColor }, grid: { color: gridColor }, min: 20, max: 90 },
        },
      },
    });
  }
}

// ---------------- Event Bindings ----------------
function initEvents() {
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.goto));
  });

  document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  document.getElementById('themeToggleBtn').addEventListener('click', () => {
    applyTheme(state.theme === 'light' ? 'dark' : 'light');
  });

  document.getElementById('emergencyStopBtn').addEventListener('click', emergencyStopAll);

  // Operating mode
  document.querySelectorAll('#modeSegmented .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mode = btn.dataset.mode;
      publishMqtt('mode/set', { mode: state.mode });
      addLog('auto', `Chuyển chế độ vận hành sang: ${btn.textContent.trim()}.`);
      saveState();
      renderValves();
    });
  });

  // Auto plant recognition & schedule panel (View 3)
  const autoZoneSel = document.getElementById('autoSchedZone');
  if (autoZoneSel) {
    autoZoneSel.addEventListener('change', (e) => {
      schedAutoDraft.zoneId = Number(e.target.value);
      const z = state.zones.find((item) => item.id === schedAutoDraft.zoneId);
      if (z) {
        const preset = getPresetById(z.plantPresetId);
        schedAutoDraft.presetId = preset ? preset.id : 'custom';
        schedAutoDraft.customName = preset ? '' : z.plantType;
        schedAutoDraft.recognition = preset ? null : recognizeCustomPlant(z.plantType);
        schedAutoDraft.archetypeOverride = false;
      }
      renderAutoSchedulePanel();
    });
  }

  const autoPlantSel = document.getElementById('autoSchedPlantSelect');
  if (autoPlantSel) {
    autoPlantSel.addEventListener('change', (e) => {
      schedAutoDraft.presetId = e.target.value;
      schedAutoDraft.archetypeOverride = false;
      if (schedAutoDraft.presetId === 'custom' && schedAutoDraft.customName) {
        const rec = recognizeCustomPlant(schedAutoDraft.customName);
        schedAutoDraft.recognition = rec;
        schedAutoDraft.archetypeKey = rec.archetypeKey || 'balanced_garden';
      }
      renderAutoSchedulePanel();
    });
  }

  const autoCustomInp = document.getElementById('autoSchedCustomName');
  if (autoCustomInp) {
    autoCustomInp.addEventListener('input', (e) => {
      schedAutoDraft.customName = e.target.value;
      schedAutoDraft.archetypeOverride = false;
      const rec = recognizeCustomPlant(schedAutoDraft.customName);
      schedAutoDraft.recognition = rec;
      schedAutoDraft.archetypeKey = rec.archetypeKey || 'balanced_garden';

      const archEl = document.getElementById('autoSchedArchetype');
      if (archEl) archEl.value = schedAutoDraft.archetypeKey;
      const prevEl = document.getElementById('autoSchedPreview');
      if (prevEl) {
        prevEl.innerHTML = renderPlantPreviewHtml(
          resolveDraftProfile({
            selectedPreset: schedAutoDraft.presetId,
            customName: schedAutoDraft.customName,
            archetypeKey: schedAutoDraft.archetypeKey,
            archetypeOverride: false,
            recognition: schedAutoDraft.recognition,
          }),
          false
        );
      }
    });

    autoCustomInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('autoSchedIdentifyBtn')?.click();
      }
    });
  }

  const autoArchSel = document.getElementById('autoSchedArchetype');
  if (autoArchSel) {
    autoArchSel.addEventListener('change', (e) => {
      schedAutoDraft.archetypeKey = e.target.value;
      schedAutoDraft.archetypeOverride = true;
      renderAutoSchedulePanel();
    });
  }

  const autoIdentifyBtn = document.getElementById('autoSchedIdentifyBtn');
  if (autoIdentifyBtn) {
    autoIdentifyBtn.addEventListener('click', async () => {
      if (!schedAutoDraft.customName.trim()) {
        showToast('Hãy nhập tên cây hoặc cỏ để nhận diện.');
        return;
      }
      schedAutoDraft.loading = true;
      schedAutoDraft.archetypeOverride = false;
      renderAutoSchedulePanel();

      const rec = await recognizeCustomPlantAsync(schedAutoDraft.customName);
      schedAutoDraft.loading = false;
      schedAutoDraft.recognition = rec;
      schedAutoDraft.archetypeKey = rec.archetypeKey || 'balanced_garden';
      renderAutoSchedulePanel();
      showToast(`Đã nhận diện "${rec.displayName}": ${rec.minMoisture}%–${rec.maxMoisture}%`);
    });
  }

  const autoApplyBtn = document.getElementById('autoSchedApplyBtn');
  if (autoApplyBtn) {
    autoApplyBtn.addEventListener('click', async () => {
      if (schedAutoDraft.presetId === 'custom') {
        if (!schedAutoDraft.customName.trim()) {
          showToast('Vui lòng nhập tên cây/cỏ trước khi tạo lịch.');
          return;
        }
        if (!schedAutoDraft.archetypeOverride &&
            (!schedAutoDraft.recognition ||
              normalizeViText(schedAutoDraft.recognition.displayName) !== normalizeViText(schedAutoDraft.customName))) {
          schedAutoDraft.loading = true;
          renderAutoSchedulePanel();
          const rec = await recognizeCustomPlantAsync(schedAutoDraft.customName);
          schedAutoDraft.loading = false;
          schedAutoDraft.recognition = rec;
          schedAutoDraft.archetypeKey = rec.archetypeKey || 'balanced_garden';
        }
      }

      const profile = resolveDraftProfile({
        selectedPreset: schedAutoDraft.presetId,
        customName: schedAutoDraft.customName,
        archetypeKey: schedAutoDraft.archetypeKey,
        archetypeOverride: schedAutoDraft.archetypeOverride,
        recognition: schedAutoDraft.recognition,
      });
      const displayName = schedAutoDraft.presetId === 'custom'
        ? schedAutoDraft.customName.trim()
        : profile.name;

      // Sync valve card draft so both views reflect the chosen plant
      plantUiDrafts[schedAutoDraft.zoneId] = {
        selectedPreset: schedAutoDraft.presetId,
        customName: schedAutoDraft.presetId === 'custom' ? displayName : '',
        archetypeKey: schedAutoDraft.archetypeKey,
        archetypeOverride: Boolean(schedAutoDraft.archetypeOverride),
        recognition: schedAutoDraft.recognition,
        autoSched: true,
        loading: false,
      };
      applyPlantProfileToZone(schedAutoDraft.zoneId, profile, displayName, true);
    });
  }

  // Schedule form
  document.querySelectorAll('#schedDays .day-pill').forEach((pill) => {
    pill.addEventListener('click', () => pill.classList.toggle('active'));
  });

  document.getElementById('scheduleForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const zoneId = Number(document.getElementById('schedZone').value);
    const time = document.getElementById('schedTime').value;
    const duration = Number(document.getElementById('schedDuration').value);
    const smartSkip = document.getElementById('schedSmartSkip').checked;
    const days = Array.from(document.querySelectorAll('#schedDays .day-pill.active')).map((p) => p.dataset.day);

    if (days.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 ngày trong tuần.');
      return;
    }

    state.schedules.push({
      id: 's_' + Date.now(),
      zoneId,
      time,
      duration,
      days,
      smartSkip,
      enabled: true,
    });
    saveState();
    publishMqtt('schedule/set', state.schedules);
    addLog('auto', `Đã thêm lịch mới: Van ${zoneId} lúc ${time} (${duration} phút).`);
    renderSchedules();
    renderOverview();
    showToast('Đã lưu lịch tưới mới!');
  });

  // Weather controls
  document.getElementById('citySelect').addEventListener('change', (e) => {
    state.city = e.target.value;
    saveState();
    fetchWeather();
  });

  document.getElementById('refreshWeatherBtn').addEventListener('click', () => {
    fetchWeather();
    showToast('Đang cập nhật dữ liệu thời tiết...');
  });

  document.getElementById('rainThreshSlider').addEventListener('input', (e) => {
    state.rules.rainThreshold = Number(e.target.value);
    saveState();
    renderWeather();
    renderOverview();
  });

  ['ruleSkipRain', 'ruleHotBoost', 'ruleCoolReduce', 'ruleMiddayGuard'].forEach((id) => {
    document.getElementById(id).addEventListener('change', () => {
      state.rules.skipRain = document.getElementById('ruleSkipRain').checked;
      state.rules.hotBoost = document.getElementById('ruleHotBoost').checked;
      state.rules.coolReduce = document.getElementById('ruleCoolReduce').checked;
      state.rules.middayGuard = document.getElementById('ruleMiddayGuard').checked;
      saveState();
      renderWeather();
      renderOverview();
    });
  });

  // Logs
  document.getElementById('logFilter').addEventListener('change', renderLogs);
  document.getElementById('clearLogsBtn').addEventListener('click', () => {
    state.logs = [];
    saveState();
    renderLogs();
    renderOverview();
  });

  // Simulation & MQTT controls
  document.getElementById('simModeToggle').addEventListener('change', (e) => {
    state.simMode = e.target.checked;
    if (state.simMode && mqttClient) disconnectMqtt();
    saveState();
    renderSidebarStatus();
    document.getElementById('mqttConnState').textContent = state.simMode
      ? 'Đang chạy chế độ Mô phỏng'
      : 'Chờ kết nối MQTT Broker';
  });

  document.getElementById('simRainBtn').addEventListener('click', () => {
    state.sensors.isRaining = !state.sensors.isRaining;
    if (state.sensors.isRaining) {
      addLog('auto', 'Cảm biến phát hiện TRỜI MƯA — kích hoạt bảo vệ chống ngập.');
      showToast('Đã bật mô phỏng Trời mưa!');
    } else {
      addLog('auto', 'Cảm biến báo TẠNH MƯA.');
      showToast('Đã tắt mô phỏng Trời mưa.');
    }
    saveState();
    renderAll();
  });

  document.getElementById('simDryBtn').addEventListener('click', () => {
    state.zones[0].soilMoisture = 22;
    state.sensors.isRaining = false;
    addLog('auto', 'Giả lập đất khô 22% tại Bãi cỏ sân trước.');
    showToast('Độ ẩm Van 1 đã giảm xuống 22%!');
    saveState();
    renderAll();
  });

  document.getElementById('simTankLowBtn').addEventListener('click', () => {
    state.sensors.tankLevel = state.sensors.tankLevel < 20 ? 84 : 12;
    addLog('auto', `Mực nước bồn thay đổi thành ${state.sensors.tankLevel}%.`);
    showToast(`Mực nước bồn: ${state.sensors.tankLevel}%`);
    saveState();
    renderAll();
  });

  document.getElementById('mqttForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.mqttConfig = {
      brokerUrl: document.getElementById('mqttBrokerUrl').value.trim(),
      topicPrefix: document.getElementById('mqttTopicPrefix').value.trim() || 'ecogrow/esp32',
      clientId: document.getElementById('mqttClientId').value.trim(),
      username: document.getElementById('mqttUsername').value.trim(),
      password: document.getElementById('mqttPassword').value,
    };
    saveState();
    renderMqttView();
    connectMqtt();
  });

  document.getElementById('mqttDisconnectBtn').addEventListener('click', disconnectMqtt);
}

// ---------------- Init ----------------
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(state.theme);
  initEvents();
  renderAll();
  fetchWeather();
  setInterval(runTick, 1000);
});
