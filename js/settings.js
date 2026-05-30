/**
 * settings.js — الإعدادات
 */

document.addEventListener('DOMContentLoaded', () => {
  loadStoreSettings();
  renderCategorySettings();
});

function loadStoreSettings() {
  const s = DB.getSettings();
  document.getElementById('s-store-name').value  = s.storeName    || 'حانوت الزموري';
  document.getElementById('s-address').value     = s.address      || '';
  document.getElementById('s-phone').value       = s.phone        || '';
  document.getElementById('s-receipt-msg').value = s.receiptMsg   || 'شكراً على زيارتكم!';
}

function saveStoreSettings() {
  DB.saveSettings({
    storeName:  document.getElementById('s-store-name').value.trim(),
    address:    document.getElementById('s-address').value.trim(),
    phone:      document.getElementById('s-phone').value.trim(),
    receiptMsg: document.getElementById('s-receipt-msg').value.trim(),
  });
  showToast('تم حفظ الإعدادات');
}

function renderCategorySettings() {
  const cats = DB.getCategories();
  const el   = document.getElementById('cat-list-settings');
  el.innerHTML = cats.map(c => `
    <div class="cat-setting-item">
      <span>${c.name}</span>
      <button class="btn btn-danger" style="padding:3px 8px;font-size:11px" onclick="deleteCategory(${c.id})">🗑 حذف</button>
    </div>`).join('') || '<p style="color:var(--text3);font-size:13px">لا توجد فئات</p>';
}

function addCategory() {
  const input = document.getElementById('new-cat-input');
  const name  = input.value.trim();
  if (!name) return;
  DB.saveCategory(name);
  input.value = '';
  renderCategorySettings();
}

function deleteCategory(id) {
  if (!confirm('هل تريد حذف هذه الفئة؟')) return;
  DB.deleteCategory(id);
  renderCategorySettings();
}

/* ─── BACKUP ─── */
function exportBackup() {
  const data = DB.exportAll();
  const blob = new Blob([data], { type: 'application/json' });
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(blob);
  a.download = `hanout_backup_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
}

function importBackup(event) {
  const file   = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      DB.importAll(e.target.result);
      showToast('تم استعادة البيانات بنجاح');
      location.reload();
    } catch (err) {
      showToast('خطأ في الملف: ' + err.message, 'error');
    }
  };
  reader.readAsText(file);
}

/* ─── DANGER ZONE ─── */
function resetSales() {
  if (!confirm('سيتم حذف كل المبيعات. هل أنت متأكد؟')) return;
  localStorage.removeItem('sales');
  showToast('تم حذف كل المبيعات', 'warning');
}

function resetAll() {
  if (!confirm('سيتم حذف كل البيانات (منتجات، زبائن، مبيعات). هل أنت متأكد تماماً؟')) return;
  if (!confirm('تأكيد أخير — هذا لا يمكن التراجع عنه!')) return;
  localStorage.clear();
  showToast('تم إعادة ضبط كل البيانات', 'warning');
  location.reload();
}
