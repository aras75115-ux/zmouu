/**
 * db.js — طبقة قاعدة البيانات (localStorage)
 * حانوت الزموري
 *
 * الجداول:
 *   products   — المنتجات
 *   categories — الفئات
 *   customers  — الزبائن
 *   sales      — المبيعات
 *   debts      — الديون
 *   settings   — الإعدادات
 */

const DB = {

  /* ─── HELPERS ─── */

  _get(key) {
    try { return JSON.parse(localStorage.getItem(key)) || []; }
    catch { return []; }
  },

  _set(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  },

  _nextId(arr) {
    return arr.length === 0 ? 1 : Math.max(...arr.map(r => r.id)) + 1;
  },

  now() {
    return new Date().toISOString();
  },

  /* ─── CATEGORIES ─── */

  getCategories() { return this._get('categories'); },

  saveCategory(name) {
    const cats = this.getCategories();
    const id = this._nextId(cats);
    cats.push({ id, name });
    this._set('categories', cats);
    return id;
  },

  deleteCategory(id) {
    this._set('categories', this.getCategories().filter(c => c.id !== id));
  },

  /* ─── PRODUCTS ─── */

  getProducts() { return this._get('products'); },

  getProduct(id) { return this.getProducts().find(p => p.id === id) || null; },

  saveProduct(data) {
    const products = this.getProducts();
    if (data.id) {
      const idx = products.findIndex(p => p.id === data.id);
      if (idx > -1) products[idx] = { ...products[idx], ...data };
    } else {
      data.id = this._nextId(products);
      data.createdAt = this.now();
      products.push(data);
    }
    this._set('products', products);
    return data.id;
  },

  deleteProduct(id) {
    this._set('products', this.getProducts().filter(p => p.id !== id));
  },

  updateStock(id, delta) {
    const products = this.getProducts();
    const idx = products.findIndex(p => p.id === id);
    if (idx > -1) {
      products[idx].stock = Math.max(0, (products[idx].stock || 0) + delta);
      this._set('products', products);
    }
  },

  searchProducts(query) {
    const q = query.toLowerCase().trim();
    if (!q) return this.getProducts();
    return this.getProducts().filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.includes(q))
    );
  },

  /* ─── CUSTOMERS ─── */

  getCustomers() { return this._get('customers'); },

  getCustomer(id) { return this.getCustomers().find(c => c.id === id) || null; },

  saveCustomer(data) {
    const customers = this.getCustomers();
    if (data.id) {
      const idx = customers.findIndex(c => c.id === data.id);
      if (idx > -1) customers[idx] = { ...customers[idx], ...data };
    } else {
      data.id = this._nextId(customers);
      data.debtTotal = 0;
      data.createdAt = this.now();
      customers.push(data);
    }
    this._set('customers', customers);
    return data.id;
  },

  deleteCustomer(id) {
    this._set('customers', this.getCustomers().filter(c => c.id !== id));
  },

  /* ─── DEBTS ─── */

  getDebts() { return this._get('debts'); },

  getCustomerDebts(customerId) {
    return this.getDebts().filter(d => d.customerId === customerId);
  },

  addDebt(customerId, amount, note = '') {
    const debts = this.getDebts();
    const id = this._nextId(debts);
    debts.push({ id, customerId, amount, note, date: this.now(), paid: false });
    this._set('debts', debts);

    // تحديث إجمالي الدين للزبون
    const customers = this.getCustomers();
    const idx = customers.findIndex(c => c.id === customerId);
    if (idx > -1) {
      customers[idx].debtTotal = (customers[idx].debtTotal || 0) + amount;
      customers[idx].lastVisit = this.now();
      this._set('customers', customers);
    }
  },

  recordPayment(customerId, amount) {
    const customers = this.getCustomers();
    const idx = customers.findIndex(c => c.id === customerId);
    if (idx > -1) {
      customers[idx].debtTotal = Math.max(0, (customers[idx].debtTotal || 0) - amount);
      this._set('customers', customers);
    }
    // تسجيل الدفع كحركة سالبة
    const debts = this.getDebts();
    const id = this._nextId(debts);
    debts.push({ id, customerId, amount: -amount, note: 'تسديد', date: this.now(), paid: true });
    this._set('debts', debts);
  },

  /* ─── SALES ─── */

  getSales() { return this._get('sales'); },

  getSale(id) { return this.getSales().find(s => s.id === id) || null; },

  saveSale(saleData) {
    const sales = this.getSales();
    saleData.id = this._nextId(sales);
    saleData.date = this.now();
    sales.push(saleData);
    this._set('sales', sales);

    // تحديث المخزون
    (saleData.items || []).forEach(item => {
      this.updateStock(item.productId, -item.qty);
    });

    // إضافة دين إذا كانت المبيعة آجل
    if (saleData.paymentType === 'debt' && saleData.customerId) {
      const remaining = saleData.total - (saleData.paid || 0);
      if (remaining > 0) {
        this.addDebt(saleData.customerId, remaining, `فاتورة رقم ${saleData.id}`);
      }
    } else if (saleData.customerId) {
      // تحديث آخر زيارة
      const customers = this.getCustomers();
      const idx = customers.findIndex(c => c.id === saleData.customerId);
      if (idx > -1) { customers[idx].lastVisit = this.now(); this._set('customers', customers); }
    }

    return saleData.id;
  },

  getSalesByDateRange(from, to) {
    const f = new Date(from).setHours(0,0,0,0);
    const t = new Date(to).setHours(23,59,59,999);
    return this.getSales().filter(s => {
      const d = new Date(s.date).getTime();
      return d >= f && d <= t;
    });
  },

  /* ─── SETTINGS ─── */

  getSettings() {
    try { return JSON.parse(localStorage.getItem('settings')) || {}; }
    catch { return {}; }
  },

  saveSettings(data) {
    const s = this.getSettings();
    localStorage.setItem('settings', JSON.stringify({ ...s, ...data }));
  },

  /* ─── BACKUP & RESTORE ─── */

  exportAll() {
    return JSON.stringify({
      version: 1,
      exportedAt: this.now(),
      products:   this.getProducts(),
      categories: this.getCategories(),
      customers:  this.getCustomers(),
      debts:      this.getDebts(),
      sales:      this.getSales(),
      settings:   this.getSettings(),
    }, null, 2);
  },

  importAll(jsonStr) {
    const data = JSON.parse(jsonStr);
    if (!data.version) throw new Error('ملف غير صالح');
    if (data.products)   this._set('products',   data.products);
    if (data.categories) this._set('categories', data.categories);
    if (data.customers)  this._set('customers',  data.customers);
    if (data.debts)      this._set('debts',      data.debts);
    if (data.sales)      this._set('sales',      data.sales);
    if (data.settings)   localStorage.setItem('settings', JSON.stringify(data.settings));
  },

  /* ─── SEED DATA (أول تشغيل) ─── */

  seed() {
    if (this.getCategories().length > 0) return;

    const cats = ['مواد غذائية','مشروبات','تنظيف','خضروات وفواكه','ألبان وبيض','أخرى'];
    cats.forEach(n => this.saveCategory(n));

    const products = [
      { name:'زيت سلطة 1L',   barcode:'6111245010019', categoryId:1, sellPrice:22,  buyPrice:17,  stock:30, minStock:5,  unit:'قارورة' },
      { name:'سكر 1كغ',        barcode:'6111245010026', categoryId:1, sellPrice:9,   buyPrice:7,   stock:50, minStock:10, unit:'كيلو' },
      { name:'طحين 1كغ',       barcode:'6111245010033', categoryId:1, sellPrice:7,   buyPrice:5.5, stock:40, minStock:10, unit:'كيلو' },
      { name:'أرز مصري 1كغ',   barcode:'6111245010040', categoryId:1, sellPrice:11,  buyPrice:8.5, stock:25, minStock:5,  unit:'كيلو' },
      { name:'معجون طماطم',    barcode:'6111245010057', categoryId:1, sellPrice:8,   buyPrice:6,   stock:20, minStock:5,  unit:'علبة' },
      { name:'كوكا-كولا 1L',   barcode:'6111245010064', categoryId:2, sellPrice:12,  buyPrice:9,   stock:24, minStock:6,  unit:'قارورة' },
      { name:'ماء سيدي علي',   barcode:'6111245010071', categoryId:2, sellPrice:5,   buyPrice:3.5, stock:60, minStock:12, unit:'قارورة' },
      { name:'حليب حالب 1L',   barcode:'6111245010088', categoryId:2, sellPrice:7.5, buyPrice:6,   stock:18, minStock:6,  unit:'قارورة' },
      { name:'صابون ارييل 500g',barcode:'6111245010095', categoryId:3, sellPrice:25,  buyPrice:19,  stock:15, minStock:3,  unit:'قطعة' },
      { name:'جفيل 1L',        barcode:'6111245010101', categoryId:3, sellPrice:9,   buyPrice:6.5, stock:20, minStock:5,  unit:'قارورة' },
      { name:'إسفنج جلي',      barcode:'6111245010118', categoryId:3, sellPrice:4,   buyPrice:2.5, stock:30, minStock:10, unit:'قطعة' },
      { name:'بيض دجاج',       barcode:'6111245010125', categoryId:5, sellPrice:12,  buyPrice:9,   stock:10, minStock:3,  unit:'علبة12' },
      { name:'جبن مثلثات',     barcode:'6111245010132', categoryId:5, sellPrice:18,  buyPrice:14,  stock:12, minStock:3,  unit:'علبة' },
      { name:'بيسكويت لو',     barcode:'6111245010149', categoryId:1, sellPrice:6.5, buyPrice:5,   stock:4,  minStock:5,  unit:'قطعة' },
      { name:'شاي أطلس 50g',   barcode:'6111245010156', categoryId:1, sellPrice:14,  buyPrice:11,  stock:8,  minStock:3,  unit:'علبة' },
    ];

    products.forEach(p => this.saveProduct(p));

    const customers = [
      { name:'محمد الزموري',  phone:'0661234567' },
      { name:'فاطمة الأمراني',phone:'0662345678' },
      { name:'أحمد بنسالم',  phone:'0663456789' },
    ];
    customers.forEach(c => this.saveCustomer(c));
  }
};

/* تشغيل البيانات الأولية */
DB.seed();

/* تحديث التاريخ في الـ header */
document.addEventListener('DOMContentLoaded', () => {
  const el = document.getElementById('current-date');
  if (el) {
    const d = new Date();
    el.textContent = d.toLocaleDateString('ar-MA', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  }
});

/* ─── TOAST NOTIFICATIONS ─── */
function showToast(msg, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icons = { success: '✅', error: '❌', warning: '⚠️' };
  toast.innerHTML = `<span>${icons[type] || '✅'}</span> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut .25s ease forwards';
    setTimeout(() => toast.remove(), 260);
  }, 2800);
}
