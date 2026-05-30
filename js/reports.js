/**
 * reports.js — التقارير والإحصائيات
 */

document.addEventListener('DOMContentLoaded', () => {
  const today = new Date().toISOString().split('T')[0];
  const firstDay = today.slice(0, 7) + '-01';
  document.getElementById('date-from').value = firstDay;
  document.getElementById('date-to').value   = today;
  loadReports();
});

function loadReports() {
  const from = document.getElementById('date-from').value;
  const to   = document.getElementById('date-to').value;
  if (!from || !to) return;

  const sales = DB.getSalesByDateRange(from, to);

  const totalSales = sales.reduce((s, r) => s + r.total, 0);
  const profit     = sales.reduce((s, r) => {
    const p = (r.items || []).reduce((acc, item) => {
      const prod = DB.getProduct(item.productId);
      return acc + (item.unitPrice - (prod ? prod.buyPrice : 0)) * item.qty;
    }, 0);
    return s + p;
  }, 0);

  document.getElementById('r-total-sales').textContent = totalSales.toFixed(2) + ' د.م';
  document.getElementById('r-profit').textContent      = profit.toFixed(2) + ' د.م';
  document.getElementById('r-invoices').textContent    = sales.length;
  document.getElementById('r-avg').textContent         = sales.length ? (totalSales / sales.length).toFixed(2) + ' د.م' : '0 د.م';

  renderDailySales(sales);
  renderTopProducts(sales);
  renderSalesList(sales);
}

function renderDailySales(sales) {
  const map = {};
  sales.forEach(s => {
    const day = s.date.slice(0, 10);
    if (!map[day]) map[day] = { count: 0, total: 0, profit: 0 };
    map[day].count++;
    map[day].total += s.total;
    map[day].profit += (s.items || []).reduce((acc, item) => {
      const prod = DB.getProduct(item.productId);
      return acc + (item.unitPrice - (prod ? prod.buyPrice : 0)) * item.qty;
    }, 0);
  });

  const days = Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  const body = document.getElementById('daily-body');
  if (days.length === 0) {
    body.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:1rem;color:var(--text3)">لا توجد مبيعات</td></tr>';
    return;
  }
  body.innerHTML = days.map(([date, d]) => `
    <tr>
      <td>${new Date(date).toLocaleDateString('ar-MA')}</td>
      <td>${d.count}</td>
      <td>${d.total.toFixed(2)} د.م</td>
      <td style="color:var(--green)">${d.profit.toFixed(2)} د.م</td>
    </tr>`).join('');
}

function renderTopProducts(sales) {
  const map = {};
  sales.forEach(s => {
    (s.items || []).forEach(item => {
      if (!map[item.productId]) map[item.productId] = { name: item.name, qty: 0, revenue: 0 };
      map[item.productId].qty     += item.qty;
      map[item.productId].revenue += item.unitPrice * item.qty;
    });
  });

  const sorted = Object.values(map).sort((a, b) => b.qty - a.qty).slice(0, 10);
  const body = document.getElementById('top-products-body');
  if (sorted.length === 0) {
    body.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:1rem;color:var(--text3)">لا توجد بيانات</td></tr>';
    return;
  }
  body.innerHTML = sorted.map((p, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${p.name}</td>
      <td>${p.qty}</td>
      <td>${p.revenue.toFixed(2)} د.م</td>
    </tr>`).join('');
}

function renderSalesList(sales) {
  const sorted = [...sales].sort((a, b) => new Date(b.date) - new Date(a.date));
  const body = document.getElementById('sales-body');
  if (sorted.length === 0) {
    body.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:1rem;color:var(--text3)">لا توجد مبيعات</td></tr>';
    return;
  }
  body.innerHTML = sorted.map(s => `
    <tr>
      <td>#${s.id}</td>
      <td>${new Date(s.date).toLocaleString('ar-MA')}</td>
      <td>${s.customerName || 'بدون حساب'}</td>
      <td><strong>${s.total.toFixed(2)} د.م</strong></td>
      <td><span class="tag ${s.paymentType === 'cash' ? 'tag-cash' : 'tag-debt'}">${s.paymentType === 'cash' ? 'نقد' : 'آجل'}</span></td>
      <td><button class="btn btn-secondary" style="padding:3px 8px;font-size:11px" onclick="showSaleDetail(${s.id})">عرض</button></td>
    </tr>`).join('');
}

function showSaleDetail(id) {
  const sale = DB.getSale(id);
  if (!sale) return;
  document.getElementById('sale-detail-content').innerHTML = `
    <div style="padding:14px">
      <p style="margin-bottom:8px;color:var(--text2);font-size:12px">
        ${new Date(sale.date).toLocaleString('ar-MA')} — ${sale.customerName || 'بدون حساب'}
      </p>
      <table class="data-table">
        <thead><tr><th>المنتوج</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead>
        <tbody>
          ${(sale.items || []).map(i => `
            <tr>
              <td>${i.name}</td>
              <td>${i.qty}</td>
              <td>${i.unitPrice.toFixed(2)} د.م</td>
              <td>${(i.unitPrice * i.qty).toFixed(2)} د.م</td>
            </tr>`).join('')}
        </tbody>
      </table>
      <div style="text-align:left;margin-top:10px;font-size:15px;font-weight:600">
        الإجمالي: ${sale.total.toFixed(2)} د.م
      </div>
    </div>`;
  document.getElementById('sale-detail-modal').style.display = 'flex';
}

function closeSaleDetail() {
  document.getElementById('sale-detail-modal').style.display = 'none';
}

function exportCSV() {
  const from  = document.getElementById('date-from').value;
  const to    = document.getElementById('date-to').value;
  const sales = DB.getSalesByDateRange(from, to);

  const rows = [['رقم', 'التاريخ', 'الزبون', 'الإجمالي', 'الدفع']];
  sales.forEach(s => rows.push([s.id, s.date.slice(0, 10), s.customerName || '—', s.total.toFixed(2), s.paymentType === 'cash' ? 'نقد' : 'آجل']));

  const csv  = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(blob);
  a.download = `مبيعات_${from}_${to}.csv`;
  a.click();
}
