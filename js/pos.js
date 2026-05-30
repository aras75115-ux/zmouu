/**
 * pos.js — شاشة البيع
 */

let cart = {};          // { productId: { ...product, qty } }
let selectedCustomer = null;
let activeCat = 0;      // 0 = الكل

/* ─── INIT ─── */
document.addEventListener('DOMContentLoaded', () => {
  renderCategories();
  renderProducts();
  renderCart();

  document.getElementById('search-input').addEventListener('input', renderProducts);
  document.getElementById('discount-pct').addEventListener('input', renderCart);
});

/* ─── CATEGORIES ─── */
function renderCategories() {
  const cats = DB.getCategories();
  const el = document.getElementById('cat-list');
  el.innerHTML = `<button class="cat-btn active" data-id="0" onclick="filterCat(0, this)">الكل</button>` +
    cats.map(c => `<button class="cat-btn" data-id="${c.id}" onclick="filterCat(${c.id}, this)">${c.name}</button>`).join('');
}

function filterCat(id, btn) {
  activeCat = id;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderProducts();
}

/* ─── PRODUCTS ─── */
function renderProducts() {
  const query = document.getElementById('search-input').value;
  let products = query ? DB.searchProducts(query) : DB.getProducts();
  if (activeCat) products = products.filter(p => p.categoryId === activeCat);

  document.getElementById('total-products-badge').textContent = products.length + ' منتوج';

  const grid = document.getElementById('products-grid');
  if (products.length === 0) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--text3)">لا توجد منتجات</div>';
    return;
  }

  grid.innerHTML = products.map(p => {
    const stockClass = p.stock === 0 ? 'out' : p.stock <= p.minStock ? 'low' : '';
    const stockText  = p.stock === 0 ? 'نفذ المخزون' : p.stock <= p.minStock ? `⚠ ${p.stock} متبقي` : `${p.stock} وحدة`;
    return `
      <div class="prod-card ${p.stock === 0 ? 'out' : ''}" onclick="addToCart(${p.id})">
        <div class="prod-name">${p.name}</div>
        <div class="prod-price">${p.sellPrice.toFixed(2)} د.م</div>
        <div class="prod-stock ${stockClass}">${stockText}</div>
      </div>`;
  }).join('');
}

/* ─── CART ─── */
function addToCart(id) {
  const p = DB.getProduct(id);
  if (!p || p.stock === 0) return;
  if (cart[id]) {
    if (cart[id].qty >= p.stock) return;
    cart[id].qty++;
  } else {
    cart[id] = { ...p, qty: 1 };
  }
  renderCart();
}

function changeQty(id, delta) {
  if (!cart[id]) return;
  cart[id].qty += delta;
  if (cart[id].qty <= 0) delete cart[id];
  renderCart();
}

function removeItem(id) {
  delete cart[id];
  renderCart();
}

function clearCart() {
  cart = {};
  selectedCustomer = null;
  document.getElementById('selected-customer').textContent = 'بدون حساب';
  document.getElementById('discount-pct').value = 0;
  renderCart();
}

function renderCart() {
  const items = Object.values(cart);
  const listEl = document.getElementById('cart-list');
  const countEl = document.getElementById('cart-count-badge');

  if (items.length === 0) {
    listEl.innerHTML = '<div class="cart-empty">🛒<br>اضغط على منتوج لإضافته</div>';
    countEl.textContent = '0 منتوج';
    document.getElementById('subtotal').textContent = '0.00 د.م';
    document.getElementById('discount-display').textContent = '- 0.00 د.م';
    document.getElementById('grand-total').textContent = '0.00 د.م';
    return;
  }

  listEl.innerHTML = items.map(item => `
    <div class="cart-item">
      <div class="ci-name">${item.name}</div>
      <div class="qty-wrap">
        <div class="qty-btn" onclick="changeQty(${item.id}, -1)">−</div>
        <div class="qty-num">${item.qty}</div>
        <div class="qty-btn" onclick="changeQty(${item.id}, 1)">+</div>
      </div>
      <div class="ci-price">${(item.sellPrice * item.qty).toFixed(2)}</div>
      <div class="ci-del" onclick="removeItem(${item.id})">✕</div>
    </div>`).join('');

  const subtotal = items.reduce((s, i) => s + i.sellPrice * i.qty, 0);
  const discountPct = parseFloat(document.getElementById('discount-pct').value) || 0;
  const discountAmt = subtotal * (discountPct / 100);
  const total = subtotal - discountAmt;

  countEl.textContent = items.length + ' منتوج';
  document.getElementById('subtotal').textContent = subtotal.toFixed(2) + ' د.م';
  document.getElementById('discount-display').textContent = '- ' + discountAmt.toFixed(2) + ' د.م';
  document.getElementById('grand-total').textContent = total.toFixed(2) + ' د.م';
}

function getCartTotal() {
  const items = Object.values(cart);
  const subtotal = items.reduce((s, i) => s + i.sellPrice * i.qty, 0);
  const discountPct = parseFloat(document.getElementById('discount-pct').value) || 0;
  return subtotal * (1 - discountPct / 100);
}

/* ─── CONFIRM SALE ─── */
function confirmSale() {
  const items = Object.values(cart);
  if (items.length === 0) { showToast('السلة فارغة!', 'warning'); return; }

  const total = getCartTotal();
  const saleData = {
    customerId:   selectedCustomer ? selectedCustomer.id : null,
    customerName: selectedCustomer ? selectedCustomer.name : 'بدون حساب',
    items: items.map(i => ({ productId: i.id, name: i.name, qty: i.qty, unitPrice: i.sellPrice })),
    total,
    paid: total,
    paymentType: 'cash',
  };

  const saleId = DB.saveSale(saleData);
  showReceipt(saleData, saleId);
  clearCart();
  renderProducts();
}

function saveDebt() {
  const items = Object.values(cart);
  if (items.length === 0) { showToast('السلة فارغة!', 'warning'); return; }
  if (!selectedCustomer) { showToast('اختر زبون أولاً للبيع الآجل', 'warning'); return; }

  const total = getCartTotal();
  DB.saveSale({
    customerId:   selectedCustomer.id,
    customerName: selectedCustomer.name,
    items: items.map(i => ({ productId: i.id, name: i.name, qty: i.qty, unitPrice: i.sellPrice })),
    total,
    paid: 0,
    paymentType: 'debt',
  });

  showToast(`دين ${total.toFixed(2)} د.م على ${selectedCustomer.name}`);
  clearCart();
  renderProducts();
}

/* ─── CUSTOMER PICKER ─── */
function openCustomerPicker() {
  const modal = document.getElementById('customer-modal');
  modal.style.display = 'flex';
  renderCustomerList('');
}

function closeCustomerPicker() {
  document.getElementById('customer-modal').style.display = 'none';
}

function filterCustomers() {
  renderCustomerList(document.getElementById('customer-search').value);
}

function renderCustomerList(query) {
  let customers = DB.getCustomers();
  if (query) {
    const q = query.toLowerCase();
    customers = customers.filter(c => c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q)));
  }
  const el = document.getElementById('customer-list');
  el.innerHTML = customers.map(c => `
    <div class="cust-item" onclick="selectCustomer(${c.id})">
      <div class="ci-name2">${c.name}</div>
      <span>${c.phone || ''}</span>
      ${c.debtTotal > 0 ? `<span class="ci-debt">دين: ${c.debtTotal.toFixed(2)} د.م</span>` : ''}
    </div>`).join('') || '<div style="padding:1rem;text-align:center;color:var(--text3)">لا يوجد زبائن</div>';
}

function selectCustomer(id) {
  selectedCustomer = DB.getCustomer(id);
  document.getElementById('selected-customer').textContent = selectedCustomer.name;
  closeCustomerPicker();
}

/* ─── RECEIPT ─── */
function showReceipt(sale, id) {
  document.getElementById('receipt-date').textContent = new Date().toLocaleString('ar-MA');
  document.getElementById('receipt-items').innerHTML = sale.items.map(i =>
    `<div class="receipt-row">
      <span>${i.name} × ${i.qty}</span>
      <span>${(i.unitPrice * i.qty).toFixed(2)} د.م</span>
    </div>`).join('');
  document.getElementById('receipt-total').textContent = sale.total.toFixed(2);
  document.getElementById('receipt-modal').style.display = 'flex';
}

function printReceipt() { window.print(); }

function closeReceipt() {
  document.getElementById('receipt-modal').style.display = 'none';
}
