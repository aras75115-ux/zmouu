/**
 * customers.js — الزبائن والديون
 */

let activeCustomerId = null;

document.addEventListener('DOMContentLoaded', () => {
  renderStats();
  renderCustomers();

  document.getElementById('customer-form').addEventListener('submit', e => {
    e.preventDefault();
    saveCustomer();
  });
});

function renderStats() {
  const customers = DB.getCustomers();
  const totalDebt = customers.reduce((s, c) => s + (c.debtTotal || 0), 0);
  document.getElementById('stat-customers').textContent = customers.length;
  document.getElementById('stat-debts').textContent     = totalDebt.toFixed(2) + ' د.م';
  document.getElementById('stat-debtors').textContent   = customers.filter(c => (c.debtTotal || 0) > 0).length;
}

function renderCustomers() {
  const query  = document.getElementById('cust-search').value.toLowerCase();
  const filter = document.getElementById('cust-filter').value;

  let customers = DB.getCustomers();
  if (query)            customers = customers.filter(c => c.name.toLowerCase().includes(query) || (c.phone || '').includes(query));
  if (filter === 'debt') customers = customers.filter(c => (c.debtTotal || 0) > 0);

  const body = document.getElementById('cust-body');
  if (customers.length === 0) {
    body.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--text3)">لا يوجد زبائن</td></tr>';
    return;
  }

  body.innerHTML = customers.map(c => `
    <tr>
      <td><strong>${c.name}</strong></td>
      <td>${c.phone || '—'}</td>
      <td>${(c.debtTotal || 0) > 0
        ? `<span class="tag tag-debt">${(c.debtTotal).toFixed(2)} د.م</span>`
        : '<span class="tag tag-ok">لا دين</span>'}</td>
      <td>${c.lastVisit ? new Date(c.lastVisit).toLocaleDateString('ar-MA') : '—'}</td>
      <td>
        <button class="btn btn-primary" style="padding:4px 8px;font-size:11px" onclick="openDebtModal(${c.id})">📋 الدين</button>
        <button class="btn btn-secondary" style="padding:4px 8px;font-size:11px" onclick="openEditCustomer(${c.id})">✏️</button>
        <button class="btn btn-danger" style="padding:4px 8px;font-size:11px" onclick="deleteCustomer(${c.id})">🗑</button>
      </td>
    </tr>`).join('');
}

/* ─── ADD / EDIT ─── */
function openAddCustomer() {
  document.getElementById('cust-modal-title').textContent = 'إضافة زبون جديد';
  document.getElementById('customer-form').reset();
  document.getElementById('c-id').value = '';
  document.getElementById('customer-modal').style.display = 'flex';
}

function openEditCustomer(id) {
  const c = DB.getCustomer(id);
  if (!c) return;
  document.getElementById('cust-modal-title').textContent = 'تعديل بيانات الزبون';
  document.getElementById('c-id').value    = c.id;
  document.getElementById('c-name').value  = c.name;
  document.getElementById('c-phone').value = c.phone || '';
  document.getElementById('c-note').value  = c.note || '';
  document.getElementById('customer-modal').style.display = 'flex';
}

function closeCustModal() {
  document.getElementById('customer-modal').style.display = 'none';
}

function saveCustomer() {
  const data = {
    id:    parseInt(document.getElementById('c-id').value) || null,
    name:  document.getElementById('c-name').value.trim(),
    phone: document.getElementById('c-phone').value.trim(),
    note:  document.getElementById('c-note').value.trim(),
  };
  if (!data.name) { showToast('يرجى إدخال الاسم', 'warning'); return; }
  DB.saveCustomer(data);
  closeCustModal();
  renderStats();
  renderCustomers();
}

function deleteCustomer(id) {
  if (!confirm('هل تريد حذف هذا الزبون؟')) return;
  DB.deleteCustomer(id);
  renderStats();
  renderCustomers();
}

/* ─── DEBT MODAL ─── */
function openDebtModal(id) {
  activeCustomerId = id;
  const c = DB.getCustomer(id);
  document.getElementById('debt-modal-title').textContent = `سجل الدين — ${c.name}`;
  renderDebtHistory(id);
  document.getElementById('debt-modal').style.display = 'flex';
}

function closeDebtModal() {
  document.getElementById('debt-modal').style.display = 'none';
  activeCustomerId = null;
}

function renderDebtHistory(id) {
  const debts = DB.getCustomerDebts(id).sort((a, b) => new Date(b.date) - new Date(a.date));
  const el = document.getElementById('debt-history');

  if (debts.length === 0) {
    el.innerHTML = '<div style="padding:1rem;text-align:center;color:var(--text3)">لا توجد سجلات دين</div>';
    return;
  }

  el.innerHTML = debts.map(d => `
    <div class="debt-entry">
      <div class="de-date">${new Date(d.date).toLocaleString('ar-MA')}</div>
      <div style="display:flex;justify-content:space-between;margin-top:2px">
        <span>${d.note || '—'}</span>
        <span class="de-amount ${d.amount > 0 ? 'de-positive' : 'de-negative'}">
          ${d.amount > 0 ? '+' : ''}${d.amount.toFixed(2)} د.م
        </span>
      </div>
    </div>`).join('');
}

function recordPayment() {
  if (!activeCustomerId) return;
  const amount = parseFloat(document.getElementById('pay-amount').value);
  if (!amount || amount <= 0) { showToast('أدخل مبلغاً صحيحاً', 'warning'); return; }

  DB.recordPayment(activeCustomerId, amount); showToast('تم تسجيل التسديد بنجاح');
  document.getElementById('pay-amount').value = '';
  renderDebtHistory(activeCustomerId);
  renderStats();
  renderCustomers();
}
