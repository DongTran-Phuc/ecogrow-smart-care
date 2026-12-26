/* =========================================================
   EcoGrow ESP32 — Smart Irrigation Controller App
   ========================================================= */

const STORAGE_KEY = 'ecogrow_esp32_state_v2';
const MIN_MOISTURE_GAP_PCT = 10;
const DEFAULT_SOIL_DRY_RAW = 3200;
const DEFAULT_SOIL_WET_RAW = 1200;
const MIN_SOIL_CAL_SPAN = 300;

const PLANT_GROUPS = [
  { id: 'grass', label: 'Thảm cỏ sân vườn', enLabel: 'Lawn & Turf Grass' },
  { id: 'veg', label: 'Rau sạch & Gia vị', enLabel: 'Vegetables & Herbs' },
  { id: 'flower', label: 'Hoa & Cây cảnh sân vườn', enLabel: 'Flowers & Ornamental Trees' },
  { id: 'indoor', label: 'Cây nội thất & Mọng nước', enLabel: 'Indoor & Succulents' },
  { id: 'fruit', label: 'Cây ăn quả', enLabel: 'Fruit Trees' },
];

const PLANT_PRESET_EN = {
  zoysia_grass: { name: 'Zoysia Lawn Grass', categoryLabel: 'Lawn Turf', careTip: 'Sun-loving; keep top layer moderately moist and water early morning to prevent root fungus.' },
  carpet_grass: { name: 'Carpet / Broadleaf Grass', categoryLabel: 'Lawn Turf', careTip: 'Broad blades, handles light shade, prefers steadier soil moisture than Zoysia.' },
  bermuda_grass: { name: 'Bermuda Turf Grass', categoryLabel: 'Lawn Turf', careTip: 'Deep-rooted turf with high drought and foot-traffic tolerance.' },
  peanut_grass: { name: 'Pinto Peanut Groundcover', categoryLabel: 'Lawn Turf', careTip: 'Nitrogen-fixing flowering cover; prefers well-drained moist soil.' },
  leafy_veg: { name: 'Leafy Greens (Bok Choy, Lettuce, Spinach)', categoryLabel: 'Leafy Greens', careTip: 'Shallow roots and high transpiration; needs 2 light waterings morning & late afternoon.' },
  fruiting_veg: { name: 'Fruiting Vegetables (Tomato, Cucumber, Chili, Strawberry)', categoryLabel: 'Fruiting Veg', careTip: 'Requires steady moisture for fruit set; avoid over-soaking to prevent cracking.' },
  herbs_spice: { name: 'Culinary Herbs (Basil, Scallion, Coriander, Mint)', categoryLabel: 'Herbs & Spices', careTip: 'Prefers loose, cool moist soil; shield from harsh midday sun.' },
  rose: { name: 'Garden Roses', categoryLabel: 'Garden Flowers', careTip: 'Needs moderate moisture with fast drainage; water at root base in the morning.' },
  bougainvillea: { name: 'Bougainvillea', categoryLabel: 'Sun-Hardy Flowers', careTip: 'Loves full sun and slightly dry intervals to stimulate vibrant blooms.' },
  orchid: { name: 'Orchids (Epiphytic & Terrestrial)', categoryLabel: 'Orchids', careTip: 'Airy bark substrate requires short mist cycles morning and cool afternoon.' },
  bonsai: { name: 'Bonsai & Ornamental Trees', categoryLabel: 'Bonsai & Ornamentals', careTip: 'Shallow pots hold limited moisture; maintain steady target humidity per pot.' },
  bedding_flower: { name: 'Bedding Flowers (Chrysanthemum, Petunia, Hibiscus)', categoryLabel: 'Bedding & Shrubs', careTip: 'Even moisture extends bloom life; keep foliage dry overnight.' },
  succulent: { name: 'Succulents, Cacti & Aloe', categoryLabel: 'Succulents', careTip: 'Stores water in fleshy leaves; water only when substrate dries out completely.' },
  drought_indoor: { name: 'ZZ Plant & Snake Plant', categoryLabel: 'Drought-Tolerant Indoor', careTip: 'Rhizomes store water well; highly sensitive to soggy soil.' },
  humid_indoor: { name: 'Pothos, Monstera, Ferns & Peace Lily', categoryLabel: 'Tropical Foliage', careTip: 'Tropical foliage loves cool consistent moisture and airy potting mix.' },
  fruit_tree: { name: 'Fruit Trees (Citrus, Guava, Fig)', categoryLabel: 'Fruit Trees', careTip: 'Deep periodic soaking encourages taproot depth and healthy fruiting.' },
};

const ARCHETYPE_EN = {
  hydro_high: { label: 'High Moisture / Leafy Greens (55%–82%)', categoryLabel: 'High Moisture / Leafy Greens', careTip: 'High-transpiration plants; keep soil evenly moist morning and afternoon.' },
  moist_fruiting: { label: 'Moderate Moisture / Fruiting & Tropical (50%–76%)', categoryLabel: 'Moderate Moisture / Tropical', careTip: 'Daily steady hydration supports foliage and fruiting without waterlogging.' },
  balanced_garden: { label: 'Balanced Garden / Turf & Fruit Trees (42%–72%)', categoryLabel: 'Balanced Garden', careTip: 'Balanced threshold; soak deeply every other day in early morning.' },
  semi_dry_bloom: { label: 'Well-Drained / Sun-Hardy Flowers (32%–62%)', categoryLabel: 'Well-Drained / Light Dry', careTip: 'Let topsoil slightly dry between cycles to encourage blooming and healthy roots.' },
  succulent_arid: { label: 'Succulent / Drought-Tolerant (18%–48%)', categoryLabel: 'Succulent / Arid', careTip: 'Apply minimal water only after deep soil dries to protect against rot.' },
};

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

function resolveCityKey(cityKey) {
  const raw = String(cityKey || '').trim().toLowerCase();
  const mapped = CITY_ALIASES[raw] || raw;
  return CITIES[mapped] ? mapped : 'hanoi';
}

function getCityName(cityKey) {
  const c = CITIES[resolveCityKey(cityKey)] || CITIES.hanoi;
  return getLang() === 'en' && c.enName ? c.enName : c.name;
}

function getSortedCityEntries(lang = getLang()) {
  const isEn = lang === 'en';
  const sortKey = (entry) => (isEn ? entry[1].enName : entry[1].name.replace(/^TP\.\s*/i, ''));
  return Object.entries(CITIES).sort((a, b) => sortKey(a).localeCompare(sortKey(b), isEn ? 'en' : 'vi'));
}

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
}

function getZoneDisplayName(zone) {
  if (!zone) return '';
  if (getLang() === 'en' && ZONE_NAME_EN[zone.name]) return ZONE_NAME_EN[zone.name];
  return zone.name;
}

function getZonePlantDisplayName(zone) {
  if (!zone) return '';
  if (getLang() === 'en' && PLANT_NAME_EN[zone.plantType]) return PLANT_NAME_EN[zone.plantType];
  return zone.plantType;
}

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

const LANG_OPTIONS = [
  { id: 'vi', code: 'VI', name: 'Tiếng Việt' },
  { id: 'en', code: 'EN', name: 'English' },
];

const HTML_I18N_KEYS = new Set(['pwa.androidHint', 'pwa.iosHint', 'pwaModal.step1', 'pwaModal.step2']);

function getLang() {
  return state && state.lang === 'en' ? 'en' : 'vi';
}

function t(key) {
  const lang = getLang();
  return (I18N[lang] && I18N[lang][key]) || I18N.vi[key] || key;
}

const ESP32_RELAY_GPIOS = [26, 27, 14, 25, 13, 18, 19, 21, 22, 23];
const ESP32_SENSOR_ADC1_GPIOS = [34, 35, 32, 33, 36, 39];
const MAX_DYNAMIC_ZONES = 6;

function formatZonePinLabel(relayGpio, hasSensor, sensorGpio) {
  const isEn = getLang() === 'en';
  const rText = `GPIO ${relayGpio}`;
  if (!hasSensor || sensorGpio == null) {
    return isEn ? `${rText} • No sensor` : `${rText} • Không cảm biến`;
  }
  return isEn ? `${rText} • Sensor GPIO ${sensorGpio}` : `${rText} • Cảm biến GPIO ${sensorGpio}`;
}

function buildGpioOptionsHtml(pins, selectedPin, usedPins) {
  const isEn = getLang() === 'en';
  const usedSet = new Set(usedPins.filter((p) => p != null).map(Number));
  return pins
    .map((pin) => {
      const inUse = usedSet.has(pin) && pin !== Number(selectedPin);
      const suffix = inUse ? (isEn ? ' (in use)' : ' (đang dùng)') : '';
      return `<option value="${pin}" ${pin === Number(selectedPin) ? 'selected' : ''}>GPIO ${pin}${suffix}</option>`;
    })
    .join('');
}

const DEFAULT_STATE = {
  theme: 'light',
  lang: 'vi',
  sidebarCollapsed: false,
  mode: 'auto', // 'auto' | 'schedule' | 'manual'
  simMode: false,
  loggedIn: false,
  emergencyStopUntil: 0,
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
      relayGpio: 26,
      hasSensor: true,
      sensorGpio: 34,
      soilMoisture: 48,
      minMoisture: 40,
      maxMoisture: 72,
      isOpen: false,
      smartMode: true,
      defaultTime: '06:00',
      selectedDuration: 10,
      remainingSec: 0,
      flowLpm: 6.5,
      phase: 'IDLE',
      phaseRemainingSec: 0,
      faultCode: 'NONE',
      faultCount: 0,
      moistureBefore: 48,
      infiltrationFromPrime: false,
      remainingTwoThirdsSec: 0,
      rainDetected: false,
      simNoWaterFault: false,
      soilRaw: null,
      soilDryRaw: DEFAULT_SOIL_DRY_RAW,
      soilWetRaw: DEFAULT_SOIL_WET_RAW,
    },
    {
      id: 2,
      name: 'Vườn rau sạch',
      plantType: 'Rau ăn quả (Cà chua, Dưa leo, Ớt, Dâu tây)',
      plantPresetId: 'fruiting_veg',
      plantCategory: 'Rau ăn quả',
      plantCareTip: 'Cần ẩm ổn định để đậu quả, tránh tưới quá đẫm gây nứt quả hoặc thối rễ.',
      gpioPin: 'GPIO 27 (Relay 2)',
      relayGpio: 27,
      hasSensor: true,
      sensorGpio: 35,
      soilMoisture: 55,
      minMoisture: 50,
      maxMoisture: 76,
      isOpen: false,
      smartMode: true,
      defaultTime: '06:15',
      selectedDuration: 10,
      remainingSec: 0,
      flowLpm: 5.2,
      phase: 'IDLE',
      phaseRemainingSec: 0,
      faultCode: 'NONE',
      faultCount: 0,
      moistureBefore: 55,
      infiltrationFromPrime: false,
      remainingTwoThirdsSec: 0,
      rainDetected: false,
      simNoWaterFault: false,
      soilRaw: null,
      soilDryRaw: DEFAULT_SOIL_DRY_RAW,
      soilWetRaw: DEFAULT_SOIL_WET_RAW,
    },
    {
      id: 3,
      name: 'Cây cảnh & Giàn hoa',
      plantType: 'Cây Bonsai (Sanh, Si, Tùng La Hán, Lộc vừng)',
      plantPresetId: 'bonsai',
      plantCategory: 'Cây cảnh & Bonsai',
      plantCareTip: 'Chậu cạn ít đất, cần duy trì ẩm ổn định theo từng chậu.',
      gpioPin: 'GPIO 14 (Relay 3)',
      relayGpio: 14,
      hasSensor: true,
      sensorGpio: 32,
      soilMoisture: 60,
      minMoisture: 42,
      maxMoisture: 70,
      isOpen: false,
      smartMode: true,
      defaultTime: '06:30',
      selectedDuration: 7,
      remainingSec: 0,
      flowLpm: 3.8,
      phase: 'IDLE',
      phaseRemainingSec: 0,
      faultCode: 'NONE',
      faultCount: 0,
      moistureBefore: 60,
      infiltrationFromPrime: false,
      remainingTwoThirdsSec: 0,
      rainDetected: false,
      simNoWaterFault: false,
      soilRaw: null,
      soilDryRaw: DEFAULT_SOIL_DRY_RAW,
      soilWetRaw: DEFAULT_SOIL_WET_RAW,
    },
  ],
  schedules: [],
  v2Config: {
    infiltrationDelayMin: 12,
    minMoistureDelta: 4,
    waitRainMin: 60,
    faultRetryMin: 30,
    maxValveOnMin: 30,
    emergencyDryPct: 25,
    sequentialQueue: true,
  },
  alerts: [],
  rules: {
    skipRain: true,
    rainThreshold: 70,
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
    forecast: [],
  },
  mqttConfig: {
    brokerUrl: 'wss://m8f5efb6.ala.asia-southeast1.emqxsl.com:8084/mqtt',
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
const ESP_INITIAL_PROBE_MS = 8000;
const ESP_HEARTBEAT_TIMEOUT_MS = 15000;
const VALVE_CMD_ACK_TIMEOUT_MS = 6000;
let mqttConnectedAtMs = 0;
let lastEspHeartbeatMs = 0;
let espLwtOffline = false;
let espOfflineAlerted = false;
let espOfflineReason = 'PROBE_TIMEOUT';
let offlineBannerCollapsed = false;
const pendingValveCmds = new Map();
const WEB_SESSION_ID = 'web_' + Math.random().toString(16).slice(2, 10);
let charts = {};
const HISTORY_REAL_STORAGE_KEY = 'ecogrow_history_real_v1';
const HISTORY_RETENTION_DAYS = 31;
const HISTORY_MAX_RANGE_DAYS = 7;
const HOURS_24_LABELS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}h`);
const CAL_WEEKDAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const CAL_WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function formatDateKey(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 2020 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d, 12, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dt;
}

function addDaysKey(ymd, delta) {
  const dt = parseDateKey(ymd) || new Date();
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

function diffDaysKey(a, b) {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  if (!da || !db) return 0;
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

function clampRangeMax7(anchorYmd, pickedYmd, todayYmd = formatDateKey()) {
  let start = anchorYmd <= pickedYmd ? anchorYmd : pickedYmd;
  let end = anchorYmd <= pickedYmd ? pickedYmd : anchorYmd;
  let clamped = false;
  if (end > todayYmd) end = todayYmd;
  if (start > end) start = end;
  const span = diffDaysKey(start, end);
  if (span > HISTORY_MAX_RANGE_DAYS - 1) {
    clamped = true;
    if (pickedYmd >= anchorYmd) {
      end = addDaysKey(anchorYmd, HISTORY_MAX_RANGE_DAYS - 1);
      if (end > todayYmd) {
        end = todayYmd;
        start = addDaysKey(end, -(HISTORY_MAX_RANGE_DAYS - 1));
      } else {
        start = anchorYmd;
      }
    } else {
      start = addDaysKey(anchorYmd, -(HISTORY_MAX_RANGE_DAYS - 1));
      end = anchorYmd;
    }
  }
  return { startDate: start, endDate: end, clamped };
}

function formatShortDateLabel(ymd) {
  const dt = parseDateKey(ymd);
  if (!dt) return ymd;
  const dayNames = getLang() === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return getLang() === 'en' ? `${dayNames[dt.getDay()]} ${mm}/${dd}` : `${dayNames[dt.getDay()]} ${dd}/${mm}`;
}

function formatDmyDate(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
  if (!m) return String(ymd || '');
  return getLang() === 'en' ? `${m[2]}/${m[3]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
}

function formatWaterDuration(totalSec) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const minsDec = Math.round((sec / 60) * 10) / 10;
  const wholeMin = Math.floor(sec / 60);
  const remSec = sec % 60;
  return getLang() === 'en'
    ? `${minsDec} min (${wholeMin}m ${remSec}s)`
    : `${minsDec} phút (${wholeMin}p ${remSec}s)`;
}

function createEmptyDayRecord(ymd) {
  return {
    date: ymd,
    waterSec: 0,
    waterByZone: {},
    hourlyMoisture: {},
    hasWaterRecord: false,
    hasMoistureRecord: false,
  };
}

function pruneHistoryMap(mapObj, todayYmd = formatDateKey()) {
  if (!mapObj || typeof mapObj !== 'object') return;
  Object.keys(mapObj).forEach((k) => {
    const age = diffDaysKey(k, todayYmd);
    if (!parseDateKey(k) || age < 0 || age >= HISTORY_RETENTION_DAYS) {
      delete mapObj[k];
    }
  });
}

function loadRealHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_REAL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    pruneHistoryMap(parsed);
    return parsed;
  } catch {
    return {};
  }
}

function saveRealHistory() {
  try {
    pruneHistoryMap(realHistoryByDate);
    localStorage.setItem(HISTORY_REAL_STORAGE_KEY, JSON.stringify(realHistoryByDate));
  } catch {
    // ignore storage quota errors
  }
}

function seedSimHistoryIfNeeded() {
  const todayYmd = formatDateKey();
  const nowHour = new Date().getHours();
  if (simHistorySeedDate === todayYmd && Object.keys(simHistoryByDate).length > 0) return;
  simHistorySeedDate = todayYmd;
  simHistoryByDate = {};
  const gapOffsets = new Set([4, 11, 19]);
  const baseCurves = [
    [46, 45, 44, 43, 42, 42, 64, 61, 58, 55, 51, 47, 44, 42, 40, 41, 43, 56, 54, 52, 50, 49, 48, 47],
    [55, 54, 53, 52, 51, 51, 71, 69, 66, 63, 59, 55, 52, 50, 49, 50, 52, 65, 62, 60, 58, 57, 56, 55],
    [60, 59, 59, 58, 57, 57, 68, 66, 64, 62, 60, 58, 57, 56, 55, 56, 57, 64, 63, 62, 61, 60, 60, 59],
  ];
  for (let offset = HISTORY_RETENTION_DAYS - 2; offset >= 0; offset -= 1) {
    const ymd = addDaysKey(todayYmd, -offset);
    if (gapOffsets.has(offset)) continue;
    const rec = createEmptyDayRecord(ymd);
    const seed = (offset * 17 + Number(ymd.slice(8, 10))) % 7;
    const isRainyDay = seed === 2;
    const totalSec = isRainyDay ? 0 : (offset === 0 ? 480 : 600 + seed * 150);
    rec.waterSec = totalSec;
    rec.hasWaterRecord = true;
    rec.hasMoistureRecord = true;
    const zoneList = state.zones.length > 0 ? state.zones : DEFAULT_STATE.zones;
    zoneList.forEach((z, idx) => {
      rec.waterByZone[z.id] = Math.round(totalSec / Math.max(1, zoneList.length));
      const base = baseCurves[idx % baseCurves.length];
      const maxH = offset === 0 ? nowHour : 23;
      const arr = new Array(24).fill(null);
      for (let h = 0; h <= maxH; h += 1) {
        const wave = ((seed + idx * 3 + h) % 5) - 2;
        const rainBoost = isRainyDay && h >= 10 ? 8 : 0;
        arr[h] = Math.max(15, Math.min(92, Math.round(base[h] + wave + rainBoost)));
      }
      rec.hourlyMoisture[z.id] = arr;
    });
    simHistoryByDate[ymd] = rec;
  }
}

let realHistoryByDate = loadRealHistory();
let simHistoryByDate = {};
let simHistorySeedDate = '';
let liveWaterInflightSec = 0;
let lastWaterTickMs = Date.now();
let lastChartRefreshMs = 0;
const _initToday = formatDateKey();
const _initNowDate = new Date();
let historyViewState = {
  startDate: addDaysKey(_initToday, -(HISTORY_MAX_RANGE_DAYS - 1)),
  endDate: _initToday,
  selectedDay: _initToday,
  calYear: _initNowDate.getFullYear(),
  calMonth: _initNowDate.getMonth(),
  pendingStart: null,
  popoverOpen: false,
};

function getActiveHistoryMap() {
  if (state.simMode) {
    seedSimHistoryIfNeeded();
    return simHistoryByDate;
  }
  return realHistoryByDate;
}

function hasDayMoistureData(rec) {
  if (!rec || !rec.hourlyMoisture || typeof rec.hourlyMoisture !== 'object') return false;
  return Object.values(rec.hourlyMoisture).some(
    (arr) => Array.isArray(arr) && arr.some((v) => typeof v === 'number' && !Number.isNaN(v))
  );
}

function hasDayAnyData(ymd, mapObj = getActiveHistoryMap()) {
  const rec = mapObj[ymd];
  if (!rec) return false;
  return Boolean(rec.hasWaterRecord || rec.hasMoistureRecord || rec.waterSec > 0 || hasDayMoistureData(rec));
}

function getSelectedDateKeys() {
  const keys = [];
  let cur = historyViewState.startDate;
  const end = historyViewState.endDate;
  for (let i = 0; i < HISTORY_MAX_RANGE_DAYS; i += 1) {
    if (cur > end) break;
    keys.push(cur);
    cur = addDaysKey(cur, 1);
  }
  return keys;
}

function getZoneMoistureDayArray(rec, zoneId) {
  const empty = new Array(24).fill(null);
  if (!rec || !rec.hourlyMoisture || !Array.isArray(rec.hourlyMoisture[zoneId])) return empty;
  return Array.from({ length: 24 }, (_, h) => {
    const v = rec.hourlyMoisture[zoneId][h];
    return typeof v === 'number' && !Number.isNaN(v) ? v : null;
  });
}

function getRolling24hSeries() {
  const mapObj = getActiveHistoryMap();
  const now = new Date();
  const todayYmd = formatDateKey(now);
  const yestYmd = addDaysKey(todayYmd, -1);
  const curH = now.getHours();
  const labels = [];
  const slots = [];
  for (let offset = 23; offset >= 0; offset -= 1) {
    const totalH = curH - offset;
    if (totalH < 0) {
      const h = 24 + totalH;
      labels.push(`${String(h).padStart(2, '0')}h`);
      slots.push({ ymd: yestYmd, h });
    } else {
      labels.push(`${String(totalH).padStart(2, '0')}h`);
      slots.push({ ymd: todayYmd, h: totalH });
    }
  }
  const byZoneId = {};
  state.zones.forEach((z) => {
    byZoneId[z.id] = slots.map(({ ymd, h }) => {
      const rec = mapObj[ymd];
      if (!rec || !rec.hourlyMoisture || !Array.isArray(rec.hourlyMoisture[z.id])) return null;
      const v = rec.hourlyMoisture[z.id][h];
      return typeof v === 'number' && !Number.isNaN(v) ? v : null;
    });
  });
  return { labels, byZoneId };
}

function recordRealHourlyMoisture() {
  const now = new Date();
  const ymd = formatDateKey(now);
  const h = now.getHours();
  if (!realHistoryByDate[ymd]) {
    realHistoryByDate[ymd] = createEmptyDayRecord(ymd);
  }
  const rec = realHistoryByDate[ymd];
  let updated = false;
  state.zones.forEach((z) => {
    if (z.hasSensor === false || typeof z.soilMoisture !== 'number' || Number.isNaN(z.soilMoisture)) return;
    if (!Array.isArray(rec.hourlyMoisture[z.id])) {
      rec.hourlyMoisture[z.id] = new Array(24).fill(null);
    }
    rec.hourlyMoisture[z.id][h] = Math.round(z.soilMoisture);
    rec.hasMoistureRecord = true;
    updated = true;
  });
  if (updated) saveRealHistory();
}

function recordSimWateringSec(zoneId, dtSec) {
  if (!state.simMode || !(dtSec > 0)) return;
  seedSimHistoryIfNeeded();
  const ymd = formatDateKey();
  if (!simHistoryByDate[ymd]) simHistoryByDate[ymd] = createEmptyDayRecord(ymd);
  const rec = simHistoryByDate[ymd];
  rec.waterSec = (rec.waterSec || 0) + dtSec;
  rec.waterByZone[zoneId] = (rec.waterByZone[zoneId] || 0) + dtSec;
  rec.hasWaterRecord = true;
}

function recordSimHourlyMoisture() {
  if (!state.simMode) return;
  seedSimHistoryIfNeeded();
  const now = new Date();
  const ymd = formatDateKey(now);
  const h = now.getHours();
  if (!simHistoryByDate[ymd]) simHistoryByDate[ymd] = createEmptyDayRecord(ymd);
  const rec = simHistoryByDate[ymd];
  state.zones.forEach((z) => {
    if (z.hasSensor === false || typeof z.soilMoisture !== 'number' || Number.isNaN(z.soilMoisture)) return;
    if (!Array.isArray(rec.hourlyMoisture[z.id])) {
      rec.hourlyMoisture[z.id] = new Array(24).fill(null);
    }
    rec.hourlyMoisture[z.id][h] = Math.round(z.soilMoisture);
    rec.hasMoistureRecord = true;
  });
}
let lastScheduleTriggerKey = '';
let activeValveModalId = null;
let activeValveModalTab = 'care';
let editingScheduleId = null;
let scheduleSortBy = 'time';
let deferredInstallPrompt = null;
let confirmModalState = null;
let slideConfirmCtrl = null;
let undoCtrl = null;
let themeTransitionToken = 0;
let isThemeTransitioning = false;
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
    if (!raw) {
      const fresh = structuredClone(DEFAULT_STATE);
      fresh.zones = [];
      fresh.schedules = [];
      fresh.alerts = [];
      fresh.esp.online = false;
      fresh.esp.rssi = null;
      fresh.esp.uptimeSec = 0;
      fresh.sensors.flowRate = 0;
      fresh.sensors.dailyLiters = 0;
      return fresh;
    }
    const parsed = JSON.parse(raw);
    const hasSavedZones = Array.isArray(parsed.zones);
    const sourceZones = hasSavedZones ? parsed.zones : DEFAULT_STATE.zones;
    const mergedZones = sourceZones.map((savedZone, idx) => {
      const defZone = DEFAULT_STATE.zones.find((d) => d.id === savedZone.id) || DEFAULT_STATE.zones[idx] || DEFAULT_STATE.zones[0];
      const hasSensor = typeof savedZone.hasSensor === 'boolean' ? savedZone.hasSensor : true;
      const relayGpio = Number(savedZone.relayGpio || defZone.relayGpio || ESP32_RELAY_GPIOS[idx % ESP32_RELAY_GPIOS.length]);
      const sensorGpio = hasSensor
        ? Number(savedZone.sensorGpio || defZone.sensorGpio || ESP32_SENSOR_ADC1_GPIOS[idx % ESP32_SENSOR_ADC1_GPIOS.length])
        : null;
      return {
        ...structuredClone(defZone),
        ...savedZone,
        relayGpio,
        hasSensor,
        sensorGpio,
        gpioPin: savedZone.gpioPin || `GPIO ${relayGpio}`,
        smartMode: hasSensor ? (typeof savedZone.smartMode === 'boolean' ? savedZone.smartMode : true) : false,
      };
    });
    const zoneIdSet = new Set(mergedZones.map((z) => z.id));
    const loaded = {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      simMode: typeof parsed.simMode === 'boolean' ? parsed.simMode : false,
      loggedIn: Boolean(parsed.loggedIn),
      emergencyStopUntil: Number(parsed.emergencyStopUntil) || 0,
      zones: mergedZones,
      schedules: Array.isArray(parsed.schedules) ? parsed.schedules.filter((s) => zoneIdSet.has(s.zoneId)) : [],
      esp: { ...DEFAULT_STATE.esp, ...(parsed.esp || {}) },
      sensors: { ...DEFAULT_STATE.sensors, ...(parsed.sensors || {}) },
      rules: { ...DEFAULT_STATE.rules, ...(parsed.rules || {}) },
      v2Config: { ...DEFAULT_STATE.v2Config, ...(parsed.v2Config || {}) },
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
      weather: { ...DEFAULT_STATE.weather, ...(parsed.weather || {}) },
      mqttConfig: { ...DEFAULT_STATE.mqttConfig, ...(parsed.mqttConfig || {}) },
    };
    loaded.city = resolveCityKey(loaded.city);
    if (!parsed.rainThresholdMigrated70 && loaded.rules.rainThreshold === 60) {
      loaded.rules.rainThreshold = 70;
      loaded.rainThresholdMigrated70 = true;
    }
    if (!loaded.mqttConfig.brokerUrl || loaded.mqttConfig.brokerUrl.includes('hivemq.com')) {
      loaded.mqttConfig.brokerUrl = DEFAULT_STATE.mqttConfig.brokerUrl;
    }
    if (!loaded.simMode) {
      loaded.esp.online = false;
      loaded.esp.rssi = null;
      loaded.esp.uptimeSec = 0;
      loaded.sensors.flowRate = 0;
      loaded.sensors.dailyLiters = 0;
      loaded.alerts = [];
      loaded.schedules = loaded.schedules.filter((s) => !s.fromSim);
      if (!loaded.loggedIn) {
        loaded.zones = [];
        loaded.schedules = [];
      }
      loaded.zones.forEach((z) => {
        z.soilMoisture = null;
        z.soilRaw = null;
        z.isOpen = false;
        z.remainingSec = 0;
        z.phase = 'IDLE';
        z.phaseRemainingSec = 0;
        z.faultCode = 'NONE';
        z.faultCount = 0;
        z.rainDetected = false;
        z.simNoWaterFault = false;
      });
    } else if (!parsed.simSchedulesSeeded && loaded.zones.length > 0 && loaded.schedules.length === 0) {
      loaded.zones.forEach((z) => {
        loaded.schedules.push(...buildDefaultSchedulesForZone(z, true));
      });
      loaded.simSchedulesSeeded = true;
    }
    loaded.zones.forEach((z) => {
      const gapFixed = enforceMinGap(z.minMoisture, z.maxMoisture);
      z.minMoisture = gapFixed.minMoisture;
      z.maxMoisture = gapFixed.maxMoisture;
      const dry = Number(z.soilDryRaw);
      const wet = Number(z.soilWetRaw);
      const validCal =
        Number.isFinite(dry) &&
        Number.isFinite(wet) &&
        dry >= 100 &&
        dry <= 4000 &&
        wet >= 100 &&
        wet <= 4000 &&
        dry >= wet + MIN_SOIL_CAL_SPAN;
      z.soilDryRaw = validCal ? Math.round(dry) : DEFAULT_SOIL_DRY_RAW;
      z.soilWetRaw = validCal ? Math.round(wet) : DEFAULT_SOIL_WET_RAW;
      if (z.soilRaw === undefined) z.soilRaw = null;
    });
    return loaded;
  } catch {
    const fallback = structuredClone(DEFAULT_STATE);
    fallback.zones = [];
    fallback.schedules = [];
    fallback.alerts = [];
    fallback.esp.online = false;
    fallback.esp.rssi = null;
    fallback.esp.uptimeSec = 0;
    return fallback;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function enforceMinGap(rawMin, rawMax) {
  let minM = Math.round(Number(rawMin));
  let maxM = Math.round(Number(rawMax));
  if (Number.isNaN(minM)) minM = 40;
  if (Number.isNaN(maxM)) maxM = 70;
  minM = Math.max(15, Math.min(65, minM));
  maxM = Math.max(45, Math.min(90, maxM));
  if (maxM - minM < MIN_MOISTURE_GAP_PCT) {
    maxM = Math.min(90, minM + MIN_MOISTURE_GAP_PCT);
    if (maxM - minM < MIN_MOISTURE_GAP_PCT) {
      minM = Math.max(15, maxM - MIN_MOISTURE_GAP_PCT);
    }
  }
  return { minMoisture: minM, maxMoisture: maxM };
}

function simRawFromZone(zone) {
  const dry = Number(zone?.soilDryRaw) || DEFAULT_SOIL_DRY_RAW;
  const wet = Number(zone?.soilWetRaw) || DEFAULT_SOIL_WET_RAW;
  const pct = typeof zone?.soilMoisture === 'number' ? Math.max(0, Math.min(100, zone.soilMoisture)) : 50;
  return Math.round(dry - ((dry - wet) * pct) / 100);
}

function daysArrayToMask(days) {
  if (!Array.isArray(days) || days.length === 0) return 0x7f;
  const bitMap = { CN: 0, T2: 1, T3: 2, T4: 3, T5: 4, T6: 5, T7: 6 };
  let mask = 0;
  days.forEach((d) => {
    const bit = bitMap[d];
    if (bit !== undefined) mask |= 1 << bit;
  });
  return mask || 0x7f;
}

function publishSchedulesToEsp() {
  const sourceList = state.simMode
    ? state.schedules
    : state.schedules.filter((s) => !s.fromSim);
  const payload = sourceList.slice(0, 12).map((s) => {
    const parts = String(s.time || '06:00').split(':');
    const parsedH = Number.parseInt(parts[0], 10);
    const parsedM = Number.parseInt(parts[1], 10);
    const hour = Number.isFinite(parsedH) && parsedH >= 0 && parsedH < 24 ? parsedH : 6;
    const minute = Number.isFinite(parsedM) && parsedM >= 0 && parsedM < 60 ? parsedM : 0;
    const rawDur = Math.round(Number(s.duration) || 10);
    return {
      zone: Number(s.zoneId || 1),
      hour,
      minute,
      daysMask: daysArrayToMask(s.days),
      durationMin: Math.max(1, Math.min(120, rawDur)),
      enabled: s.enabled !== false,
    };
  });
  publishMqtt('schedule/set', payload);
}

// ---------------- Helpers ----------------
function nowTimeStr() {
  return new Date().toLocaleTimeString('vi-VN', { hour12: false });
}

function formatCountdown(sec) {
  const total = Math.max(0, Math.ceil(Number(sec) || 0));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function addLog(type, text, textEn = '') {
  state.logs.unshift({ time: nowTimeStr(), type, text, textEn: textEn || undefined });
  if (state.logs.length > 80) state.logs.pop();
  saveState();
  renderLogs();
}

function inferToastTone(text, explicitType) {
  if (explicitType === 'success' || explicitType === 'warn' || explicitType === 'error' || explicitType === 'info') {
    return explicitType;
  }
  const lower = String(text || '').toLowerCase();
  const errorKeys = [
    'lỗi', 'khóa', 'tắc van', 'đứt dây', 'không tải', 'từ chối', 'không hợp lệ', 'dừng khẩn cấp',
    'error', 'fault', 'locked', 'invalid', 'rejected', 'emergency stop',
  ];
  if (errorKeys.some((k) => lower.includes(k))) return 'error';
  const warnKeys = [
    'chưa có', 'không thể', 'chặn', 'ngoại tuyến', 'tối đa', 'cần ', 'vui lòng', 'hãy ', 'chênh', 'nhỏ hơn', 'tối thiểu', 'cảnh báo',
    'blocked', 'offline', 'maximum', 'please', 'gap', 'at least', 'clamped', 'warning',
  ];
  if (warnKeys.some((k) => lower.includes(k))) return 'warn';
  const successKeys = [
    'đã ', 'thành công', 'hoàn tất', 'lưu', 'áp dụng', 'đồng bộ',
    'saved', 'added', 'applied', 'switched', 'synced', 'cleared', 'restored', 'entered', 'fast-forwarded', 'calibrated', 'resumed', 'installed',
  ];
  if (successKeys.some((k) => lower.includes(k))) return 'success';
  return 'info';
}

function showToast(msg, opts = {}) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const text = String(msg ?? '').trim();
  if (!text) return;

  const isMobile = window.innerWidth <= 860;
  const maxVisible = isMobile ? 1 : 2;
  const tone = inferToastTone(text, opts.type);
  const duration =
    opts.duration ||
    (isMobile
      ? (text.length > 65 || tone === 'error' ? 3100 : 2300)
      : (text.length > 65 || tone === 'error' ? 3800 : 2800));

  const activeToasts = Array.from(container.children).filter((child) => !child.classList.contains('is-leaving'));
  const existing = activeToasts.find((child) => child.dataset.toastKey === text);
  if (existing) {
    existing._repeatCount = (existing._repeatCount || 1) + 1;
    const countEl = existing.querySelector('.toast-count');
    if (countEl) {
      countEl.textContent = `×${existing._repeatCount}`;
      countEl.hidden = false;
    }
    if (typeof existing._resetTimer === 'function') existing._resetTimer(duration);
    existing.classList.remove('toast-bump');
    void existing.offsetWidth;
    existing.classList.add('toast-bump');
    return;
  }

  while (activeToasts.length >= maxVisible) {
    const oldest = activeToasts.shift();
    if (oldest && typeof oldest._dismiss === 'function') {
      oldest._dismiss(true);
    } else if (oldest) {
      oldest.remove();
    }
  }

  const el = document.createElement('div');
  el.className = `toast toast--${tone}${text.length > 52 ? ' is-multiline' : ''}`;
  el.dataset.toastKey = text;
  el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  el._repeatCount = 1;

  const dot = document.createElement('span');
  dot.className = 'toast-dot';
  dot.setAttribute('aria-hidden', 'true');

  const textEl = document.createElement('span');
  textEl.className = 'toast-text';
  textEl.textContent = text;

  const countEl = document.createElement('span');
  countEl.className = 'toast-count';
  countEl.hidden = true;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', getLang() === 'en' ? 'Dismiss notification' : 'Đóng thông báo');
  closeBtn.textContent = '×';

  el.appendChild(dot);
  el.appendChild(textEl);
  el.appendChild(countEl);
  el.appendChild(closeBtn);

  let timerId = null;
  let leaving = false;
  let touchStartY = null;

  const dismiss = (immediate = false) => {
    if (leaving) return;
    leaving = true;
    clearTimeout(timerId);
    if (immediate) {
      el.remove();
      return;
    }
    el.classList.add('is-leaving');
    setTimeout(() => {
      el.remove();
    }, 180);
  };

  const resetTimer = (ms = duration) => {
    if (leaving) return;
    clearTimeout(timerId);
    timerId = setTimeout(() => dismiss(false), ms);
  };

  el._dismiss = dismiss;
  el._resetTimer = resetTimer;

  el.addEventListener('click', () => dismiss(false));
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dismiss(false);
  });
  el.addEventListener('mouseenter', () => {
    if (!isMobile) clearTimeout(timerId);
  });
  el.addEventListener('mouseleave', () => {
    if (!isMobile) resetTimer(1300);
  });
  el.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches && e.touches.length === 1) {
        touchStartY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );
  el.addEventListener(
    'touchmove',
    (e) => {
      if (touchStartY == null || !e.touches || e.touches.length !== 1) return;
      if (e.touches[0].clientY - touchStartY < -22) {
        touchStartY = null;
        dismiss(false);
      }
    },
    { passive: true }
  );

  container.appendChild(el);
  resetTimer(duration);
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
  const isEn = getLang() === 'en';
  if (!Array.isArray(schedules) || schedules.length === 0) return isEn ? 'No schedule' : 'Chưa có lịch';
  const unit = isEn ? 'm' : 'p';
  return schedules
    .map((s) => `${s.time} (${s.duration}${unit} • ${formatDaysCompact(s.days)})`)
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
      selectedDuration: zone.selectedDuration,
      minMoisture: zone.minMoisture,
      maxMoisture: zone.maxMoisture,
      name: zone.name,
      relayGpio: Number(zone.relayGpio || ESP32_RELAY_GPIOS[0]),
      hasSensor: zone.hasSensor !== false,
      sensorGpio: zone.sensorGpio != null ? Number(zone.sensorGpio) : ESP32_SENSOR_ADC1_GPIOS[0],
      plantDirty: false,
    };
  }
  return plantUiDrafts[zone.id];
}

function localizePlantObj(obj) {
  if (!obj || getLang() !== 'en') return obj;
  const pEn = obj.id && PLANT_PRESET_EN[obj.id];
  if (pEn) return { ...obj, name: pEn.name, categoryLabel: pEn.categoryLabel, careTip: pEn.careTip };
  const aEn = (obj.archetype || obj.key) && ARCHETYPE_EN[obj.archetype || obj.key];
  if (aEn) return { ...obj, categoryLabel: aEn.categoryLabel, careTip: aEn.careTip };
  return obj;
}

function buildPlantSelectOptionsHtml(selectedValue) {
  const isEn = getLang() === 'en';
  const groupsHtml = PLANT_GROUPS.map((grp) => {
    const opts = PLANT_PRESETS.filter((p) => p.group === grp.id)
      .map((p) => {
        const lp = localizePlantObj(p);
        return `<option value="${p.id}" ${selectedValue === p.id ? 'selected' : ''}>${escapeHtml(lp.name)} (${p.minMoisture}%–${p.maxMoisture}%)</option>`;
      })
      .join('');
    return `<optgroup label="${escapeHtml(isEn && grp.enLabel ? grp.enLabel : grp.label)}">${opts}</optgroup>`;
  }).join('');

  const customLbl = isEn ? 'Custom plant / grass name...' : 'Tự cài tên cây / cỏ khác...';
  return `${groupsHtml}<option value="custom" ${selectedValue === 'custom' ? 'selected' : ''}>${customLbl}</option>`;
}

function buildArchetypeOptionsHtml(selectedKey) {
  const isEn = getLang() === 'en';
  return Object.values(SOIL_ARCHETYPES)
    .map((a) => {
      const lbl = isEn && ARCHETYPE_EN[a.key] ? ARCHETYPE_EN[a.key].label : a.label;
      return `<option value="${a.key}" ${selectedKey === a.key ? 'selected' : ''}>${escapeHtml(lbl)}</option>`;
    })
    .join('');
}

function resolveDraftProfile(draft) {
  const isEn = getLang() === 'en';
  if (draft.selectedPreset !== 'custom') {
    const preset = getPresetById(draft.selectedPreset);
    if (preset) {
      const lp = localizePlantObj(preset);
      return {
        ...lp,
        displayName: lp.name,
        sourceLabel: isEn ? 'Common Preset' : 'Giống cây phổ biến',
      };
    }
  }

  const customName = (draft.customName || '').trim() || (isEn ? 'Custom Plant' : 'Cây trồng tùy chỉnh');
  if (draft.recognition && normalizeViText(draft.recognition.displayName) === normalizeViText(customName)) {
    if (draft.archetypeOverride && SOIL_ARCHETYPES[draft.archetypeKey]) {
      const arch = localizePlantObj(SOIL_ARCHETYPES[draft.archetypeKey]);
      return {
        ...arch,
        id: 'custom',
        displayName: customName,
        sourceLabel: isEn ? 'Custom Moisture Group' : 'Tùy chỉnh nhóm độ ẩm',
      };
    }
    return localizePlantObj(draft.recognition);
  }

  const arch = localizePlantObj(SOIL_ARCHETYPES[draft.archetypeKey] || SOIL_ARCHETYPES.balanced_garden);
  return {
    ...arch,
    id: 'custom',
    displayName: customName,
    sourceLabel: isEn ? 'Auto-Detected' : 'Suy luận tự động',
  };
}

function renderPlantPreviewHtml(profile, loading = false) {
  const isEn = getLang() === 'en';
  if (loading) {
    return `<div class="plant-tip">${isEn ? 'Looking up botanical traits & soil moisture profile...' : 'Đang tra cứu đặc tính sinh học &amp; độ ẩm đất cho giống cây...'}</div>`;
  }
  const lp = localizePlantObj(profile);
  const targetText = isEn ? 'Target soil moisture:' : 'Độ ẩm đất mục tiêu:';
  const perRun = isEn ? 'min/run' : 'phút/lần';
  const recText = isEn ? 'Suggested schedule:' : 'Lịch đề xuất:';
  return `
    <div class="plant-preview-head">
      <span class="plant-badge">${escapeHtml(lp.categoryLabel)}</span>
      <span class="muted">${escapeHtml(lp.sourceLabel || '')}</span>
    </div>
    <div class="plant-preview-stats">
      <span>${targetText} <strong>${lp.minMoisture}% – ${lp.maxMoisture}%</strong> (${lp.duration} ${perRun})</span>
      <span>${recText} <strong>${escapeHtml(formatScheduleSummary(lp.schedules))}</strong></span>
    </div>
    <div class="plant-tip">${escapeHtml(lp.careTip)}</div>
  `;
}

function syncDraftThresholdsFromProfile(draft, profile) {
  if (!draft || !profile) return;
  const fixed = enforceMinGap(profile.minMoisture, profile.maxMoisture);
  draft.minMoisture = fixed.minMoisture;
  draft.maxMoisture = fixed.maxMoisture;
  const dur = Math.round(Number(profile.duration));
  if (!Number.isNaN(dur) && dur > 0) {
    draft.selectedDuration = dur;
  }
}

function applyPlantProfileToZone(zoneId, profile, displayName, autoCreateSchedule = true, overrides = null) {
  const zone = state.zones.find((z) => z.id === zoneId);
  if (!zone || !profile) return;

  const cleanName = String(displayName || profile.displayName || profile.name || '').trim() || zone.plantType;
  const rawMin = overrides && typeof overrides.minMoisture === 'number' ? overrides.minMoisture : profile.minMoisture;
  const rawMax = overrides && typeof overrides.maxMoisture === 'number' ? overrides.maxMoisture : profile.maxMoisture;
  const fixedGap = enforceMinGap(rawMin, rawMax);
  const durM = overrides && typeof overrides.duration === 'number' ? overrides.duration : profile.duration;
  zone.plantType = cleanName;
  zone.plantPresetId = profile.id || 'custom';
  zone.plantCategory = profile.categoryLabel;
  zone.plantCareTip = profile.careTip;
  zone.minMoisture = fixedGap.minMoisture;
  zone.maxMoisture = fixedGap.maxMoisture;
  zone.selectedDuration = durM;

  publishMqtt(`zone/${zone.id}/config`, {
    name: zone.name,
    plantType: zone.plantType,
    minMoisture: zone.minMoisture,
    maxMoisture: zone.maxMoisture,
    durationMin: zone.selectedDuration,
    relayGpio: zone.relayGpio,
    hasSensor: zone.hasSensor !== false,
    sensorGpio: zone.hasSensor !== false ? zone.sensorGpio : null,
    smartMode: Boolean(zone.smartMode),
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
        fromSim: Boolean(state.simMode),
        plantName: cleanName,
      });
      createdCount++;
    });
    publishSchedulesToEsp();
  }

  saveState();
  syncAppConfigToCloud();
  const schedSummary = createdCount > 0 ? ` & tạo ${createdCount} lịch tự động (${formatScheduleSummary(profile.schedules)})` : '';
  addLog('auto', `Cài đặt Van ${zone.id} (${zone.name}) cho "${cleanName}": ẩm ${zone.minMoisture}%–${zone.maxMoisture}%${schedSummary}.`);
  showToast(`Đã áp dụng "${cleanName}" (${zone.minMoisture}%–${zone.maxMoisture}%)${createdCount > 0 ? ' và tự lên lịch!' : '!'}`);
  renderAll();
}

// ---------------- Theme & Sidebar ----------------
function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeToggleBtn');
  const hint = theme === 'dark' ? t('theme.toLight') : t('theme.toDark');
  if (btn) {
    btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    btn.setAttribute('aria-label', hint);
    btn.setAttribute('title', hint);
  }
  saveState();
  updateChartThemeColors();
}

let langAnimToken = 0;

function getCurrentViewId() {
  const active = document.querySelector('.view.active');
  return active ? active.id.replace('view-', '') : 'overview';
}

/* Topbar title: full `views.*` on desktop, short `nav.*` on phones. */
function updatePageTitle(viewId = getCurrentViewId()) {
  const pageTitle = document.getElementById('pageTitle');
  if (!pageTitle) return;
  const fullText = t(`views.${viewId}`);
  let shown = fullText;
  if (window.matchMedia('(max-width: 600px)').matches) {
    shown = t(`nav.${viewId}`);
    if (viewId === 'guide' && window.matchMedia('(max-width: 420px)').matches) shown = t('mnav.guide');
  }
  pageTitle.textContent = shown;
  pageTitle.title = fullText;
}

let pageTitleResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(pageTitleResizeTimer);
  pageTitleResizeTimer = setTimeout(() => updatePageTitle(), 150);
});

function setI18nContent(el, key) {
  const val = t(key);
  if (HTML_I18N_KEYS.has(key)) {
    el.innerHTML = val;
  } else {
    el.textContent = val;
  }
}

function applyLanguageStatic(animate = false) {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.title = t('doc.title');

  const codeEl = document.getElementById('langCodeLabel');
  if (codeEl) codeEl.textContent = lang.toUpperCase();

  const langBtn = document.getElementById('langToggleBtn');
  if (langBtn) {
    const meta = LANG_OPTIONS.find((item) => item.id === lang) || LANG_OPTIONS[0];
    langBtn.setAttribute('aria-label', `${t('lang.label')}: ${meta.name}`);
    langBtn.setAttribute('title', meta.name);
  }

  document.querySelectorAll('#langDropdown .lang-op').forEach((op) => {
    const on = op.dataset.lang === lang;
    op.classList.toggle('is-on', on);
    op.setAttribute('aria-selected', String(on));
  });

  renderCitySelectOptions();

  document.querySelectorAll('#schedDays .day-pill').forEach((pill) => {
    const day = pill.dataset.day;
    pill.textContent = lang === 'en' && DAY_EN_MAP[day] ? DAY_EN_MAP[day] : day;
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((inp) => {
    inp.placeholder = t(inp.dataset.i18nPlaceholder);
  });

  const logFilterEl = document.getElementById('logFilter');
  if (logFilterEl) logFilterEl.setAttribute('aria-label', t('logs.filterLabel'));

  renderGuide();

  updatePageTitle();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = Array.from(document.querySelectorAll('[data-i18n]'));
  const token = ++langAnimToken;

  if (!animate || reduced) {
    targets.forEach((el) => setI18nContent(el, el.dataset.i18n));
    updateEmergencyStopBtnDom();
    renderHistoryToolbarAndPills();
    if (historyViewState.popoverOpen) renderHistoryCalendar();
    return;
  }

  let animIndex = 0;
  targets.forEach((el) => {
    const key = el.dataset.i18n;
    if (key === 'action.emergencyStop' && isEmergencyStopActive()) {
      updateEmergencyStopBtnDom();
      return;
    }
    const tag = el.tagName;
    const isVisibleOptionOrHidden = tag === 'OPTION' || el.offsetParent === null;
    if (isVisibleOptionOrHidden) {
      setI18nContent(el, key);
      return;
    }

    const delay = Math.min(animIndex, 10) * 24;
    animIndex += 1;

    const currentHtml = el.innerHTML;
    el.innerHTML = `<span class="lang-sw"><span>${currentHtml}</span></span>`;
    const sw = el.querySelector('.lang-sw');
    if (!sw) {
      setI18nContent(el, key);
      return;
    }

    setTimeout(() => {
      if (token !== langAnimToken || !sw.isConnected) return;
      sw.classList.remove('is-in');
      sw.classList.add('is-go');

      setTimeout(() => {
        if (token !== langAnimToken || !el.isConnected) return;
        const inner = sw.querySelector('span');
        if (!inner) {
          setI18nContent(el, key);
          return;
        }
        if (HTML_I18N_KEYS.has(key)) inner.innerHTML = t(key);
        else inner.textContent = t(key);

        sw.classList.remove('is-go');
        void sw.offsetWidth;
        sw.classList.add('is-in');

        setTimeout(() => {
          if (token !== langAnimToken || !el.isConnected) return;
          setI18nContent(el, key);
        }, 360);
      }, 220);
    }, delay);
  });

  renderHistoryToolbarAndPills();
  updateChartsData();
  if (historyViewState.popoverOpen) renderHistoryCalendar();
}

function initLanguageSwitcher() {
  const wrap = document.getElementById('langSwitcher');
  const btn = document.getElementById('langToggleBtn');
  const dd = document.getElementById('langDropdown');
  if (!wrap || !btn || !dd) return;

  dd.innerHTML = LANG_OPTIONS.map(
    (opt) => `
    <button type="button" class="lang-op" role="option" data-lang="${opt.id}" lang="${opt.id}">
      <span class="lang-op-code" aria-hidden="true">${opt.code}</span>
      <span>${opt.name}</span>
      <svg viewBox="0 0 14 14" aria-hidden="true">
        <path d="M2.5 7.5l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>`
  ).join('');

  const setOpen = (open) => {
    wrap.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!wrap.classList.contains('is-open'));
  });

  dd.querySelectorAll('.lang-op').forEach((op) => {
    op.addEventListener('click', () => {
      const chosen = op.dataset.lang;
      setOpen(false);
      if (!chosen || chosen === getLang()) return;
      state.lang = chosen;
      saveState();
      applyLanguageStatic(true);
      applyTheme(state.theme);
      rebuildCharts();
      renderAll();
    });
  });

  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) setOpen(false);
  });

  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      btn.focus();
    }
  });

  applyLanguageStatic(false);
}

function toggleThemeWithRipple(triggerEl) {
  if (isThemeTransitioning) return;

  const nextTheme = state.theme === 'light' ? 'dark' : 'light';
  const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (rm || typeof document.startViewTransition !== 'function' || !triggerEl) {
    applyTheme(nextTheme);
    return;
  }

  const r = triggerEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const cr = Math.hypot(
    Math.max(cx, window.innerWidth - cx),
    Math.max(cy, window.innerHeight - cy)
  ) * 1.08;

  const token = ++themeTransitionToken;
  isThemeTransitioning = true;
  document.documentElement.classList.add('is-theme-vt');

  const cleanup = () => {
    if (token !== themeTransitionToken) return;
    isThemeTransitioning = false;
    document.documentElement.classList.remove('is-theme-vt');
  };

  try {
    const vt = document.startViewTransition(() => {
      applyTheme(nextTheme);
    });
    vt.ready
      .then(() => {
        const anim = document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`,
              `circle(${cr.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`,
            ],
          },
          {
            duration: 540,
            easing: 'cubic-bezier(0.25, 0.9, 0.3, 1)',
            fill: 'both',
            pseudoElement: '::view-transition-new(root)',
          }
        );
        anim.finished.catch(() => {});
      })
      .catch(() => {});
    vt.finished.finally(cleanup);
    setTimeout(cleanup, 700);
  } catch {
    cleanup();
    applyTheme(nextTheme);
  }
}

function positionNavActivePill(instant = false) {
  const pill = document.getElementById('navActivePill');
  const activeNav = document.querySelector('.nav-menu .nav-item.active');
  if (!pill || !activeNav) return;

  const y = activeNav.offsetTop;
  if (instant) {
    pill.style.transition = 'none';
    pill.style.setProperty('--py', `${y}px`);
    void pill.offsetWidth;
    pill.style.transition = '';
  } else {
    pill.style.setProperty('--py', `${y}px`);
  }
}

function applySidebarCollapsed(collapsed) {
  state.sidebarCollapsed = Boolean(collapsed);
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    sidebar.classList.toggle('collapsed', state.sidebarCollapsed);
  }
  const btn = document.getElementById('sidebarCollapseBtn');
  if (btn) {
    btn.setAttribute('aria-expanded', String(!state.sidebarCollapsed));
    btn.setAttribute('aria-label', state.sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên');
    btn.setAttribute('title', state.sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên');
  }
  saveState();
  setTimeout(() => {
    positionNavActivePill(true);
    Object.values(charts).forEach((c) => c && c.resize());
  }, 600);
}

function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarBackdrop')?.classList.remove('open');
}

// ---------------- Decorative Lucide Icons Helper ----------------
function markDecorativeLucideIcons() {
  document.querySelectorAll('svg.lucide:not([aria-hidden])').forEach((svg) => {
    const owner = svg.closest('button, a, [role="button"], .plant-box-title, .cal-head, .mode-pill, .banner-oppo-loc, .banner-metric-lbl, .badge, .guide-card-head, .auth-logo, .brand-logo, .confirm-icon, .fault-banner-icon');
    if (!owner) {
      svg.setAttribute('aria-hidden', 'true');
      return;
    }
    const hasAriaLabel = owner.hasAttribute('aria-label') || owner.hasAttribute('aria-labelledby');
    const hasText = Boolean((owner.textContent || '').trim());
    if (hasAriaLabel || hasText || owner.classList.contains('auth-logo') || owner.classList.contains('brand-logo') || owner.classList.contains('confirm-icon') || owner.classList.contains('fault-banner-icon')) {
      svg.setAttribute('aria-hidden', 'true');
    }
  });
}

function installLucideAriaWrapper() {
  if (typeof lucide === 'undefined' || typeof lucide.createIcons !== 'function' || lucide._ecoAriaWrapped) return;
  const orig = lucide.createIcons.bind(lucide);
  lucide.createIcons = (...args) => {
    const res = orig(...args);
    markDecorativeLucideIcons();
    return res;
  };
  lucide._ecoAriaWrapped = true;
}

// ---------------- Modal Focus Management (WAI-ARIA) ----------------
const MODAL_STACK_IDS = ['confirmModal', 'addValveModal', 'valveSettingsModal', 'scheduleModal', 'installAppModal'];
const MODAL_FOCUSABLE_SEL = 'a[href], button:not([disabled]):not([hidden]), input:not([disabled]):not([type="hidden"]):not([hidden]), select:not([disabled]):not([hidden]), textarea:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"]):not([hidden])';
let modalFocusTrapBound = false;

function getTopOpenModal() {
  for (let i = 0; i < MODAL_STACK_IDS.length; i += 1) {
    const el = document.getElementById(MODAL_STACK_IDS[i]);
    if (el && el.classList.contains('open')) return el;
  }
  return null;
}

function getModalFocusable(modalEl) {
  const dialog = modalEl.querySelector('.modal-dialog') || modalEl;
  return Array.from(dialog.querySelectorAll(MODAL_FOCUSABLE_SEL)).filter((el) => {
    if (el.hidden || el.closest('[hidden]')) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
  });
}

function handleModalFocusTrapKeydown(e) {
  if (e.key !== 'Tab') return;
  const topModal = getTopOpenModal();
  if (!topModal) return;
  const focusables = getModalFocusable(topModal);
  if (focusables.length === 0) {
    e.preventDefault();
    const dlg = topModal.querySelector('.modal-dialog');
    if (dlg) {
      if (!dlg.hasAttribute('tabindex')) dlg.setAttribute('tabindex', '-1');
      dlg.focus();
    }
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (e.shiftKey) {
    if (active === first || !topModal.contains(active)) {
      e.preventDefault();
      last.focus();
    }
  } else if (active === last || !topModal.contains(active)) {
    e.preventDefault();
    first.focus();
  }
}

function activateModalFocus(modalEl) {
  if (!modalEl) return;
  if (!modalFocusTrapBound) {
    document.addEventListener('keydown', handleModalFocusTrapKeydown);
    modalFocusTrapBound = true;
  }
  if (!modalEl._prevFocus && document.activeElement && document.activeElement !== document.body && !modalEl.contains(document.activeElement)) {
    modalEl._prevFocus = document.activeElement;
  }
  const moveFocus = () => {
    if (!modalEl.classList.contains('open')) return;
    const focusables = getModalFocusable(modalEl);
    if (focusables.length > 0) {
      focusables[0].focus({ preventScroll: true });
    } else {
      const dlg = modalEl.querySelector('.modal-dialog');
      if (dlg) {
        if (!dlg.hasAttribute('tabindex')) dlg.setAttribute('tabindex', '-1');
        dlg.focus({ preventScroll: true });
      }
    }
  };
  if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(moveFocus);
  else setTimeout(moveFocus, 0);
}

function releaseModalFocus(modalEl) {
  if (!modalEl) return;
  const prev = modalEl._prevFocus;
  modalEl._prevFocus = null;
  if (prev && prev.isConnected && typeof prev.focus === 'function') {
    const nextOpen = getTopOpenModal();
    if (!nextOpen) {
      prev.focus({ preventScroll: true });
    }
  }
}

// ---------------- Navigation ----------------
const VALID_VIEWS = new Set(['overview', 'valves', 'schedules', 'weather', 'analytics', 'mqtt', 'settings', 'guide']);

function getViewFromHash() {
  const raw = String(window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
  return VALID_VIEWS.has(raw) ? raw : null;
}

function switchView(viewId, opts = {}) {
  const safeView = VALID_VIEWS.has(viewId) ? viewId : 'overview';
  const prevView = getCurrentViewId();

  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = document.getElementById(`view-${safeView}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-item, .m-nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === safeView);
  });

  positionNavActivePill(false);

  updatePageTitle(safeView);
  document.querySelector('.topbar')?.classList.remove('topbar-hidden');
  closeMobileSidebar();

  if (opts.syncHash !== false && window.history && typeof window.history.pushState === 'function') {
    const nextHash = `#${safeView}`;
    if (window.location.hash !== nextHash) {
      if (prevView === safeView) window.history.replaceState(null, '', nextHash);
      else window.history.pushState(null, '', nextHash);
    }
  }

  if (safeView === 'weather' || safeView === 'overview') {
    maybeRefreshWeather(false);
  }

  if (safeView === 'analytics' || safeView === 'overview') {
    updateChartsData();
    if (safeView === 'analytics') {
      renderHistoryToolbarAndPills();
    }
    setTimeout(() => Object.values(charts).forEach((c) => c && c.resize()), 60);
  }
}

// ---------------- Modals & PWA Install ----------------
function initUndoController() {
  const pill = document.getElementById('undoPill');
  const fg = document.getElementById('undoRingFg');
  const num = document.getElementById('undoRingNum');
  const labelEl = document.getElementById('undoPillLabel');
  const live = document.getElementById('undoLive');
  if (!pill || !fg || !num) return null;

  const LIFE = 5000;
  const C = 2 * Math.PI * 10;
  let slot = null;
  let raf = 0;
  let last = 0;
  let paused = false;

  function showPill(on, keyboard) {
    pill.classList.toggle('is-on', on);
    pill.tabIndex = on ? 0 : -1;
    if (on) pill.removeAttribute('aria-hidden');
    else pill.setAttribute('aria-hidden', 'true');
    if (on && keyboard) pill.focus();
  }

  function commitNow() {
    if (!slot) return;
    const current = slot;
    slot = null;
    cancelAnimationFrame(raf);
    raf = 0;
    showPill(false);
    if (current.onCommit) current.onCommit();
  }

  function tick(now) {
    raf = 0;
    if (!pill.isConnected || !slot) return;
    if (!paused) slot.left -= Math.min(100, now - last);
    last = now;
    const f = Math.max(0, slot.left / LIFE);
    fg.style.strokeDasharray = `${(C * f).toFixed(2)} ${C.toFixed(2)}`;
    num.textContent = String(Math.max(1, Math.ceil(slot.left / 1000)));
    if (slot.left <= 0) {
      commitNow();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function start({ label = 'Hoàn tác', announce = '', onCommit, onUndo, keyboard = false }) {
    if (slot) commitNow();
    slot = { left: LIFE, onCommit, onUndo };
    paused = false;
    last = performance.now();
    if (labelEl) labelEl.textContent = label;
    fg.style.strokeDasharray = `${C.toFixed(2)} ${C.toFixed(2)}`;
    num.textContent = '5';
    showPill(true, keyboard);
    if (live && announce) live.textContent = announce;
    raf = requestAnimationFrame(tick);
  }

  pill.addEventListener('click', (e) => {
    if (!slot) return;
    const current = slot;
    const keyboard = e.detail === 0;
    slot = null;
    cancelAnimationFrame(raf);
    raf = 0;
    showPill(false);
    if (current.onUndo) current.onUndo(keyboard);
    if (live) live.textContent = 'Đã hoàn tác';
  });

  pill.addEventListener('pointerenter', () => { paused = true; });
  pill.addEventListener('pointerleave', () => { paused = false; });
  pill.addEventListener('focus', () => { paused = true; });
  pill.addEventListener('blur', () => { paused = false; });

  return { start, commitNow };
}

function initSlideConfirmController() {
  const root = document.getElementById('slideConfirmRoot');
  if (!root) return null;
  const tr = root.querySelector('.sc-tr');
  const th = document.getElementById('slideConfirmThumb');
  const labelEl = document.getElementById('slideConfirmLabel');
  const doneLabelEl = document.getElementById('slideConfirmDoneLabel');
  const liveEl = document.getElementById('slideConfirmLive');
  const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TH = 50;
  const PAD = 4;
  const DONE_W = 172;
  let x = 0;
  let v = 0;
  let target = 0;
  let raf = 0;
  let drag = null;
  let done = false;
  let tComplete = 0;
  let tIdle = 0;

  function getMax() {
    const w = tr.clientWidth || 280;
    return Math.max(80, w - TH - PAD * 2);
  }

  function paint(xr) {
    const max = getMax();
    const px = Math.max(0, Math.min(max, xr));
    const q = Math.min(0.16, Math.max(0, -xr) / 36);
    const p = max > 0 ? px / max : 0;
    root.style.setProperty('--sc-x', `${px.toFixed(2)}px`);
    root.style.setProperty('--sc-p', p.toFixed(3));
    th.style.setProperty('--sc-qx', (1 - q).toFixed(3));
    th.style.setProperty('--sc-qy', (1 + q * 0.5).toFixed(3));
    th.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  }

  function finish() {
    done = true;
    cancelAnimationFrame(raf);
    raf = 0;
    root.classList.remove('is-run');
    root.classList.add('is-done');
    x = DONE_W - TH - PAD * 2;
    paint(x);
    th.setAttribute('aria-valuetext', 'done');
    if (liveEl) liveEl.textContent = doneLabelEl?.textContent || 'Đã xác nhận';
    clearTimeout(tComplete);
    tComplete = setTimeout(() => {
      closeConfirmModal(true);
    }, rm ? 220 : 620);
  }

  function onRest() {
    if (target >= getMax() && !done && !drag) finish();
  }

  function frame() {
    raf = 0;
    if (!root.isConnected) return;
    const max = getMax();
    for (let i = 0; i < 4; i++) {
      const a = 260 * (target - x) - 15 * v;
      v += a / 240;
      x += v / 240;
    }
    paint(x);
    if (target >= max && !drag && !done && x >= max - 0.5) {
      finish();
      return;
    }
    if (Math.abs(target - x) < 0.05 && Math.abs(v) < 0.05) {
      x = target;
      v = 0;
      paint(x);
      onRest();
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  function go(t) {
    target = t;
    if (rm) {
      x = t;
      v = 0;
      paint(x);
      onRest();
      return;
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function resetInstant() {
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(tComplete);
    clearTimeout(tIdle);
    drag = null;
    done = false;
    x = 0;
    v = 0;
    target = 0;
    root.classList.remove('is-run', 'is-done', 'is-back');
    paint(0);
    th.removeAttribute('aria-valuetext');
    if (liveEl) liveEl.textContent = '';
  }

  function setLabels(promptText, doneText = 'Đã xác nhận') {
    if (labelEl) labelEl.textContent = promptText || 'Trượt để xác nhận';
    if (doneLabelEl) doneLabelEl.textContent = doneText;
    th.setAttribute('aria-label', promptText || 'Trượt để xác nhận');
  }

  th.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || done) return;
    const r = tr.getBoundingClientRect();
    drag = {
      x0: e.clientX,
      b: x,
      k: (tr.offsetWidth || r.width || 280) / (r.width || 1),
      lx: e.clientX,
      lt: performance.now(),
      vel: 0,
    };
    cancelAnimationFrame(raf);
    raf = 0;
    v = 0;
    root.classList.add('is-run');
    clearTimeout(tIdle);
    try {
      th.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture failures
    }
  });

  th.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const max = getMax();
    const now = performance.now();
    const dt = Math.max(1, now - drag.lt);
    drag.vel = drag.vel * 0.6 + (((e.clientX - drag.lx) * drag.k) / dt) * 0.4;
    drag.lx = e.clientX;
    drag.lt = now;
    const raw = drag.b + (e.clientX - drag.x0) * drag.k;
    x = raw < 0 ? raw * 0.25 : raw > max ? max + (raw - max) * 0.15 : raw;
    paint(x);
    if (raw >= max) {
      drag = null;
      root.classList.remove('is-run');
      go(max);
    }
  });

  function up() {
    if (!drag) return;
    const max = getMax();
    const fling = drag.vel * 160;
    drag = null;
    root.classList.remove('is-run');
    if (x + fling >= max * 0.9) go(max);
    else go(0);
  }

  th.addEventListener('pointerup', up);
  th.addEventListener('pointercancel', up);

  th.addEventListener('keydown', (e) => {
    if (done) return;
    const max = getMax();
    const step = max / 4;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'End') {
      e.preventDefault();
      go(max);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      go(Math.min(max, target + step));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'Home') {
      e.preventDefault();
      go(e.key === 'Home' ? 0 : Math.max(0, target - step));
    } else {
      return;
    }
    clearTimeout(tIdle);
    tIdle = setTimeout(() => {
      if (root.isConnected && !done && target < max) go(0);
    }, 1600);
  });

  paint(0);
  return { resetInstant, setLabels };
}

function openConfirmModal({ title, message, confirmText = '', requireSlide = false, dangerSlide = false, onConfirm, onCancel }) {
  const modal = document.getElementById('confirmModal');
  if (!modal) {
    if (onConfirm) onConfirm();
    return;
  }
  confirmModalState = { onConfirm, onCancel };
  document.getElementById('confirmTitle').textContent = title || t('action.confirm');
  document.getElementById('confirmMessage').textContent = message || '';

  const okBtn = document.getElementById('confirmOkBtn');
  const slideRoot = document.getElementById('slideConfirmRoot');

  if (requireSlide && slideRoot && slideConfirmCtrl) {
    okBtn.hidden = true;
    slideRoot.hidden = false;
    const isDanger = Boolean(dangerSlide);
    slideRoot.classList.toggle('is-danger', isDanger);
    modal.classList.toggle('is-danger-modal', isDanger);
    slideConfirmCtrl.resetInstant();
    slideConfirmCtrl.setLabels(confirmText || t('slide.confirm'), t('slide.done'));
  } else {
    if (slideRoot) {
      slideRoot.hidden = true;
      slideRoot.classList.remove('is-danger');
    }
    modal.classList.remove('is-danger-modal');
    okBtn.hidden = false;
    okBtn.textContent = confirmText || t('action.confirmSwitch');
  }

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  lucide.createIcons();
  activateModalFocus(modal);
}

function closeConfirmModal(confirmed) {
  const modal = document.getElementById('confirmModal');
  if (!modal) return;
  slideConfirmCtrl?.resetInstant();
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  const cb = confirmModalState;
  confirmModalState = null;
  releaseModalFocus(modal);
  if (cb) {
    if (confirmed && cb.onConfirm) cb.onConfirm();
    else if (!confirmed && cb.onCancel) cb.onCancel();
  }
}

function isRunningStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function updatePwaUi() {
  const badge = document.getElementById('pwaStatusBadge');
  const directBtn = document.getElementById('pwaDirectInstallBtn');
  const hint = document.getElementById('installModalHint');
  const sidebarInstallBtn = document.getElementById('sidebarInstallAppBtn');
  const settingsInstallBtn = document.getElementById('settingsInstallAppBtn');
  const pwaCard = document.getElementById('pwaInstallCard');

  if (isRunningStandalone()) {
    if (sidebarInstallBtn) sidebarInstallBtn.hidden = true;
    if (settingsInstallBtn) settingsInstallBtn.hidden = true;
    if (pwaCard) pwaCard.hidden = true;
    if (badge) {
      badge.textContent = t('pwa.standalone');
      badge.className = 'badge badge-green';
    }
    if (hint) hint.textContent = t('pwaModal.hintStandalone');
    if (directBtn) directBtn.hidden = true;
    return;
  }

  if (sidebarInstallBtn) sidebarInstallBtn.hidden = false;
  if (settingsInstallBtn) settingsInstallBtn.hidden = false;
  if (pwaCard) pwaCard.hidden = false;

  if (deferredInstallPrompt) {
    if (badge) {
      badge.textContent = t('pwa.quick');
      badge.className = 'badge badge-green';
    }
    if (hint) hint.textContent = t('pwaModal.hintQuick');
    if (directBtn) directBtn.hidden = false;
  } else {
    if (badge) {
      badge.textContent = t('pwa.guide');
      badge.className = 'badge badge-outline';
    }
    if (hint) hint.textContent = t('pwaModal.hintGuide');
    if (directBtn) directBtn.hidden = true;
  }
}

function openInstallAppModal() {
  updatePwaUi();
  const modal = document.getElementById('installAppModal');
  if (!modal) return;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  lucide.createIcons();
  activateModalFocus(modal);
}

function closeInstallAppModal() {
  const modal = document.getElementById('installAppModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  releaseModalFocus(modal);
}

function initPwaSupport() {
  if ('serviceWorker' in navigator && ['http:', 'https:'].includes(window.location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updatePwaUi();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updatePwaUi();
    closeInstallAppModal();
    showToast('Đã cài đặt EcoGrow lên thiết bị!');
  });

  updatePwaUi();
}

// ---------------- Smart Weather Multiplier Logic ----------------
function computeSmartAdjustment() {
  const w = state.weather;
  const r = state.rules;
  const hour = new Date().getHours();
  const isEn = getLang() === 'en';

  if (r.skipRain && w.rainProb >= r.rainThreshold) {
    const hasDryZone = state.zones.some((z) => typeof z.soilMoisture === 'number' && z.soilMoisture < z.minMoisture);
    const waitMin = state.v2Config?.waitRainMin || 60;
    if (hasDryZone) {
      return {
        multiplier: 0.33,
        skip: false,
        badge: isEn ? `33% — 1/3 Priming (Rain ${w.rainProb}%)` : `33% — Tưới mồi 1/3 (Mưa ${w.rainProb}%)`,
        reason: isEn
          ? `Rain chance is ${w.rainProb}% (≥ ${r.rainThreshold}%) while soil is dry: priming 1/3 first, then waiting up to ${waitMin}m for real rain (Rain Headroom).`
          : `Dự báo mưa ${w.rainProb}% (≥ ${r.rainThreshold}%) nhưng có vùng đất đang khô: kích hoạt tưới mồi 1/3, rồi chờ mưa tối đa ${waitMin} phút (chừa khoảng trống đón mưa).`,
      };
    }
    return {
      multiplier: 0,
      skip: true,
      badge: isEn ? `0% — Rain Hold (${w.rainProb}%)` : `0% — Hoãn do mưa (${w.rainProb}%)`,
      reason: isEn
        ? `Rain chance ${w.rainProb}% exceeds ${r.rainThreshold}% and all zones still have adequate moisture: skipping watering.`
        : `Xác suất mưa ${w.rainProb}% vượt ngưỡng ${r.rainThreshold}% và đất các vùng đều đủ ẩm: tạm hoãn tưới để tiết kiệm nước.`,
    };
  }

  if (r.middayGuard && hour >= 11 && hour <= 14 && w.temp > 33) {
    return {
      multiplier: 0,
      skip: true,
      badge: isEn ? 'Midday Pause' : 'Tạm hoãn buổi trưa',
      reason: isEn
        ? 'Peak midday heat (11:00–14:00, >33°C): watering paused to protect foliage from heat shock.'
        : 'Đang khung giờ nắng gắt 11h–14h (>33°C): tạm hoãn tưới để tránh sốc nhiệt cho lá.',
    };
  }

  if (r.hotBoost && w.temp > 34) {
    return {
      multiplier: 1.25,
      skip: false,
      badge: isEn ? '125% — Hot Weather' : '125% — Trời nắng nóng',
      reason: isEn
        ? `High temperature (${w.temp}°C): automatically boosting watering duration by +25% to offset evaporation.`
        : `Nhiệt độ cao (${w.temp}°C): tự động tăng +25% thời lượng tưới để bù bay hơi.`,
    };
  }

  if (r.coolReduce && w.temp < 22 && state.sensors.airHum > 80) {
    return {
      multiplier: 0.7,
      skip: false,
      badge: isEn ? '70% — Cool & Humid' : '70% — Trời mát & ẩm',
      reason: isEn
        ? 'Low temperature and high air humidity: reducing watering volume by -30%.'
        : 'Nhiệt độ thấp và độ ẩm không khí cao: giảm -30% lượng nước tưới.',
    };
  }

  return {
    multiplier: 1,
    skip: false,
    badge: isEn ? '100% — Normal' : '100% — Bình thường',
    reason: isEn
      ? 'Favorable weather conditions: watering follows your configured schedules and soil thresholds.'
      : 'Điều kiện thời tiết thuận lợi: tưới đúng theo lịch và ngưỡng độ ẩm đất đã cài đặt.',
  };
}

// ---------------- Weather Fetch (Open-Meteo) ----------------
const WEATHER_SKY_CLASSES = ['sky-clear', 'sky-partly', 'sky-cloudy', 'sky-rain', 'sky-storm', 'sky-night'];

function weatherCodeToVi(code) {
  if (code === 0) return { text: t('weather.clear'), icon: 'sun' };
  if (code <= 2) return { text: t('weather.partlyCloudy'), icon: 'cloud-sun' };
  if (code === 3) return { text: t('weather.overcast'), icon: 'cloud' };
  if (code <= 48) return { text: t('weather.fog'), icon: 'cloud' };
  if (code <= 57) return { text: t('weather.drizzle'), icon: 'cloud-drizzle' };
  if (code === 61 || code === 66) return { text: t('weather.lightRain'), icon: 'cloud-rain' };
  if (code === 63) return { text: t('weather.moderateRain'), icon: 'cloud-rain' };
  if (code === 65 || code === 67) return { text: t('weather.heavyRain'), icon: 'cloud-rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { text: t('weather.snow'), icon: 'cloud-snow' };
  if (code === 80) return { text: t('weather.showers'), icon: 'cloud-rain' };
  if (code === 81) return { text: t('weather.moderateShowers'), icon: 'cloud-rain' };
  if (code === 82) return { text: t('weather.violentShowers'), icon: 'cloud-rain' };
  return { text: t('weather.thunder'), icon: 'cloud-lightning' };
}

function weatherCodeShort(code) {
  if (code === 0) return t('weather.shortClear');
  if (code <= 2) return t('weather.shortCloudy');
  if (code === 3) return t('weather.shortOvercast');
  if (code <= 48) return t('weather.shortFog');
  if (code <= 57) return t('weather.shortDrizzle');
  if (code === 61 || code === 66) return t('weather.shortRain');
  if (code === 63) return t('weather.shortModerateRain');
  if (code === 65 || code === 67) return t('weather.shortHeavyRain');
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return t('weather.shortSnow');
  if (code === 80) return t('weather.shortShowerLight');
  if (code === 81) return t('weather.shortShowerMod');
  if (code === 82) return t('weather.shortShowerHeavy');
  return t('weather.shortStorm');
}

function getWeatherSkyClass(code, isDay = true) {
  if (isDay === false) return 'sky-night';
  if (code === 0) return 'sky-clear';
  if (code <= 2) return 'sky-partly';
  if (code === 3 || code <= 48 || (code >= 71 && code <= 77) || code === 85 || code === 86) return 'sky-cloudy';
  if (code <= 82) return 'sky-rain';
  return 'sky-storm';
}

function applyWeatherSkyClass(el, skyClass) {
  if (!el) return;
  WEATHER_SKY_CLASSES.forEach((cls) => el.classList.remove(cls));
  el.classList.add(WEATHER_SKY_CLASSES.includes(skyClass) ? skyClass : 'sky-cloudy');
  if (window.EcoGrowWeatherSky && typeof window.EcoGrowWeatherSky.update === 'function') {
    window.EcoGrowWeatherSky.update(el, {
      code: state.weather.code,
      isDay: state.weather.isDay !== false,
      nowIso: state.weather.currentTime || null,
      sunriseIso: state.weather.sunrise || null,
      sunsetIso: state.weather.sunset || null,
    });
  }
}

function renderWeatherGlyphSvg(code, isNight = false, size = 26) {
  const s = Number(size) || 26;
  const c = Number(code) || 0;
  const cloudPath = '<path d="M18.2 19.6H7.4c-2.6 0-4.7-1.95-4.7-4.4 0-2.18 1.66-4.02 3.84-4.34C7.35 7.9 10.02 5.9 13.15 5.9c3.72 0 6.77 2.86 6.98 6.46 1.8.42 3.17 1.98 3.17 3.84 0 1.9-1.66 3.4-5.1 3.4Z" fill="#f8fafc"/>';
  if (c === 0) {
    if (isNight) {
      return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><path d="M18.8 17.6A7.6 7.6 0 0 1 10.4 7.3a7.9 7.9 0 1 0 9.8 10.9c-.46-.2-.93-.4-1.4-.6Z" fill="#fde68a"/><circle cx="20.8" cy="8.2" r="1.2" fill="#fef3c7"/><circle cx="22.8" cy="12" r="0.9" fill="#fef3c7"/></svg>`;
    }
    return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="5.6" fill="#fbbf24"/><g stroke="#fbbf24" stroke-width="2" stroke-linecap="round"><path d="M14 3.4v2.4M14 22.2v2.4M3.4 14h2.4M22.2 14h2.4M6.5 6.5l1.7 1.7M19.8 19.8l1.7 1.7M6.5 21.5l1.7-1.7M19.8 8.2l1.7-1.7"/></g></svg>`;
  }
  if (c <= 2) {
    if (isNight) {
      return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><path d="M21 11.4a4.8 4.8 0 0 1-5-5.6 5.2 5.2 0 1 0 6.2 6.2c-.4-.2-.8-.4-1.2-.6Z" fill="#fde68a"/><g transform="translate(1.5,3)">${cloudPath}</g></svg>`;
    }
    return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><circle cx="18.6" cy="10.2" r="4.8" fill="#fbbf24"/><g stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round"><path d="M18.6 3.1v1.7M24.2 10.2h1.6M22.8 6l1.1-1.1M22.8 14.4l1.1 1.1"/></g><g transform="translate(1,3)">${cloudPath}</g></svg>`;
  }
  if (c <= 48) {
    return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><g transform="translate(1,2.2)">${cloudPath}</g></svg>`;
  }
  if (c <= 82) {
    const heavy = c >= 63;
    const drops = heavy
      ? '<path d="M9.6 21.8l-1.1 2.8M14 21.8l-1.1 2.8M18.4 21.8l-1.1 2.8" stroke="#60a5fa" stroke-width="2" stroke-linecap="round"/>'
      : '<path d="M11.2 21.8l-1 2.6M16.8 21.8l-1 2.6" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/>';
    return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><g transform="translate(1,0.4)">${cloudPath}</g>${drops}</svg>`;
  }
  return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><g transform="translate(1,0.4)">${cloudPath}</g><path d="M15.2 18.6l-2.6 4.4h2.2l-1 3.4 3.8-4.8h-2.3l1.2-3z" fill="#fbbf24"/></svg>`;
}

function buildSmoothCurvePath(pts) {
  if (!Array.isArray(pts) || pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function buildFallbackForecast() {
  const days = [];
  const now = new Date();
  const locale = getLang() === 'en' ? 'en-US' : 'vi-VN';
  const highs = [21, 19, 16, 17, 19, 22, 24];
  const lows = [16, 16, 13, 11, 13, 15, 17];
  const rains = [10, 25, 65, 30, 15, 10, 5];
  const codes = [3, 3, 2, 2, 1, 0, 0];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({
      isoDate,
      date: d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' }),
      tMax: highs[i],
      tMin: lows[i],
      rainProb: rains[i],
      code: codes[i],
    });
  }
  return days;
}

function buildFallbackHourly() {
  const list = [];
  const now = new Date();
  const baseTemp = Math.round(Number(state.weather?.temp) || 19);
  const deltas = [0, 0, 2, 2, 3, 2, 1, 0, -1, -2, -2, -3];
  const codes = [3, 3, 2, 2, 0, 0, 1, 2, 3, 3, 2, 1];
  const rains = [10, 10, 15, 10, 5, 5, 15, 25, 35, 20, 10, 5];
  for (let i = 0; i < 12; i++) {
    const dt = new Date(now.getTime() + i * 3600000);
    const hh = dt.getHours();
    const isDay = hh >= 6 && hh < 18;
    const isoTime = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}T${String(hh).padStart(2, '0')}:00`;
    list.push({
      isoTime,
      hourLabel: `${String(hh).padStart(2, '0')}:00`,
      temp: baseTemp + deltas[i],
      rainProb: rains[i],
      code: i === 0 && typeof state.weather?.code === 'number' ? state.weather.code : codes[i],
      isDay,
    });
  }
  return list;
}

function getEffectiveDailyForecast() {
  if (Array.isArray(state.weather.forecast) && state.weather.forecast.length >= 5) {
    return state.weather.forecast;
  }
  return buildFallbackForecast();
}

function getEffectiveHourlyWeather() {
  if (Array.isArray(state.weather.hourly) && state.weather.hourly.length >= 6) {
    return state.weather.hourly;
  }
  return buildFallbackHourly();
}

function formatOppoDayMeta(d, idx) {
  const isEn = getLang() === 'en';
  if (idx === 0) {
    const dt = d.isoDate ? new Date(`${d.isoDate}T00:00:00`) : new Date();
    const shortDate = isEn
      ? dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : `${dt.getDate()} thg ${dt.getMonth() + 1}`;
    return { title: t('weather.today'), shortDate };
  }
  if (idx === 1) {
    const dt = d.isoDate ? new Date(`${d.isoDate}T00:00:00`) : new Date(Date.now() + 86400000);
    const shortDate = isEn
      ? dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : `${dt.getDate()} thg ${dt.getMonth() + 1}`;
    return { title: t('weather.tomorrow'), shortDate };
  }
  const dt = d.isoDate ? new Date(`${d.isoDate}T00:00:00`) : new Date(Date.now() + idx * 86400000);
  const viDays = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const enDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    title: isEn ? enDays[dt.getDay()] : viDays[dt.getDay()],
    shortDate: isEn
      ? dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : `${dt.getDate()} thg ${dt.getMonth() + 1}`,
  };
}

let weatherFetchSeq = 0;
const WEATHER_AUTO_REFRESH_MS = 15 * 60 * 1000;
let lastWeatherFetchAt = 0;

function maybeRefreshWeather(force = false) {
  if (force || state.weather.isOffline || !lastWeatherFetchAt || Date.now() - lastWeatherFetchAt >= WEATHER_AUTO_REFRESH_MS) {
    fetchWeather();
  }
}

async function fetchWeather() {
  const cityKey = resolveCityKey(state.city);
  const city = CITIES[cityKey];
  const reqSeq = ++weatherFetchSeq;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,precipitation_probability,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=Asia%2FBangkok&forecast_days=7`;
  const locale = getLang() === 'en' ? 'en-US' : 'vi-VN';

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (reqSeq !== weatherFetchSeq) return;
    const cur = data.current;
    const daily = data.daily;
    const hourly = data.hourly;
    const info = weatherCodeToVi(cur.weather_code);

    state.weather.temp = Math.round(cur.temperature_2m * 10) / 10;
    state.weather.windSpeed = Math.round(cur.wind_speed_10m);
    state.weather.code = cur.weather_code;
    state.weather.isDay = cur.is_day !== 0;
    state.weather.currentTime = cur.time || null;
    state.weather.sunrise = daily.sunrise?.[0] || null;
    state.weather.sunset = daily.sunset?.[0] || null;
    state.weather.summary = info.text;
    state.weather.rainProb = daily.precipitation_probability_max?.[0] ?? 15;
    state.weather.isOffline = false;
    lastWeatherFetchAt = Date.now();
    state.weather.forecast = (daily.time || []).map((iso, idx) => ({
      isoDate: iso,
      date: new Date(iso).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' }),
      tMax: Math.round(daily.temperature_2m_max[idx]),
      tMin: Math.round(daily.temperature_2m_min[idx]),
      rainProb: daily.precipitation_probability_max[idx] ?? 0,
      code: daily.weather_code[idx],
    }));

    if (hourly && Array.isArray(hourly.time) && hourly.time.length > 0) {
      const vnNow = new Date(Date.now() + 7 * 3600000);
      const fallbackKey = `${vnNow.getUTCFullYear()}-${String(vnNow.getUTCMonth() + 1).padStart(2, '0')}-${String(vnNow.getUTCDate()).padStart(2, '0')}T${String(vnNow.getUTCHours()).padStart(2, '0')}:00`;
      const targetKey = typeof cur.time === 'string' && cur.time.length >= 13 ? `${cur.time.slice(0, 13)}:00` : fallbackKey;
      let startIdx = hourly.time.findIndex((tStr) => tStr >= targetKey);
      if (startIdx < 0) startIdx = 0;
      state.weather.hourly = hourly.time.slice(startIdx, startIdx + 12).map((iso, off) => {
        const idx = startIdx + off;
        return {
          isoTime: iso,
          hourLabel: iso.slice(11, 16),
          temp: off === 0 ? Math.round(cur.temperature_2m) : Math.round(hourly.temperature_2m?.[idx] ?? cur.temperature_2m),
          rainProb: Math.round(hourly.precipitation_probability?.[idx] ?? 0),
          code: off === 0 ? cur.weather_code : (hourly.weather_code?.[idx] ?? cur.weather_code),
          isDay: (off === 0 ? cur.is_day : (hourly.is_day?.[idx] ?? cur.is_day)) !== 0,
        };
      });
    } else {
      state.weather.hourly = buildFallbackHourly();
    }

    state.sensors.airTemp = state.weather.temp;
    state.sensors.airHum = cur.relative_humidity_2m ?? state.sensors.airHum;

    saveState();
    renderWeather();
    renderOverview();
  } catch {
    if (reqSeq !== weatherFetchSeq) return;
    if (!state.weather.forecast || state.weather.forecast.length < 5) {
      state.weather.forecast = buildFallbackForecast();
    }
    if (!state.weather.hourly || state.weather.hourly.length < 6) {
      state.weather.hourly = buildFallbackHourly();
    }
    state.weather.isOffline = true;
    renderWeather();
    renderOverview();
  }
}

// ---------------- Valve Control ----------------
function toggleValve(zoneId, forceOpen = null, customDuration = null, source = 'Thủ công') {
  const zone = state.zones.find((z) => z.id === zoneId);
  if (!zone) return;

  const targetOpen = forceOpen !== null ? forceOpen : !zone.isOpen;
  if (!state.simMode && (!mqttConnected || !state.esp.online)) {
    showToast(t('valve.offlineBlockToast'), 'error');
    renderAll();
    return;
  }
  if (targetOpen && isEmergencyStopActive()) {
    showToast(t('estop.blockedToast'));
    renderAll();
    return;
  }

  const baseMin = Math.max(1, Number(customDuration ?? zone.selectedDuration) || 10);
  const adj = computeSmartAdjustment();
  const mult = source === 'Thủ công' ? 1 : adj.multiplier || 1;
  const durSec = targetOpen ? Math.max(60, Math.round(baseMin * 60 * mult)) : 0;
  const durMin = targetOpen ? Math.max(1, Math.ceil(durSec / 60)) : 0;

  if (!state.simMode) {
    if (pendingValveCmds.has(zone.id)) return;
    pendingValveCmds.set(zone.id, { targetOpen, durationMin: durMin, sentAt: Date.now(), source });
    publishValveCommand(zone.id, targetOpen, durMin);
    renderAll();
    return;
  }

  zone.isOpen = targetOpen;
  if (targetOpen) {
    zone.remainingSec = durSec;
    addLog('valve', `Mở Van ${zone.id} (${zone.name}) — ${Math.round(zone.remainingSec / 60)} phút [${source}].`);
    showToast(`Đã mở ${zone.name}`);
  } else {
    zone.remainingSec = 0;
    addLog('valve', `Đóng Van ${zone.id} (${zone.name}) [${source}].`);
  }

  publishValveCommand(zone.id, zone.isOpen, durMin);
  recalcFlow();
  saveState();
  renderAll();
}

function isEmergencyStopActive() {
  return Boolean(state.emergencyStopUntil && state.emergencyStopUntil > Date.now());
}

function getEmergencyStopRemainingSec() {
  if (!isEmergencyStopActive()) return 0;
  return Math.max(0, Math.ceil((state.emergencyStopUntil - Date.now()) / 1000));
}

function publishEmergencyStopCommand(active, durationSec = 900) {
  publishMqtt('emergency/stop', { active: Boolean(active), durationSec: active ? durationSec : 0 });
}

function updateEmergencyStopBtnDom() {
  const btn = document.getElementById('emergencyStopBtn');
  if (!btn) return;
  const span = btn.querySelector('span');
  const active = isEmergencyStopActive();
  btn.classList.toggle('is-active', active);
  btn.setAttribute('aria-pressed', String(active));
  if (span) {
    if (active) {
      const remSec = getEmergencyStopRemainingSec();
      span.textContent = `${t('action.emergencyStopped')} ${formatCountdown(remSec)}`;
    } else {
      span.textContent = t('action.emergencyStop');
    }
  }
}

function activateEmergencyStop(durationSec = 900) {
  let stopped = 0;
  state.emergencyStopUntil = Date.now() + durationSec * 1000;
  state.zones.forEach((z) => {
    if (z.isOpen) {
      const remSec = Math.max(0, Math.round(z.remainingSec || 0));
      z.isOpen = false;
      z.remainingSec = 0;
      z.remainingTwoThirdsSec = 0;
      if (z.phase !== 'FAULT_LOCKED') {
        if (remSec > 0) {
          z.phase = 'QUEUED';
          z.phaseRemainingSec = remSec;
        } else if (z.phase === 'WATER_FULL' || z.phase === 'WATER_PRIME' || z.phase === 'WATER_REMAIN') {
          z.phase = 'IDLE';
          z.phaseRemainingSec = 0;
        }
      }
      stopped++;
    }
  });
  publishEmergencyStopCommand(true, durationSec);
  recalcFlow();
  saveState();
  renderAll();
  addLog('valve', `DỪNG KHẨN CẤP toàn bộ van (${stopped} van đã đóng, khóa tạm 15 phút).`);
  showToast(t('estop.activatedToast'));
}

function resumeQueuedAfterEmergencyStop() {
  if (isEmergencyStopActive() || isAnyZoneLockedV2()) return;
  if (state.simMode || state.mode !== 'manual') {
    dispatchQueuedZonesV2();
  }
}

function clearEmergencyStop(autoExpired = false) {
  const wasSet = Boolean(state.emergencyStopUntil);
  state.emergencyStopUntil = 0;
  if (!wasSet && autoExpired) return;
  if (!autoExpired) {
    publishEmergencyStopCommand(false, 0);
  }
  resumeQueuedAfterEmergencyStop();
  recalcFlow();
  saveState();
  renderAll();
  addLog(
    'valve',
    autoExpired
      ? 'Hết 15 phút dừng khẩn cấp — đã kiểm tra lại điều kiện để chạy tiếp.'
      : 'Tắt dừng khẩn cấp thủ công — đã kiểm tra lại điều kiện để chạy tiếp.'
  );
  showToast(autoExpired ? t('estop.expiredToast') : t('estop.resumedToast'));
}

function emergencyStopAll() {
  if (isEmergencyStopActive()) {
    openConfirmModal({
      title: t('estop.confirmResumeTitle'),
      message: t('estop.confirmResumeMsg'),
      confirmText: t('estop.slideResume'),
      requireSlide: true,
      dangerSlide: false,
      onConfirm: () => clearEmergencyStop(false),
    });
  } else {
    openConfirmModal({
      title: t('estop.confirmStopTitle'),
      message: t('estop.confirmStopMsg'),
      confirmText: t('estop.slideStop'),
      requireSlide: true,
      dangerSlide: true,
      onConfirm: () => activateEmergencyStop(15 * 60),
    });
  }
}

function recalcFlow() {
  const totalFlow = state.zones.reduce((sum, z) => sum + (z.isOpen ? z.flowLpm : 0), 0);
  state.sensors.flowRate = Math.round(totalFlow * 10) / 10;
}

function showAuthOverlay(errMsg = '') {
  const overlay = document.getElementById('authLoginOverlay');
  if (!overlay) return;
  const userEl = document.getElementById('loginUsername');
  const passEl = document.getElementById('loginPassword');
  const errEl = document.getElementById('loginErrorMsg');
  const submitBtn = document.getElementById('loginSubmitBtn');

  if (!errMsg) {
    if (userEl) userEl.value = '';
    if (passEl) passEl.value = '';
  }
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = t('auth.submit');
  }
  if (errEl) {
    errEl.hidden = !errMsg;
    errEl.textContent = errMsg || '';
  }
  document.body.classList.add('auth-locked');
  overlay.hidden = false;
  lucide.createIcons();
}

function hideAuthOverlay() {
  const overlay = document.getElementById('authLoginOverlay');
  if (!overlay) return;
  document.body.classList.remove('auth-locked');
  overlay.hidden = true;
  const errEl = document.getElementById('loginErrorMsg');
  if (errEl) {
    errEl.hidden = true;
    errEl.textContent = '';
  }
  const submitBtn = document.getElementById('loginSubmitBtn');
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = t('auth.submit');
  }
}

function logoutAuth() {
  disconnectMqtt();
  state.loggedIn = false;
  state.simMode = false;
  state.mqttConfig.username = '';
  state.mqttConfig.password = '';
  resetLiveTelemetryForRealMode(true);
  saveState();
  rebuildCharts();
  renderAll();
  showAuthOverlay();
}

// ---------------- MQTT Integration ----------------
function publishMqtt(subtopic, payloadObj, opts = {}) {
  const prefix = state.mqttConfig.topicPrefix.replace(/\/+$/, '');
  const topic = `${prefix}/${subtopic}`;
  const payload = JSON.stringify(payloadObj);

  if (mqttClient && mqttConnected) {
    mqttClient.publish(topic, payload, { qos: 0, retain: Boolean(opts.retain) });
    logMqttConsole('PUB', topic, payload);
  } else if (!state.simMode) {
    logMqttConsole('QUEUE', topic, payload);
  } else {
    logMqttConsole('SIM-PUB', topic, payload);
  }
}

function syncAppConfigToCloud() {
  if (state.simMode || !mqttClient || !mqttConnected) return;
  const payload = {
    senderId: WEB_SESSION_ID,
    updatedAt: Date.now(),
    mode: state.mode,
    city: state.city,
    rules: state.rules,
    v2Config: state.v2Config,
    zones: state.zones.map((z) => ({
      id: z.id,
      name: z.name,
      plantType: z.plantType,
      plantPresetId: z.plantPresetId,
      plantCategory: z.plantCategory,
      plantCareTip: z.plantCareTip,
      relayGpio: z.relayGpio,
      hasSensor: z.hasSensor !== false,
      sensorGpio: z.hasSensor !== false ? z.sensorGpio : null,
      minMoisture: z.minMoisture,
      maxMoisture: z.maxMoisture,
      soilDryRaw: z.soilDryRaw,
      soilWetRaw: z.soilWetRaw,
      smartMode: z.hasSensor !== false ? Boolean(z.smartMode) : false,
      defaultTime: z.defaultTime,
      selectedDuration: z.selectedDuration,
      flowLpm: z.flowLpm,
    })),
    schedules: state.schedules.filter((s) => !s.fromSim),
  };
  publishMqtt('app/config', payload, { retain: true });
  publishMqtt('hardware/config', {
    zones: state.zones.map((z) => ({
      id: z.id,
      r: Number(z.relayGpio) || 0,
      s: z.hasSensor !== false ? (Number(z.sensorGpio) || 0) : 0,
    })),
  }, { retain: true });
}

function getEspLinkStatus(nowMs = Date.now()) {
  if (state.simMode) return 'sim';
  if (!mqttConnected) return 'disconnected';
  if (state.esp.online) return 'online';
  if (espLwtOffline) return 'offline';
  if (mqttConnectedAtMs > 0 && nowMs - mqttConnectedAtMs < ESP_INITIAL_PROBE_MS) {
    return 'checking';
  }
  return 'offline';
}

function renderEspConnectionUi(nowMs = Date.now()) {
  const status = getEspLinkStatus(nowMs);
  const pill = document.getElementById('espStatusPill');
  const pillText = document.getElementById('espStatusPillText');
  const banner = document.getElementById('globalOfflineBanner');
  const bannerTitle = document.getElementById('globalOfflineTitle');
  const bannerDesc = document.getElementById('globalOfflineDesc');
  const reconnectLabel = document.getElementById('globalReconnectEspLabel');
  const connStateEl = document.getElementById('mqttConnState');

  if (reconnectLabel) {
    reconnectLabel.textContent = t('esp.reconnectBtn');
  }

  const secSinceBeat = lastEspHeartbeatMs > 0 ? Math.max(0, Math.floor((nowMs - lastEspHeartbeatMs) / 1000)) : 0;
  const secSinceConn = mqttConnectedAtMs > 0 ? Math.max(0, Math.floor((nowMs - mqttConnectedAtMs) / 1000)) : 0;

  if (pill && pillText) {
    pill.classList.remove('is-online', 'is-checking', 'is-offline', 'is-sim');
    if (status === 'sim') {
      pill.classList.add('is-sim');
      pillText.textContent = t('esp.simBadge');
      pill.title = t('mqtt.simState');
    } else if (status === 'online') {
      pill.classList.add('is-online');
      pillText.textContent = t('esp.online');
      const rssiPart = typeof state.esp.rssi === 'number' ? `RSSI ${state.esp.rssi} dBm • ` : '';
      pill.title = `${rssiPart}${secSinceBeat}s`;
    } else if (status === 'checking') {
      pill.classList.add('is-checking');
      pillText.textContent = t('esp.checking');
      pill.title = t('mqtt.waitingEsp');
    } else if (status === 'disconnected') {
      pill.classList.add('is-offline');
      pillText.textContent = t('esp.brokerDisconnected');
      pill.title = t('mqtt.disconnectedState');
    } else {
      pill.classList.add('is-offline');
      pillText.textContent = t('esp.offline');
      pill.title = t('esp.offlineBannerTitle');
    }
  }

  if (banner && bannerTitle && bannerDesc) {
    const showBanner = !state.simMode && (status === 'offline' || status === 'disconnected');
    banner.hidden = !showBanner;
    banner.classList.toggle('is-collapsed', offlineBannerCollapsed);
    const toggleBtn = document.getElementById('globalOfflineToggleBtn');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(!offlineBannerCollapsed));
    }
    if (showBanner) {
      bannerTitle.textContent = t('esp.offlineBannerTitle');
      if (status === 'disconnected') {
        bannerDesc.textContent = t('esp.offlineBannerDescBroker');
      } else if (espLwtOffline || espOfflineReason === 'LWT') {
        bannerDesc.textContent = t('esp.offlineBannerDescLwt');
      } else if (lastEspHeartbeatMs > 0) {
        bannerDesc.textContent = t('esp.offlineBannerDescTimeout').replace('{sec}', String(secSinceBeat));
      } else {
        bannerDesc.textContent = t('esp.offlineBannerDescProbe').replace('{sec}', String(secSinceConn));
      }
    }
  }

  if (connStateEl) {
    if (status === 'sim') connStateEl.textContent = t('mqtt.simState');
    else if (status === 'online') connStateEl.textContent = `${t('esp.online')} (${secSinceBeat}s)`;
    else if (status === 'checking') connStateEl.textContent = t('mqtt.waitingEsp');
    else if (status === 'disconnected') connStateEl.textContent = t('mqtt.disconnectedState');
    else connStateEl.textContent = t('esp.offline');
  }
}

function markEspOnline(nowMs = Date.now()) {
  lastEspHeartbeatMs = nowMs;
  espLwtOffline = false;
  if (!state.esp.online) {
    state.esp.online = true;
    if (espOfflineAlerted) {
      pushAlert('INFO', 'NETWORK_RESTORED', 0, getLang() === 'en' ? 'ESP32 reconnected and sending live packets.' : 'ESP32 đã kết nối lại và đang gửi dữ liệu trực tiếp.');
      showToast(t('esp.backOnlineToast'), 'success');
    }
    espOfflineAlerted = false;
    renderEspConnectionUi(nowMs);
  }
}

function markEspOffline(reason = 'TIMEOUT') {
  const wasOnline = state.esp.online;
  state.esp.online = false;
  espOfflineReason = reason;
  liveWaterInflightSec = 0;
  pendingValveCmds.clear();
  state.zones.forEach((z) => {
    z.isOpen = false;
    z.remainingSec = 0;
    z.phaseRemainingSec = 0;
  });
  if (wasOnline || !espOfflineAlerted) {
    espOfflineAlerted = true;
    offlineBannerCollapsed = false;
    const isEn = getLang() === 'en';
    const msg =
      reason === 'LWT'
        ? (isEn ? 'ESP32 disconnected unexpectedly (LWT).' : 'ESP32 ngắt kết nối đột ngột (LWT).')
        : reason === 'BROKER_CLOSED'
        ? (isEn ? 'MQTT Broker connection lost.' : 'Mất kết nối tới MQTT Broker.')
        : reason === 'PROBE_TIMEOUT'
        ? (isEn ? 'No live packet received from ESP32 after connecting to Broker.' : 'Đã nối Broker nhưng không nhận được gói tin sống nào từ ESP32.')
        : (isEn ? 'No heartbeat from ESP32 for over 15 seconds.' : 'Quá 15 giây không nhận được gói tin từ ESP32.');
    pushAlert('WARN', 'ESP32_OFFLINE', 0, msg);
    showToast(t('esp.wentOfflineToast'), 'error');
  }
  recalcFlow();
  renderAll();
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
  state.simMode = false;
  resetLiveTelemetryForRealMode();
  document.getElementById('simModeToggle').checked = false;
  saveState();
  rebuildCharts();
  renderAll();
  statusEl.textContent = 'Đang kết nối Broker...';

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
    mqttConnectedAtMs = Date.now();
    lastEspHeartbeatMs = 0;
    espLwtOffline = false;
    espOfflineAlerted = false;
    espOfflineReason = 'PROBE_TIMEOUT';
    pendingValveCmds.clear();
    state.simMode = false;
    state.loggedIn = true;
    state.esp.online = false;
    document.getElementById('simModeToggle').checked = false;
    statusEl.textContent = t('mqtt.waitingEsp');
    mqttClient.subscribe(`${prefix}/sensors`);
    mqttClient.subscribe(`${prefix}/status`);
    mqttClient.subscribe(`${prefix}/state`);
    mqttClient.subscribe(`${prefix}/alert`);
    mqttClient.subscribe(`${prefix}/app/config`);
    mqttClient.subscribe(`${prefix}/history/d/+`);
    saveState();
    hideAuthOverlay();
    renderEspConnectionUi();
    addLog('mqtt', `Đã kết nối MQTT Broker (${cfg.brokerUrl}), đang chờ gói tin từ ESP32.`);
    showToast('Đã nối MQTT Broker — Đang chờ tín hiệu ESP32');
  });

  mqttClient.on('message', (topic, message) => {
    const text = message.toString();
    logMqttConsole('SUB', topic, text);
    try {
      const data = JSON.parse(text);
      if (topic.endsWith('/sensors')) {
        markEspOnline();
        if (typeof data.airTemp === 'number') state.sensors.airTemp = data.airTemp;
        if (typeof data.airHum === 'number') state.sensors.airHum = data.airHum;
        if (typeof data.lightLux === 'number') state.sensors.lightLux = data.lightLux;
        if (typeof data.isRaining === 'boolean') state.sensors.isRaining = data.isRaining;
        if (typeof data.tankLevel === 'number') state.sensors.tankLevel = data.tankLevel;
        if (typeof data.flowRate === 'number') state.sensors.flowRate = data.flowRate;
        if (Array.isArray(data.soil)) {
          let hasNumeric = false;
          data.soil.forEach((val, idx) => {
            const z = state.zones.find((item) => item.id === idx + 1);
            if (!z) return;
            if (z.hasSensor === false || val === null) {
              z.soilMoisture = null;
            } else if (typeof val === 'number' && !Number.isNaN(val)) {
              z.soilMoisture = val;
              hasNumeric = true;
            }
          });
          if (hasNumeric && !state.simMode) {
            recordRealHourlyMoisture();
            updateChartsData();
            renderHistoryToolbarAndPills();
            if (historyViewState.popoverOpen) renderHistoryCalendar();
          }
        }
        if (Array.isArray(data.soilRaw)) {
          data.soilRaw.forEach((rv, idx) => {
            const z = state.zones.find((item) => item.id === idx + 1);
            if (!z) return;
            z.soilRaw = z.hasSensor === false || rv === null || typeof rv !== 'number' || Number.isNaN(rv)
              ? null
              : Math.round(rv);
          });
        }
        if (activeValveModalId !== null) {
          const mz = state.zones.find((item) => item.id === activeValveModalId);
          const rawEl = document.getElementById('modalCalRawVal');
          if (mz && rawEl) {
            rawEl.textContent = mz.soilRaw != null ? String(mz.soilRaw) : '--';
          }
        }
        renderAll();
      } else if (topic.includes('/history/d/')) {
        if (!data || typeof data.d !== 'string' || !parseDateKey(data.d)) return;
        const todayYmd = formatDateKey();
        const age = diffDaysKey(data.d, todayYmd);
        if (age < 0 || age >= HISTORY_RETENTION_DAYS) return;
        const rec = createEmptyDayRecord(data.d);
        rec.waterSec = Math.max(0, Math.round(Number(data.w) || 0));
        rec.hasWaterRecord = true;
        if (Array.isArray(data.wz)) {
          data.wz.forEach((secVal, idx) => {
            const zid = idx + 1;
            rec.waterByZone[zid] = Math.max(0, Math.round(Number(secVal) || 0));
          });
        }
        if (Array.isArray(data.m)) {
          data.m.forEach((arr, idx) => {
            const zid = idx + 1;
            if (!Array.isArray(arr)) return;
            rec.hourlyMoisture[zid] = Array.from({ length: 24 }, (_, h) => {
              const v = arr[h];
              return typeof v === 'number' && !Number.isNaN(v) ? v : null;
            });
          });
          rec.hasMoistureRecord = hasDayMoistureData(rec);
        }
        realHistoryByDate[data.d] = rec;
        if (data.d === todayYmd) {
          liveWaterInflightSec = 0;
        }
        saveRealHistory();
        if (!state.simMode) {
          updateChartsData();
          renderHistoryToolbarAndPills();
          if (historyViewState.popoverOpen) renderHistoryCalendar();
        }
      } else if (topic.endsWith('/state')) {
        markEspOnline();
        if (typeof data.emergencyStop === 'boolean') {
          if (data.emergencyStop) {
            const remSec = typeof data.emergencyRemainingSec === 'number' && data.emergencyRemainingSec > 0
              ? data.emergencyRemainingSec
              : 0;
            state.emergencyStopUntil = remSec > 0 ? Date.now() + remSec * 1000 : Date.now() + 1000;
          } else {
            state.emergencyStopUntil = 0;
          }
        }
        if (Array.isArray(data.zones)) {
          data.zones.forEach((rz) => {
            const z = state.zones.find((item) => item.id === rz.id);
            if (!z) return;
            const openState = Boolean(rz.open);
            z.isOpen = openState;
            if (!openState) {
              z.remainingSec = 0;
            } else if (typeof rz.remainingSec === 'number' && Number.isFinite(rz.remainingSec)) {
              z.remainingSec = Math.max(0, Math.round(rz.remainingSec));
            } else if (!(z.remainingSec > 0)) {
              z.remainingSec = Math.max(60, (Number(z.selectedDuration) || 10) * 60);
            }
            if (typeof rz.phaseRemainingSec === 'number' && Number.isFinite(rz.phaseRemainingSec)) {
              z.phaseRemainingSec = Math.max(0, Math.round(rz.phaseRemainingSec));
            } else if (openState) {
              z.phaseRemainingSec = z.remainingSec;
            } else {
              z.phaseRemainingSec = 0;
            }
            if (typeof rz.phase === 'string') z.phase = rz.phase;
            if (typeof rz.fault === 'string') z.faultCode = rz.fault;
            if (typeof rz.faultCount === 'number') z.faultCount = rz.faultCount;
            if (typeof rz.rainDetected === 'boolean') z.rainDetected = rz.rainDetected;
            if (typeof rz.smart === 'boolean' && z.hasSensor !== false) z.smartMode = rz.smart;
            if (typeof rz.dryRaw === 'number' && Number.isFinite(rz.dryRaw)) z.soilDryRaw = Math.round(rz.dryRaw);
            if (typeof rz.wetRaw === 'number' && Number.isFinite(rz.wetRaw)) z.soilWetRaw = Math.round(rz.wetRaw);

            const pending = pendingValveCmds.get(z.id);
            if (pending && openState === pending.targetOpen) {
              pendingValveCmds.delete(z.id);
              if (openState) {
                addLog('valve', `ESP32 xác nhận mở Van ${z.id} (${z.name}) — ${Math.max(1, Math.round(z.remainingSec / 60))} phút [${pending.source || 'Thủ công'}].`);
                showToast(getLang() === 'en' ? `Opened ${z.name}` : `Đã mở ${z.name}`, 'success');
              } else {
                addLog('valve', `ESP32 xác nhận đóng Van ${z.id} (${z.name}) [${pending.source || 'Thủ công'}].`);
                showToast(getLang() === 'en' ? `Closed ${z.name}` : `Đã đóng ${z.name}`);
              }
            }
          });
        }
        if (activeValveModalId !== null) {
          const mz = state.zones.find((item) => item.id === activeValveModalId);
          if (mz) {
            const dryEl = document.getElementById('modalCalDryVal');
            const wetEl = document.getElementById('modalCalWetVal');
            const badgeEl = document.getElementById('modalCalBadge');
            if (dryEl) dryEl.textContent = String(mz.soilDryRaw);
            if (wetEl) wetEl.textContent = String(mz.soilWetRaw);
            if (badgeEl) {
              const isCal = mz.soilDryRaw !== DEFAULT_SOIL_DRY_RAW || mz.soilWetRaw !== DEFAULT_SOIL_WET_RAW;
              badgeEl.textContent = isCal ? t('valveModal.calBadgeCalibrated') : t('valveModal.calBadgeDefault');
              badgeEl.className = isCal ? 'badge badge-green' : 'badge';
            }
          }
        }
        recalcFlow();
        saveState();
        renderAll();
      } else if (topic.endsWith('/alert')) {
        const zNum = Number(data.zone || 1);
        const code = String(data.code || 'ESP32_ALERT');
        const isEn = getLang() === 'en';
        const alertTextMap = {
          CAL_DRY_SAVED: isEn ? `Valve ${zNum}: Saved dry (0%) calibration point to ESP32 NVS.` : `Van ${zNum}: Đã lưu mốc khô (0%) vào NVS ESP32.`,
          CAL_WET_SAVED: isEn ? `Valve ${zNum}: Saved wet (100%) calibration point to ESP32 NVS.` : `Van ${zNum}: Đã lưu mốc ướt (100%) vào NVS ESP32.`,
          CAL_SAVED: isEn ? `Valve ${zNum}: Saved 2-point soil calibration to ESP32 NVS.` : `Van ${zNum}: Đã lưu hiệu chuẩn 2 điểm vào NVS ESP32.`,
          CAL_RESET_DEFAULT: isEn ? `Valve ${zNum}: Reset soil calibration to default (3200 / 1200).` : `Van ${zNum}: Đã đặt lại hiệu chuẩn mặc định (3200 / 1200).`,
          CAL_INVALID_RANGE: isEn ? `Valve ${zNum}: Invalid calibration reading (must be 100–4000 and Dry ≥ Wet + 300).` : `Van ${zNum}: Giá trị hiệu chuẩn không hợp lệ (cần trong 100–4000 và Khô ≥ Ướt + 300).`,
          INVALID_THRESHOLD_GAP: isEn ? `Valve ${zNum}: ESP32 rejected thresholds (min/max gap must be ≥ 10%).` : `Van ${zNum}: ESP32 từ chối ngưỡng ẩm (khoảng chênh phải ≥ 10%).`,
        };
        const msg = alertTextMap[code] || `ESP32 [${code}] tại Van ${zNum}`;
        pushAlert(data.level || 'WARN', code, zNum, msg);
        if (alertTextMap[code]) showToast(msg);
        renderAll();
      } else if (topic.endsWith('/app/config')) {
        if (state.simMode || data.senderId === WEB_SESSION_ID) return;
        if (Array.isArray(data.zones)) {
          const prevById = new Map(state.zones.map((item) => [item.id, item]));
          state.zones = data.zones.map((cz, idx) => {
            const prev = prevById.get(cz.id);
            const hasSensor = typeof cz.hasSensor === 'boolean' ? cz.hasSensor : true;
            const relayGpio = Number(cz.relayGpio || ESP32_RELAY_GPIOS[idx % ESP32_RELAY_GPIOS.length]);
            const sensorGpio = hasSensor
              ? Number(cz.sensorGpio || ESP32_SENSOR_ADC1_GPIOS[idx % ESP32_SENSOR_ADC1_GPIOS.length])
              : null;
            const gapFixed = enforceMinGap(cz.minMoisture, cz.maxMoisture);
            const dryVal = Number(cz.soilDryRaw);
            const wetVal = Number(cz.soilWetRaw);
            const validCal =
              Number.isFinite(dryVal) &&
              Number.isFinite(wetVal) &&
              dryVal >= 100 &&
              dryVal <= 4000 &&
              wetVal >= 100 &&
              wetVal <= 4000 &&
              dryVal >= wetVal + MIN_SOIL_CAL_SPAN;
            return {
              ...structuredClone(DEFAULT_STATE.zones[0]),
              ...cz,
              minMoisture: gapFixed.minMoisture,
              maxMoisture: gapFixed.maxMoisture,
              soilDryRaw: validCal ? Math.round(dryVal) : (prev ? prev.soilDryRaw : DEFAULT_SOIL_DRY_RAW),
              soilWetRaw: validCal ? Math.round(wetVal) : (prev ? prev.soilWetRaw : DEFAULT_SOIL_WET_RAW),
              relayGpio,
              hasSensor,
              sensorGpio,
              gpioPin: `GPIO ${relayGpio}`,
              smartMode: hasSensor ? Boolean(cz.smartMode) : false,
              soilMoisture: hasSensor && prev ? prev.soilMoisture : null,
              soilRaw: hasSensor && prev ? prev.soilRaw : null,
              isOpen: prev ? prev.isOpen : false,
              remainingSec: prev ? prev.remainingSec : 0,
              phase: prev ? prev.phase : 'IDLE',
              phaseRemainingSec: prev ? prev.phaseRemainingSec : 0,
              faultCode: prev ? prev.faultCode : 'NONE',
              faultCount: prev ? prev.faultCount : 0,
              rainDetected: prev ? prev.rainDetected : false,
              simNoWaterFault: false,
            };
          });
        }
        if (Array.isArray(data.schedules)) {
          const zSet = new Set(state.zones.map((item) => item.id));
          state.schedules = data.schedules.filter((s) => zSet.has(s.zoneId));
        }
        if (data.rules && typeof data.rules === 'object') {
          state.rules = { ...state.rules, ...data.rules };
        }
        if (data.v2Config && typeof data.v2Config === 'object') {
          state.v2Config = { ...state.v2Config, ...data.v2Config };
        }
        if (typeof data.mode === 'string') state.mode = data.mode;
        if (typeof data.city === 'string') {
          const nextCity = resolveCityKey(data.city);
          const cityChanged = nextCity !== state.city;
          state.city = nextCity;
          if (cityChanged) fetchWeather();
        }
        saveState();
        rebuildCharts();
        renderAll();
        showToast(
          getLang() === 'en'
            ? `Synced configuration (${state.zones.length} valves) from EMQX!`
            : `Đã đồng bộ cấu hình (${state.zones.length} van) từ EMQX!`
        );
      } else if (topic.endsWith('/status')) {
        if (typeof data.rssi === 'number') state.esp.rssi = data.rssi;
        if (typeof data.uptime === 'number') state.esp.uptimeSec = data.uptime;
        if (data.online === false) {
          espLwtOffline = true;
          markEspOffline('LWT');
        }
      }
    } catch {
      // ignore non-JSON payloads
    }
  });

  mqttClient.on('error', (err) => {
    statusEl.textContent = 'Lỗi kết nối: ' + err.message;
    const overlay = document.getElementById('authLoginOverlay');
    if (overlay && !overlay.hidden) {
      const msg = getLang() === 'en'
        ? `Login failed: ${err.message}`
        : `Đăng nhập thất bại (kiểm tra tài khoản/mật khẩu hoặc mạng): ${err.message}`;
      disconnectMqtt();
      showAuthOverlay(msg);
    }
  });

  mqttClient.on('close', () => {
    const wasConnected = mqttConnected;
    mqttConnected = false;
    mqttConnectedAtMs = 0;
    lastEspHeartbeatMs = 0;
    pendingValveCmds.clear();
    liveWaterInflightSec = 0;
    if (!state.simMode) {
      if (state.esp.online || wasConnected) {
        markEspOffline('BROKER_CLOSED');
      } else {
        state.esp.online = false;
        state.zones.forEach((z) => {
          z.isOpen = false;
          z.remainingSec = 0;
        });
        renderEspConnectionUi();
      }
    }
    const overlay = document.getElementById('authLoginOverlay');
    const submitBtn = document.getElementById('loginSubmitBtn');
    if (overlay && !overlay.hidden && !wasConnected && submitBtn?.disabled) {
      const msg = getLang() === 'en'
        ? 'Could not connect to MQTT Broker. Please verify username and password.'
        : 'Không thể kết nối EMQX. Vui lòng kiểm tra lại tài khoản và mật khẩu.';
      disconnectMqtt();
      showAuthOverlay(msg);
    }
  });
}

function disconnectMqtt() {
  if (mqttClient) {
    mqttClient.end(true);
    mqttClient = null;
  }
  mqttConnected = false;
  mqttConnectedAtMs = 0;
  lastEspHeartbeatMs = 0;
  espLwtOffline = false;
  espOfflineAlerted = false;
  pendingValveCmds.clear();
  state.esp.online = false;
  liveWaterInflightSec = 0;
  if (!state.simMode) {
    state.zones.forEach((z) => {
      z.isOpen = false;
      z.remainingSec = 0;
    });
  }
  renderEspConnectionUi();
}

// ---------------- Simulation & v2 State Machine ----------------
function pushAlert(level, code, zoneId, message) {
  state.alerts.unshift({
    id: 'al_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6),
    time: nowTimeStr(),
    level,
    code,
    zoneId,
    message,
  });
  if (state.alerts.length > 30) state.alerts.pop();
  addLog('auto', message);
}

function getZonePhaseMeta(z) {
  const phase = z.phase || 'IDLE';
  const label = t(`phase.${phase}`) || phase;
  if (phase === 'FAULT_LOCKED') {
    return { label, pillClass: 'phase-fault', cardClass: 'is-fault' };
  }
  if (phase === 'FAULT_RETRY_WAIT' || phase === 'CHECK_INFILTRATION' || phase === 'WAIT_RAIN') {
    return { label, pillClass: 'phase-wait', cardClass: 'is-warn' };
  }
  if (phase === 'WATER_FULL' || phase === 'WATER_PRIME' || phase === 'WATER_REMAIN' || z.isOpen) {
    return { label, pillClass: 'phase-water', cardClass: 'is-open' };
  }
  if (z.rainDetected) {
    return { label: getLang() === 'en' ? 'Rain Detected' : 'Phát hiện mưa', pillClass: 'phase-rain', cardClass: '' };
  }
  return { label, pillClass: '', cardClass: '' };
}

function isAnyZoneLockedV2() {
  return state.zones.some((z) => z.phase === 'FAULT_LOCKED');
}

function hasActiveOpenValveV2() {
  return state.zones.some((z) => z.isOpen);
}

function resetFaults(zoneId = null) {
  const isEn = getLang() === 'en';
  state.zones.forEach((z) => {
    if (zoneId === null || z.id === zoneId) {
      z.phase = 'IDLE';
      z.phaseRemainingSec = 0;
      z.faultCode = 'NONE';
      z.faultCount = 0;
      z.remainingTwoThirdsSec = 0;
      z.infiltrationFromPrime = false;
      z.simNoWaterFault = false;
      z.isOpen = false;
      z.remainingSec = 0;
      if (z.soilMoisture <= 2) z.soilMoisture = 38;
    }
  });
  publishMqtt('fault/reset', zoneId === null ? { all: true } : { zone: zoneId });
  pushAlert(
    'INFO',
    'FAULT_RESET',
    zoneId || 0,
    isEn
      ? `Fault lock cleared${zoneId ? ` for Valve ${zoneId}` : ' for all zones'}.`
      : `Đã xác nhận & mở khóa lỗi${zoneId ? ` cho Van ${zoneId}` : ' toàn hệ thống'}.`
  );
  recalcFlow();
  saveState();
  renderAll();
  showToast(isEn ? 'Faults cleared!' : 'Đã reset lỗi hệ thống!');
}

function buildSystemConfigPayload() {
  const city = CITIES[resolveCityKey(state.city)] || CITIES.hanoi;
  return {
    infiltrationDelayMin: state.v2Config.infiltrationDelayMin,
    minMoistureDelta: state.v2Config.minMoistureDelta,
    waitRainMin: state.v2Config.waitRainMin,
    rainProbThreshold: state.rules.rainThreshold,
    faultRetryMin: state.v2Config.faultRetryMin,
    maxValveOnMin: state.v2Config.maxValveOnMin,
    emergencyDryPct: state.v2Config.emergencyDryPct,
    sequentialQueue: state.v2Config.sequentialQueue,
    middayGuard: Boolean(state.rules.middayGuard),
    lat: city.lat,
    lon: city.lon,
  };
}

function syncV2ConfigToEsp() {
  const isEn = getLang() === 'en';
  const payload = buildSystemConfigPayload();
  publishMqtt('system/config', payload);
  syncAppConfigToCloud();
  addLog(
    'mqtt',
    `Đồng bộ tham số an toàn xuống ESP32 (Ngấm ${payload.infiltrationDelayMin}p, Δ≥${payload.minMoistureDelta}%, Chờ mưa ${payload.waitRainMin}p).`,
    `Synced safety config to ESP32 (Infiltration ${payload.infiltrationDelayMin}m, Δ≥${payload.minMoistureDelta}%, RainWait ${payload.waitRainMin}m).`
  );
  showToast(isEn ? 'Saved & synced safety parameters!' : 'Đã lưu & đồng bộ tham số an toàn!');
}

function isMiddayHeatBlocked() {
  const hour = new Date().getHours();
  return Boolean(state.rules.middayGuard && hour >= 11 && hour <= 14 && state.weather.temp > 33);
}

function requestZoneCycleV2(z, durationMin = null, source = 'Tự động v2', options = {}) {
  if (!z || isEmergencyStopActive() || isAnyZoneLockedV2()) return false;
  if (z.phase !== 'IDLE') return false;
  if (!options.bypassTimeGuard && isMiddayHeatBlocked()) {
    addLog('auto', `Hoãn tưới Van ${z.id} (${z.name}): đang khung giờ trưa nắng gắt 11h–14h (${state.weather.temp}°C > 33°C) để tránh cháy lá.`);
    return false;
  }
  if (z.rainDetected) {
    addLog('auto', `Bỏ qua Van ${z.id} (${z.name}): phát hiện mưa từ cảm biến ẩm.`);
    return false;
  }
  if (!options.fixedSchedule && z.soilMoisture >= z.maxMoisture) {
    addLog('auto', `Bỏ qua Van ${z.id} (${z.name}): đất đã đủ ẩm (${Math.round(z.soilMoisture)}% ≥ ${z.maxMoisture}%).`);
    return false;
  }
  const baseMin = durationMin || z.selectedDuration || 10;
  const cappedMin = Math.min(baseMin, state.v2Config.maxValveOnMin);
  z.selectedDuration = cappedMin;
  z.fixedScheduleRun = Boolean(options.fixedSchedule);
  z.phase = 'QUEUED';
  z.phaseRemainingSec = 0;
  addLog('auto', `Đưa Van ${z.id} (${z.name}) vào hàng đợi tưới [${source}].`);
  return true;
}

function startZoneWateringFromQueueV2(z) {
  const w = state.weather;
  const useSmart = !z.fixedScheduleRun;
  const doPrime =
    useSmart &&
    state.rules.skipRain &&
    w.rainProb >= state.rules.rainThreshold &&
    z.soilMoisture < z.minMoisture;

  const adj = computeSmartAdjustment();
  const mult = useSmart ? (adj.skip ? 1 : adj.multiplier || 1) : 1;
  const maxSec = state.v2Config.maxValveOnMin * 60;
  const totalSec = Math.min(maxSec, Math.max(120, Math.round(z.selectedDuration * 60 * mult)));

  z.moistureBefore = z.soilMoisture;
  z.isOpen = true;
  if (doPrime) {
    const primeSec = Math.max(120, Math.round(totalSec / 3));
    z.remainingTwoThirdsSec = Math.max(0, totalSec - primeSec);
    z.remainingSec = primeSec;
    z.phase = 'WATER_PRIME';
    z.phaseRemainingSec = primeSec;
    addLog(
      'valve',
      `Van ${z.id} (${z.name}): Tưới mồi 1/3 (${Math.round(primeSec / 60)}p) vì dự báo mưa ${w.rainProb}% + đất khô ${Math.round(z.soilMoisture)}%.`
    );
  } else {
    z.remainingTwoThirdsSec = 0;
    z.remainingSec = totalSec;
    z.phase = 'WATER_FULL';
    z.phaseRemainingSec = totalSec;
    addLog('valve', `Mở Van ${z.id} (${z.name}) — ${Math.round(totalSec / 60)} phút.`);
  }
}

function advanceZoneV2BySeconds(z, dtSec) {
  if (!z) return;
  const cfg = state.v2Config;

  if (z.isOpen) {
    z.remainingSec = Math.max(0, z.remainingSec - dtSec);
    z.phaseRemainingSec = z.remainingSec;

    if (state.simMode) {
      recordSimWateringSec(z.id, dtSec);
      if (!z.simNoWaterFault) {
        if (z.hasSensor !== false && typeof z.soilMoisture === 'number') {
          const gain = Math.min(25, dtSec * 0.14);
          z.soilMoisture = Math.min(95, Math.round((z.soilMoisture + gain) * 10) / 10);
        }
        state.sensors.dailyLiters = Math.round((state.sensors.dailyLiters + (z.flowLpm / 60) * dtSec) * 100) / 100;
      }
    }

    const hitMax =
      state.mode !== 'manual' &&
      z.hasSensor !== false &&
      z.smartMode &&
      typeof z.soilMoisture === 'number' &&
      z.soilMoisture >= z.maxMoisture;
    if (z.remainingSec <= 0 || hitMax) {
      const prevPhase = z.phase;
      z.isOpen = false;
      z.remainingSec = 0;

      if (prevPhase === 'WATER_REMAIN' || z.hasSensor === false) {
        z.phase = 'IDLE';
        z.phaseRemainingSec = 0;
        z.remainingTwoThirdsSec = 0;
        z.faultCount = 0;
        z.faultCode = 'NONE';
        addLog(
          'valve',
          z.hasSensor === false
            ? `Van ${z.id} hoàn tất chu kỳ theo lịch.`
            : `Van ${z.id} hoàn tất xả nốt 2/3 chu kỳ.`
        );
      } else {
        z.infiltrationFromPrime = prevPhase === 'WATER_PRIME';
        z.phase = 'CHECK_INFILTRATION';
        z.phaseRemainingSec = cfg.infiltrationDelayMin * 60;
        addLog('auto', `Van ${z.id} đóng van — Bắt đầu chờ ngấm ${cfg.infiltrationDelayMin}p để kiểm tra ΔMoisture.`);
      }
    }
    return;
  }

  if (z.phase === 'CHECK_INFILTRATION') {
    z.phaseRemainingSec = Math.max(0, z.phaseRemainingSec - dtSec);
    if (z.phaseRemainingSec <= 0) {
      const delta = z.soilMoisture - (z.moistureBefore || 0);
      if (delta < cfg.minMoistureDelta) {
        z.faultCount = (z.faultCount || 0) + 1;
        if (z.faultCount === 1) {
          z.faultCode = 'NO_MOISTURE_RISE_WARN';
          z.phase = 'FAULT_RETRY_WAIT';
          z.phaseRemainingSec = cfg.faultRetryMin * 60;
          z.remainingTwoThirdsSec = 0;
          pushAlert(
            'WARN',
            'NO_MOISTURE_RISE_WARN',
            z.id,
            `Cảnh báo Van ${z.id}: sau ${cfg.infiltrationDelayMin}p độ ẩm chỉ tăng ${delta.toFixed(1)}% (< ${cfg.minMoistureDelta}%). Sẽ tự thử lại sau ${cfg.faultRetryMin}p.`
          );
        } else {
          z.faultCode = 'NO_MOISTURE_RISE_LOCKED';
          z.phase = 'FAULT_LOCKED';
          z.phaseRemainingSec = 0;
          z.remainingTwoThirdsSec = 0;
          state.zones.forEach((other) => {
            other.isOpen = false;
            other.remainingSec = 0;
            if (other.phase === 'QUEUED') other.phase = 'IDLE';
          });
          pushAlert(
            'LOCKED',
            'NO_MOISTURE_RISE_LOCKED',
            z.id,
            `KHÓA LỖI Van ${z.id}: thử lại lần 2 vẫn không tăng ẩm! Hệ thống đã ngắt toàn bộ van, vui lòng kiểm tra nguồn nước/van/ống/cảm biến.`
          );
        }
      } else {
        z.faultCount = 0;
        z.faultCode = 'NONE';
        if (z.infiltrationFromPrime) {
          if (z.soilMoisture >= z.maxMoisture) {
            z.phase = 'IDLE';
            z.phaseRemainingSec = 0;
            z.remainingTwoThirdsSec = 0;
            addLog('auto', `Van ${z.id}: đất đã đạt ngưỡng ẩm (${Math.round(z.soilMoisture)}%), hủy 2/3 còn lại.`);
          } else {
            z.phase = 'WAIT_RAIN';
            z.phaseRemainingSec = cfg.waitRainMin * 60;
            addLog('auto', `Van ${z.id}: ΔMoisture đạt +${delta.toFixed(1)}% — Chờ mưa tối đa ${cfg.waitRainMin}p (Rain Headroom).`);
          }
        } else {
          z.phase = 'IDLE';
          z.phaseRemainingSec = 0;
        }
      }
    }
  } else if (z.phase === 'WAIT_RAIN') {
    z.phaseRemainingSec = Math.max(0, z.phaseRemainingSec - dtSec);
    if (z.soilMoisture >= z.maxMoisture) {
      z.phase = 'IDLE';
      z.phaseRemainingSec = 0;
      z.remainingTwoThirdsSec = 0;
      addLog('auto', `Van ${z.id}: Mưa thật đã tới (${Math.round(z.soilMoisture)}%) — Hủy 2/3 còn lại.`);
    } else if (state.weather.rainProb < state.rules.rainThreshold) {
      const remSec = z.remainingTwoThirdsSec || Math.max(120, Math.round((z.selectedDuration * 60 * 2) / 3));
      z.remainingTwoThirdsSec = 0;
      if (cfg.sequentialQueue && hasActiveOpenValveV2()) {
        z.phase = 'QUEUED';
        z.phaseRemainingSec = remSec;
      } else {
        z.isOpen = true;
        z.remainingSec = remSec;
        z.phase = 'WATER_REMAIN';
        z.phaseRemainingSec = remSec;
        addLog('valve', `Van ${z.id}: % mưa hạ còn ${state.weather.rainProb}% — Xả sớm 2/3 còn lại (${Math.round(remSec / 60)}p).`);
      }
    } else if (z.phaseRemainingSec <= 0) {
      z.phase = 'IDLE';
      z.phaseRemainingSec = 0;
      z.remainingTwoThirdsSec = 0;
      addLog('auto', `Van ${z.id}: Hết ${cfg.waitRainMin}p mà dự báo mưa vẫn cao (${state.weather.rainProb}%) — Dừng ở 1/3 để chừa khoảng trống đón mưa (Rain Headroom).`);
    }
  } else if (z.phase === 'FAULT_RETRY_WAIT') {
    z.phaseRemainingSec = Math.max(0, z.phaseRemainingSec - dtSec);
    if (z.phaseRemainingSec <= 0) {
      z.phase = 'QUEUED';
      z.phaseRemainingSec = 0;
      addLog('auto', `Van ${z.id}: Hết ${cfg.faultRetryMin}p chờ — Tự động chạy thử lại lần 2.`);
    }
  }
}

function dispatchQueuedZonesV2() {
  if (isEmergencyStopActive() || isAnyZoneLockedV2()) return;
  state.zones.forEach((z) => {
    if (z.phase !== 'QUEUED') return;

    const isWetEnough =
      z.hasSensor !== false &&
      !z.fixedScheduleRun &&
      typeof z.soilMoisture === 'number' &&
      z.soilMoisture >= z.maxMoisture;
    const isMiddayBlocked =
      !z.fixedScheduleRun &&
      isMiddayHeatBlocked() &&
      (z.hasSensor === false || z.soilMoisture > state.v2Config.emergencyDryPct);

    if (z.rainDetected || isWetEnough || isMiddayBlocked) {
      z.phase = 'IDLE';
      z.phaseRemainingSec = 0;
      z.remainingTwoThirdsSec = 0;
      addLog('auto', `Hủy lệnh chờ Van ${z.id} (${z.name}): điều kiện hiện tại không cần/không an toàn để tưới.`);
      return;
    }

    if (state.v2Config.sequentialQueue && hasActiveOpenValveV2()) return;

    if (z.phaseRemainingSec > 0 && z.remainingTwoThirdsSec === 0) {
      z.isOpen = true;
      z.remainingSec = z.phaseRemainingSec;
      z.phase = 'WATER_REMAIN';
      addLog('valve', `Van ${z.id}: Tiếp tục tưới phần còn lại (${Math.ceil(z.phaseRemainingSec / 60)}p) từ hàng đợi.`);
    } else {
      startZoneWateringFromQueueV2(z);
    }
  });
}

function fastForwardSim(minutes) {
  if (!state.simMode) return;
  const totalSec = minutes * 60;
  const stepSec = 15;
  for (let s = 0; s < totalSec; s += stepSec) {
    state.esp.uptimeSec += stepSec;
    if (state.emergencyStopUntil > 0) {
      state.emergencyStopUntil -= stepSec * 1000;
      if (Date.now() >= state.emergencyStopUntil) {
        clearEmergencyStop(true);
      }
      continue;
    }
    state.zones.forEach((z) => advanceZoneV2BySeconds(z, stepSec));
    dispatchQueuedZonesV2();
  }
  recordSimHourlyMoisture();
  recalcFlow();
  saveState();
  updateChartsData();
  renderHistoryToolbarAndPills();
  renderAll();
  showToast(getLang() === 'en' ? `Fast-forwarded +${minutes} min` : `Đã tua nhanh giả lập +${minutes} phút`);
}

function runTick() {
  const nowMs = Date.now();
  const dtSec = Math.max(0.2, Math.min(10, (nowMs - lastWaterTickMs) / 1000));
  lastWaterTickMs = nowMs;
  state.esp.uptimeSec += 1;

  if (state.emergencyStopUntil > 0 && nowMs >= state.emergencyStopUntil) {
    clearEmergencyStop(true);
  }

  if (isEmergencyStopActive()) {
    recalcFlow();
    if (!isThemeTransitioning) {
      updateLiveTelemetryDom();
      renderFaultBanner();
    }
    return;
  }

  if (state.simMode) {
    state.zones.forEach((z) => {
      advanceZoneV2BySeconds(z, dtSec);
      if (z.hasSensor !== false && typeof z.soilMoisture === 'number' && !z.isOpen && z.phase === 'IDLE' && Math.random() < 0.06) {
        z.soilMoisture = Math.max(15, Math.round((z.soilMoisture - 0.1) * 10) / 10);
      }
      if (z.rainDetected && typeof z.soilMoisture === 'number' && z.soilMoisture < z.minMoisture) {
        z.rainDetected = false;
      }
    });

    if (state.mode !== 'manual' && !isAnyZoneLockedV2()) {
      // Outside schedules: emergency dry rescue (<= 25%) bypasses midday guard to save roots immediately
      state.zones.forEach((z) => {
        if (z.phase === 'IDLE' && !z.isOpen && !z.rainDetected) {
          if (hasValidSoilReading(z) && z.soilMoisture <= state.v2Config.emergencyDryPct) {
            requestZoneCycleV2(z, z.selectedDuration, 'Khô khẩn cấp', {
              bypassTimeGuard: true,
              fixedSchedule: !z.smartMode,
            });
          }
        }
      });

      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dayMap = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
      const today = dayMap[now.getDay()];
      const key = `${today}_${hhmm}`;
      if (key !== lastScheduleTriggerKey) {
        lastScheduleTriggerKey = key;
        state.schedules.forEach((s) => {
          if (s.enabled && s.time === hhmm && s.days.includes(today)) {
            const z = state.zones.find((item) => item.id === s.zoneId);
            if (!z) return;
            requestZoneCycleV2(
              z,
              s.duration,
              z.smartMode ? 'Lịch Thông minh' : 'Lịch cố định',
              { fixedSchedule: !z.smartMode }
            );
          }
        });
      }
    }

    dispatchQueuedZonesV2();
    if (nowMs - lastChartRefreshMs >= 5000) {
      lastChartRefreshMs = nowMs;
      recordSimHourlyMoisture();
      updateChartsData();
    }
  } else {
    // Check live ESP32 heartbeat & initial probe timeout (never auto-switch to simulation)
    if (mqttConnected && state.esp.online && lastEspHeartbeatMs > 0 && nowMs - lastEspHeartbeatMs >= ESP_HEARTBEAT_TIMEOUT_MS) {
      markEspOffline('TIMEOUT');
    } else if (
      mqttConnected &&
      !state.esp.online &&
      !espLwtOffline &&
      !espOfflineAlerted &&
      mqttConnectedAtMs > 0 &&
      nowMs - mqttConnectedAtMs >= ESP_INITIAL_PROBE_MS
    ) {
      markEspOffline('PROBE_TIMEOUT');
    }

    // Expire unacknowledged valve commands and revert UI toggle back to actual ESP32 state
    let cmdTimedOut = false;
    pendingValveCmds.forEach((pending, zId) => {
      if (nowMs - pending.sentAt >= VALVE_CMD_ACK_TIMEOUT_MS) {
        pendingValveCmds.delete(zId);
        cmdTimedOut = true;
      }
    });
    if (cmdTimedOut) {
      showToast(t('valve.ackTimeoutToast'), 'error');
      renderAll();
    }

    // Connected to real ESP32: track smooth inflight seconds without rounding drift (authoritative total comes from /history/d/<DD>)
    let anyOpen = false;
    state.zones.forEach((z) => {
      if (z.isOpen) {
        if (z.remainingSec > 0) z.remainingSec = Math.max(0, z.remainingSec - Math.round(dtSec));
        if (mqttConnected && state.esp.online) {
          liveWaterInflightSec += dtSec;
          anyOpen = true;
        }
      }
    });
    if (anyOpen && nowMs - lastChartRefreshMs >= 5000) {
      lastChartRefreshMs = nowMs;
      updateChartsData();
    }
    if (!isThemeTransitioning) {
      renderEspConnectionUi(nowMs);
    }
  }

  recalcFlow();
  if (!isThemeTransitioning) {
    updateLiveTelemetryDom();
    renderFaultBanner();
  }
}

// ---------------- Rendering ----------------
function resetLiveTelemetryForRealMode(clearZones = false) {
  state.esp.online = false;
  state.esp.rssi = null;
  state.esp.uptimeSec = 0;
  lastEspHeartbeatMs = 0;
  espLwtOffline = false;
  espOfflineAlerted = false;
  espOfflineReason = 'PROBE_TIMEOUT';
  pendingValveCmds.clear();
  state.sensors.flowRate = 0;
  state.sensors.dailyLiters = 0;
  state.alerts = [];
  liveWaterInflightSec = 0;
  lastWaterTickMs = Date.now();
  if (clearZones) {
    realHistoryByDate = {};
    try {
      localStorage.removeItem(HISTORY_REAL_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    state.zones = [];
    state.schedules = [];
    return;
  }
  state.zones.forEach((z) => {
    z.soilMoisture = null;
    z.isOpen = false;
    z.remainingSec = 0;
    z.phase = 'IDLE';
    z.phaseRemainingSec = 0;
    z.faultCode = 'NONE';
    z.faultCount = 0;
    z.rainDetected = false;
    z.simNoWaterFault = false;
    if (z.hasSensor === false) {
      z.smartMode = false;
      ensureDefaultSchedulesForZone(z);
    }
  });
}

function restoreSimDefaultsIfEmpty() {
  if (state.esp.rssi == null) {
    state.esp.rssi = DEFAULT_STATE.esp.rssi;
  }
  if (state.zones.length === 0) {
    state.zones = structuredClone(DEFAULT_STATE.zones);
  }
  state.zones.forEach((z, idx) => {
    if (z.hasSensor !== false && (typeof z.soilMoisture !== 'number' || Number.isNaN(z.soilMoisture))) {
      const def = DEFAULT_STATE.zones[idx];
      z.soilMoisture = def ? def.soilMoisture : 50;
    }
  });
}

function hasValidSoilReading(zone) {
  return (
    zone.hasSensor !== false &&
    typeof zone.soilMoisture === 'number' &&
    !Number.isNaN(zone.soilMoisture) &&
    (state.simMode || (zone.faultCode !== 'ADC_LOW' && zone.faultCode !== 'ADC_HIGH'))
  );
}

function formatSoilPct(zone) {
  return hasValidSoilReading(zone) ? `${Math.round(zone.soilMoisture)}%` : '--';
}

function getSoilBarPct(zone) {
  return hasValidSoilReading(zone) ? Math.min(100, Math.max(0, Math.round(zone.soilMoisture))) : 0;
}

function getZoneSensorStatus(zone) {
  const isEn = getLang() === 'en';
  if (zone.hasSensor === false) {
    return { label: isEn ? 'No sensor' : 'Không có cảm biến', badgeClass: 'badge-outline' };
  }
  if (!state.simMode && (zone.faultCode === 'ADC_LOW' || zone.faultCode === 'ADC_HIGH')) {
    return { label: isEn ? 'No sensor' : 'Chưa cắm cảm biến', badgeClass: 'badge-outline' };
  }
  if (!hasValidSoilReading(zone)) {
    return { label: isEn ? 'Waiting data' : 'Chờ dữ liệu', badgeClass: 'badge-outline' };
  }
  const m = Math.round(zone.soilMoisture);
  if (m < zone.minMoisture) {
    return { label: t('status.dry'), badgeClass: 'badge-amber' };
  }
  if (m > zone.maxMoisture) {
    return { label: t('status.high'), badgeClass: 'badge-cyan' };
  }
  return { label: t('status.ideal'), badgeClass: 'badge-green' };
}

function renderFaultBanner() {
  const banner = document.getElementById('globalFaultBanner');
  if (!banner) return;
  const locked = state.zones.filter((z) => z.phase === 'FAULT_LOCKED');
  const warn = state.zones.filter((z) => z.phase === 'FAULT_RETRY_WAIT');
  const affected = locked.length > 0 ? locked : warn;
  if (affected.length === 0) {
    banner.hidden = true;
    return;
  }
  const isEn = getLang() === 'en';
  const names = affected.map((z) => getZoneDisplayName(z)).join(', ');
  const titleEl = document.getElementById('globalFaultTitle');
  const descEl = document.getElementById('globalFaultDesc');
  if (locked.length > 0) {
    titleEl.textContent = isEn
      ? `LOCKED FAULT (${names})`
      : `KHÓA AN TOÀN DO LỖI (${names})`;
    descEl.textContent = isEn
      ? 'Check water supply, solenoid valve, pipe, or soil sensor wiring, then click Reset Fault.'
      : 'Hệ thống đã ngắt van. Vui lòng kiểm tra nguồn nước, van, đường ống hoặc dây cảm biến rồi bấm Reset lỗi.';
  } else {
    titleEl.textContent = isEn
      ? `Warning: Moisture did not rise (${names})`
      : `Cảnh báo: Không thấy tăng ẩm sau tưới (${names})`;
    descEl.textContent = isEn
      ? `Auto-retrying in ${Math.ceil((affected[0].phaseRemainingSec || 0) / 60)} min.`
      : `Đang chờ tự thử lại lần 2 sau ${Math.ceil((affected[0].phaseRemainingSec || 0) / 60)} phút.`;
  }
  banner.hidden = false;
}

function renderAlertsCenter() {
  const list = document.getElementById('alertsCenterList');
  if (!list) return;
  const isEn = getLang() === 'en';
  if (!state.alerts || state.alerts.length === 0) {
    list.innerHTML = `<div class="mini-item"><span class="muted">${isEn ? 'No active alerts or faults.' : 'Không có cảnh báo hoặc lỗi thiết bị nào.'}</span></div>`;
    return;
  }
  list.innerHTML = state.alerts
    .slice(0, 6)
    .map((al) => {
      const cls =
        al.level === 'LOCKED'
          ? 'badge-amber'
          : al.level === 'WARN'
          ? 'badge-amber'
          : 'badge-green';
      const styleAttr =
        al.level === 'LOCKED'
          ? 'style="background:var(--danger-soft);color:var(--danger);border-color:rgba(239,68,68,0.4)"'
          : '';
      return `
      <div class="mini-item alert-row-item">
        <div>
          <span class="badge ${cls} alert-badge-tag" ${styleAttr}>${escapeHtml(al.level)}</span>
          <strong style="margin-left:0.4rem">${escapeHtml(al.code)}</strong>
          <div class="muted" style="margin-top:0.2rem">${escapeHtml(al.message)}</div>
        </div>
        <span class="muted">${escapeHtml(al.time)}</span>
      </div>`;
    })
    .join('');
}

function renderZoneSensors() {
  const container = document.getElementById('zoneSensorsGrid');
  if (!container) return;

  if (state.zones.length === 0) {
    container.innerHTML = `<p class="muted" style="margin:0">${getLang() === 'en' ? 'No valves configured yet.' : 'Chưa cấu hình van nào.'}</p>`;
    return;
  }

  container.innerHTML = state.zones
    .map((z) => {
      const mText = formatSoilPct(z);
      const barPct = getSoilBarPct(z);
      const st = getZoneSensorStatus(z);
      const pm = getZonePhaseMeta(z);
      return `
      <div class="zone-sensor-card ${pm.cardClass}" id="zoneSensorCard-${z.id}">
        <div class="zone-sensor-top">
          <div class="zone-sensor-name">${escapeHtml(getZoneDisplayName(z))}</div>
          <span class="badge ${st.badgeClass}" id="zoneSensorStatus-${z.id}">${st.label}</span>
        </div>
        <div class="zone-phase-row">
          <span class="phase-pill ${pm.pillClass}" id="zonePhasePill-${z.id}">${escapeHtml(pm.label)}</span>
          ${
            z.phase === 'FAULT_LOCKED'
              ? `<button type="button" class="btn btn-emergency btn-reset-mini" data-reset-zone-fault="${z.id}">${t('action.reset')}</button>`
              : ''
          }
        </div>
        <div class="zone-sensor-reading">
          <span class="zone-sensor-val" id="zoneSensorVal-${z.id}">${mText}</span>
          <span class="muted">${z.smartMode ? t('mode.smartShort') : t('mode.schedShort')}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" id="zoneSensorBar-${z.id}" style="width:${barPct}%"></div>
        </div>
        <div class="zone-sensor-foot">
          <span>${t('status.threshold')}: <strong>${z.minMoisture}%–${z.maxMoisture}%</strong></span>
        </div>
      </div>`;
    })
    .join('');

  container.querySelectorAll('[data-reset-zone-fault]').forEach((btn) => {
    btn.addEventListener('click', () => resetFaults(Number(btn.dataset.resetZoneFault)));
  });
}

function updateLiveTelemetryDom() {
  updateEmergencyStopBtnDom();
  const openCount = state.zones.filter((z) => z.isOpen).length;

  const badge = document.getElementById('activeValvesBadge');
  badge.textContent = openCount;
  badge.classList.toggle('visible', openCount > 0);

  const locale = getLang() === 'en' ? 'en-US' : 'vi-VN';
  document.getElementById('currentDateTime').textContent = new Date().toLocaleString(locale, {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // Update per-zone sensor cards & valve countdowns without full DOM rebuild
  state.zones.forEach((z) => {
    const mText = formatSoilPct(z);
    const barPct = getSoilBarPct(z);
    const st = getZoneSensorStatus(z);

    const pm = getZonePhaseMeta(z);
    const zCard = document.getElementById(`zoneSensorCard-${z.id}`);
    if (zCard) {
      zCard.className = `zone-sensor-card ${pm.cardClass}`.trim();
    }
    const zPill = document.getElementById(`zonePhasePill-${z.id}`);
    if (zPill) {
      zPill.className = `phase-pill ${pm.pillClass}`.trim();
      zPill.textContent =
        !z.isOpen && z.phaseRemainingSec > 0
          ? `${pm.label} (${formatCountdown(z.phaseRemainingSec)})`
          : pm.label;
    }

    const zVal = document.getElementById(`zoneSensorVal-${z.id}`);
    if (zVal) zVal.textContent = mText;
    const zBar = document.getElementById(`zoneSensorBar-${z.id}`);
    if (zBar) zBar.style.width = `${barPct}%`;
    const zSt = document.getElementById(`zoneSensorStatus-${z.id}`);
    if (zSt) {
      zSt.textContent = st.label;
      zSt.className = `badge ${st.badgeClass}`;
    }

    const isPending = pendingValveCmds.has(z.id);
    const timerEl = document.getElementById(`valveTimer-${z.id}`);
    if (timerEl) {
      timerEl.textContent = isPending
        ? t('valve.sending')
        : z.isOpen
        ? `${t('status.remaining')} ${formatCountdown(z.remainingSec)}`
        : t('status.closed');
    }
    const moistEl = document.getElementById(`valveMoist-${z.id}`);
    if (moistEl) moistEl.textContent = mText;
    const barEl = document.getElementById(`valveBar-${z.id}`);
    if (barEl) barEl.style.width = `${barPct}%`;

    const modalTimerEl = document.getElementById(`modalValveTimer-${z.id}`);
    if (modalTimerEl) {
      modalTimerEl.textContent = isPending
        ? t('valve.sending')
        : z.isOpen
        ? `${t('status.remaining')} ${formatCountdown(z.remainingSec)}`
        : t('status.closed');
    }
    const modalMoistEl = document.getElementById(`modalValveMoist-${z.id}`);
    if (modalMoistEl) modalMoistEl.textContent = mText;
    const modalBarEl = document.getElementById(`modalValveBar-${z.id}`);
    if (modalBarEl) modalBarEl.style.width = `${barPct}%`;

    const qvRow = document.getElementById(`quickValveRow-${z.id}`);
    if (qvRow) {
      qvRow.classList.toggle('is-open', Boolean(z.isOpen));
      qvRow.classList.toggle('is-pending', isPending);
    }
    const qvMoist = document.getElementById(`quickValveMoist-${z.id}`);
    if (qvMoist) qvMoist.textContent = mText;
    const qvTimer = document.getElementById(`quickValveTimer-${z.id}`);
    if (qvTimer) {
      qvTimer.textContent = isPending
        ? t('valve.sending')
        : z.isOpen
        ? formatCountdown(z.remainingSec)
        : t('status.closedShort');
      qvTimer.className = `badge ${isPending ? 'badge-amber' : z.isOpen ? 'badge-green' : 'badge-outline'}`;
    }
    const qvToggle = document.getElementById(`quickValveToggle-${z.id}`);
    if (qvToggle && !isPending && qvToggle.checked !== Boolean(z.isOpen)) {
      qvToggle.checked = Boolean(z.isOpen);
    }
  });
}

function renderOverview() {
  const adj = computeSmartAdjustment();
  const isNightNow = state.weather.isDay === false;
  const wIconInfo = weatherCodeToVi(state.weather.code);
  const skyClass = getWeatherSkyClass(state.weather.code, !isNightNow);
  applyWeatherSkyClass(document.getElementById('smartBanner'), skyClass);

  const forecast = getEffectiveDailyForecast();
  const today = forecast[0];
  const rangeStr = today ? `${today.tMin}° / ${today.tMax}°` : '';

  document.getElementById('bannerCityBadge').textContent = getCityName(state.city);
  const bigTempEl = document.getElementById('bannerBigTemp');
  if (bigTempEl) bigTempEl.textContent = `${Math.round(Number(state.weather.temp) || 0)}°`;
  document.getElementById('bannerMultiplierBadge').textContent = `${t('weather.factor')} ${adj.badge}`;
  document.getElementById('bannerWeatherSummary').textContent = rangeStr ? `${wIconInfo.text}  ${rangeStr}` : wIconInfo.text;
  document.getElementById('bannerDecisionText').textContent = adj.reason;

  const iconEl = document.getElementById('bannerWeatherIcon');
  if (iconEl) iconEl.innerHTML = renderWeatherGlyphSvg(state.weather.code, isNightNow, 34);

  const bannerRainEl = document.getElementById('bannerRainVal');
  if (bannerRainEl) bannerRainEl.textContent = `${state.weather.rainProb}%`;
  const bannerWindEl = document.getElementById('bannerWindVal');
  if (bannerWindEl) bannerWindEl.textContent = `${state.weather.windSpeed} km/h`;
  const bannerHumEl = document.getElementById('bannerHumVal');
  if (bannerHumEl) bannerHumEl.textContent = `${Math.round(state.sensors.airHum)}%`;

  const stripEl = document.getElementById('bannerHourlyStrip');
  if (stripEl) {
    const hourly = getEffectiveHourlyWeather().slice(0, 12);
    stripEl.innerHTML = hourly
      .map(
        (h, idx) => `
      <div class="banner-hour-item${idx === 0 ? ' is-now' : ''}">
        <span class="banner-hour-time">${idx === 0 ? t('weather.now') : escapeHtml(h.hourLabel)}</span>
        <span class="banner-hour-glyph">${renderWeatherGlyphSvg(h.code, h.isDay === false, 24)}</span>
        <strong class="banner-hour-temp">${h.temp}°</strong>
        ${(Number(h.rainProb) || 0) >= 20 ? `<span class="banner-hour-rain">${Math.round(h.rainProb)}%</span>` : ''}
      </div>`
      )
      .join('');
  }

  renderZoneSensors();

  // Quick valves
  const qvContainer = document.getElementById('quickValvesList');
  if (state.zones.length === 0) {
    qvContainer.innerHTML = `<p class="muted" style="margin:0">${getLang() === 'en' ? 'No valves yet. Go to Valve Control to add one.' : 'Chưa có van nào. Vào Điều khiển van để thêm.'}</p>`;
  } else {
    qvContainer.innerHTML = state.zones
      .map(
        (z) => {
          const isPending = pendingValveCmds.has(z.id);
          return `
      <div class="quick-valve-row ${z.isOpen ? 'is-open' : ''} ${isPending ? 'is-pending' : ''}" id="quickValveRow-${z.id}">
        <div class="qv-left">
          <span class="qv-dot"></span>
          <div>
            <div class="qv-name">${escapeHtml(getZoneDisplayName(z))}</div>
            <div class="qv-meta">${z.hasSensor === false ? (getLang() === 'en' ? 'No sensor' : 'Không cảm biến') : `${t('status.soilMoisture')}: <strong id="quickValveMoist-${z.id}">${formatSoilPct(z)}</strong>`} • ${t('status.threshold')} ${z.minMoisture}%–${z.maxMoisture}%</div>
          </div>
        </div>
        <div class="qv-right">
          <span class="badge ${isPending ? 'badge-amber' : z.isOpen ? 'badge-green' : 'badge-outline'}" id="quickValveTimer-${z.id}">${isPending ? t('valve.sending') : z.isOpen ? formatCountdown(z.remainingSec) : t('status.closedShort')}</span>
          <label class="switch">
            <input type="checkbox" id="quickValveToggle-${z.id}" aria-label="${escapeHtml(getZoneDisplayName(z))}" ${z.isOpen ? 'checked' : ''} ${isPending ? 'disabled' : ''} data-quick-valve="${z.id}" />
            <span class="slider"></span>
          </label>
        </div>
      </div>`;
        }
      )
      .join('');
  }

  qvContainer.querySelectorAll('[data-quick-valve]').forEach((el) => {
    el.addEventListener('change', (e) => {
      toggleValve(Number(e.target.dataset.quickValve), e.target.checked, null, 'Thủ công');
    });
  });

  // Overview schedules
  const osList = document.getElementById('overviewSchedulesList');
  const activeScheds = state.schedules
    .filter((s) => s.enabled)
    .slice()
    .sort((a, b) => a.time.localeCompare(b.time) || a.zoneId - b.zoneId)
    .slice(0, 4);
  if (activeScheds.length === 0) {
    osList.innerHTML = `<p class="muted" style="margin:0">${t('sched.empty')}</p>`;
  } else {
    osList.innerHTML = activeScheds
      .map((s) => {
        const z = state.zones.find((item) => item.id === s.zoneId);
        return `
        <div class="mini-item">
          <div>
            <strong>${s.time}</strong> — ${escapeHtml(z ? getZoneDisplayName(z) : `${t('status.valvePrefix')} ${s.zoneId}`)}
            <div class="muted">${formatDaysCompact(s.days)} • ${s.duration} ${t('status.minute')}</div>
          </div>
          <span class="badge badge-green">${t('status.enabled')}</span>
        </div>`;
      })
      .join('');
  }

  // Overview logs
  const olList = document.getElementById('overviewLogsList');
  olList.innerHTML = state.logs
    .slice(0, 4)
    .map(
      (l) => `
      <div class="mini-item">
        <span>${escapeHtml(formatLogText(l))}</span>
        <span class="muted">${l.time}</span>
      </div>`
    )
    .join('');

  renderFaultBanner();
  renderAlertsCenter();
  lucide.createIcons();
}

function getGlobalModeDisplayLabel() {
  if (state.mode === 'manual') return t('mode.manual');
  const allSmart = state.zones.every((z) => z.smartMode);
  const allSched = state.zones.every((z) => !z.smartMode);
  if (allSmart) return t('mode.auto');
  if (allSched) return t('mode.schedule');
  return t('mode.custom');
}

function buildDefaultSchedulesForZone(zone, fromSim = false) {
  const preset = getPresetById(zone.plantPresetId);
  const slots =
    preset && Array.isArray(preset.schedules) && preset.schedules.length > 0
      ? preset.schedules
      : [
          {
            time: zone.defaultTime || '06:00',
            duration: zone.selectedDuration || 10,
            days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
          },
        ];

  const baseTs = Date.now();
  return slots.map((slot, idx) => ({
    id: `s_def_${zone.id}_${idx}_${baseTs}`,
    zoneId: zone.id,
    time: slot.time,
    duration: slot.duration,
    days: [...slot.days],
    smartSkip: true,
    enabled: true,
    autoGenerated: true,
    isDefault: true,
    fromSim: Boolean(fromSim),
    plantName: zone.plantType,
  }));
}

function ensureDefaultSchedulesForZone(zone) {
  const existing = state.schedules.filter((s) => s.zoneId === zone.id);
  if (existing.length > 0) {
    if (!existing.some((s) => s.enabled)) {
      existing[0].enabled = true;
    }
    return 0;
  }

  const created = buildDefaultSchedulesForZone(zone, Boolean(state.simMode));
  state.schedules.push(...created);
  return created.length;
}

function seedDefaultSchedulesForZones(zones) {
  let added = 0;
  (zones || []).forEach((z) => {
    if (!state.schedules.some((s) => s.zoneId === z.id)) {
      added += ensureDefaultSchedulesForZone(z);
    }
  });
  return added;
}

function setValveSmartMode(zone, targetSmart, onDone) {
  const zName = getZoneDisplayName(zone);
  const vPrefix = t('status.valvePrefix');
  const isEn = getLang() === 'en';
  if (targetSmart) {
    if (zone.hasSensor === false) {
      showToast(
        isEn
          ? 'This valve has no soil moisture sensor — attach a sensor in Valve Settings to enable Smart Auto.'
          : 'Van này chưa có cảm biến độ ẩm — hãy gắn thêm cảm biến trong Cài đặt van để bật Chế độ thông minh!'
      );
      if (onDone) onDone(false);
      return;
    }
    zone.smartMode = true;
    if (state.mode === 'manual') state.mode = 'auto';
    publishMqtt(`zone/${zone.id}/mode`, { smartMode: true });
    addLog('auto', `Van ${zone.id} (${zone.name}): bật chế độ Tự động thông minh.`, `Valve ${zone.id} (${zName}): switched to Smart Auto.`);
    showToast(isEn ? `Valve ${zone.id}: switched to Smart Auto` : `Van ${zone.id}: đã chuyển sang Tự động thông minh`);
    saveState();
    syncAppConfigToCloud();
    renderAll();
    if (onDone) onDone(true);
    return;
  }

  openConfirmModal({
    title: isEn ? `Switch Valve ${zone.id} to Scheduled` : `Chuyển Van ${zone.id} sang Theo lịch`,
    message: isEn
      ? `Turn off Smart Auto for "${zName}" and run strictly on irrigation schedules?`
      : `Bạn có chắc muốn tắt chế độ tự động thông minh của "${zone.name}" để chạy theo lịch hẹn không?`,
    confirmText: isEn ? 'Slide to switch to Scheduled' : 'Trượt để chuyển theo lịch',
    requireSlide: true,
    onConfirm: () => {
      zone.smartMode = false;
      if (state.mode === 'manual') state.mode = 'schedule';
      const added = ensureDefaultSchedulesForZone(zone);
      if (added > 0) {
        publishSchedulesToEsp();
      }
      publishMqtt(`zone/${zone.id}/mode`, { smartMode: false });
      addLog(
        'auto',
        `Van ${zone.id} (${zone.name}): chuyển sang Theo lịch hẹn${added > 0 ? ` (tự thêm ${added} lịch mặc định)` : ''}.`,
        `${vPrefix} ${zone.id} (${zName}): switched to Scheduled${added > 0 ? ` (added ${added} default schedule)` : ''}.`
      );
      showToast(
        isEn
          ? (added > 0 ? `Valve ${zone.id}: switched to Scheduled & synced schedule` : `Valve ${zone.id}: switched to Scheduled`)
          : (added > 0 ? `Van ${zone.id}: chuyển sang Theo lịch & đã cập nhật lịch tưới` : `Van ${zone.id}: đã chuyển sang Theo lịch hẹn`)
      );
      saveState();
      syncAppConfigToCloud();
      renderAll();
      if (onDone) onDone(true);
    },
    onCancel: () => {
      if (onDone) onDone(false);
    },
  });
}

function renderValves() {
  document.getElementById('globalModeLabel').textContent = getGlobalModeDisplayLabel();

  document.querySelectorAll('#modeSegmented .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === state.mode);
  });

  const grid = document.getElementById('valvesGrid');
  if (state.zones.length === 0) {
    grid.innerHTML = `
      <div class="card green-frame" style="grid-column:1/-1;text-align:center;padding:2rem">
        <p class="muted" style="margin:0 0 1rem">${getLang() === 'en' ? 'No valves configured yet.' : 'Chưa có van tưới nào được thêm.'}</p>
        <button type="button" class="btn btn-primary" id="emptyAddValveBtn">
          <i data-lucide="plus-circle"></i> ${t('action.addValve')}
        </button>
      </div>`;
    grid.querySelector('#emptyAddValveBtn')?.addEventListener('click', openAddValveModal);
    lucide.createIcons();
    return;
  }

  grid.innerHTML = state.zones
    .map((z) => {
      if (z.hasSensor === false) {
        z.smartMode = false;
      }
      const mText = formatSoilPct(z);
      const barPct = getSoilBarPct(z);
      const pm = getZonePhaseMeta(z);
      const phaseCountdown =
        !z.isOpen && z.phaseRemainingSec > 0
          ? ` (${formatCountdown(z.phaseRemainingSec)})`
          : '';
      const modeTitle = z.hasSensor === false
        ? (getLang() === 'en' ? 'Scheduled (No sensor)' : 'Theo lịch (Không cảm biến)')
        : (z.smartMode ? t('mode.auto') : t('mode.schedule'));
      const isPending = pendingValveCmds.has(z.id);
      return `
      <div class="card green-frame valve-card ${pm.cardClass} ${isPending ? 'is-pending' : ''}" data-open-valve-modal="${z.id}" role="button" tabindex="0">
        <div class="valve-top">
          <div>
            <h3 class="card-title">${escapeHtml(getZoneDisplayName(z))}</h3>
            <div class="muted" style="font-size:0.78rem;margin-top:2px">${escapeHtml(formatZonePinLabel(z.relayGpio, z.hasSensor !== false, z.sensorGpio))}</div>
          </div>
          <label class="switch" title="${t('valveModal.toggleLabel')}">
            <input type="checkbox" ${z.isOpen ? 'checked' : ''} ${isPending ? 'disabled' : ''} data-valve-toggle="${z.id}" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="zone-phase-row">
          <span class="phase-pill ${pm.pillClass}">${escapeHtml(pm.label + phaseCountdown)}</span>
          ${
            z.phase === 'FAULT_LOCKED'
              ? `<button type="button" class="btn btn-emergency btn-reset-mini" data-reset-valve-fault="${z.id}">${t('action.reset')}</button>`
              : ''
          }
        </div>

        <div class="valve-mode-row">
          <span class="valve-mode-title">${modeTitle}</span>
          <label class="switch" title="${z.hasSensor === false ? (getLang() === 'en' ? 'Attach a sensor to enable Smart Auto' : 'Cần gắn cảm biến để bật Thông minh') : 'Gạt bật: Thông minh | Gạt tắt: Theo lịch'}">
            <input type="checkbox" ${z.smartMode ? 'checked' : ''} ${z.hasSensor === false ? 'disabled' : ''} data-valve-mode="${z.id}" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="moisture-meter">
          <div class="moisture-row">
            <span>${z.hasSensor === false ? (getLang() === 'en' ? 'No soil sensor' : 'Không có cảm biến') : t('status.soilMoisture')}</span>
            <span class="moisture-val" id="valveMoist-${z.id}">${mText}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="valveBar-${z.id}" style="width:${barPct}%"></div>
          </div>
        </div>

        <div class="valve-timer-pill">
          <span>${getLang() === 'en' ? 'Valve status' : 'Trạng thái van'}</span>
          <span id="valveTimer-${z.id}">${isPending ? t('valve.sending') : z.isOpen ? t('status.remaining') + ' ' + formatCountdown(z.remainingSec) : t('status.closed')}</span>
        </div>
      </div>`;
    })
    .join('');

  grid.querySelectorAll('[data-reset-valve-fault]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      resetFaults(Number(btn.dataset.resetValveFault));
    });
  });

  grid.querySelectorAll('[data-open-valve-modal]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.switch') || e.target.closest('[data-reset-valve-fault]')) return;
      openValveSettingsModal(Number(card.dataset.openValveModal));
    });
    card.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.switch')) {
        e.preventDefault();
        openValveSettingsModal(Number(card.dataset.openValveModal));
      }
    });
  });

  grid.querySelectorAll('[data-valve-toggle]').forEach((el) => {
    el.addEventListener('change', (e) => {
      toggleValve(Number(e.target.dataset.valveToggle), e.target.checked, null, 'Thủ công');
    });
  });

  grid.querySelectorAll('[data-valve-mode]').forEach((el) => {
    el.addEventListener('change', (e) => {
      const z = state.zones.find((item) => item.id === Number(e.target.dataset.valveMode));
      if (!z) return;
      const wantSmart = e.target.checked;
      if (!wantSmart) {
        e.target.checked = true;
      }
      setValveSmartMode(z, wantSmart, (changed) => {
        if (!changed) e.target.checked = z.smartMode;
      });
    });
  });

  if (activeValveModalId !== null && !state.zones.some((z) => z.id === activeValveModalId)) {
    closeValveSettingsModal();
  }

  lucide.createIcons();
}

function openAddValveModal() {
  const modal = document.getElementById('addValveModal');
  if (!modal) return;
  const isEn = getLang() === 'en';
  if (state.zones.length >= MAX_DYNAMIC_ZONES) {
    showToast(isEn ? `Maximum ${MAX_DYNAMIC_ZONES} valves supported.` : `Tối đa ${MAX_DYNAMIC_ZONES} van tưới.`);
    return;
  }

  const usedRelay = state.zones.map((z) => z.relayGpio);
  const usedSensor = state.zones.filter((z) => z.hasSensor !== false).map((z) => z.sensorGpio);
  const nextRelay = ESP32_RELAY_GPIOS.find((p) => !usedRelay.includes(p)) ?? ESP32_RELAY_GPIOS[0];
  const nextSensor = ESP32_SENSOR_ADC1_GPIOS.find((p) => !usedSensor.includes(p)) ?? ESP32_SENSOR_ADC1_GPIOS[0];

  document.getElementById('addValveName').value = '';
  document.getElementById('addValveRelayGpio').innerHTML = buildGpioOptionsHtml(ESP32_RELAY_GPIOS, nextRelay, usedRelay);
  document.getElementById('addValveSensorGpio').innerHTML = buildGpioOptionsHtml(ESP32_SENSOR_ADC1_GPIOS, nextSensor, usedSensor);
  document.getElementById('addValveHasSensor').checked = true;
  document.getElementById('addValveSensorWrap').hidden = false;
  document.getElementById('addValveNoSensorNote').hidden = true;
  document.getElementById('addValveDuration').value = 10;

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  lucide.createIcons();
  activateModalFocus(modal);
}

function closeAddValveModal() {
  const modal = document.getElementById('addValveModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  releaseModalFocus(modal);
}

function deleteValveById(zoneId) {
  const idx = state.zones.findIndex((z) => z.id === zoneId);
  if (idx === -1) return;
  const z = state.zones[idx];
  const isEn = getLang() === 'en';
  openConfirmModal({
    title: isEn ? `Delete Valve ${z.id}` : `Xóa Van ${z.id}: ${z.name}`,
    message: isEn
      ? `Delete "${getZoneDisplayName(z)}" and all of its schedules?`
      : `Bạn có chắc muốn xóa "${z.name}" và các lịch tưới của van này không?`,
    confirmText: isEn ? 'Slide to delete valve' : 'Trượt để xóa van',
    requireSlide: true,
    dangerSlide: true,
    onConfirm: () => {
      state.zones.splice(idx, 1);
      state.schedules = state.schedules.filter((s) => s.zoneId !== zoneId);
      delete plantUiDrafts[zoneId];
      publishSchedulesToEsp();
      addLog('valve', `Đã xóa Van ${z.id} (${z.name}).`, `Deleted Valve ${z.id} (${z.name}).`);
      showToast(isEn ? `Deleted "${z.name}"` : `Đã xóa "${z.name}"`);
      saveState();
      syncAppConfigToCloud();
      closeValveSettingsModal();
      rebuildCharts();
      renderAll();
    },
  });
}

function openValveSettingsModal(zoneId) {
  const modal = document.getElementById('valveSettingsModal');
  if (!modal) return;
  delete plantUiDrafts[zoneId];
  activeValveModalId = zoneId;
  activeValveModalTab = 'care';
  renderValveSettingsModalBody();
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  activateModalFocus(modal);
}

function closeValveSettingsModal() {
  const modal = document.getElementById('valveSettingsModal');
  if (!modal) return;
  activeValveModalId = null;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  releaseModalFocus(modal);
}

function renderValveSettingsModalBody() {
  const body = document.getElementById('valveSettingsBody');
  const titleEl = document.getElementById('valveSettingsTitle');
  const subEl = document.getElementById('valveSettingsSub');
  if (!body || activeValveModalId === null) return;

  const z = state.zones.find((item) => item.id === activeValveModalId);
  if (!z) return;

  const draft = getZoneDraft(z);
  const isCustom = draft.selectedPreset === 'custom';
  const previewProfile = resolveDraftProfile(draft);
  const mText = formatSoilPct(z);
  const barPct = getSoilBarPct(z);
  const isCareTab = activeValveModalTab !== 'hardware';

  if (titleEl) titleEl.textContent = `${getLang() === 'en' ? 'Valve' : 'Cài đặt Van'} ${z.id}: ${getZoneDisplayName(z)}`;
  if (subEl) subEl.textContent = `${getZonePlantDisplayName(z)} • ${formatZonePinLabel(z.relayGpio, z.hasSensor !== false, z.sensorGpio)}`;

  const usedRelays = state.zones.filter((item) => item.id !== z.id).map((item) => item.relayGpio);
  const usedSensors = state.zones.filter((item) => item.id !== z.id && item.hasSensor !== false).map((item) => item.sensorGpio);

  body.innerHTML = `
    <div class="modal-tabs valve-modal-tabs" role="tablist">
      <button type="button" class="modal-tab ${isCareTab ? 'active' : ''}" data-valve-tab="care" role="tab" aria-selected="${isCareTab}">
        <i data-lucide="sprout"></i>
        <span>${t('valveModal.tabCare')}</span>
      </button>
      <button type="button" class="modal-tab ${!isCareTab ? 'active' : ''}" data-valve-tab="hardware" role="tab" aria-selected="${!isCareTab}">
        <i data-lucide="cpu"></i>
        <span>${t('valveModal.tabHardware')}</span>
      </button>
    </div>

    <div class="valve-tab-panel ${isCareTab ? 'active' : ''}" id="valveTabCare" role="tabpanel">
      <div class="valve-mode-row">
        <div class="valve-mode-info">
          <span class="valve-mode-title">${t('valveModal.toggleLabel')}</span>
          <span class="valve-mode-sub" id="modalValveTimer-${z.id}">${pendingValveCmds.has(z.id) ? t('valve.sending') : z.isOpen ? t('status.remaining') + ' ' + formatCountdown(z.remainingSec) : t('status.closed')}</span>
        </div>
        <label class="switch">
          <input type="checkbox" ${z.isOpen ? 'checked' : ''} ${pendingValveCmds.has(z.id) ? 'disabled' : ''} data-modal-valve-toggle="${z.id}" />
          <span class="slider"></span>
        </label>
      </div>

      <div class="valve-mode-row">
        <div class="valve-mode-info">
          <span class="valve-mode-title">${t('valveModal.modePrefix')} ${z.hasSensor === false ? (getLang() === 'en' ? 'Scheduled (No sensor)' : 'Theo lịch (Không cảm biến)') : (z.smartMode ? t('mode.auto') : t('mode.schedule'))}</span>
          <span class="valve-mode-sub">${z.hasSensor === false ? (getLang() === 'en' ? 'Attach a soil sensor in the Hardware tab and apply to enable Smart Auto' : 'Gắn cảm biến ẩm ở tab Phần cứng & Áp dụng để bật Chế độ thông minh') : (z.smartMode ? t('valveModal.smartHint') : t('valveModal.schedHint'))}</span>
        </div>
        <label class="switch">
          <input type="checkbox" ${z.smartMode ? 'checked' : ''} ${z.hasSensor === false ? 'disabled' : ''} data-modal-valve-mode="${z.id}" />
          <span class="slider"></span>
        </label>
      </div>

      <div class="moisture-meter">
        <div class="moisture-row">
          <span>${t('valveModal.currentMoisture')}</span>
          <span class="moisture-val" id="modalValveMoist-${z.id}">${mText}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" id="modalValveBar-${z.id}" style="width:${barPct}%"></div>
        </div>
      </div>

      <div class="form-group">
        <label for="modalZoneName">${t('valveModal.nameLabel')}</label>
        <input type="text" id="modalZoneName" maxlength="40" value="${escapeHtml(draft.name)}" />
      </div>

      <div class="plant-profile-box">
        <div class="plant-box-title">
          <i data-lucide="sprout" aria-hidden="true"></i>
          <span>${t('valveModal.plantBoxTitle')}</span>
        </div>
        <select id="modalPlantSelect">
          ${buildPlantSelectOptionsHtml(draft.selectedPreset)}
        </select>

        <div class="custom-plant-panel" ${isCustom ? '' : 'hidden'}>
          <div class="custom-plant-row">
            <input
              type="text"
              id="modalCustomPlantInput"
              value="${escapeHtml(draft.customName)}"
              placeholder="${t('valveModal.customPlaceholder')}"
            />
            <button type="button" class="btn btn-secondary" id="modalIdentifyBtn">${t('valveModal.identifyBtn')}</button>
          </div>
          <select id="modalArchetypeSelect">
            ${buildArchetypeOptionsHtml(draft.archetypeKey)}
          </select>
        </div>

        <div class="plant-preview-card" id="modalPlantPreview">
          ${renderPlantPreviewHtml(previewProfile, draft.loading)}
        </div>

        <label class="checkbox-row">
          <input type="checkbox" id="modalAutoSchedChk" ${draft.autoSched ? 'checked' : ''} />
          <span>${t('valveModal.autoSchedChk')}</span>
        </label>
      </div>

      <div>
        <div class="muted" style="margin-bottom:0.4rem">${t('valveModal.quickDur')}</div>
        <div class="duration-chips" id="modalDurationChips"></div>
      </div>

      <div class="threshold-box">
        <div class="threshold-head">
          <strong>${t('valveModal.thresholdTitle')}</strong>
          <div class="threshold-head-actions">
            <span class="badge badge-green" id="modalThresholdBadge"></span>
            <button type="button" class="btn btn-secondary btn-reset-mini" id="modalResetThresholdBtn" hidden>${t('valveModal.resetToPreset')}</button>
          </div>
        </div>
        <p class="threshold-hint">${t('valveModal.gapHint')}</p>
        <div class="threshold-row">
          <label><span>${t('valveModal.autoWaterBelow')}</span> <strong id="modalMinVal">${draft.minMoisture}%</strong></label>
          <input type="range" min="15" max="65" value="${draft.minMoisture}" id="modalMinSlider" />
        </div>
        <div class="threshold-row">
          <label><span>${t('valveModal.autoStopAt')}</span> <strong id="modalMaxVal">${draft.maxMoisture}%</strong></label>
          <input type="range" min="45" max="90" value="${draft.maxMoisture}" id="modalMaxSlider" />
        </div>
      </div>
    </div>

    <div class="valve-tab-panel ${!isCareTab ? 'active' : ''}" id="valveTabHardware" role="tabpanel">
      <div class="form-stack valve-hw-card">
        <strong>${t('valveModal.hwCardTitle')}</strong>
        <div class="form-group">
          <label for="modalRelayGpio">${t('valveModal.relayLabel')}</label>
          <select id="modalRelayGpio">${buildGpioOptionsHtml(ESP32_RELAY_GPIOS, draft.relayGpio, usedRelays)}</select>
        </div>
        <label class="checkbox-row">
          <input type="checkbox" id="modalHasSensor" ${draft.hasSensor ? 'checked' : ''} />
          <span>${t('valveModal.hasSensorLabel')}</span>
        </label>
        <div class="form-group" id="modalSensorWrap" ${draft.hasSensor ? '' : 'hidden'}>
          <label for="modalSensorGpio">${t('valveModal.sensorLabel')}</label>
          <select id="modalSensorGpio">${buildGpioOptionsHtml(ESP32_SENSOR_ADC1_GPIOS, draft.sensorGpio, usedSensors)}</select>
        </div>
        <p class="muted" id="modalNoSensorNote" style="margin:0;font-size:0.82rem" ${draft.hasSensor ? 'hidden' : ''}>${t('valveModal.noSensorNote')}</p>
      </div>

      <div class="calibration-box" id="modalCalibrationBox" ${draft.hasSensor ? '' : 'hidden'}>
        <div class="cal-head">
          <strong><i data-lucide="ruler" aria-hidden="true"></i><span>${t('valveModal.calTitle')}</span></strong>
          <span class="badge ${z.soilDryRaw !== DEFAULT_SOIL_DRY_RAW || z.soilWetRaw !== DEFAULT_SOIL_WET_RAW ? 'badge-green' : ''}" id="modalCalBadge">${z.soilDryRaw !== DEFAULT_SOIL_DRY_RAW || z.soilWetRaw !== DEFAULT_SOIL_WET_RAW ? t('valveModal.calBadgeCalibrated') : t('valveModal.calBadgeDefault')}</span>
        </div>
        <p class="cal-hint">${t('valveModal.calHint')}</p>
        <p class="cal-direct-note">${t('valveModal.calDirectNote')}</p>
        <div class="cal-stats-grid">
          <div class="cal-stat">
            <span>${t('valveModal.calRawLabel')}</span>
            <strong id="modalCalRawVal">${z.soilRaw != null ? z.soilRaw : (state.simMode ? simRawFromZone(z) : '--')}</strong>
          </div>
          <div class="cal-stat">
            <span>${t('valveModal.calDryLabel')}</span>
            <strong id="modalCalDryVal">${z.soilDryRaw}</strong>
          </div>
          <div class="cal-stat">
            <span>${t('valveModal.calWetLabel')}</span>
            <strong id="modalCalWetVal">${z.soilWetRaw}</strong>
          </div>
        </div>
        <div class="cal-actions">
          <button type="button" class="btn btn-secondary" id="modalCalDryBtn">${t('valveModal.calDryBtn')}</button>
          <button type="button" class="btn btn-secondary" id="modalCalWetBtn">${t('valveModal.calWetBtn')}</button>
          <button type="button" class="btn btn-secondary" id="modalCalResetBtn">${t('valveModal.calResetBtn')}</button>
        </div>
      </div>
    </div>

    <div class="valve-modal-footer">
      <button type="button" class="btn btn-primary" id="modalApplyPlantBtn">
        ${t('valveModal.applyBtn')}
      </button>
      <button type="button" class="btn btn-emergency" id="modalDeleteValveBtn">
        ${t('valveModal.deleteBtn')}
      </button>
    </div>
  `;

  body.querySelectorAll('[data-valve-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const nextTab = tabBtn.dataset.valveTab === 'hardware' ? 'hardware' : 'care';
      activeValveModalTab = nextTab;
      body.querySelectorAll('[data-valve-tab]').forEach((btn) => {
        const active = btn.dataset.valveTab === nextTab;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      body.querySelector('#valveTabCare')?.classList.toggle('active', nextTab === 'care');
      body.querySelector('#valveTabHardware')?.classList.toggle('active', nextTab === 'hardware');
    });
  });

  body.querySelector(`[data-modal-valve-toggle="${z.id}"]`)?.addEventListener('change', (e) => {
    toggleValve(z.id, e.target.checked, null, 'Thủ công');
  });

  body.querySelector(`[data-modal-valve-mode="${z.id}"]`)?.addEventListener('change', (e) => {
    const wantSmart = e.target.checked;
    if (!wantSmart) e.target.checked = true;
    setValveSmartMode(z, wantSmart, (changed) => {
      if (!changed) e.target.checked = z.smartMode;
    });
  });

  body.querySelector('#modalZoneName')?.addEventListener('input', (e) => {
    draft.name = e.target.value;
  });
  body.querySelector('#modalRelayGpio')?.addEventListener('change', (e) => {
    draft.relayGpio = Number(e.target.value);
  });
  body.querySelector('#modalHasSensor')?.addEventListener('change', (e) => {
    draft.hasSensor = e.target.checked;
    const sw = body.querySelector('#modalSensorWrap');
    const sn = body.querySelector('#modalNoSensorNote');
    const calBox = body.querySelector('#modalCalibrationBox');
    if (sw) sw.hidden = !draft.hasSensor;
    if (sn) sn.hidden = draft.hasSensor;
    if (calBox) calBox.hidden = !draft.hasSensor;
  });
  body.querySelector('#modalSensorGpio')?.addEventListener('change', (e) => {
    draft.sensorGpio = Number(e.target.value);
  });

  const minSlider = body.querySelector('#modalMinSlider');
  const maxSlider = body.querySelector('#modalMaxSlider');
  const minValEl = body.querySelector('#modalMinVal');
  const maxValEl = body.querySelector('#modalMaxVal');
  const thresholdBadgeEl = body.querySelector('#modalThresholdBadge');
  const resetThresholdBtn = body.querySelector('#modalResetThresholdBtn');
  const durChipsWrap = body.querySelector('#modalDurationChips');
  let lastGapToastMs = 0;

  function warnMinGap() {
    const now = Date.now();
    if (now - lastGapToastMs >= 1800) {
      lastGapToastMs = now;
      showToast(t('valveModal.gapMinToast'));
    }
  }

  function refreshCalibrationDom() {
    const rawEl = body.querySelector('#modalCalRawVal');
    const dryEl = body.querySelector('#modalCalDryVal');
    const wetEl = body.querySelector('#modalCalWetVal');
    const badgeEl = body.querySelector('#modalCalBadge');
    const isCal = z.soilDryRaw !== DEFAULT_SOIL_DRY_RAW || z.soilWetRaw !== DEFAULT_SOIL_WET_RAW;
    if (rawEl) rawEl.textContent = z.soilRaw != null ? String(z.soilRaw) : (state.simMode ? String(simRawFromZone(z)) : '--');
    if (dryEl) dryEl.textContent = String(z.soilDryRaw);
    if (wetEl) wetEl.textContent = String(z.soilWetRaw);
    if (badgeEl) {
      badgeEl.textContent = isCal ? t('valveModal.calBadgeCalibrated') : t('valveModal.calBadgeDefault');
      badgeEl.className = isCal ? 'badge badge-green' : 'badge';
    }
  }

  body.querySelector('#modalCalDryBtn')?.addEventListener('click', () => {
    const isEn = getLang() === 'en';
    publishMqtt(`zone/${z.id}/calibrate`, { action: 'capture_dry' });
    if (state.simMode) {
      const drySample = 3140;
      if (drySample < 100 || drySample > 4000 || drySample < z.soilWetRaw + MIN_SOIL_CAL_SPAN) {
        showToast(
          isEn
            ? 'Invalid dry reading (must be 100–4000 and Dry ≥ Wet + 300).'
            : 'Mốc khô không hợp lệ (cần trong 100–4000 và Khô ≥ Ướt + 300).'
        );
        return;
      }
      z.soilDryRaw = drySample;
      z.soilRaw = drySample;
      saveState();
      syncAppConfigToCloud();
      refreshCalibrationDom();
      addLog('auto', `Hiệu chuẩn Van ${z.id} (${z.name}): Mốc khô (0%) = ${drySample}.`, `Calibrated Valve ${z.id} (${z.name}): Dry (0%) = ${drySample}.`);
      showToast(isEn ? `Simulated dry (0%) calibrated: ${drySample}` : `Đã đo giả lập mốc khô (0%): ${drySample}`);
    } else {
      showToast(isEn ? 'Sent dry (0%) calibration command to ESP32...' : 'Đã gửi lệnh đo mốc khô (0%) xuống ESP32...');
    }
  });

  body.querySelector('#modalCalWetBtn')?.addEventListener('click', () => {
    const isEn = getLang() === 'en';
    publishMqtt(`zone/${z.id}/calibrate`, { action: 'capture_wet' });
    if (state.simMode) {
      const wetSample = 1180;
      if (wetSample < 100 || wetSample > 4000 || z.soilDryRaw < wetSample + MIN_SOIL_CAL_SPAN) {
        showToast(
          isEn
            ? 'Invalid wet reading (must be 100–4000 and Dry ≥ Wet + 300).'
            : 'Mốc ướt không hợp lệ (cần trong 100–4000 và Khô ≥ Ướt + 300).'
        );
        return;
      }
      z.soilWetRaw = wetSample;
      z.soilRaw = wetSample;
      saveState();
      syncAppConfigToCloud();
      refreshCalibrationDom();
      addLog('auto', `Hiệu chuẩn Van ${z.id} (${z.name}): Mốc ướt (100%) = ${wetSample}.`, `Calibrated Valve ${z.id} (${z.name}): Wet (100%) = ${wetSample}.`);
      showToast(isEn ? `Simulated wet (100%) calibrated: ${wetSample}` : `Đã đo giả lập mốc ướt (100%): ${wetSample}`);
    } else {
      showToast(isEn ? 'Sent wet (100%) calibration command to ESP32...' : 'Đã gửi lệnh đo mốc ướt (100%) xuống ESP32...');
    }
  });

  body.querySelector('#modalCalResetBtn')?.addEventListener('click', () => {
    z.soilDryRaw = DEFAULT_SOIL_DRY_RAW;
    z.soilWetRaw = DEFAULT_SOIL_WET_RAW;
    if (state.simMode) z.soilRaw = simRawFromZone(z);
    publishMqtt(`zone/${z.id}/calibrate`, { action: 'reset' });
    saveState();
    syncAppConfigToCloud();
    refreshCalibrationDom();
    addLog('auto', `Đặt lại hiệu chuẩn Van ${z.id} (${z.name}) về mặc định 3200 / 1200.`, `Reset Valve ${z.id} (${z.name}) calibration to default 3200 / 1200.`);
    showToast(t('valveModal.calResetToast'));
  });

  function refreshThresholdBadge() {
    const prof = resolveDraftProfile(draft);
    const matchesPreset =
      Boolean(prof) &&
      Number(draft.minMoisture) === Number(prof.minMoisture) &&
      Number(draft.maxMoisture) === Number(prof.maxMoisture);
    if (thresholdBadgeEl) {
      thresholdBadgeEl.textContent = matchesPreset
        ? t('valveModal.badgePreset')
        : t('valveModal.badgeCustom');
      thresholdBadgeEl.className = matchesPreset ? 'badge badge-green' : 'badge badge-amber';
    }
    if (resetThresholdBtn) {
      resetThresholdBtn.hidden = matchesPreset;
    }
  }

  function renderDurationChipsDom() {
    if (!durChipsWrap) return;
    const durChoices = Array.from(new Set([5, 10, 15, 30, Number(draft.selectedDuration) || 10]))
      .filter((n) => n > 0)
      .sort((a, b) => a - b);
    durChipsWrap.innerHTML = durChoices
      .map(
        (min) =>
          `<button type="button" class="chip-btn ${Number(draft.selectedDuration) === min ? 'active' : ''}" data-modal-dur="${min}">${min} ${t('status.minute')}</button>`
      )
      .join('');
    durChipsWrap.querySelectorAll('[data-modal-dur]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.selectedDuration = Number(btn.dataset.modalDur);
        durChipsWrap.querySelectorAll('[data-modal-dur]').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.modalDur) === draft.selectedDuration);
        });
      });
    });
  }

  function syncThresholdControlsDom() {
    if (minSlider) minSlider.value = String(draft.minMoisture);
    if (maxSlider) maxSlider.value = String(draft.maxMoisture);
    if (minValEl) minValEl.textContent = `${draft.minMoisture}%`;
    if (maxValEl) maxValEl.textContent = `${draft.maxMoisture}%`;
    renderDurationChipsDom();
    refreshThresholdBadge();
  }

  syncThresholdControlsDom();

  minSlider?.addEventListener('input', (e) => {
    const reqMin = Number(e.target.value);
    const maxAllowedMin = Math.min(65, draft.maxMoisture - MIN_MOISTURE_GAP_PCT);
    if (reqMin > maxAllowedMin) {
      draft.minMoisture = maxAllowedMin;
      if (minSlider) minSlider.value = String(draft.minMoisture);
      warnMinGap();
    } else {
      draft.minMoisture = reqMin;
    }
    if (minValEl) minValEl.textContent = `${draft.minMoisture}%`;
    if (maxValEl) maxValEl.textContent = `${draft.maxMoisture}%`;
    refreshThresholdBadge();
  });

  maxSlider?.addEventListener('input', (e) => {
    const reqMax = Number(e.target.value);
    const minAllowedMax = Math.max(45, draft.minMoisture + MIN_MOISTURE_GAP_PCT);
    if (reqMax < minAllowedMax) {
      draft.maxMoisture = minAllowedMax;
      if (maxSlider) maxSlider.value = String(draft.maxMoisture);
      warnMinGap();
    } else {
      draft.maxMoisture = reqMax;
    }
    if (minValEl) minValEl.textContent = `${draft.minMoisture}%`;
    if (maxValEl) maxValEl.textContent = `${draft.maxMoisture}%`;
    refreshThresholdBadge();
  });

  resetThresholdBtn?.addEventListener('click', () => {
    syncDraftThresholdsFromProfile(draft, resolveDraftProfile(draft));
    syncThresholdControlsDom();
  });

  body.querySelector('#modalPlantSelect')?.addEventListener('change', (e) => {
    draft.selectedPreset = e.target.value;
    draft.archetypeOverride = false;
    draft.plantDirty = true;
    if (draft.selectedPreset === 'custom' && draft.customName) {
      const rec = recognizeCustomPlant(draft.customName);
      draft.recognition = rec;
      draft.archetypeKey = rec.archetypeKey || 'balanced_garden';
    }
    syncDraftThresholdsFromProfile(draft, resolveDraftProfile(draft));
    renderValveSettingsModalBody();
  });

  const customInp = body.querySelector('#modalCustomPlantInput');
  if (customInp) {
    customInp.addEventListener('input', (e) => {
      draft.customName = e.target.value;
      draft.archetypeOverride = false;
      draft.plantDirty = true;
      const rec = recognizeCustomPlant(draft.customName);
      draft.recognition = rec;
      draft.archetypeKey = rec.archetypeKey || 'balanced_garden';
      const archEl = body.querySelector('#modalArchetypeSelect');
      if (archEl) archEl.value = draft.archetypeKey;
      const resolved = resolveDraftProfile(draft);
      syncDraftThresholdsFromProfile(draft, resolved);
      const prevEl = body.querySelector('#modalPlantPreview');
      if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolved, false);
      syncThresholdControlsDom();
    });
    customInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        body.querySelector('#modalIdentifyBtn')?.click();
      }
    });
  }

  body.querySelector('#modalArchetypeSelect')?.addEventListener('change', (e) => {
    draft.archetypeKey = e.target.value;
    draft.archetypeOverride = true;
    draft.plantDirty = true;
    const resolved = resolveDraftProfile(draft);
    syncDraftThresholdsFromProfile(draft, resolved);
    const prevEl = body.querySelector('#modalPlantPreview');
    if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolved, false);
    syncThresholdControlsDom();
  });

  body.querySelector('#modalIdentifyBtn')?.addEventListener('click', async () => {
    if (!draft.customName.trim()) {
      showToast('Hãy nhập tên cây hoặc cỏ để hệ thống nhận diện.');
      return;
    }
    draft.loading = true;
    draft.archetypeOverride = false;
    draft.plantDirty = true;
    const prevEl = body.querySelector('#modalPlantPreview');
    if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolveDraftProfile(draft), true);

    const rec = await recognizeCustomPlantAsync(draft.customName);
    draft.loading = false;
    draft.recognition = rec;
    draft.archetypeKey = rec.archetypeKey || 'balanced_garden';
    const archEl = body.querySelector('#modalArchetypeSelect');
    if (archEl) archEl.value = draft.archetypeKey;
    const resolved = resolveDraftProfile(draft);
    syncDraftThresholdsFromProfile(draft, resolved);
    if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolved, false);
    syncThresholdControlsDom();
    showToast(`Đã nhận diện "${rec.displayName}": ${draft.minMoisture}%–${draft.maxMoisture}%`);
  });

  body.querySelector('#modalAutoSchedChk')?.addEventListener('change', (e) => {
    draft.autoSched = e.target.checked;
  });

  body.querySelector('#modalApplyPlantBtn')?.addEventListener('click', async () => {
    const isEn = getLang() === 'en';
    let profile = null;
    let displayName = z.plantType;

    if (draft.plantDirty) {
      if (draft.selectedPreset === 'custom') {
        if (!draft.customName.trim()) {
          showToast(isEn ? 'Please enter a plant name before applying.' : 'Vui lòng nhập tên cây/cỏ trước khi áp dụng.');
          return;
        }
        if (
          !draft.archetypeOverride &&
          (!draft.recognition || normalizeViText(draft.recognition.displayName) !== normalizeViText(draft.customName))
        ) {
          draft.loading = true;
          const prevEl = body.querySelector('#modalPlantPreview');
          if (prevEl) prevEl.innerHTML = renderPlantPreviewHtml(resolveDraftProfile(draft), true);
          const rec = await recognizeCustomPlantAsync(draft.customName);
          draft.loading = false;
          draft.recognition = rec;
          draft.archetypeKey = rec.archetypeKey || 'balanced_garden';
        }
      }
      profile = resolveDraftProfile(draft);
      displayName = draft.selectedPreset === 'custom' ? draft.customName.trim() : profile.name;
    }

    // Single source of truth: sliders & duration chips always determine saved values
    const finalMin = Number(draft.minMoisture);
    const finalMax = Number(draft.maxMoisture);
    const finalDur = Number(draft.selectedDuration);

    if (finalMax - finalMin < MIN_MOISTURE_GAP_PCT) {
      showToast(t('valveModal.gapMinToast'));
      return;
    }

    openConfirmModal({
      title: isEn ? `Apply Settings for Valve ${z.id}` : `Áp dụng cài đặt Van ${z.id}`,
      message: isEn
        ? `Save & sync to ESP32 for "${displayName}": moisture ${finalMin}%–${finalMax}%, duration ${finalDur} min?`
        : `Lưu và đồng bộ xuống ESP32 cho "${displayName}": ngưỡng ẩm ${finalMin}%–${finalMax}%, thời lượng ${finalDur} phút?`,
      confirmText: isEn ? 'Slide to apply valve settings' : 'Trượt để áp dụng cài đặt van',
      requireSlide: true,
      onConfirm: () => {
        const cleanZoneName = String(draft.name || '').trim() || z.name;
        z.name = cleanZoneName;
        z.relayGpio = Number(draft.relayGpio || z.relayGpio || ESP32_RELAY_GPIOS[0]);
        z.hasSensor = Boolean(draft.hasSensor);
        z.sensorGpio = z.hasSensor ? Number(draft.sensorGpio || ESP32_SENSOR_ADC1_GPIOS[0]) : null;
        z.gpioPin = `GPIO ${z.relayGpio}`;

        if (!z.hasSensor) {
          z.smartMode = false;
          z.soilMoisture = null;
          ensureDefaultSchedulesForZone(z);
        }

        if (draft.plantDirty && profile) {
          applyPlantProfileToZone(z.id, profile, displayName, draft.autoSched, {
            minMoisture: finalMin,
            maxMoisture: finalMax,
            duration: finalDur,
          });
        } else {
          z.selectedDuration = finalDur;
          z.minMoisture = finalMin;
          z.maxMoisture = finalMax;
          publishMqtt(`zone/${z.id}/config`, {
            name: z.name,
            plantType: z.plantType,
            minMoisture: z.minMoisture,
            maxMoisture: z.maxMoisture,
            durationMin: z.selectedDuration,
            relayGpio: z.relayGpio,
            hasSensor: z.hasSensor,
            sensorGpio: z.sensorGpio,
            smartMode: Boolean(z.smartMode),
          });
          saveState();
          syncAppConfigToCloud();
          addLog(
            'auto',
            `Cập nhật Van ${z.id} (${z.name}): ${formatZonePinLabel(z.relayGpio, z.hasSensor, z.sensorGpio)}, ngưỡng ẩm ${z.minMoisture}%–${z.maxMoisture}%, thời lượng ${z.selectedDuration}p.`,
            `Updated Valve ${z.id} (${z.name}): moisture ${z.minMoisture}%–${z.maxMoisture}%, duration ${z.selectedDuration}m.`
          );
          showToast(
            isEn
              ? `Saved Valve ${z.id} (${z.name}): ${z.minMoisture}%–${z.maxMoisture}%!`
              : `Đã lưu & đồng bộ Van ${z.id} (${z.name}): ${z.minMoisture}%–${z.maxMoisture}%!`
          );
        }

        if (!z.hasSensor) {
          publishSchedulesToEsp();
        }

        draft.plantDirty = false;
        closeValveSettingsModal();
        rebuildCharts();
        renderAll();
      },
    });
  });

  body.querySelector('#modalDeleteValveBtn')?.addEventListener('click', () => {
    deleteValveById(z.id);
  });

  lucide.createIcons();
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
    .map((z) => `<option value="${z.id}" ${schedAutoDraft.zoneId === z.id ? 'selected' : ''}>${t('status.valvePrefix')} ${z.id}: ${escapeHtml(getZoneDisplayName(z))}</option>`)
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

function formatDaysCompact(days) {
  if (!Array.isArray(days) || days.length === 0) return '';
  if (days.length === 7) return t('status.daily');
  if (getLang() === 'en') {
    return days.map((d) => DAY_EN_MAP[d] || d).join(', ');
  }
  return days.join(', ');
}

function getSortedSchedules(list) {
  return list.slice().sort((a, b) => {
    if (scheduleSortBy === 'zone') {
      return a.zoneId - b.zoneId || a.time.localeCompare(b.time);
    }
    return a.time.localeCompare(b.time) || a.zoneId - b.zoneId;
  });
}

function syncScheduleZoneOptions(selectedVal) {
  const select = document.getElementById('schedZone');
  if (!select) return;
  select.innerHTML = state.zones.map((z) => `<option value="${z.id}">${t('status.valvePrefix')} ${z.id}: ${escapeHtml(getZoneDisplayName(z))}</option>`).join('');
  if (selectedVal !== undefined && selectedVal !== null && selectedVal !== '') {
    select.value = String(selectedVal);
  }
}

function openScheduleModal(tab = 'smart') {
  const modal = document.getElementById('scheduleModal');
  if (!modal) return;
  if (state.zones.length === 0) {
    showToast(getLang() === 'en' ? 'Please add at least one valve first.' : 'Hãy thêm ít nhất 1 van trước khi cài lịch tưới.');
    return;
  }
  editingScheduleId = null;
  document.getElementById('scheduleModalTabs').hidden = false;
  document.getElementById('scheduleModalTitle').textContent = t('schedModal.titleNew');
  const sub = document.getElementById('scheduleModalSub');
  if (sub) sub.textContent = t('schedModal.subNew');
  const lbl = document.getElementById('scheduleSubmitLabel');
  if (lbl) lbl.textContent = t('schedModal.save');

  syncScheduleZoneOptions(state.zones[0]?.id || 1);
  document.getElementById('schedTime').value = '06:00';
  document.getElementById('schedDuration').value = 10;
  document.getElementById('schedSmartSkip').checked = true;
  const defaultDays = ['T2', 'T3', 'T4', 'T5', 'T6'];
  document.querySelectorAll('#schedDays .day-pill').forEach((p) => {
    p.classList.toggle('active', defaultDays.includes(p.dataset.day));
  });

  switchScheduleModalTab(tab);
  renderAutoSchedulePanel();
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  lucide.createIcons();
  activateModalFocus(modal);
}

function openEditScheduleModal(schedId) {
  const s = state.schedules.find((item) => item.id === schedId);
  const modal = document.getElementById('scheduleModal');
  if (!s || !modal) return;

  editingScheduleId = s.id;
  document.getElementById('scheduleModalTabs').hidden = true;
  document.getElementById('scheduleModalTitle').textContent = t('schedModal.titleEdit');
  const z = state.zones.find((item) => item.id === s.zoneId);
  const sub = document.getElementById('scheduleModalSub');
  if (sub) sub.textContent = z ? getZoneDisplayName(z) : `${t('status.valvePrefix')} ${s.zoneId}`;
  const lbl = document.getElementById('scheduleSubmitLabel');
  if (lbl) lbl.textContent = t('schedModal.saveChanges');

  syncScheduleZoneOptions(s.zoneId);
  document.getElementById('schedTime').value = s.time;
  document.getElementById('schedDuration').value = s.duration;
  document.getElementById('schedSmartSkip').checked = Boolean(s.smartSkip);
  document.querySelectorAll('#schedDays .day-pill').forEach((p) => {
    p.classList.toggle('active', Array.isArray(s.days) && s.days.includes(p.dataset.day));
  });

  switchScheduleModalTab('manual');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  lucide.createIcons();
  activateModalFocus(modal);
}

function closeScheduleModal() {
  const modal = document.getElementById('scheduleModal');
  if (!modal) return;
  editingScheduleId = null;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  releaseModalFocus(modal);
}

function switchScheduleModalTab(tab) {
  document.querySelectorAll('[data-sched-tab]').forEach((btn) => {
    const active = btn.dataset.schedTab === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.getElementById('schedTabSmart')?.classList.toggle('active', tab === 'smart');
  document.getElementById('schedTabManual')?.classList.toggle('active', tab === 'manual');
}

function renderSchedules() {
  const select = document.getElementById('schedZone');
  if (select) {
    syncScheduleZoneOptions(select.value);
  }

  const sortSel = document.getElementById('scheduleSortSelect');
  if (sortSel) sortSel.value = scheduleSortBy;

  renderAutoSchedulePanel();

  document.getElementById('scheduleCountBadge').textContent = `${state.schedules.length} ${t('sched.unit')}`;

  const list = document.getElementById('scheduleList');
  if (state.schedules.length === 0) {
    list.innerHTML = `<p class="muted" style="margin:0">${t('sched.empty')}</p>`;
    lucide.createIcons();
    return;
  }

  const sorted = getSortedSchedules(state.schedules);

  list.innerHTML = sorted
    .map((s) => {
      const z = state.zones.find((item) => item.id === s.zoneId);
      return `
      <div class="schedule-row-wrap" data-sched-row="${s.id}">
        <div>
          <div class="schedule-item" data-edit-sched="${s.id}" role="button" tabindex="0">
            <div style="display:flex;align-items:center;gap:1rem;min-width:0">
              <div class="schedule-time">${s.time}</div>
              <div class="schedule-meta">
                <strong>${escapeHtml(z ? getZoneDisplayName(z) : `${t('status.valvePrefix')} ${s.zoneId}`)}</strong>
                <span class="muted">${formatDaysCompact(s.days)} • ${s.duration} ${t('status.minute')}${s.smartSkip ? ' • ' + t('sched.rainSkip') : ''}</span>
              </div>
            </div>
            <div class="schedule-actions">
              <label class="switch" title="Bật/tắt lịch này">
                <input type="checkbox" ${s.enabled ? 'checked' : ''} data-toggle-sched="${s.id}" />
                <span class="slider"></span>
              </label>
              <button type="button" class="sched-del-btn" data-del-sched="${s.id}" aria-label="Xóa lịch">
                <svg viewBox="0 0 18 18" aria-hidden="true">
                  <path class="lid" d="M2.5 4.5h13M7 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5" />
                  <path d="M4 6.5l.8 8.2a1.5 1.5 0 0 0 1.5 1.3h5.4a1.5 1.5 0 0 0 1.5-1.3L14 6.5M7.5 9v4M10.5 9v4" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>`;
    })
    .join('');

  list.querySelectorAll('[data-edit-sched]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.switch') || e.target.closest('[data-del-sched]')) return;
      openEditScheduleModal(row.dataset.editSched);
    });
    row.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.switch') && !e.target.closest('[data-del-sched]')) {
        e.preventDefault();
        openEditScheduleModal(row.dataset.editSched);
      }
    });
  });

  list.querySelectorAll('[data-toggle-sched]').forEach((el) => {
    el.addEventListener('change', (e) => {
      const item = state.schedules.find((s) => s.id === e.target.dataset.toggleSched);
      if (item) {
        item.enabled = e.target.checked;
        saveState();
        publishSchedulesToEsp();
        syncAppConfigToCloud();
        renderSchedules();
        renderOverview();
      }
    });
  });

  list.querySelectorAll('[data-del-sched]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const schedId = btn.dataset.delSched;
      const rowWrap = list.querySelector(`[data-sched-row="${schedId}"]`);
      const idx = state.schedules.findIndex((s) => s.id === schedId);
      if (idx === -1 || (rowWrap && rowWrap.classList.contains('is-gone'))) return;

      const removed = state.schedules[idx];
      const keyboard = e.detail === 0;

      if (!undoCtrl) {
        state.schedules.splice(idx, 1);
        saveState();
        publishSchedulesToEsp();
        syncAppConfigToCloud();
        renderSchedules();
        renderOverview();
        showToast('Đã xóa lịch tưới.');
        return;
      }

      // Commit any previous pending delete before starting a new one
      undoCtrl.commitNow();

      const freshIdx = state.schedules.findIndex((s) => s.id === schedId);
      if (freshIdx !== -1) state.schedules.splice(freshIdx, 1);

      const badge = document.getElementById('scheduleCountBadge');
      if (badge) badge.textContent = `${state.schedules.length} lịch`;

      if (rowWrap) {
        rowWrap.classList.remove('is-back');
        rowWrap.classList.add('is-gone');
        btn.tabIndex = -1;
      }

      undoCtrl.start({
        label: 'Hoàn tác xóa lịch',
        announce: `Đã xóa lịch ${removed.time}. Có thể hoàn tác trong 5 giây.`,
        keyboard,
        onCommit: () => {
          saveState();
          publishSchedulesToEsp();
          syncAppConfigToCloud();
          renderSchedules();
          renderOverview();
        },
        onUndo: (viaKeyboard) => {
          if (!state.schedules.some((s) => s.id === removed.id)) {
            state.schedules.splice(Math.min(idx, state.schedules.length), 0, removed);
          }
          if (badge) badge.textContent = `${state.schedules.length} lịch`;

          const targetWrap = document.querySelector(`[data-sched-row="${schedId}"]`);
          if (targetWrap && targetWrap.isConnected) {
            targetWrap.classList.add('is-back');
            targetWrap.classList.remove('is-gone');
            const delBtn = targetWrap.querySelector('[data-del-sched]');
            if (delBtn) {
              delBtn.tabIndex = 0;
              if (viaKeyboard) delBtn.focus();
            }
            setTimeout(() => {
              if (targetWrap.isConnected) targetWrap.classList.remove('is-back');
            }, 800);
          } else {
            renderSchedules();
          }

          saveState();
          publishSchedulesToEsp();
          renderOverview();
        },
      });
    });
  });

  lucide.createIcons();
}

function renderWeather() {
  const citySel = document.getElementById('citySelect');
  if (citySel) {
    if (citySel.options.length < Object.keys(CITIES).length) {
      renderCitySelectOptions();
    }
    citySel.value = resolveCityKey(state.city);
  }
  const isNightNow = state.weather.isDay === false;
  const info = weatherCodeToVi(state.weather.code);
  const skyClass = getWeatherSkyClass(state.weather.code, !isNightNow);
  applyWeatherSkyClass(document.getElementById('weatherStage'), skyClass);

  const forecast = getEffectiveDailyForecast();
  const today = forecast[0];
  const heroTemp = Math.round(Number(state.weather.temp) || 0);
  const heroRange = today ? `${today.tMin}° / ${today.tMax}°` : '';

  const heroBox = document.getElementById('weatherHeroBox');
  if (heroBox) {
    heroBox.innerHTML = `
      <div class="oppo-hero-temp">${heroTemp}°</div>
      <div class="oppo-hero-sub">
        <span>${escapeHtml(info.text)}</span>
        ${heroRange ? `<span class="oppo-hero-range">${heroRange}</span>` : ''}
      </div>
    `;
  }

  const hourly = getEffectiveHourlyWeather();
  const hourlyEl = document.getElementById('weatherHourlyStrip');
  if (hourlyEl) {
    hourlyEl.innerHTML = hourly
      .map(
        (h, idx) => `
      <div class="oppo-hour-item${idx === 0 ? ' is-now' : ''}">
        <span class="oppo-hour-time">${idx === 0 ? t('weather.now') : escapeHtml(h.hourLabel)}</span>
        <span class="oppo-hour-glyph">${renderWeatherGlyphSvg(h.code, h.isDay === false, 26)}</span>
        <strong class="oppo-hour-temp">${h.temp}°</strong>
        ${(Number(h.rainProb) || 0) >= 20 ? `<span class="oppo-hour-rain">${Math.round(h.rainProb)}%</span>` : ''}
      </div>`
      )
      .join('');
  }

  const forecastGrid = document.getElementById('forecastGrid');
  if (forecastGrid) {
    const n = forecast.length;
    const allMax = Math.max(...forecast.map((d) => d.tMax));
    const allMin = Math.min(...forecast.map((d) => d.tMin));
    const span = Math.max(4, allMax - allMin);

    const svgW = n * 100;
      const svgH = 84;
      const padTop = 14;
      const padBot = 14;
      const usableH = svgH - padTop - padBot;
      const yFor = (val) => padTop + ((allMax - val) / span) * usableH;

      const highPts = forecast.map((d, i) => ({ x: (i + 0.5) * 100, y: yFor(d.tMax) }));
      const lowPts = forecast.map((d, i) => ({ x: (i + 0.5) * 100, y: yFor(d.tMin) }));
      const highPath = buildSmoothCurvePath(highPts);
      const lowPath = buildSmoothCurvePath(lowPts);
      const lowRevPath = buildSmoothCurvePath([...lowPts].reverse());
      const areaPath =
        highPath && lowRevPath
          ? `${highPath} L ${lowPts[lowPts.length - 1].x.toFixed(1)} ${lowPts[lowPts.length - 1].y.toFixed(1)} ${lowRevPath.replace(/^M\s+[^\s]+\s+[^\s]+/, '')} Z`
          : '';

      const dotsHtml = [
        ...highPts.map(
          (p) => `<span class="oppo-curve-dot is-high" style="left:${((p.x / svgW) * 100).toFixed(2)}%;top:${((p.y / svgH) * 100).toFixed(2)}%"></span>`
        ),
        ...lowPts.map(
          (p) => `<span class="oppo-curve-dot is-low" style="left:${((p.x / svgW) * 100).toFixed(2)}%;top:${((p.y / svgH) * 100).toFixed(2)}%"></span>`
        ),
      ].join('');

      forecastGrid.innerHTML = `
        <div class="oppo-daily-scroll">
          <div class="oppo-daily-inner" style="--day-count:${n}">
            <div class="oppo-daily-top">
              ${forecast
                .map((d, idx) => {
                  const meta = formatOppoDayMeta(d, idx);
                  return `
                  <div class="oppo-day-col${idx === 0 ? ' is-today' : ''}">
                    <strong class="oppo-day-name">${escapeHtml(meta.title)}</strong>
                    <span class="oppo-day-date">${escapeHtml(meta.shortDate)}</span>
                    <span class="oppo-day-cond">${escapeHtml(weatherCodeShort(d.code))}</span>
                    <span class="oppo-day-glyph">${renderWeatherGlyphSvg(d.code, false, 26)}</span>
                    <strong class="oppo-day-high">${d.tMax}°</strong>
                  </div>`;
                })
                .join('')}
            </div>
            <div class="oppo-curve-wrap">
              <svg class="oppo-curve-svg" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none" aria-hidden="true">
                ${areaPath ? `<path class="oppo-curve-area" d="${areaPath}" />` : ''}
                ${highPath ? `<path class="oppo-curve-line is-high" d="${highPath}" />` : ''}
                ${lowPath ? `<path class="oppo-curve-line is-low" d="${lowPath}" />` : ''}
              </svg>
              ${dotsHtml}
            </div>
            <div class="oppo-daily-bottom">
              ${forecast
                .map(
                  (d) => `
                <div class="oppo-day-col-bot">
                  <strong class="oppo-day-low">${d.tMin}°</strong>
                  <span class="oppo-day-rain"><i data-lucide="droplet"></i>${d.rainProb}%</span>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
  }

  const rainLbl = t('weather.rainShort');
  const windLbl = t('weather.wind');
  const humLbl = t('weather.airHum');
  const nowBox = document.getElementById('weatherNowBox');
  if (nowBox) {
    nowBox.innerHTML = `
      <div class="oppo-metric-pill">
        <span class="oppo-metric-label"><i data-lucide="cloud-rain"></i><span>${escapeHtml(rainLbl)}</span></span>
        <strong>${state.weather.rainProb}%</strong>
      </div>
      <div class="oppo-metric-pill">
        <span class="oppo-metric-label"><i data-lucide="wind"></i><span>${escapeHtml(windLbl)}</span></span>
        <strong>${state.weather.windSpeed} km/h</strong>
      </div>
      <div class="oppo-metric-pill">
        <span class="oppo-metric-label"><i data-lucide="droplets"></i><span>${escapeHtml(humLbl)}</span></span>
        <strong>${Math.round(state.sensors.airHum)}%</strong>
      </div>
    `;
  }

  const adj = computeSmartAdjustment();
  const weatherDecision = document.getElementById('weatherDecisionBox');
  if (weatherDecision) {
    weatherDecision.innerHTML = `
      <strong>${t('weather.impactTitle')} ${adj.badge}</strong>
      <p style="margin:0.25rem 0 0;color:var(--text-secondary);font-size:0.86rem">${adj.reason}</p>
    `;
  }

  lucide.createIcons();
}

function renderSettings() {
  document.getElementById('ruleSkipRain').checked = state.rules.skipRain;
  document.getElementById('rainThreshSlider').value = state.rules.rainThreshold;
  document.getElementById('rainThreshVal').textContent = state.rules.rainThreshold;
  document.getElementById('ruleHotBoost').checked = state.rules.hotBoost;
  document.getElementById('ruleCoolReduce').checked = state.rules.coolReduce;
  document.getElementById('ruleMiddayGuard').checked = state.rules.middayGuard;

  const v2 = state.v2Config;
  const setVal = (id, val, lblId) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
    const lbl = document.getElementById(lblId);
    if (lbl) lbl.textContent = val;
  };
  setVal('cfgInfiltrationMin', v2.infiltrationDelayMin, 'cfgInfiltrationVal');
  setVal('cfgMinDeltaPct', v2.minMoistureDelta, 'cfgMinDeltaVal');
  setVal('cfgWaitRainMin', v2.waitRainMin, 'cfgWaitRainVal');
  setVal('cfgFaultRetryMin', v2.faultRetryMin, 'cfgFaultRetryVal');
  setVal('cfgMaxValveOnMin', v2.maxValveOnMin, 'cfgMaxValveOnVal');
  setVal('cfgEmergencyDryPct', v2.emergencyDryPct, 'cfgEmergencyDryVal');
  const seqEl = document.getElementById('cfgSequentialQueue');
  if (seqEl) seqEl.checked = Boolean(v2.sequentialQueue);

  const adj = computeSmartAdjustment();
  const box = document.getElementById('computedDecisionBox');
  if (box) {
    box.innerHTML = `
      <strong>${t('weather.decisionTitle')} ${adj.badge}</strong>
      <p style="margin:0.25rem 0 0">${adj.reason}</p>
    `;
  }

  updatePwaUi();
  lucide.createIcons();
}

function renderLogs() {
  const filter = document.getElementById('logFilter').value;
  const rows = state.logs.filter((l) => filter === 'all' || l.type === filter);
  const badgeMap = {
    valve: `<span class="badge badge-green">${t('logs.valve')}</span>`,
    auto: `<span class="badge badge-amber">${t('mode.smartShort')}</span>`,
    mqtt: '<span class="badge badge-cyan">MQTT</span>',
  };

  document.getElementById('fullLogsBody').innerHTML =
    rows.length === 0
      ? `<tr><td colspan="3" class="muted">${t('logs.empty')}</td></tr>`
      : rows
          .map(
            (l) => `
          <tr>
            <td><code>${l.time}</code></td>
            <td>${badgeMap[l.type] || l.type}</td>
            <td>${escapeHtml(formatLogText(l))}</td>
          </tr>`
          )
          .join('');
}

function renderMqttView() {
  document.getElementById('simModeToggle').checked = state.simMode;

  const simBadge = document.getElementById('simModeBadge');
  if (simBadge) {
    simBadge.textContent = state.simMode ? t('mqtt.simOnBadge') : t('mqtt.simOffBadge');
    simBadge.className = state.simMode ? 'badge badge-green' : 'badge badge-cyan';
  }
  const simActions = document.getElementById('simTestActions');
  if (simActions) {
    simActions.hidden = !state.simMode;
  }

  renderEspConnectionUi();

  const prefix = state.mqttConfig.topicPrefix.replace(/\/+$/, '');
  const topics = [
    { role: t('mqtt.topicSensors'), topic: `${prefix}/sensors` },
    { role: t('hist.mqttTopicHistory'), topic: `${prefix}/history/d/{01..31}` },
    { role: 'ESP32 → Web (State Machine v2)', topic: `${prefix}/state` },
    { role: 'ESP32 → Web (Cảnh báo & Lỗi)', topic: `${prefix}/alert` },
    { role: t('mqtt.topicStatus'), topic: `${prefix}/status` },
    { role: t('mqtt.topicValveSet'), topic: `${prefix}/valve/{id}/set` },
    { role: t('mqtt.topicZoneConfig'), topic: `${prefix}/zone/{id}/config` },
    { role: t('mqtt.topicZoneMode'), topic: `${prefix}/zone/{id}/mode` },
    { role: t('mqtt.topicZoneCal'), topic: `${prefix}/zone/{id}/calibrate` },
    { role: t('mqtt.topicScheduleSet'), topic: `${prefix}/schedule/set` },
    { role: 'Web → ESP32 (Tham số an toàn)', topic: `${prefix}/system/config` },
    { role: t('mqtt.topicEmergencyStop'), topic: `${prefix}/emergency/stop` },
    { role: 'Web → ESP32 (Reset khóa lỗi)', topic: `${prefix}/fault/reset` },
    { role: 'Web ↔ Web (Đồng bộ cấu hình Retained)', topic: `${prefix}/app/config` },
  ];
  document.getElementById('topicList').innerHTML = topics
    .map(
      (item) => `
      <div class="topic-row">
        <span>${item.role}</span>
        <code>${item.topic}</code>
      </div>`
    )
    .join('');
}

function renderAll() {
  renderEspConnectionUi();
  updateEmergencyStopBtnDom();
  updateLiveTelemetryDom();
  renderOverview();
  renderValves();
  renderSchedules();
  renderWeather();
  renderSettings();
  renderLogs();
  renderMqttView();
}

// ---------------- Charts ----------------
function getChartPalette() {
  const styles = getComputedStyle(document.documentElement);
  return {
    gridColor: styles.getPropertyValue('--chart-grid').trim(),
    textColor: styles.getPropertyValue('--chart-text').trim(),
    mutedColor: styles.getPropertyValue('--text-muted').trim(),
    green: styles.getPropertyValue('--accent').trim(),
    amber: styles.getPropertyValue('--amber').trim(),
    cyan: styles.getPropertyValue('--cyan').trim(),
    isDark: document.documentElement.getAttribute('data-theme') === 'dark',
  };
}

function getBarColorsForDates(dateKeys, mapObj, pal) {
  const missingBg = pal.isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(100, 116, 139, 0.18)';
  const selectedStroke = pal.isDark ? '#ecf7f1' : '#0f291a';
  const bg = [];
  const border = [];
  const borderWidth = [];
  dateKeys.forEach((ymd) => {
    const ok = hasDayAnyData(ymd, mapObj);
    bg.push(ok ? pal.green : missingBg);
    const isSel = ymd === historyViewState.selectedDay;
    border.push(isSel ? selectedStroke : (ok ? pal.green : missingBg));
    borderWidth.push(isSel ? 2 : 0);
  });
  return { bg, border, borderWidth };
}

function getUsageChartDataPack() {
  const mapObj = getActiveHistoryMap();
  const dateKeys = getSelectedDateKeys();
  const todayYmd = formatDateKey();
  const labels = dateKeys.map((ymd) => formatShortDateLabel(ymd));
  const secValues = [];
  const minValues = [];
  const hasFlags = [];
  dateKeys.forEach((ymd) => {
    const rec = mapObj[ymd];
    const ok = hasDayAnyData(ymd, mapObj);
    hasFlags.push(ok);
    let sec = rec ? Math.max(0, Number(rec.waterSec) || 0) : 0;
    if (!state.simMode && ymd === todayYmd) {
      sec += Math.max(0, liveWaterInflightSec);
    }
    secValues.push(sec);
    minValues.push(ok || sec > 0 ? Math.round((sec / 60) * 10) / 10 : 0);
  });
  return { dateKeys, labels, secValues, minValues, hasFlags };
}

function ensureSelectedDayInRange() {
  const keys = getSelectedDateKeys();
  if (keys.length === 0) return;
  if (!keys.includes(historyViewState.selectedDay)) {
    historyViewState.selectedDay = keys[keys.length - 1];
  }
}

function selectMoistureDate(ymd) {
  if (!parseDateKey(ymd)) return;
  historyViewState.selectedDay = ymd;
  updateChartsData();
  renderHistoryToolbarAndPills();
}

function renderHistoryToolbarAndPills() {
  ensureSelectedDayInRange();
  const mapObj = getActiveHistoryMap();
  const keys = getSelectedDateKeys();
  const count = keys.length;
  const rangeLabel = document.getElementById('historyRangeLabel');
  if (rangeLabel && count > 0) {
    rangeLabel.textContent =
      count === 1
        ? `${formatDmyDate(keys[0])} (1 ${t('hist.daysUnit')})`
        : `${formatDmyDate(keys[0])} – ${formatDmyDate(keys[count - 1])} (${count} ${t('hist.daysUnit')})`;
  }

  const waterTitle = document.getElementById('waterUsageChartTitle');
  if (waterTitle) {
    waterTitle.textContent =
      count === 7 && historyViewState.endDate === formatDateKey()
        ? t('card.waterUsage7d')
        : `${t('hist.waterRangeTitle')} (${count} ${t('hist.daysUnit')} — ${t('hist.minUnit')})`;
  }

  const mSub = document.getElementById('moistureSelectedDateSubtitle');
  if (mSub) {
    mSub.textContent = `${formatShortDateLabel(historyViewState.selectedDay)} (${formatDmyDate(historyViewState.selectedDay)}) • ${t('hist.hourlySub')}`;
  }

  const pillsWrap = document.getElementById('moistureDayPills');
  if (pillsWrap) {
    pillsWrap.innerHTML = keys
      .map((ymd) => {
        const has = hasDayMoistureData(mapObj[ymd]);
        const active = ymd === historyViewState.selectedDay;
        const cls = `day-select-pill ${has ? 'has-data' : 'no-data'} ${active ? 'active' : ''}`.trim();
        const titleTxt = has ? `${formatDmyDate(ymd)} — ${t('hist.hasData')}` : `${formatDmyDate(ymd)} — ${t('hist.noData')}`;
        return `<button type="button" class="${cls}" data-moisture-day="${ymd}" title="${escapeHtml(titleTxt)}"><span class="pill-dot"></span><span>${escapeHtml(formatShortDateLabel(ymd))}</span></button>`;
      })
      .join('');
    pillsWrap.querySelectorAll('[data-moisture-day]').forEach((btn) => {
      btn.addEventListener('click', () => selectMoistureDate(btn.dataset.moistureDay));
    });
  }

  const emptyEl = document.getElementById('moistureNoDataHint');
  if (emptyEl) {
    const rec = mapObj[historyViewState.selectedDay];
    const hasM = hasDayMoistureData(rec);
    emptyEl.hidden = hasM;
    if (!hasM) {
      emptyEl.textContent = `${t('hist.noMoistureForDay')} ${formatDmyDate(historyViewState.selectedDay)}`;
    }
  }
}

function renderHistoryCalendar() {
  const titleEl = document.getElementById('calMonthTitle');
  const wkEl = document.getElementById('calWeekdays');
  const gridEl = document.getElementById('calDaysGrid');
  const hintEl = document.getElementById('calHintText');
  const nextBtn = document.getElementById('calNextMonthBtn');
  if (!titleEl || !wkEl || !gridEl) return;

  const isEn = getLang() === 'en';
  const y = historyViewState.calYear;
  const m = historyViewState.calMonth;
  const today = new Date();
  const todayYmd = formatDateKey(today);
  const mapObj = getActiveHistoryMap();

  const monthNamesEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  titleEl.textContent = isEn ? `${monthNamesEn[m]} ${y}` : `Tháng ${m + 1}, ${y}`;

  if (nextBtn) {
    const atCurrentMonth = y > today.getFullYear() || (y === today.getFullYear() && m >= today.getMonth());
    nextBtn.disabled = atCurrentMonth;
  }

  const wkDays = isEn ? CAL_WEEKDAYS_EN : CAL_WEEKDAYS_VI;
  wkEl.innerHTML = wkDays.map((d) => `<div class="cal-weekday">${d}</div>`).join('');

  const firstDay = new Date(y, m, 1, 12, 0, 0);
  const leadingBlanks = (firstDay.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(y, m + 1, 0, 12, 0, 0).getDate();
  const pStart = historyViewState.pendingStart;

  const cells = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push('<div class="cal-day-spacer"></div>');
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const ymd = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isFuture = ymd > todayYmd;
    const isToday = ymd === todayYmd;
    const hasData = !isFuture && hasDayAnyData(ymd, mapObj);
    const inRange = !pStart && ymd >= historyViewState.startDate && ymd <= historyViewState.endDate;
    const isStart = pStart ? ymd === pStart : ymd === historyViewState.startDate;
    const isEnd = !pStart && ymd === historyViewState.endDate;

    const cls = [
      'cal-day',
      isFuture ? 'is-future' : (hasData ? 'has-data' : 'no-data'),
      isToday ? 'is-today' : '',
      inRange ? 'in-range' : '',
      isStart ? 'range-start' : '',
      isEnd ? 'range-end' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const tip = isFuture
      ? ''
      : `${formatDmyDate(ymd)} — ${hasData ? t('hist.hasData') : t('hist.noData')}`;
    cells.push(
      `<button type="button" class="${cls}" data-cal-date="${ymd}" ${isFuture ? 'disabled' : ''} title="${escapeHtml(tip)}"><span>${d}</span>${hasData ? '<span class="cal-dot"></span>' : ''}</button>`
    );
  }
  gridEl.innerHTML = cells.join('');

  if (hintEl) {
    hintEl.textContent = pStart ? t('hist.calHintEnd') : t('hist.calHintIdle');
  }

  gridEl.querySelectorAll('[data-cal-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = btn.dataset.calDate;
      if (!picked || picked > todayYmd) return;
      if (!historyViewState.pendingStart) {
        historyViewState.pendingStart = picked;
        renderHistoryCalendar();
        return;
      }
      const res = clampRangeMax7(historyViewState.pendingStart, picked, todayYmd);
      historyViewState.pendingStart = null;
      historyViewState.startDate = res.startDate;
      historyViewState.endDate = res.endDate;
      const keys = getSelectedDateKeys();
      const mapCur = getActiveHistoryMap();
      // Prefer the latest day with moisture data inside the newly picked range
      const withData = keys.slice().reverse().find((k) => hasDayMoistureData(mapCur[k]));
      historyViewState.selectedDay = withData || keys[keys.length - 1] || picked;
      if (res.clamped) showToast(t('hist.calClampedToast'));
      setHistoryPopoverOpen(false);
      updateChartsData();
      renderHistoryToolbarAndPills();
    });
  });
}

function setHistoryPopoverOpen(open) {
  const pop = document.getElementById('historyCalPopover');
  const btn = document.getElementById('historyCalToggleBtn');
  historyViewState.popoverOpen = Boolean(open);
  if (pop) pop.hidden = !historyViewState.popoverOpen;
  if (btn) btn.setAttribute('aria-expanded', String(historyViewState.popoverOpen));
  if (historyViewState.popoverOpen) {
    renderHistoryCalendar();
  } else {
    historyViewState.pendingStart = null;
  }
}

function resetHistoryRangeToLast7() {
  const todayYmd = formatDateKey();
  const now = new Date();
  historyViewState.startDate = addDaysKey(todayYmd, -(HISTORY_MAX_RANGE_DAYS - 1));
  historyViewState.endDate = todayYmd;
  historyViewState.selectedDay = todayYmd;
  historyViewState.calYear = now.getFullYear();
  historyViewState.calMonth = now.getMonth();
  historyViewState.pendingStart = null;
  updateChartsData();
  renderHistoryToolbarAndPills();
  if (historyViewState.popoverOpen) renderHistoryCalendar();
}

function initHistoryCalendarEvents() {
  const toggleBtn = document.getElementById('historyCalToggleBtn');
  const pop = document.getElementById('historyCalPopover');
  const prevBtn = document.getElementById('calPrevMonthBtn');
  const nextBtn = document.getElementById('calNextMonthBtn');
  const resetBtn = document.getElementById('historyReset7dBtn');

  toggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setHistoryPopoverOpen(!historyViewState.popoverOpen);
  });

  pop?.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  prevBtn?.addEventListener('click', () => {
    let m = historyViewState.calMonth - 1;
    let y = historyViewState.calYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    }
    historyViewState.calMonth = m;
    historyViewState.calYear = y;
    renderHistoryCalendar();
  });

  nextBtn?.addEventListener('click', () => {
    const today = new Date();
    let m = historyViewState.calMonth + 1;
    let y = historyViewState.calYear;
    if (m > 11) {
      m = 0;
      y += 1;
    }
    if (y > today.getFullYear() || (y === today.getFullYear() && m > today.getMonth())) return;
    historyViewState.calMonth = m;
    historyViewState.calYear = y;
    renderHistoryCalendar();
  });

  resetBtn?.addEventListener('click', resetHistoryRangeToLast7);

  document.addEventListener('click', (e) => {
    if (!historyViewState.popoverOpen) return;
    if (pop && !pop.contains(e.target) && toggleBtn && !toggleBtn.contains(e.target)) {
      setHistoryPopoverOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && historyViewState.popoverOpen) {
      setHistoryPopoverOpen(false);
    }
  });
}

function updateChartsData() {
  if (typeof Chart === 'undefined') return;
  if (!charts.overview && !charts.usage && !charts.zones) {
    rebuildCharts();
    return;
  }
  const pal = getChartPalette();
  const palette = [pal.green, pal.cyan, pal.amber, '#8b5cf6', '#ec4899', '#14b8a6'];
  const mapObj = getActiveHistoryMap();
  ensureSelectedDayInRange();

  if (charts.overview) {
    const rolling = getRolling24hSeries();
    charts.overview.data.labels = rolling.labels;
    charts.overview.data.datasets = state.zones.map((z, idx) => ({
      label: `${getZoneDisplayName(z)} (%)`,
      data: rolling.byZoneId[z.id] || new Array(24).fill(null),
      borderColor: palette[idx % palette.length],
      backgroundColor: palette[idx % palette.length],
      tension: 0.3,
      spanGaps: false,
      pointRadius: 2,
    }));
    charts.overview.update('none');
  }

  if (charts.usage) {
    const pack = getUsageChartDataPack();
    const barColors = getBarColorsForDates(pack.dateKeys, mapObj, pal);
    charts.usage._ecoDateKeys = pack.dateKeys;
    charts.usage._ecoSecValues = pack.secValues;
    charts.usage._ecoHasFlags = pack.hasFlags;
    charts.usage.data.labels = pack.labels;
    charts.usage.data.datasets[0].label = t('chart.waterUsed');
    charts.usage.data.datasets[0].data = pack.minValues;
    charts.usage.data.datasets[0].backgroundColor = barColors.bg;
    charts.usage.data.datasets[0].borderColor = barColors.border;
    charts.usage.data.datasets[0].borderWidth = barColors.borderWidth;
    charts.usage.update('none');
  }

  if (charts.zones) {
    const dayRec = mapObj[historyViewState.selectedDay];
    charts.zones.data.labels = HOURS_24_LABELS;
    charts.zones.data.datasets = state.zones.map((z, idx) => ({
      label: getZoneDisplayName(z),
      data: getZoneMoistureDayArray(dayRec, z.id),
      borderColor: palette[idx % palette.length],
      backgroundColor: palette[idx % palette.length],
      tension: 0.3,
      spanGaps: false,
      pointRadius: 2.5,
    }));
    charts.zones.update('none');
  }
}

function updateChartThemeColors() {
  if (typeof Chart === 'undefined') return;
  const list = Object.values(charts).filter(Boolean);
  if (list.length === 0) {
    rebuildCharts();
    return;
  }

  const pal = getChartPalette();
  const palette = [pal.green, pal.cyan, pal.amber, '#8b5cf6', '#ec4899', '#14b8a6'];
  const mapObj = getActiveHistoryMap();

  if (charts.overview) {
    charts.overview.data.datasets.forEach((ds, i) => {
      ds.borderColor = palette[i % palette.length];
      ds.backgroundColor = palette[i % palette.length];
    });
  }
  if (charts.usage) {
    const keys = charts.usage._ecoDateKeys || getSelectedDateKeys();
    const barColors = getBarColorsForDates(keys, mapObj, pal);
    charts.usage.data.datasets[0].backgroundColor = barColors.bg;
    charts.usage.data.datasets[0].borderColor = barColors.border;
    charts.usage.data.datasets[0].borderWidth = barColors.borderWidth;
  }
  if (charts.zones) {
    charts.zones.data.datasets.forEach((ds, i) => {
      ds.borderColor = palette[i % palette.length];
      ds.backgroundColor = palette[i % palette.length];
    });
  }

  list.forEach((c) => {
    if (c.options.plugins?.legend?.labels) c.options.plugins.legend.labels.color = pal.textColor;
    if (c.options.scales?.x) {
      c.options.scales.x.ticks.color = pal.textColor;
      c.options.scales.x.grid.color = pal.gridColor;
    }
    if (c.options.scales?.y) {
      c.options.scales.y.ticks.color = pal.textColor;
      c.options.scales.y.grid.color = pal.gridColor;
    }
    c.update('none');
  });
}

function rebuildCharts() {
  if (typeof Chart === 'undefined') return;
  const pal = getChartPalette();
  const palette = [pal.green, pal.cyan, pal.amber, '#8b5cf6', '#ec4899', '#14b8a6'];

  Object.values(charts).forEach((c) => c && c.destroy());
  charts = {};

  ensureSelectedDayInRange();
  const mapObj = getActiveHistoryMap();
  const rolling = getRolling24hSeries();
  const dayRec = mapObj[historyViewState.selectedDay];
  const usagePack = getUsageChartDataPack();
  const barColors = getBarColorsForDates(usagePack.dateKeys, mapObj, pal);

  const ctx1 = document.getElementById('overviewChart');
  if (ctx1) {
    charts.overview = new Chart(ctx1, {
      type: 'line',
      data: {
        labels: rolling.labels,
        datasets: state.zones.map((z, idx) => ({
          label: `${getZoneDisplayName(z)} (%)`,
          data: rolling.byZoneId[z.id] || new Array(24).fill(null),
          borderColor: palette[idx % palette.length],
          backgroundColor: palette[idx % palette.length],
          tension: 0.3,
          spanGaps: false,
          pointRadius: 2,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: pal.textColor } } },
        scales: {
          x: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor } },
          y: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor }, min: 0, max: 100 },
        },
      },
    });
  }

  const ctx2 = document.getElementById('waterUsageChart');
  if (ctx2) {
    charts.usage = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: usagePack.labels,
        datasets: [
          {
            label: t('chart.waterUsed'),
            data: usagePack.minValues,
            backgroundColor: barColors.bg,
            borderColor: barColors.border,
            borderWidth: barColors.borderWidth,
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_evt, elements) => {
          if (!elements || elements.length === 0) return;
          const idx = elements[0].index;
          const keys = charts.usage?._ecoDateKeys || [];
          if (keys[idx]) selectMoistureDate(keys[idx]);
        },
        plugins: {
          legend: { labels: { color: pal.textColor } },
          tooltip: {
            callbacks: {
              title: (items) => {
                const idx = items?.[0]?.dataIndex ?? 0;
                const keys = charts.usage?._ecoDateKeys || [];
                return keys[idx] ? `${formatShortDateLabel(keys[idx])} (${formatDmyDate(keys[idx])})` : '';
              },
              label: (ctx) => {
                const idx = ctx.dataIndex;
                const flags = charts.usage?._ecoHasFlags || [];
                const secs = charts.usage?._ecoSecValues || [];
                if (!flags[idx] && !(secs[idx] > 0)) {
                  return t('hist.noDataTooltip');
                }
                return `${t('chart.waterUsed')}: ${formatWaterDuration(secs[idx])}`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: (ctx) => {
                const flags = charts.usage?._ecoHasFlags || [];
                return flags[ctx.index] === false ? pal.mutedColor : pal.textColor;
              },
            },
            grid: { color: pal.gridColor },
          },
          y: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor }, beginAtZero: true },
        },
      },
    });
    charts.usage._ecoDateKeys = usagePack.dateKeys;
    charts.usage._ecoSecValues = usagePack.secValues;
    charts.usage._ecoHasFlags = usagePack.hasFlags;
  }

  const ctx3 = document.getElementById('zonesMoistureChart');
  if (ctx3) {
    charts.zones = new Chart(ctx3, {
      type: 'line',
      data: {
        labels: HOURS_24_LABELS,
        datasets: state.zones.map((z, idx) => ({
          label: getZoneDisplayName(z),
          data: getZoneMoistureDayArray(dayRec, z.id),
          borderColor: palette[idx % palette.length],
          backgroundColor: palette[idx % palette.length],
          tension: 0.3,
          spanGaps: false,
          pointRadius: 2.5,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: pal.textColor } } },
        scales: {
          x: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor } },
          y: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor }, min: 0, max: 100 },
        },
      },
    });
  }

  renderHistoryToolbarAndPills();
}

// ---------------- Event Bindings ----------------
function initEvents() {
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.goto));
  });

  const smartBanner = document.getElementById('smartBanner');
  if (smartBanner) {
    smartBanner.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        switchView('weather');
      }
    });
  }

  const navItems = Array.from(document.querySelectorAll('.nav-menu .nav-item'));
  navItems.forEach((btn, idx) => {
    btn.addEventListener('keydown', (e) => {
      const nextIdx = e.key === 'ArrowDown' ? idx + 1 : e.key === 'ArrowUp' ? idx - 1 : null;
      if (nextIdx === null || !navItems[nextIdx]) return;
      e.preventDefault();
      navItems[nextIdx].focus();
    });
  });

  window.addEventListener('resize', () => positionNavActivePill(true));

  document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    const sb = document.getElementById('sidebar');
    const bd = document.getElementById('sidebarBackdrop');
    const isOpen = sb.classList.toggle('open');
    bd?.classList.toggle('open', isOpen);
    if (isOpen) {
      setTimeout(() => positionNavActivePill(true), 20);
    }
  });

  document.getElementById('sidebarCloseBtn')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebarBackdrop')?.addEventListener('click', closeMobileSidebar);

  document.getElementById('sidebarCollapseBtn')?.addEventListener('click', () => {
    applySidebarCollapsed(!state.sidebarCollapsed);
  });

  const themeBtn = document.getElementById('themeToggleBtn');
  themeBtn?.addEventListener('click', () => {
    toggleThemeWithRipple(themeBtn);
  });

  document.getElementById('emergencyStopBtn').addEventListener('click', emergencyStopAll);
  initHistoryCalendarEvents();

  // Confirm modal, Slide-to-Confirm & Undo Pill
  slideConfirmCtrl = initSlideConfirmController();
  undoCtrl = initUndoController();
  document.getElementById('confirmOkBtn')?.addEventListener('click', () => closeConfirmModal(true));
  document.getElementById('confirmCancelBtn')?.addEventListener('click', () => closeConfirmModal(false));
  document.getElementById('confirmCloseBtn')?.addEventListener('click', () => closeConfirmModal(false));
  document.getElementById('confirmModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'confirmModal') closeConfirmModal(false);
  });

  // Valve settings modal actions
  document.getElementById('closeValveModalBtn')?.addEventListener('click', closeValveSettingsModal);
  document.getElementById('valveSettingsModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'valveSettingsModal') closeValveSettingsModal();
  });

  document.getElementById('openAddValveModalBtn')?.addEventListener('click', openAddValveModal);
  document.getElementById('closeAddValveModalBtn')?.addEventListener('click', closeAddValveModal);
  document.getElementById('addValveCancelBtn')?.addEventListener('click', closeAddValveModal);
  document.getElementById('addValveModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'addValveModal') closeAddValveModal();
  });
  document.getElementById('addValveHasSensor')?.addEventListener('change', (e) => {
    const has = e.target.checked;
    document.getElementById('addValveSensorWrap').hidden = !has;
    document.getElementById('addValveNoSensorNote').hidden = has;
  });
  document.getElementById('addValveForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const isEn = getLang() === 'en';
    const name = document.getElementById('addValveName').value.trim();
    if (!name) return;
    const relayGpio = Number(document.getElementById('addValveRelayGpio').value);
    const hasSensor = document.getElementById('addValveHasSensor').checked;
    const sensorGpio = hasSensor ? Number(document.getElementById('addValveSensorGpio').value) : null;
    const durationMin = Math.max(1, Math.min(120, Number(document.getElementById('addValveDuration').value) || 10));
    const nextId = state.zones.reduce((mx, z) => Math.max(mx, Number(z.id) || 0), 0) + 1;
    const minsOffset = ((nextId - 1) % 6) * 15;
    const defHh = String(6 + Math.floor(minsOffset / 60)).padStart(2, '0');
    const defMm = String(minsOffset % 60).padStart(2, '0');
    const defaultTime = `${defHh}:${defMm}`;

    const newZone = {
      id: nextId,
      name,
      plantType: isEn ? 'Custom Zone' : 'Cây trồng tùy chỉnh',
      plantPresetId: 'custom',
      plantCategory: isEn ? 'Custom' : 'Tùy chỉnh',
      plantCareTip: '',
      gpioPin: `GPIO ${relayGpio}`,
      relayGpio,
      hasSensor,
      sensorGpio,
      soilMoisture: state.simMode && hasSensor ? 50 : null,
      minMoisture: 40,
      maxMoisture: 72,
      isOpen: false,
      smartMode: hasSensor,
      defaultTime,
      selectedDuration: durationMin,
      remainingSec: 0,
      flowLpm: 5.0,
      phase: 'IDLE',
      phaseRemainingSec: 0,
      faultCode: 'NONE',
      faultCount: 0,
      moistureBefore: 50,
      infiltrationFromPrime: false,
      remainingTwoThirdsSec: 0,
      rainDetected: false,
      simNoWaterFault: false,
      soilRaw: null,
      soilDryRaw: DEFAULT_SOIL_DRY_RAW,
      soilWetRaw: DEFAULT_SOIL_WET_RAW,
    };

    state.zones.push(newZone);
    ensureDefaultSchedulesForZone(newZone);
    publishSchedulesToEsp();
    publishMqtt(`zone/${newZone.id}/config`, {
      name: newZone.name,
      plantType: newZone.plantType,
      minMoisture: newZone.minMoisture,
      maxMoisture: newZone.maxMoisture,
      durationMin: newZone.selectedDuration,
      relayGpio: newZone.relayGpio,
      hasSensor: newZone.hasSensor,
      sensorGpio: newZone.sensorGpio,
      smartMode: Boolean(newZone.smartMode),
    });

    addLog(
      'valve',
      `Đã thêm Van ${newZone.id} (${newZone.name}) — ${formatZonePinLabel(relayGpio, hasSensor, sensorGpio)}.`,
      `Added Valve ${newZone.id} (${newZone.name}) — ${formatZonePinLabel(relayGpio, hasSensor, sensorGpio)}.`
    );
    showToast(
      isEn
        ? `Added valve "${name}" & default schedule (${defaultTime})!`
        : `Đã thêm van "${name}" & lịch mặc định (${defaultTime})!`
    );
    saveState();
    syncAppConfigToCloud();
    closeAddValveModal();
    rebuildCharts();
    renderAll();
  });

  // Schedule modal actions
  document.getElementById('openScheduleModalBtn')?.addEventListener('click', () => openScheduleModal('smart'));
  document.getElementById('closeScheduleModalBtn')?.addEventListener('click', closeScheduleModal);
  document.getElementById('scheduleModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'scheduleModal') closeScheduleModal();
  });
  document.querySelectorAll('[data-sched-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => switchScheduleModalTab(tabBtn.dataset.schedTab));
  });

  // Install mobile app (PWA) modal actions
  document.getElementById('sidebarInstallAppBtn')?.addEventListener('click', openInstallAppModal);
  document.getElementById('settingsInstallAppBtn')?.addEventListener('click', openInstallAppModal);
  document.getElementById('closeInstallModalBtn')?.addEventListener('click', closeInstallAppModal);
  document.getElementById('installModalDoneBtn')?.addEventListener('click', closeInstallAppModal);
  document.getElementById('installAppModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'installAppModal') closeInstallAppModal();
  });
  document.getElementById('pwaDirectInstallBtn')?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    updatePwaUi();
  });

  // Reset defaults
  document.getElementById('resetStateBtn')?.addEventListener('click', () => {
    const isEn = getLang() === 'en';
    openConfirmModal({
      title: t('rule.resetTitle'),
      message: isEn
        ? 'This will remove custom schedules and reset moisture thresholds for all 3 valves. Continue?'
        : 'Thao tác này sẽ xóa các lịch tưới tự tạo và đặt lại ngưỡng ẩm gốc cho cả 3 van. Tiếp tục?',
      confirmText: t('action.reset'),
      onConfirm: () => {
        const keepLang = getLang();
        const keepSim = state.simMode;
        const keepLoggedIn = state.loggedIn;
        const keepMqtt = structuredClone(state.mqttConfig);
        localStorage.removeItem(STORAGE_KEY);
        state = structuredClone(DEFAULT_STATE);
        state.lang = keepLang;
        state.simMode = keepSim;
        state.loggedIn = keepLoggedIn;
        state.mqttConfig = keepMqtt;
        seedDefaultSchedulesForZones(state.zones);
        if (keepSim) {
          state.simSchedulesSeeded = true;
          simHistorySeedDate = '';
          seedSimHistoryIfNeeded();
          resetHistoryRangeToLast7();
        } else {
          resetLiveTelemetryForRealMode(false);
          publishSchedulesToEsp();
          syncAppConfigToCloud();
        }
        applyLanguageStatic(false);
        applyTheme(state.theme);
        applySidebarCollapsed(state.sidebarCollapsed);
        saveState();
        rebuildCharts();
        renderAll();
        showToast(isEn ? 'Restored all default settings.' : 'Đã khôi phục toàn bộ cài đặt mặc định.');
      },
    });
  });

  // Guide category filters
  document.querySelectorAll('[data-guide-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.guideFilter;
      document.querySelectorAll('[data-guide-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.guide-card').forEach((card) => {
        card.hidden = cat !== 'all' && card.dataset.guideCat !== cat;
      });
    });
  });

  // Escape key closes active modal
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (document.getElementById('confirmModal')?.classList.contains('open')) closeConfirmModal(false);
    else if (document.getElementById('addValveModal')?.classList.contains('open')) closeAddValveModal();
    else if (document.getElementById('valveSettingsModal')?.classList.contains('open')) closeValveSettingsModal();
    else if (document.getElementById('scheduleModal')?.classList.contains('open')) closeScheduleModal();
    else if (document.getElementById('installAppModal')?.classList.contains('open')) closeInstallAppModal();
    else closeMobileSidebar();
  });

  // Operating mode (Smart switches immediately; Schedule & Manual require confirmation)
  document.querySelectorAll('#modeSegmented .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetMode = btn.dataset.mode;
      if (targetMode === state.mode) return;
      const isEn = getLang() === 'en';

      const applyGlobalMode = () => {
        state.mode = targetMode;
        let added = 0;
        if (targetMode === 'auto') {
          state.zones.forEach((z) => (z.smartMode = z.hasSensor !== false));
        } else if (targetMode === 'schedule') {
          state.zones.forEach((z) => {
            z.smartMode = false;
            added += ensureDefaultSchedulesForZone(z);
          });
          publishSchedulesToEsp();
        }
        publishMqtt('mode/set', { mode: state.mode });
        addLog(
          'auto',
          `Chuyển chế độ vận hành sang: ${btn.textContent.trim()}${added > 0 ? ` (tự cập nhật ${added} lịch tưới)` : ''}.`,
          `Switched operating mode to ${btn.textContent.trim()}${added > 0 ? ` (updated ${added} schedules)` : ''}.`
        );
        saveState();
        syncAppConfigToCloud();
        renderAll();
        showToast(
          isEn
            ? (added > 0 ? `Switched to Scheduled & updated ${added} schedules` : `Switched to: ${btn.textContent.trim()}`)
            : (added > 0 ? `Đã chuyển sang Theo lịch hẹn & cập nhật ${added} lịch tưới` : `Đã chuyển sang: ${btn.textContent.trim()}`)
        );
      };

      if (targetMode === 'auto') {
        applyGlobalMode();
      } else {
        const desc =
          targetMode === 'schedule'
            ? (isEn
              ? 'Switch the entire system to Scheduled mode? Valves will no longer auto-open by moisture thresholds.'
              : 'Bạn có chắc muốn chuyển toàn bộ hệ thống sang chế độ Theo lịch hẹn? Các van sẽ không tự bật theo ngưỡng ẩm nữa.')
            : (isEn
              ? 'Switch to Manual mode? Valves will only open/close when toggled directly.'
              : 'Bạn có chắc muốn chuyển sang chế độ Thủ công? Hệ thống sẽ chỉ đóng/mở van khi bạn bấm trực tiếp.');
        openConfirmModal({
          title: isEn ? `Switch to ${btn.textContent.trim()}` : `Chuyển sang ${btn.textContent.trim()}`,
          message: desc,
          confirmText: isEn ? 'Slide to switch mode' : 'Trượt để chuyển chế độ',
          requireSlide: true,
          onConfirm: applyGlobalMode,
        });
      }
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
      closeScheduleModal();
    });
  }

  // Schedule sort & form
  document.getElementById('scheduleSortSelect')?.addEventListener('change', (e) => {
    scheduleSortBy = e.target.value === 'zone' ? 'zone' : 'time';
    renderSchedules();
  });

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

    if (editingScheduleId) {
      const target = state.schedules.find((s) => s.id === editingScheduleId);
      if (target) {
        target.zoneId = zoneId;
        target.time = time;
        target.duration = duration;
        target.days = days;
        target.smartSkip = smartSkip;
        target.isDefault = false;
        addLog('auto', `Đã sửa lịch tưới: Van ${zoneId} lúc ${time} (${duration} phút).`);
        showToast('Đã cập nhật lịch tưới!');
      }
    } else {
      state.schedules.push({
        id: 's_' + Date.now(),
        zoneId,
        time,
        duration,
        days,
        smartSkip,
        enabled: true,
        fromSim: Boolean(state.simMode),
      });
      addLog('auto', `Đã thêm lịch mới: Van ${zoneId} lúc ${time} (${duration} phút).`);
      showToast('Đã lưu lịch tưới mới!');
    }

    saveState();
    publishSchedulesToEsp();
    syncAppConfigToCloud();
    renderSchedules();
    renderOverview();
    closeScheduleModal();
  });

  // Weather controls
  document.getElementById('citySelect').addEventListener('change', (e) => {
    state.city = resolveCityKey(e.target.value);
    saveState();
    renderOverview();
    syncAppConfigToCloud();
    if (!state.simMode && mqttConnected) {
      publishMqtt('system/config', buildSystemConfigPayload());
    }
    fetchWeather();
  });

  document.getElementById('rainThreshSlider').addEventListener('input', (e) => {
    state.rules.rainThreshold = Number(e.target.value);
    saveState();
    renderWeather();
    renderSettings();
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
      renderSettings();
      renderOverview();
    });
  });

  // Logs
  document.getElementById('logFilter').addEventListener('change', renderLogs);
  document.getElementById('clearLogsBtn').addEventListener('click', (e) => {
    if (state.logs.length === 0) return;
    const backupLogs = state.logs.slice();
    if (!undoCtrl) {
      state.logs = [];
      saveState();
      renderLogs();
      renderOverview();
      return;
    }
    state.logs = [];
    renderLogs();
    renderOverview();
    undoCtrl.start({
      label: 'Hoàn tác xóa nhật ký',
      announce: 'Đã xóa nhật ký. Có thể hoàn tác trong 5 giây.',
      keyboard: e.detail === 0,
      onCommit: () => {
        saveState();
      },
      onUndo: () => {
        state.logs = backupLogs;
        saveState();
        renderLogs();
        renderOverview();
      },
    });
  });

  // Fault banner & Alert Center controls
  document.getElementById('globalReconnectEspBtn')?.addEventListener('click', () => {
    if (state.simMode) return;
    if (state.mqttConfig && state.mqttConfig.brokerUrl && state.mqttConfig.username && state.mqttConfig.password) {
      connectMqtt();
    } else {
      showAuthOverlay();
    }
  });
  document.getElementById('globalOfflineToggleBtn')?.addEventListener('click', () => {
    offlineBannerCollapsed = !offlineBannerCollapsed;
    renderEspConnectionUi();
  });
  document.getElementById('globalResetFaultBtn')?.addEventListener('click', () => resetFaults(null));
  document.getElementById('clearAlertsBtn')?.addEventListener('click', () => {
    state.alerts = [];
    saveState();
    renderAlertsCenter();
    showToast(getLang() === 'en' ? 'Cleared alert list.' : 'Đã xóa danh sách cảnh báo.');
  });

  // v2 Safety Config controls
  const v2BindSlider = (id, lblId, field) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      state.v2Config[field] = val;
      const lbl = document.getElementById(lblId);
      if (lbl) lbl.textContent = val;
      saveState();
    });
  };
  v2BindSlider('cfgInfiltrationMin', 'cfgInfiltrationVal', 'infiltrationDelayMin');
  v2BindSlider('cfgMinDeltaPct', 'cfgMinDeltaVal', 'minMoistureDelta');
  v2BindSlider('cfgWaitRainMin', 'cfgWaitRainVal', 'waitRainMin');
  v2BindSlider('cfgFaultRetryMin', 'cfgFaultRetryVal', 'faultRetryMin');
  v2BindSlider('cfgMaxValveOnMin', 'cfgMaxValveOnVal', 'maxValveOnMin');
  v2BindSlider('cfgEmergencyDryPct', 'cfgEmergencyDryVal', 'emergencyDryPct');
  document.getElementById('cfgSequentialQueue')?.addEventListener('change', (e) => {
    state.v2Config.sequentialQueue = e.target.checked;
    saveState();
  });
  document.getElementById('saveV2ConfigBtn')?.addEventListener('click', () => {
    saveState();
    syncV2ConfigToEsp();
  });

  // Simulation & MQTT controls
  document.getElementById('simModeToggle').addEventListener('change', (e) => {
    state.simMode = e.target.checked;
    if (state.simMode) {
      if (mqttClient) {
        disconnectMqtt();
      }
      state.zones = structuredClone(DEFAULT_STATE.zones);
      state.schedules = [];
      restoreSimDefaultsIfEmpty();
      seedDefaultSchedulesForZones(state.zones);
      state.simSchedulesSeeded = true;
      simHistorySeedDate = '';
      seedSimHistoryIfNeeded();
      resetHistoryRangeToLast7();
    } else {
      resetLiveTelemetryForRealMode(true);
      resetHistoryRangeToLast7();
      saveState();
      rebuildCharts();
      renderAll();
      if (state.loggedIn && state.mqttConfig.username && state.mqttConfig.password) {
        connectMqtt();
      } else {
        showAuthOverlay();
      }
      showToast(
        getLang() === 'en' ? 'Simulation OFF — Ready for real ESP32 MQTT' : 'Đã tắt Giả lập — Sẵn sàng nối ESP32 thật'
      );
      return;
    }
    saveState();
    rebuildCharts();
    renderAll();
    showToast(
      state.simMode
        ? (getLang() === 'en' ? 'Simulation Mode ON' : 'Đã bật Chế độ Giả lập ESP32')
        : (getLang() === 'en' ? 'Simulation OFF — Ready for real ESP32 MQTT' : 'Đã tắt Giả lập — Sẵn sàng nối ESP32 thật')
    );
  });

  document.getElementById('simDryBtn')?.addEventListener('click', () => {
    const z = state.zones[0];
    if (!z) return;
    state.weather.rainProb = 15;
    z.soilMoisture = 22;
    z.simNoWaterFault = false;
    z.rainDetected = false;
    requestZoneCycleV2(z, z.selectedDuration, 'Giả lập đất khô', { bypassTimeGuard: true });
    dispatchQueuedZonesV2();
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Simulated dry soil (22%) on Zone 1!' : 'Giả lập đất khô 22% trên Van 1!');
  });

  document.getElementById('simPrimeRainBtn')?.addEventListener('click', () => {
    const z = state.zones[0];
    if (!z) return;
    state.weather.rainProb = 80;
    state.rules.skipRain = true;
    z.soilMoisture = 26;
    z.simNoWaterFault = false;
    z.rainDetected = false;
    z.phase = 'IDLE';
    requestZoneCycleV2(z, z.selectedDuration, 'Giả lập Mưa 80% + Khô', { bypassTimeGuard: true });
    dispatchQueuedZonesV2();
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Rain 80% + Dry soil -> Priming 1/3 started!' : 'Dự báo mưa 80% + Đất khô → Đang tưới mồi 1/3!');
  });

  document.getElementById('simRainDropBtn')?.addEventListener('click', () => {
    state.weather.rainProb = 20;
    addLog('auto', 'Giả lập % dự báo mưa tụt xuống 20% (< ngưỡng cài).');
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Forecast rain dropped to 20%!' : '% dự báo mưa đã hạ xuống 20%!');
  });

  document.getElementById('simRealRainBtn')?.addEventListener('click', () => {
    const z = state.zones[0];
    if (!z) return;
    if (z.phase === 'WAIT_RAIN') {
      z.soilMoisture = z.maxMoisture + 2;
    } else {
      z.soilMoisture = Math.min(90, (z.soilMoisture || 50) + 8);
      z.rainDetected = true;
    }
    pushAlert('INFO', 'RAIN_DETECTED', z.id, `Phát hiện mưa thật từ cảm biến ẩm đất tại ${z.name} (${Math.round(z.soilMoisture)}%).`);
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Simulated real rain arrival!' : 'Đã giả lập mưa thật!');
  });

  document.getElementById('simFaultDryBtn')?.addEventListener('click', () => {
    const z = state.zones[0];
    if (!z) return;
    state.weather.rainProb = 15;
    z.soilMoisture = 25;
    z.simNoWaterFault = true;
    z.rainDetected = false;
    z.phase = 'IDLE';
    requestZoneCycleV2(z, 6, 'Test lỗi tắc van', { bypassTimeGuard: true });
    dispatchQueuedZonesV2();
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Simulating jammed valve / no water (moisture will not rise). Fast-forward +15m twice to test Lock!' : 'Đang giả lập tắc van/hết nước — bấm Tua nhanh +15p để kiểm tra báo lỗi!');
  });

  document.getElementById('simFaultAdcBtn')?.addEventListener('click', () => {
    const z = state.zones[state.zones.length - 1];
    if (!z) return;
    z.soilMoisture = 0;
    z.isOpen = false;
    z.remainingSec = 0;
    z.phase = 'FAULT_LOCKED';
    z.faultCode = 'ADC_LOW';
    pushAlert('LOCKED', 'ADC_LOW', z.id, `Lỗi phần cứng Tầng 1 tại ${z.name}: giá trị ADC chạm biên 0 (nghi đứt/chập dây cảm biến).`);
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? `Simulated ADC wire-cut fault on Valve ${z.id}!` : `Đã giả lập lỗi đứt dây cảm biến trên Van ${z.id}!`);
  });

  document.getElementById('simFastForwardBtn')?.addEventListener('click', () => {
    fastForwardSim(15);
  });

  document.getElementById('simResetFaultsBtn')?.addEventListener('click', () => resetFaults(null));

  // First-Screen Login Gate & Logout
  document.getElementById('loginTogglePassBtn')?.addEventListener('click', () => {
    const passEl = document.getElementById('loginPassword');
    const btnEl = document.getElementById('loginTogglePassBtn');
    if (!passEl || !btnEl) return;
    const show = passEl.type === 'password';
    passEl.type = show ? 'text' : 'password';
    btnEl.textContent = show ? t('auth.hidePass') : t('auth.showPass');
  });

  document.getElementById('authLoginForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const isEn = getLang() === 'en';
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const brokerUrl = state.mqttConfig.brokerUrl || DEFAULT_STATE.mqttConfig.brokerUrl;
    const topicPrefix = state.mqttConfig.topicPrefix || 'ecogrow/esp32';
    const errEl = document.getElementById('loginErrorMsg');
    const submitBtn = document.getElementById('loginSubmitBtn');

    if (!username || !password) {
      if (errEl) {
        errEl.hidden = false;
        errEl.textContent = isEn ? 'Please enter both username and password.' : 'Vui lòng nhập đầy đủ tài khoản và mật khẩu.';
      }
      return;
    }

    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = '';
    }
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = t('auth.connecting');
    }

    state.simMode = false;
    state.mqttConfig = {
      ...state.mqttConfig,
      brokerUrl,
      topicPrefix,
      username,
      password,
    };
    saveState();
    renderMqttView();
    connectMqtt();
  });

  document.getElementById('loginDemoBtn')?.addEventListener('click', () => {
    disconnectMqtt();
    state.simMode = true;
    state.loggedIn = false;
    state.zones = structuredClone(DEFAULT_STATE.zones);
    state.schedules = [];
    restoreSimDefaultsIfEmpty();
    seedDefaultSchedulesForZones(state.zones);
    state.simSchedulesSeeded = true;
    simHistorySeedDate = '';
    seedSimHistoryIfNeeded();
    resetHistoryRangeToLast7();
    saveState();
    rebuildCharts();
    renderAll();
    hideAuthOverlay();
    showToast(getLang() === 'en' ? 'Entered Simulation Mode' : 'Đã vào Chế độ Giả lập');
  });

  document.getElementById('sidebarLogoutBtn')?.addEventListener('click', logoutAuth);
  document.getElementById('topbarLogoutBtn')?.addEventListener('click', logoutAuth);
  document.getElementById('settingsLogoutBtn')?.addEventListener('click', logoutAuth);
}

// ---------------- Mobile Topbar Auto-Hide ----------------
function initMobileTopbarAutoHide() {
  const topbar = document.querySelector('.topbar');
  if (!topbar) return;
  let lastScrollY = window.scrollY || 0;
  let ticking = false;

  const updateOnScroll = () => {
    ticking = false;
    if (window.innerWidth > 860) {
      topbar.classList.remove('topbar-hidden');
      lastScrollY = window.scrollY || 0;
      return;
    }
    const currentY = Math.max(0, window.scrollY || 0);
    if (currentY <= 32) {
      topbar.classList.remove('topbar-hidden');
    } else if (currentY - lastScrollY > 8 && currentY > 56) {
      topbar.classList.add('topbar-hidden');
    } else if (lastScrollY - currentY > 8) {
      topbar.classList.remove('topbar-hidden');
    }
    lastScrollY = currentY;
  };

  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateOnScroll);
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 860) {
      topbar.classList.remove('topbar-hidden');
    }
  }, { passive: true });
}

// ---------------- Init ----------------
document.addEventListener('DOMContentLoaded', () => {
  installLucideAriaWrapper();
  initLanguageSwitcher();
  applyTheme(state.theme);
  applySidebarCollapsed(state.sidebarCollapsed);
  positionNavActivePill(true);
  initPwaSupport();
  initEvents();
  initMobileTopbarAutoHide();
  renderCitySelectOptions();
  renderAll();
  const initialHashView = getViewFromHash();
  if (initialHashView && initialHashView !== 'overview') {
    switchView(initialHashView, { syncHash: false });
  }
  const syncFromHash = () => {
    const hashView = getViewFromHash();
    if (hashView && hashView !== getCurrentViewId()) {
      switchView(hashView, { syncHash: false });
    }
  };
  window.addEventListener('popstate', syncFromHash);
  window.addEventListener('hashchange', syncFromHash);
  fetchWeather();
  if (!state.simMode) {
    if (state.loggedIn && state.mqttConfig && state.mqttConfig.brokerUrl) {
      hideAuthOverlay();
      connectMqtt();
    } else {
      showAuthOverlay();
    }
  } else {
    hideAuthOverlay();
  }
  setInterval(runTick, 1000);
  setInterval(() => { if (!document.hidden) maybeRefreshWeather(false); }, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) maybeRefreshWeather(false); });
  window.addEventListener('online', () => maybeRefreshWeather(true));
});
