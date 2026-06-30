# Riva Home — متجر إلكتروني كامل (Frontend + Backend)

موقع متجر أثاث متكامل بباك إند حقيقي: عرض منتجات، سلة مشتريات، أكواد خصم،
خصومات تلقائية على المنتجات، إتمام طلبات حقيقية، تتبع الطلب، ولوحة تحكم أدمن.

## التشغيل (محليًا)

يحتاج فقط Node.js (لا حاجة لقاعدة بيانات خارجية — البيانات تُحفظ في ملف JSON محلي).

```bash
npm install
node server.js
```

السيرفر هيشتغل على: **http://localhost:3000**

- المتجر: `http://localhost:3000/`
- تتبع الطلب: `http://localhost:3000/track.html`
- لوحة التحكم: `http://localhost:3000/admin.html`

## مفتاح الأدمن

افتراضيًا: `riva-admin-2025`

لتغييره، شغّل السيرفر بمتغير بيئة:
```bash
ADMIN_KEY=your-secret-key node server.js
```

## إعادة تعبئة المنتجات (Seed)

لو عايز ترجع البيانات لحالتها الأساسية (13 منتج + كود خصم RIVA10):
```bash
node seed.js
```
ملحوظة: السكريبت ده بيحافظ على الطلبات الموجودة، بس بيعيد ضبط المنتجات والخصومات.
لو عايز مسح كل حاجة تمامًا: احذف `db/store.json` قبل تشغيل `node seed.js`.

## هيكل المشروع

```
riva-shop/
├── server.js          ← السيرفر الرئيسي (كل الـ API endpoints)
├── db.js               ← طبقة تخزين JSON بسيطة (بديل قاعدة بيانات)
├── pricing.js           ← منطق حساب الأسعار والخصومات
├── seed.js              ← بيانات أولية (منتجات حقيقية + كود خصم)
├── db/store.json        ← قاعدة البيانات الفعلية (تتولّد تلقائيًا)
└── public/
    ├── index.html        ← المتجر (الواجهة الرئيسية)
    ├── admin.html         ← لوحة التحكم
    ├── track.html          ← صفحة تتبع الطلب
    └── images/              ← صور المنتجات الحقيقية
```

## الـ API Endpoints

### عامة (Public)
| Method | Route | الوظيفة |
|---|---|---|
| GET | `/api/products` | كل المنتجات (فلاتر: category, search, available) |
| GET | `/api/products/:id` | منتج واحد |
| POST | `/api/cart/price` | حساب سعر السلة + التحقق من كوبون |
| POST | `/api/orders` | إنشاء طلب جديد (Checkout) |
| GET | `/api/orders/track/:ref` | تتبع طلب برقم المرجع |

### أدمن (تحتاج header: `x-admin-key`)
| Method | Route | الوظيفة |
|---|---|---|
| POST | `/api/admin/products` | إضافة منتج |
| PUT | `/api/admin/products/:id` | تعديل منتج |
| DELETE | `/api/admin/products/:id` | حذف منتج |
| POST | `/api/admin/products/:id/discount` | إضافة خصم تلقائي على منتج |
| DELETE | `/api/admin/products/:id/discount` | إزالة خصم منتج |
| GET/POST | `/api/admin/discounts` | عرض/إنشاء أكواد خصم |
| PUT/DELETE | `/api/admin/discounts/:id` | تعديل/حذف كود خصم |
| GET | `/api/admin/orders` | عرض كل الطلبات |
| PUT | `/api/admin/orders/:id/status` | تغيير حالة الطلب |
| GET | `/api/admin/stats` | إحصائيات عامة |

## أنواع الخصومات المدعومة

1. **خصم تلقائي على منتج** — يظهر في المتجر مباشرة بدون كود (مثال: ترابيزة الكيرفة عليها خصم 15% بشكل تلقائي).
2. **كوبون خصم بكود** — يُدخله العميل في السلة (مثال: `RIVA10` = خصم 10% على الطلبات فوق 3000 جنيه).

كلا النوعين يدعمان: نسبة مئوية % أو قيمة ثابتة بالجنيه، تاريخ بداية/نهاية، وتفعيل/إيقاف.

## النشر (Deployment)

المشروع جاهز للنشر على أي منصة تدعم Node.js (Render, Railway, Heroku, VPS عادي...).
ملحوظة: قاعدة البيانات هنا ملف JSON محلي — مناسب للتجربة والمشاريع الصغيرة/المتوسطة.
لو الموقع هيستقبل حركة كبيرة أو طلبات متزامنة كتير، يُفضّل الترقية لقاعدة بيانات حقيقية
(PostgreSQL / MongoDB) — الكود مكتوب بحيث تقدر تستبدل `db.js` فقط بدون لمس باقي الملفات.
