<div align="center">
  <img src="images/icon.png" alt="antigravity-usage logo" width="120" height="120">
  <h1>Antigravity Usage + Desktop GUI</h1>
  <p>
    أداة سطر أوامر (CLI) وتطبيق سطح مكتب عصري (Electron GUI) لمراقبة رصيد وحدود استخدام نماذج <strong>Antigravity</strong> عبر عدة حسابات Google بسهولة.
  </p>
  <p>
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" />
    <img src="https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg" alt="Node.js >= 18" />
    <img src="https://img.shields.io/badge/Electron-Desktop%20GUI-47848F?logo=electron&logoColor=white" alt="Electron GUI" />
    <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  </p>
</div>

<div align="center">
  <img src="images/gui-screenshot.png" alt="Antigravity Quota Desktop GUI" width="900">
</div>

---

## ✨ أبرز المميزات والإضافات

### 🖥️ واجهة سطح مكتب عصرية (Electron Desktop GUI)
* **تصميم داكن زجاجي (Dark Glassmorphism)** بدون إطار تقليدي (Frameless Window) مع شريط عنوان مخصص قابل للسحب وأزرار تصغير/تكبير/إغلاق.
* **خلفية حية هادئة (Ambient Aurora)** مع أنميشن سلس وتأثير إضاءة يتبع حركة الماوس فوق كل بطاقة (`Spotlight Hover`).
* **شريط ملخص (KPIs)** يعرض: إجمالي الحسابات، الحسابات المتاحة، المنخفضة/غير المعروفة، وأقرب وقت تجديد.
* **مؤشرات بصرية متطورة**:
  * دائرة نسبة مئوية متحركة (`SVG Gauge`) لكل حساب.
  * أشرطة تقدم متدرجة ناعمة لكل نموذج مع عرض الوقت المتبقي للتجديد بدقة (`6d 23h 41m`).
* **إضافة حساب مباشر من الواجهة**: زر **`+ إضافة حساب`** يبدأ تسجيل دخول Google OAuth ويفتح المتصفح تلقائياً (مع زر فتح الرابط يدوياً وزر إلغاء) ويحدث الحسابات فور الانتهاء.
* **بحث وفلترة وترتيب فوري**: بحث بالإيميل، فلاتر (`الكل` / `النشط` / `متاح` / `منخفض`)، ترتيب (`الأعلى رصيداً` / `أقرب تجديد` / `حسب الإيميل`)، ومفتاح إظهار/إخفاء نماذج الإكمال التلقائي.
* **نسخ الإيميل بنقرة واحدة** مع إشعار (`Toast`) وشريط تحميل هيكلي (`Skeleton Shimmer`).
* **إخفاء كامل لشريط التمرير (Scrollbar)** مع بقاء التمرير بعجلة الماوس يعمل بسلاسة.

### ⌨️ تحسينات سطر الأوامر (CLI Enhancements)
* دعم الاختصار **`antigravity-usage quota all`** بدلاً من `--all`.
* عرض **جدول تفصيلي لكل حساب** تحت جدول الملخص يتضمن كل نموذج والرصيد المتبقي ووقت التجديد الدقيق (`Resets In`).
* تنسيق الوقت تلقائياً لعرض **الأيام والساعات والدقائق** (`6d 23h 59m`) عند تجاوز 24 ساعة.
* دعم تمرير الإيميل مباشرة: `antigravity-usage quota <email>`.

---

## 📦 التثبيت والتشغيل

### 1. استنساخ المشروع وتثبيت الحزم
```bash
git clone https://github.com/2xx0/antigravity-usage.git
cd antigravity-usage
npm install
```

### 2. بناء الأداة وربط أمر CLI محلياً
```bash
npm run build
npm link
```

### 3. تشغيل تطبيق سطح المكتب (GUI)
```bash
npm run electron
```

> **ملاحظة:** لتشغيل خادم الويب المحلي بدلاً من نافذة Electron:
> ```bash
> node electron/server.js
> # ثم افتح http://localhost:3000
> ```

---

## 🧭 مرجع أوامر CLI

| الأمر | الوصف |
| :--- | :--- |
| `antigravity-usage` | عرض رصيد الحساب النشط حالياً |
| `antigravity-usage quota all` | عرض ملخص وتفاصيل جميع الحسابات المضافة |
| `antigravity-usage quota all --refresh` | إجبار التحديث من Google API وتجاهل الكاش |
| `antigravity-usage quota <email>` | عرض تفاصيل حساب محدد |
| `antigravity-usage quota all --all-models` | تضمين نماذج الإكمال التلقائي |
| `antigravity-usage quota all --json` | إخراج النتائج بصيغة JSON |
| `antigravity-usage login` | تسجيل الدخول وإضافة حساب Google جديد |
| `antigravity-usage login --manual` | تسجيل دخول يدوي (للسيرفرات أو بدون متصفح) |
| `antigravity-usage logout [email]` | تسجيل الخروج وحذف بيانات الحساب |
| `antigravity-usage accounts list` | عرض جميع الحسابات المضافة |
| `antigravity-usage accounts add` | إضافة حساب جديد |
| `antigravity-usage accounts switch <email>` | تبديل الحساب النشط |
| `antigravity-usage accounts remove <email>` | حذف حساب |
| `antigravity-usage accounts current` | عرض الحساب النشط حالياً |
| `antigravity-usage accounts refresh [email]` | تحديث التوكنات |
| `antigravity-usage status` | عرض حالة المصادقة |
| `antigravity-usage doctor` | تشخيص الاتصال والإعدادات |
| `antigravity-usage wakeup` | إيقاظ وتدفئة النماذج تلقائياً |

---

## 🗂️ هيكل المشروع (إضافات GUI)

```text
electron/
├── main.js          # العملية الرئيسية، نافذة frameless، و IPC (جلب الرصيد + OAuth login)
├── preload.cjs      # الجسر الآمن بين Main و Renderer
├── server.js        # خادم Express محلي اختياري لعرض الواجهة في المتصفح
└── renderer/
    ├── index.html   # هيكل الواجهة، KPIs، شريط الأدوات، ونافذة إضافة الحساب
    ├── style.css    # الثيم الداكن، الأنميشن، التدرجات، وإخفاء شريط التمرير
    └── app.js       # منطق العرض، البحث، الفلترة، الترتيب، SVG gauges، والنسخ
images/
└── gui-screenshot.png  # لقطة شاشة للواجهة (بحسابات تجريبية)
```

---

## 🔒 الخصوصية
جميع بيانات الاعتماد (OAuth tokens) وملفات الكاش يتم تخزينها **محلياً على جهازك فقط** ولا يتم إرسالها لأي خادم خارجي. لقطة الشاشة المرفقة تستخدم بيانات تجريبية لحماية الخصوصية.

---

## 🙏 شكر وتقدير
هذا المشروع مبني ومطوّر فوق الأداة مفتوحة المصدر [antigravity-usage](https://github.com/skainguyen1412/antigravity-usage) بواسطة **skainguyen1412** تحت رخصة **MIT**.
