/**
 * BIKE STORE OS — Mock Data (Realistic Thai Bicycle Parts Shop)
 * Structured to mirror future Cloudflare D1 tables 1:1.
 * Note: Several legacy products intentionally have barcode: "" (null/empty)
 * because real bike shops carry older stock without barcodes.
 */

window.BIKE_STORE_MOCK = {
  shopInfo: {
    name: "VELOCRAFT BIKE PARTS",
    tagline: "ศูนย์รวมอะไหล่จักรยานแท้ ครบวงจร พร้อมช่างผู้เชี่ยวชาญหน้าร้าน",
    phone: "02-884-9120",
    lineId: "@velocraftbike",
    email: "service@velocraftbike.co.th",
    address: "458 ถนนพระราม 9 แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพฯ 10310",
    hours: "เปิดบริการ อังคาร - อาทิตย์ 10:00 - 19:30 น. (หยุดวันจันทร์)",
    pickupDiscountRate: 0.05, // 5% store pickup discount
    pickupDiscountLabel: "ส่วนลดรับสินค้าที่ร้าน 5%",
    freeShippingThreshold: 2500,
    shippingFee: 60,
    pointsPerBaht: 0.02, // 1 point per 50 THB
    bahtPerPoint: 1      // 1 point = 1 THB discount
  },

  categories: [
    { id: "cat-drivetrain", name: "ชุดขับเคลื่อน (Drivetrain)", slug: "drivetrain", icon: "⚙️" },
    { id: "cat-tires", name: "ยางนอก & ยางใน (Tires & Tubes)", slug: "tires-tubes", icon: "🛞" },
    { id: "cat-brakes", name: "ระบบเบรก (Brakes)", slug: "brakes", icon: "🛑" },
    { id: "cat-wheels", name: "ล้อ & ดุม (Wheels & Hubs)", slug: "wheels-hubs", icon: "⭕" },
    { id: "cat-cockpit", name: "แฮนด์ สเต็ม & เบาะ (Cockpit)", slug: "cockpit", icon: "🚲" },
    { id: "cat-tools", name: "เครื่องมือ & น้ำมันหล่อลื่น (Tools & Lube)", slug: "tools-lube", icon: "🔧" },
    { id: "cat-accessories", name: "ไมล์ ไฟ & อุปกรณ์เสริม (Accessories)", slug: "accessories", icon: "💡" }
  ],

  brands: [
    "Shimano", "SRAM", "Continental", "Pirelli", "Maxxis",
    "DT Swiss", "Fizik", "Park Tool", "Muc-Off", "Garmin", "CeramicSpeed"
  ],

  products: [
    {
      id: "prd-001",
      sku: "SHM-R8150-RD",
      barcode: "4550170894122",
      name: "Shimano Ultegra Di2 RD-R8150 Rear Derailleur 12-Speed",
      slug: "shimano-ultegra-di2-rd-r8150-12s",
      brand: "Shimano",
      categoryId: "cat-drivetrain",
      price: 11900,
      compareAtPrice: 12900,
      stock: 8,
      lowStockThreshold: 3,
      active: true,
      featured: true,
      bestseller: true,
      isNew: false,
      soldCount: 42,
      image: "",
      imageTone: "#1e293b",
      description: "ตีนผีไฟฟ้า Shimano Ultegra Di2 12 สปีด รุ่น R8150 รองรับเฟืองหลังสูงสุด 34T พร้อมพอร์ตชาร์จและไฟแสดงสถานะแบตเตอรี่ในตัว เปลี่ยนเกียร์แม่นยำและรวดเร็วขึ้น 58% จากรุ่นก่อน",
      specs: {
        "Speed": "12-Speed Di2",
        "Max Low Sprocket": "34T",
        "Weight": "262g",
        "Wireless": "ANT+ / Bluetooth LE"
      },
      seo: {
        metaTitle: "Shimano Ultegra Di2 RD-R8150 12-Speed ของแท้ประกันศูนย์",
        metaDescription: "ตีนผีไฟฟ้า Shimano Ultegra Di2 RD-R8150 12 สปีด รับประกันศูนย์ไทย พร้อมบริการติดตั้งที่หน้าร้าน"
      },
      createdAt: "2026-10-01T08:00:00Z"
    },
    {
      id: "prd-002",
      sku: "CNT-GP5000-28",
      barcode: "4019238007824",
      packBarcodes: [
        { code: "14019238007821", unitName: "กล่อง (10 เส้น)", packQty: 10 }
      ],
      name: "Continental Grand Prix 5000 S TR 700x28c Tubeless",
      slug: "continental-gp5000-s-tr-700x28c",
      brand: "Continental",
      categoryId: "cat-tires",
      price: 2450,
      compareAtPrice: 2700,
      stock: 24,
      lowStockThreshold: 6,
      active: true,
      featured: true,
      bestseller: true,
      isNew: false,
      soldCount: 158,
      image: "",
      imageTone: "#b45309",
      description: "ยางเสือหมอบ Tubeless Ready ยอดนิยมอันดับ 1 ด้วยเนื้อยาง BlackChili Compound และชั้นกันหนาม Vectran Breaker ไหลลื่น เกาะถนนเปียกดีเยี่ยม รองรับล้อ Hookless",
      specs: {
        "Size": "700 x 28c (ETRTO 28-622)",
        "Type": "Tubeless Ready (Hookless Compatible)",
        "Compound": "BlackChili",
        "Weight": "280g"
      },
      seo: {
        metaTitle: "Continental GP5000 S TR 700x28c ยางเสือหมอบ Tubeless",
        metaDescription: "ยางนอกเสือหมอบ Continental Grand Prix 5000 S TR 700x28c ของแท้จากเยอรมนี"
      },
      createdAt: "2026-10-04T09:00:00Z"
    },
    {
      id: "prd-003",
      sku: "SHM-CN-M8100",
      barcode: "4550170446253",
      packBarcodes: [
        { code: "14550170446250", unitName: "ลัง (10 กล่อง)", packQty: 10 }
      ],
      name: "Shimano XT / Ultegra CN-M8100 12-Speed Chain (116L)",
      slug: "shimano-cn-m8100-12-speed-chain",
      brand: "Shimano",
      categoryId: "cat-drivetrain",
      price: 1150,
      compareAtPrice: 1290,
      stock: 3,
      lowStockThreshold: 5,
      active: true,
      featured: false,
      bestseller: true,
      isNew: false,
      soldCount: 210,
      image: "",
      imageTone: "#334155",
      description: "โซ่ 12 สปีด สำหรับชุดขับเสือหมอบ Ultegra และเสือภูเขา XT พร้อมข้อต่อปลดเร็ว Quick-Link (SM-CN910-12) ออกแบบพิเศษเพื่อระบบ Hyperglide+",
      specs: {
        "Speed": "12-Speed",
        "Links": "116 Links",
        "Connector": "Quick-Link Included",
        "Weight": "252g"
      },
      seo: {
        metaTitle: "โซ่ Shimano CN-M8100 12 สปีด พร้อมข้อต่อปลดเร็ว",
        metaDescription: "โซ่จักรยาน 12 สปีด Shimano CN-M8100 แท้ 100% ใช้ได้ทั้งเสือหมอบและเสือภูเขา"
      },
      createdAt: "2026-10-10T10:00:00Z"
    },
    {
      id: "prd-004",
      sku: "SRM-AXS-CS1270",
      barcode: "", // Legacy stock without barcode
      name: "SRAM Force XG-1270 12-Speed Cassette 10-33T",
      slug: "sram-force-xg-1270-cassette-10-33t",
      brand: "SRAM",
      categoryId: "cat-drivetrain",
      price: 5400,
      compareAtPrice: 5900,
      stock: 4,
      lowStockThreshold: 3,
      active: true,
      featured: true,
      bestseller: false,
      isNew: true,
      soldCount: 19,
      image: "",
      imageTone: "#7f1d1d",
      description: "เฟืองหลัง SRAM Force 12 สปีด สำหรับโม่ XDR อัตราทด 10-33T ครอบคลุมทั้งทางราบและทางขึ้นเขา การเรียงฟันแบบ X-Range ช่วยให้รอบขาเนียนต่อเนื่อง",
      specs: {
        "Range": "10-33T",
        "Freehub": "SRAM XDR",
        "Speed": "12-Speed",
        "Weight": "268g"
      },
      seo: {
        metaTitle: "เฟืองหลัง SRAM Force XG-1270 10-33T 12 สปีด",
        metaDescription: "เฟืองหลัง SRAM Force XG-1270 10-33T สำหรับโม่ XDR ของแท้พร้อมส่ง"
      },
      createdAt: "2026-11-28T11:00:00Z"
    },
    {
      id: "prd-005",
      sku: "SHM-RT-CL800-160",
      barcode: "4550170233020",
      name: "Shimano RT-CL800 Center Lock Disc Rotor 160mm",
      slug: "shimano-rt-cl800-disc-rotor-160mm",
      brand: "Shimano",
      categoryId: "cat-brakes",
      price: 1650,
      compareAtPrice: 1850,
      stock: 0,
      lowStockThreshold: 4,
      active: true,
      featured: false,
      bestseller: true,
      isNew: false,
      soldCount: 84,
      image: "",
      imageTone: "#0f172a",
      description: "ใบดิสก์เบรก Shimano RT-CL800 ขนาด 160 มม. เทคโนโลยี Ice Technologies Freeza ระบายความร้อนดีเยี่ยม ลดอาการใบดิสก์บิดและเสียงดังขณะลงเขาชัน",
      specs: {
        "Diameter": "160mm",
        "Mount": "Center Lock",
        "Technology": "Ice-Tech Freeza",
        "Weight": "114g"
      },
      seo: {
        metaTitle: "ใบดิสก์เบรก Shimano RT-CL800 160mm Center Lock",
        metaDescription: "ใบดิสก์เบรก Shimano RT-CL800 160mm ระบายความร้อนสูง เงียบและทนทาน"
      },
      createdAt: "2026-10-15T12:00:00Z"
    },
    {
      id: "prd-006",
      sku: "PKT-TW-5.2",
      barcode: "763477008480",
      name: "Park Tool TW-5.2 Ratcheting Click-Type Torque Wrench (2–14 Nm)",
      slug: "park-tool-tw-5-2-torque-wrench",
      brand: "Park Tool",
      categoryId: "cat-tools",
      price: 4650,
      compareAtPrice: 4950,
      stock: 6,
      lowStockThreshold: 2,
      active: true,
      featured: true,
      bestseller: false,
      isNew: false,
      soldCount: 31,
      image: "",
      imageTone: "#1d4ed8",
      description: "ประแจปอนด์มาตรฐานช่างจักรยานระดับโลก ช่วงแรงบิด 2–14 Nm เหมาะสำหรับขันสเต็ม หลักอาน แฮนด์คาร์บอน ป้องกันเฟรมและอะไหล่คาร์บอนแตกร้าว",
      specs: {
        "Range": "2 - 14 Nm (0.4 Nm increments)",
        "Drive": "3/8 inch",
        "Length": "22.9 cm",
        "Calibration": "+/- 4% Accuracy"
      },
      seo: {
        metaTitle: "ประแจปอนด์ Park Tool TW-5.2 (2-14 Nm) สำหรับจักรยานคาร์บอน",
        metaDescription: "ประแจปอนด์ Park Tool TW-5.2 ของแท้ สำหรับงานเซอร์วิสอะไหล่คาร์บอน"
      },
      createdAt: "2026-10-20T08:30:00Z"
    },
    {
      id: "prd-007",
      sku: "FZK-VENTO-ARGO-140",
      barcode: "", // Legacy stock without barcode
      name: "Fizik Vento Argo R3 Adaptive 140mm Saddle",
      slug: "fizik-vento-argo-r3-140mm",
      brand: "Fizik",
      categoryId: "cat-cockpit",
      price: 4200,
      compareAtPrice: 4600,
      stock: 5,
      lowStockThreshold: 2,
      active: true,
      featured: false,
      bestseller: false,
      isNew: true,
      soldCount: 27,
      image: "",
      imageTone: "#3f3f46",
      description: "เบาะจักรยานจมูกสั้นทรงแข่ง Fizik Vento Argo R3 กว้าง 140 มม. ราง Kium น้ำหนักเบา ช่วยให้ก้มหมอบได้มั่นคง ลดแรงกดทับบริเวณฝีเย็บ",
      specs: {
        "Width": "140mm",
        "Length": "265mm",
        "Rail": "Kium Hollow 7x7mm",
        "Weight": "213g"
      },
      seo: {
        metaTitle: "เบาะจักรยาน Fizik Vento Argo R3 140mm ของแท้",
        metaDescription: "เบาะเสือหมอบจมูกสั้น Fizik Vento Argo R3 ราง Kium นั่งสบายสำหรับสายแข่ง"
      },
      createdAt: "2026-12-02T09:15:00Z"
    },
    {
      id: "prd-008",
      sku: "GRM-EDGE-540",
      barcode: "753759315214",
      name: "Garmin Edge 540 GPS Cycling Computer",
      slug: "garmin-edge-540-gps-cycling-computer",
      brand: "Garmin",
      categoryId: "cat-accessories",
      price: 12990,
      compareAtPrice: 13690,
      stock: 7,
      lowStockThreshold: 2,
      active: true,
      featured: true,
      bestseller: true,
      isNew: false,
      soldCount: 64,
      image: "",
      imageTone: "#0369a1",
      description: "ไมล์จักรยาน GPS แบบปุ่มกดรุ่นล่าสุด รองรับ Multi-Band GNSS แม่นยำสูง ฟีเจอร์ ClimbPro แบบไม่ต้องโหลดคอร์สล่วงหน้า แบตเตอรี่ใช้งานได้นานสูงสุด 26 ชั่วโมง",
      specs: {
        "Display": "2.6 inch Color (Button Control)",
        "Battery": "Up to 26 hrs (42 hrs Battery Saver)",
        "GPS": "Multi-Band GNSS",
        "Connectivity": "ANT+, Bluetooth, Wi-Fi"
      },
      seo: {
        metaTitle: "Garmin Edge 540 ไมล์จักรยาน GPS ประกันศูนย์ไทย",
        metaDescription: "Garmin Edge 540 ไมล์จักรยาน GPS รุ่นยอดนิยม ประกันศูนย์ไทย พร้อมส่ง"
      },
      createdAt: "2026-11-05T14:00:00Z"
    },
    {
      id: "prd-009",
      sku: "MUC-DRY-120",
      barcode: "5037835865004",
      packBarcodes: [
        { code: "15037835865001", unitName: "แพ็ก (12 ขวด)", packQty: 12 }
      ],
      name: "Muc-Off Bio Dry Chain Lube 120ml",
      slug: "muc-off-bio-dry-chain-lube-120ml",
      brand: "Muc-Off",
      categoryId: "cat-tools",
      price: 390,
      compareAtPrice: 450,
      stock: 2,
      lowStockThreshold: 8,
      active: true,
      featured: false,
      bestseller: true,
      isNew: false,
      soldCount: 312,
      image: "",
      imageTone: "#be185d",
      description: "น้ำมันหยอดโซ่สูตรแห้ง ย่อยสลายได้ตามธรรมชาติ ไม่ดักฝุ่น เหมาะกับสภาพอากาศร้อนและแห้งของเมืองไทย ช่วยลดแรงเสียดทานและยืดอายุโซ่",
      specs: {
        "Volume": "120 ml",
        "Condition": "Dry & Dusty",
        "Formula": "Biodegradable Wax-based"
      },
      seo: {
        metaTitle: "น้ำมันหยอดโซ่ Muc-Off Bio Dry Lube 120ml",
        metaDescription: "น้ำมันหยอดโซ่จักรยานสูตรแห้ง Muc-Off ไม่ดำ ไม่ดักฝุ่น"
      },
      createdAt: "2026-09-20T07:00:00Z"
    },
    {
      id: "prd-010",
      sku: "DTS-PRC1400-35",
      barcode: "", // Legacy stock without barcode
      name: "DT Swiss PRC 1400 Spline 35 Carbon Wheelset (Disc)",
      slug: "dt-swiss-prc-1400-spline-35-disc",
      brand: "DT Swiss",
      categoryId: "cat-wheels",
      price: 54900,
      compareAtPrice: 59500,
      stock: 2,
      lowStockThreshold: 1,
      active: true,
      featured: true,
      bestseller: false,
      isNew: true,
      soldCount: 9,
      image: "",
      imageTone: "#18181b",
      description: "ชุดล้อคาร์บอนดิสก์เบรกขอบสูง 35 มม. น้ำหนักเบาเพียง 1,444 กรัม ดุม DT Swiss 240 EXP Ratchet 36T ไหลลื่นและสติฟฟ์ เหมาะกับทั้งสายขึ้นเขาและออลราวด์",
      specs: {
        "Rim Depth": "35mm Carbon",
        "Internal Width": "18mm",
        "Hub": "DT Swiss 240 Ratchet EXP 36",
        "Weight": "1,444g (Pair)"
      },
      seo: {
        metaTitle: "ชุดล้อคาร์บอน DT Swiss PRC 1400 Spline 35 Disc",
        metaDescription: "ล้อคาร์บอนเสือหมอบ DT Swiss PRC 1400 Spline 35 ดุม 240 EXP พร้อมรับประกัน"
      },
      createdAt: "2026-12-08T10:00:00Z"
    }
  ],

  customers: [
    {
      id: "cust-001",
      name: "ธนวัฒน์ สุขสมใจ",
      email: "thanawat@example.com",
      phone: "089-412-5589",
      address: "88/12 หมู่บ้านนันทวัน ถนนบางนา-ตราด บางพลี สมุทรปราการ 10540",
      tier: "Gold",
      points: 840,
      totalSpent: 46850,
      joinedAt: "2025-06-14T10:00:00Z",
      pointHistory: [
        { id: "ph-1", date: "2026-12-10T14:22:00Z", type: "earn", points: 290, note: "คำสั่งซื้อ #BS-20261210-001" },
        { id: "ph-2", date: "2026-11-22T09:15:00Z", type: "redeem", points: -200, note: "แลกส่วนลดคำสั่งซื้อ #BS-20261122-004" },
        { id: "ph-3", date: "2026-11-22T09:15:00Z", type: "earn", points: 450, note: "คำสั่งซื้อ #BS-20261122-004" }
      ]
    },
    {
      id: "cust-002",
      name: "ปวีณา รัตนโชติ",
      email: "paweena@example.com",
      phone: "081-775-2390",
      address: "120/4 ซอยอารีย์ 4 แขวงพญาไท เขตพญาไท กรุงเทพฯ 10400",
      tier: "Silver",
      points: 320,
      totalSpent: 18400,
      joinedAt: "2025-11-02T15:30:00Z",
      pointHistory: [
        { id: "ph-4", date: "2026-12-14T11:00:00Z", type: "earn", points: 110, note: "คำสั่งซื้อ #BS-20261214-002" }
      ]
    },
    {
      id: "cust-003",
      name: "กิตติพงษ์ วงศ์วิวัฒน์",
      email: "kittipong@example.com",
      phone: "092-331-8801",
      address: "55 ถนนนิมมานเหมินท์ ต.สุเทพ อ.เมือง เชียงใหม่ 50200",
      tier: "Platinum",
      points: 1950,
      totalSpent: 112400,
      joinedAt: "2024-09-10T08:00:00Z",
      pointHistory: [
        { id: "ph-5", date: "2026-12-16T08:40:00Z", type: "earn", points: 1098, note: "คำสั่งซื้อ #BS-20261216-003" }
      ]
    }
  ],

  orders: [
    {
      id: "BS-20261216-003",
      customerId: "cust-003",
      customerName: "กิตติพงษ์ วงศ์วิวัฒน์",
      customerPhone: "092-331-8801",
      customerEmail: "kittipong@example.com",
      deliveryMethod: "shipping",
      shippingAddress: "55 ถนนนิมมานเหมินท์ ต.สุเทพ อ.เมือง เชียงใหม่ 50200",
      paymentMethod: "promptpay",
      paymentStatus: "paid",
      status: "processing",
      items: [
        { productId: "prd-010", sku: "DTS-PRC1400-35", name: "DT Swiss PRC 1400 Spline 35 Carbon Wheelset (Disc)", price: 54900, qty: 1 }
      ],
      subtotal: 54900,
      discount: 0,
      pickupDiscount: 0,
      pointsDiscount: 0,
      shippingFee: 0,
      total: 54900,
      couponCode: "",
      trackingNumber: "",
      createdAt: "2026-12-16T08:40:00Z"
    },
    {
      id: "BS-20261214-002",
      customerId: "cust-002",
      customerName: "ปวีณา รัตนโชติ",
      customerPhone: "081-775-2390",
      customerEmail: "paweena@example.com",
      deliveryMethod: "pickup",
      shippingAddress: "รับสินค้าที่หน้าร้าน (พระราม 9)",
      paymentMethod: "pay_at_store",
      paymentStatus: "pending",
      status: "ready_for_pickup",
      items: [
        { productId: "prd-002", sku: "CNT-GP5000-28", name: "Continental Grand Prix 5000 S TR 700x28c Tubeless", price: 2450, qty: 2 },
        { productId: "prd-009", sku: "MUC-DRY-120", name: "Muc-Off Bio Dry Chain Lube 120ml", price: 390, qty: 1 }
      ],
      subtotal: 5290,
      discount: 0,
      pickupDiscount: 265,
      pointsDiscount: 0,
      shippingFee: 0,
      total: 5025,
      couponCode: "",
      trackingNumber: "",
      createdAt: "2026-12-14T11:00:00Z"
    },
    {
      id: "BS-20261210-001",
      customerId: "cust-001",
      customerName: "ธนวัฒน์ สุขสมใจ",
      customerPhone: "089-412-5589",
      customerEmail: "thanawat@example.com",
      deliveryMethod: "shipping",
      shippingAddress: "88/12 หมู่บ้านนันทวัน ถนนบางนา-ตราด บางพลี สมุทรปราการ 10540",
      paymentMethod: "credit_card",
      paymentStatus: "paid",
      status: "completed",
      items: [
        { productId: "prd-008", sku: "GRM-EDGE-540", name: "Garmin Edge 540 GPS Cycling Computer", price: 12990, qty: 1 },
        { productId: "prd-003", sku: "SHM-CN-M8100", name: "Shimano XT / Ultegra CN-M8100 12-Speed Chain (116L)", price: 1150, qty: 1 }
      ],
      subtotal: 14140,
      discount: 500,
      pickupDiscount: 0,
      pointsDiscount: 0,
      shippingFee: 0,
      total: 13640,
      couponCode: "BIKE500",
      trackingNumber: "TH0109482711A",
      createdAt: "2026-12-10T14:22:00Z"
    }
  ],

  stockMovements: [
    { id: "mv-001", productId: "prd-002", sku: "CNT-GP5000-28", productName: "Continental Grand Prix 5000 S TR 700x28c Tubeless", type: "in", qty: 30, balanceAfter: 30, note: "รับเข้าจากผู้นำเข้า Lot #2026-11", createdAt: "2026-11-28T09:00:00Z" },
    { id: "mv-002", productId: "prd-002", sku: "CNT-GP5000-28", productName: "Continental Grand Prix 5000 S TR 700x28c Tubeless", type: "out", qty: -2, balanceAfter: 24, note: "คำสั่งซื้อ #BS-20261214-002", createdAt: "2026-12-14T11:00:00Z" },
    { id: "mv-003", productId: "prd-005", sku: "SHM-RT-CL800-160", productName: "Shimano RT-CL800 Center Lock Disc Rotor 160mm", type: "out", qty: -3, balanceAfter: 0, note: "ขายหน้าร้าน + งานเซอร์วิส", createdAt: "2026-12-15T16:10:00Z" },
    { id: "mv-004", productId: "prd-010", sku: "DTS-PRC1400-35", productName: "DT Swiss PRC 1400 Spline 35 Carbon Wheelset (Disc)", type: "out", qty: -1, balanceAfter: 2, note: "คำสั่งซื้อ #BS-20261216-003", createdAt: "2026-12-16T08:40:00Z" }
  ],

  promotions: [
    {
      id: "promo-001",
      name: "ลดทันที 500 บาท เมื่อซื้อครบ 5,000 บาท",
      code: "BIKE500",
      type: "fixed",
      value: 500,
      minSpend: 5000,
      pickupOnly: false,
      startDate: "2026-12-01",
      endDate: "2027-01-31",
      active: true,
      usageCount: 14
    },
    {
      id: "promo-002",
      name: "ส่วนลดพิเศษ 10% สำหรับสั่งออนไลน์แล้วรับที่หน้าร้าน",
      code: "PICKUP10",
      type: "percent",
      value: 10,
      minSpend: 1500,
      pickupOnly: true,
      startDate: "2026-12-01",
      endDate: "2027-03-31",
      active: true,
      usageCount: 28
    },
    {
      id: "promo-003",
      name: "โปรเปิดฤดูกาลปั่น ลด 150 บาท (ขั้นต่ำ 1,500)",
      code: "RIDE150",
      type: "fixed",
      value: 150,
      minSpend: 1500,
      pickupOnly: false,
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      active: true,
      usageCount: 41
    }
  ],

  banners: [
    {
      id: "bn-001",
      badge: "STORE PICKUP EXCLUSIVE",
      title: "สั่งออนไลน์ รับของที่หน้าร้าน ลดเพิ่มทันที 5% + ฟรีตรวจเช็กเกียร์",
      subtitle: "อะไหล่แท้ประกันศูนย์ไทย Shimano, SRAM, Continental, DT Swiss สต็อกตรงกับหน้าร้านจริง พร้อมช่างมืออาชีพให้คำปรึกษา",
      ctaText: "เลือกซื้ออะไหล่ทั้งหมด",
      ctaLink: "#catalog",
      active: true
    },
    {
      id: "bn-002",
      badge: "NEW ARRIVAL",
      title: "ชุดขับ 12 สปีด & ล้อคาร์บอนล็อตใหม่เข้าแล้ว",
      subtitle: "ใช้โค้ด BIKE500 ลดเพิ่ม 500 บาท เมื่อช้อปครบ 5,000 บาท จัดส่งด่วนทั่วไทย",
      ctaText: "ดูสินค้ามาใหม่",
      ctaLink: "#catalog?sort=newest",
      active: true
    }
  ],

  articles: [
    {
      id: "art-001",
      title: "วิธีเลือกขนาดยางเสือหมอบ 25c vs 28c vs 30c แบบไหนเหมาะกับถนนเมืองไทย?",
      slug: "road-tire-size-guide-25c-28c-30c",
      category: "คู่มือเลือกซื้อ",
      date: "2026-12-12",
      excerpt: "เปรียบเทียบแรงต้านการหมุน ความนุ่มนวล และแรงดันลมยางที่เหมาะสมสำหรับยาง Tubeless และยางงัดยุคใหม่",
      content: "ในยุคปัจจุบัน เฟรมเสือหมอบดิสก์เบรกรองรับหน้ายางได้กว้างขึ้นอย่างมาก ยางขนาด 28c กลายเป็นมาตรฐานใหม่ที่ให้ทั้งความเร็วและความสบายบนถนนเมืองไทย...\n\n1. ยาง 25c เหมาะกับล้อขอบแคบ (17-19mm) และถนนเรียบมาก\n2. ยาง 28c สมดุลที่สุดสำหรับถนนทั่วไป ลดแรงสะเทือนและเข้าโค้งมั่นใจกว่า\n3. ยาง 30c-32c เหมาะกับสาย Endurance หรือเส้นทางที่ผิวถนนขรุขระ",
      metaTitle: "เลือกยางเสือหมอบ 25c vs 28c vs 30c | VELOCRAFT BIKE PARTS",
      metaDescription: "คู่มือเปรียบเทียบขนาดยางเสือหมอบ 25c, 28c และ 30c พร้อมคำแนะนำแรงดันลมยางจากช่างผู้เชี่ยวชาญ",
      published: true
    },
    {
      id: "art-002",
      title: "เช็กลิสต์ 5 จุดต้องตรวจก่อนออกทริป 100 กิโลเมตร",
      slug: "pre-ride-100km-maintenance-checklist",
      category: "การดูแลรักษา",
      date: "2026-12-05",
      excerpt: "ป้องกันปัญหาโซ่ขาด เบรกหมด หรือเกียร์รวนกลางทาง ด้วยขั้นตอนตรวจเช็กง่ายๆ ที่ทำได้เองที่บ้าน",
      content: "ก่อนออกทริปทางไกล ควรตรวจเช็ก 5 จุดสำคัญนี้ทุกครั้ง:\n\n1. วัดความยืดของโซ่ (หากยืดเกิน 0.5% ควรเปลี่ยนทันทีเพื่อถนอมเฟือง)\n2. ตรวจความหนาผ้าเบรกและใบดิสก์\n3. เช็กแรงดันลมยางและเศษแก้วที่ฝังหน้ายาง\n4. ตรวจสอบความแน่นของน็อตสเต็มและหลักอานด้วยประแจปอนด์\n5. ชาร์จแบตเตอรี่ Di2 / AXS และไมล์ GPS ให้เต็ม 100%",
      metaTitle: "เช็กลิสต์ตรวจเช็กจักรยานก่อนออกทริป 100 กม.",
      metaDescription: "5 จุดสำคัญที่นักปั่นต้องตรวจเช็กก่อนออกทริปทางไกล พร้อมแนะนำอะไหล่ที่ควรเตรียม",
      published: true
    }
  ],

  salesHistory7Days: [
    { label: "10 ธ.ค.", amount: 18400 },
    { label: "11 ธ.ค.", amount: 12950 },
    { label: "12 ธ.ค.", amount: 26300 },
    { label: "13 ธ.ค.", amount: 31200 },
    { label: "14 ธ.ค.", amount: 19800 },
    { label: "15 ธ.ค.", amount: 22450 },
    { label: "16 ธ.ค.", amount: 54900 }
  ]
};
