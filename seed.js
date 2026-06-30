// seed.js — populates the JSON datastore with real Riva Home products.
// Run once: node seed.js   (safe to re-run, it resets products/discounts but keeps orders)

const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'db', 'store.json');

const products = [
  // ---- LIVING TABLES ----
  {
    name: 'ترابيزة بوهو دائرية',
    category: 'living',
    material: 'Solid Walnut · Rattan · Glass Top',
    description: 'إطار والنت صلب، جوانب راتان طبيعي، سطح زجاج — روح بوهو أصيلة في قلب اللیفینج.',
    price: 8500,
    image: '/images/img1.jpg',
    available: true,
    tag: 'متاح'
  },
  {
    name: 'ترابيزة عضوية سوداء',
    category: 'living',
    material: 'Matte Black · Solid Beech · Organic Shape',
    description: 'شكل عضوي حر بقواعد اسطوانية — تصميم جريء بطلاء مطفي أسود يسيطر على المساحة.',
    price: 9200,
    image: '/images/img5.jpg',
    available: true,
    tag: 'Black Edition'
  },
  {
    name: 'New Pably Vibes — ترابيزة القوس',
    category: 'living',
    material: 'Beige Top · Architectural Arch Base · Black',
    description: 'سطح بيج ناعم فوق قاعدة قوسية معمارية سوداء — التناقض الجميل في قطعة واحدة.',
    price: 9800,
    image: '/images/img6.jpg',
    available: true,
    tag: 'الأكثر طلبًا'
  },
  {
    name: 'Real Wood. Real Vibes. — ترابيزة بدرج',
    category: 'living',
    material: 'Solid Walnut · Oval Form · Built-in Drawer',
    description: 'خشب والنت صلب بشكل بيضاوي مع درج مدمج — البساطة والذكاء في قطعة واحدة.',
    price: 10500,
    image: '/images/img7.jpg',
    available: true,
    tag: null
  },
  {
    name: 'Wood. Storage. Beige. — طقم ترابيزات',
    category: 'living',
    material: 'Solid Walnut + Beige Upholstered Ottoman',
    description: 'ترابيزة والنت دائرية مع أوتومان بيج مبطن — طقم لیفینج متكامل بروح راقية.',
    price: 11200,
    image: '/images/img8.jpg',
    available: true,
    tag: 'جديد'
  },
  {
    name: 'ترابيزة الكيرفة — Kirfa',
    category: 'living',
    material: 'Solid Beech · Curved Tunnel Form',
    description: 'مفيش زوايا حادة، كله نعومة — شكل نفقي منحني من خشب الزان الصلب بأناقة لا تنسى.',
    price: 9600,
    image: '/images/img9.jpg',
    available: true,
    tag: null
  },

  // ---- SIDE TABLES ----
  {
    name: 'القوة في السواد — جانبية اسطوانية',
    category: 'side',
    material: 'Black Ash Wood · Cylinder Form · Matte Finish',
    description: 'اسطوانة خشب رماد مطلية بالأسود المطفي — حضور قوي بتصميم بسيط يناسب كل ستايل.',
    price: 3400,
    image: '/images/img2.jpg',
    available: true,
    tag: 'Black Edition'
  },
  {
    name: 'الركن الناقص — جانبية كروية',
    category: 'side',
    material: 'Solid Walnut · Column + Ball Base',
    description: 'عمود والنت مع كرة خشبية في القاعدة — تفصيل مميز يحول الركن العادي لـ statement.',
    price: 3800,
    image: '/images/img3.jpg',
    available: true,
    tag: null
  },
  {
    name: 'White x Wood Vibes — جانبية مخروطية',
    category: 'side',
    material: 'White MDF · Cone Form · Solid Base',
    description: 'شكل مخروطي أبيض ناعم — اللون الفاتح يفتح المساحة ويضيف هدوء بصري لأي ركن.',
    price: 3100,
    image: '/images/img4.jpg',
    available: true,
    tag: null
  },
  {
    name: 'جانبية — قيد التصنيع',
    category: 'side',
    material: 'تفاصيل قريبًا',
    description: 'هذا التصميم غير متاح حالياً — تواصل معنا للحجز المسبق أو لمعرفة موعد الإتاحة.',
    price: 0,
    image: '/images/img3.jpg',
    available: false,
    tag: 'غير متاح'
  },

  // ---- STORAGE ----
  {
    name: 'أوتومان تخزين — Beige Storage',
    category: 'storage',
    material: 'Walnut Frame · Beige Upholstery · Storage Inside',
    description: 'أوتومان مبطن ببيج فاخر مع إطار والنت — تخزين ذكي داخل قطعة أنيقة.',
    price: 5600,
    image: '/images/img8.jpg',
    available: true,
    tag: 'جديد'
  },
  {
    name: 'جزامة خشب — قيد التصنيع',
    category: 'storage',
    material: 'تفاصيل قريبًا',
    description: 'هذا التصميم غير متاح حالياً — تواصل معنا للحجز المسبق.',
    price: 0,
    image: '/images/img1.jpg',
    available: false,
    tag: 'غير متاح'
  },
  {
    name: 'جزامة بوهو — قيد التصنيع',
    category: 'storage',
    material: 'تفاصيل قريبًا',
    description: 'هذا التصميم غير متاح حالياً — تواصل معنا للحجز المسبق.',
    price: 0,
    image: '/images/img7.jpg',
    available: false,
    tag: 'غير متاح'
  }
];

const discounts = [
  {
    code: 'RIVA10',
    type: 'percent',
    value: 10,
    appliesTo: null, // null = applies to whole cart
    minOrderValue: 3000,
    startsAt: null,
    endsAt: null,
    active: true
  }
];

function build() {
  const data = {
    products: [],
    discounts: [],
    orders: [],
    counters: { product: 0, discount: 0, order: 0 }
  };

  for (const p of products) {
    data.counters.product += 1;
    data.products.push({
      id: data.counters.product,
      ...p,
      discount: null,
      createdAt: new Date().toISOString()
    });
  }

  // give the featured Kirfa table a live automatic discount as a demo
  const kirfa = data.products.find(p => p.name.includes('الكيرفة'));
  if (kirfa) {
    kirfa.discount = {
      type: 'percent',
      value: 15,
      label: 'خصم الإطلاق 15%',
      startsAt: null,
      endsAt: null,
      active: true
    };
  }

  for (const d of discounts) {
    data.counters.discount += 1;
    data.discounts.push({ id: data.counters.discount, ...d, createdAt: new Date().toISOString() });
  }

  // preserve existing orders if a db already exists
  if (fs.existsSync(DB_FILE)) {
    try {
      const existing = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      if (Array.isArray(existing.orders)) {
        data.orders = existing.orders;
        data.counters.order = existing.counters?.order || existing.orders.length;
      }
    } catch (e) {
      // ignore, start fresh
    }
  }

  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  console.log(`Seeded ${data.products.length} products and ${data.discounts.length} discount codes.`);
}

build();
