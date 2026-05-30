/**
 * inventory.js — إدارة المخزون
 */

document.addEventListener('DOMContentLoaded', () => {
  renderStats();
  renderCategoryFilter();
  renderInventory();

  document.getElementById('product-form').addEventListener('submit', e => {
    e.preventDefault();
    saveProduct();
  });
});

function renderStats() {
  const products = DB.getProducts();
  document.getElementById('stat-total').textContent = products.length;
  document.getElementById('stat-low').textContent   = products.filter(p => p.stock > 0 && p.stock <= p.minStock).length;
  document.getElementById('stat-out').textContent   = products.filter(p => p.stock === 0).length;
  const val = products.reduce((s, p) => s + (p.buyPrice || 0) * p.stock, 0);
  document.getElementById('stat-value').textContent = val.toFixed(2) + ' د.م';
}

function renderCategoryFilter() {
  const cats = DB.getCategories();
  const sel = document.getElementById('inv-cat');
  sel.innerHTML = '<option value="">كل الفئات</option>' +
    cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

  const pSel = document.getElementById('p-category');
  if (pSel) pSel.innerHTML = cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}

function renderInventory() {
  const query   = document.getElementById('inv-search').value;
  const catId   = parseInt(document.getElementById('inv-cat').value) || 0;
  const stock   = document.getElementById('inv-stock').value;
  const cats    = DB.getCategories();

  let products = query ? DB.searchProducts(query) : DB.getProducts();
  if (catId)          products = products.filter(p => p.categoryId === catId);
  if (stock === 'low') products = products.filter(p => p.stock > 0 && p.stock <= p.minStock);
  if (stock === 'out') products = products.filter(p => p.stock === 0);

  const getCatName = id => (cats.find(c => c.id === id) || {}).name || '—';

  const getStockTag = p => {
    if (p.stock === 0) return '<span class="tag tag-out">نفذ</span>';
    if (p.stock <= p.minStock) return `<span class="tag tag-low">منخفض (${p.stock})</span>`;
    return `<span class="tag tag-ok">${p.stock}</span>`;
  };

  const body = document.getElementById('inv-body');
  if (products.length === 0) {
    body.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:2rem;color:var(--text3)">لا توجد منتجات</td></tr>';
    return;
  }

  body.innerHTML = products.map(p => `
    <tr>
      <td><strong>${p.name}</strong>${p.barcode ? `<br><small style="color:var(--text3)">${p.barcode}</small>` : ''}</td>
      <td>${getCatName(p.categoryId)}</td>
      <td>${p.barcode || '—'}</td>
      <td>${(p.sellPrice || 0).toFixed(2)} د.م</td>
      <td>${(p.buyPrice || 0).toFixed(2)} د.م</td>
      <td>${p.stock}</td>
      <td>${p.minStock || 5}</td>
      <td>${getStockTag(p)}</td>
      <td>
        <button class="btn btn-secondary" style="padding:4px 8px;font-size:11px" onclick="openEditProduct(${p.id})">✏️ تعديل</button>
        <button class="btn btn-danger" style="padding:4px 8px;font-size:11px;margin-top:2px" onclick="deleteProduct(${p.id})">🗑</button>
      </td>
    </tr>`).join('');
}

/* ─── PRODUCT MODAL ─── */
function openAddProduct() {
  document.getElementById('product-modal-title').textContent = 'إضافة منتوج جديد';
  document.getElementById('product-form').reset();
  document.getElementById('p-id').value = '';
  document.getElementById('p-min-stock').value = 5;
  document.getElementById('p-qty').value = 0;
  document.getElementById('product-modal').style.display = 'flex';
}

function openEditProduct(id) {
  const p = DB.getProduct(id);
  if (!p) return;
  document.getElementById('product-modal-title').textContent = 'تعديل المنتوج';
  document.getElementById('p-id').value        = p.id;
  document.getElementById('p-name').value      = p.name;
  document.getElementById('p-barcode').value   = p.barcode || '';
  document.getElementById('p-sell-price').value= p.sellPrice;
  document.getElementById('p-buy-price').value = p.buyPrice || '';
  document.getElementById('p-qty').value       = p.stock;
  document.getElementById('p-min-stock').value = p.minStock || 5;
  document.getElementById('p-unit').value      = p.unit || 'قطعة';
  document.getElementById('p-category').value  = p.categoryId;
  document.getElementById('product-modal').style.display = 'flex';
}

function closeProductModal() {
  document.getElementById('product-modal').style.display = 'none';
}

function saveProduct() {
  const data = {
    id:         parseInt(document.getElementById('p-id').value) || null,
    name:       document.getElementById('p-name').value.trim(),
    barcode:    document.getElementById('p-barcode').value.trim(),
    categoryId: parseInt(document.getElementById('p-category').value),
    sellPrice:  parseFloat(document.getElementById('p-sell-price').value),
    buyPrice:   parseFloat(document.getElementById('p-buy-price').value) || 0,
    stock:      parseInt(document.getElementById('p-qty').value) || 0,
    minStock:   parseInt(document.getElementById('p-min-stock').value) || 5,
    unit:       document.getElementById('p-unit').value,
  };

  if (!data.name || !data.sellPrice) { showToast('يرجى ملء الحقول الإلزامية', 'warning'); return; }

  DB.saveProduct(data);
  closeProductModal();
  renderStats();
  renderInventory();
}

function deleteProduct(id) {
  if (!confirm('هل تريد حذف هذا المنتوج؟')) return;
  DB.deleteProduct(id);
  renderStats();
  renderInventory();
}
