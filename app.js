'use strict';
const KEY = 'donn_lappy_manager_v1';
const blank = () => ({ products: [], sales: [], costs: [], expenses: [], services: [] });
const productCategories = ['Laptop', 'Desktop PC', 'Monitor', 'Accessory', 'Component', 'Other'];
const serviceCategories = ['Repair', 'Upgrade', 'Maintenance', 'Setup', 'Data recovery', 'Other'];
const serviceStatuses = ['In progress', 'Waiting for parts', 'Ready for pickup', 'Completed'];
const expenseCategories = ['Transport', 'Supplies', 'Marketing', 'Utilities', 'Rent', 'Other'];
let storageReadIssue = '', unreadableStoredData = null;
const money = n => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 }).format(Number(n) || 0),
  num = n => Number(n) || 0,
  uid = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
  today = () => new Date().toLocaleDateString('en-CA'),
  monthNow = () => today().slice(0, 7),
  escapeHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  datefmt = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value
}
function validateDatabase(value) {
  const keys = ['products', 'sales', 'costs', 'expenses', 'services'];
  if (!value || typeof value !== 'object' || !keys.every(k => Array.isArray(value[k]))) throw Error('Backup must contain products, sales, costs, expenses, and services lists.');
  const textValue = (v, label, required = false) => {
    if (v == null && !required) return '';
    if (typeof v !== 'string' || (required && !v.trim())) throw Error(label + ' must be text' + (required ? ' and cannot be blank.' : '.'));
    return v
  };
  const dateValue = (v, label) => {
    if (!validDate(v)) throw Error(label + ' must be a valid date in YYYY-MM-DD format.');
    return v
  };
  const choiceValue = (v, choices, fallback, label) => {
    const choice = v == null || v === '' ? fallback : v;
    if (!choices.includes(choice)) throw Error(`${label} has an unsupported value.`);
    return choice
  };
  const amountValue = (v, label, optional = false) => {
    if ((v == null || v === '') && optional) return 0;
    if (typeof v !== 'number' && typeof v !== 'string') throw Error(label + ' must be a non-negative number.');
    const amount = Number(v);
    if (!Number.isFinite(amount) || amount < 0) throw Error(label + ' must be a non-negative number.');
    return amount
  };
  const idValue = (v, label) => textValue(v, label, true);
  const mapRecords = (list, label, makeRecord) => {
    const ids = new Set();
    return list.map((item, index) => {
      const record = makeRecord(item, `${label} ${index + 1}`);
      if (ids.has(record.id)) throw Error(`${label} contains duplicate ID ${record.id}.`);
      ids.add(record.id);
      return record
    })
  };
  const products = mapRecords(value.products, 'Products', (p, label) => {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw Error(`${label} must be an object.`);
    return { id: idValue(p.id, `${label} ID`), name: textValue(p.name, `${label} name`, true), category: choiceValue(p.category, productCategories, 'Laptop', `${label} classification`), date: dateValue(p.date, `${label} purchase date`), purchaseCost: amountValue(p.purchaseCost, `${label} purchase cost`), askingPrice: amountValue(p.askingPrice, `${label} asking price`, true), specs: textValue(p.specs, `${label} specifications`), serial: textValue(p.serial, `${label} serial number`), source: textValue(p.source, `${label} source`), notes: textValue(p.notes, `${label} notes`) }
  });
  const productIds = new Set(products.map(p => p.id));
  const sales = mapRecords(value.sales, 'Sales', (s, label) => {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw Error(`${label} must be an object.`);
    return { id: idValue(s.id, `${label} ID`), productId: idValue(s.productId, `${label} inventory item ID`), date: dateValue(s.date, `${label} date`), amount: amountValue(s.amount, `${label} sale amount`), fees: amountValue(s.fees, `${label} fees`, true), buyer: textValue(s.buyer, `${label} buyer`), notes: textValue(s.notes, `${label} notes`) }
  });
  const soldProducts = new Set();
  for (const sale of sales) {
    if (!productIds.has(sale.productId)) throw Error(`Sale ${sale.id} refers to an inventory item that is missing from the backup.`);
    if (soldProducts.has(sale.productId)) throw Error(`Laptop ${sale.productId} has more than one sale in the backup.`);
    soldProducts.add(sale.productId)
  }
  const costs = mapRecords(value.costs, 'Unit costs', (c, label) => {
    if (!c || typeof c !== 'object' || Array.isArray(c)) throw Error(`${label} must be an object.`);
    return { id: idValue(c.id, `${label} ID`), productId: idValue(c.productId, `${label} inventory item ID`), date: dateValue(c.date, `${label} date`), name: textValue(c.name, `${label} description`, true), amount: amountValue(c.amount, `${label} amount`), notes: textValue(c.notes, `${label} notes`) }
  });
  for (const cost of costs) if (!productIds.has(cost.productId)) throw Error(`Unit cost ${cost.id} refers to an inventory item that is missing from the backup.`);
  const expenses = mapRecords(value.expenses, 'Expenses', (e, label) => {
    if (!e || typeof e !== 'object' || Array.isArray(e)) throw Error(`${label} must be an object.`);
    return { id: idValue(e.id, `${label} ID`), date: dateValue(e.date, `${label} date`), name: textValue(e.name, `${label} description`, true), amount: amountValue(e.amount, `${label} amount`), category: textValue(e.category, `${label} category`) || 'Other' }
  });
  const services = mapRecords(value.services, 'Services', (s, label) => {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw Error(`${label} must be an object.`);
    return { id: idValue(s.id, `${label} ID`), date: dateValue(s.date, `${label} date`), name: textValue(s.name, `${label} description`, true), category: choiceValue(s.category, serviceCategories, 'Other', `${label} classification`), status: choiceValue(s.status, serviceStatuses, 'Completed', `${label} status`), amount: amountValue(s.amount, `${label} revenue`), cost: amountValue(s.cost, `${label} cost`, true), notes: textValue(s.notes, `${label} notes`) }
  });
  return { products, sales, costs, expenses, services }
}
function load() {
  let raw;
  try {
    raw = localStorage.getItem(KEY);
    if (raw === null) return blank()
  } catch (err) {
    storageReadIssue = 'Browser storage could not be read. No changes will be saved until you restore a valid backup.';
    return blank()
  }
  try {
    return validateDatabase(JSON.parse(raw))
  } catch (err) {
    unreadableStoredData = raw;
    storageReadIssue = 'Saved browser data could not be read. It has been left untouched. Export the raw data or restore a valid backup before making changes.';
    return blank()
  }
}
let db = load(),
  lastSaved = storageReadIssue ? null : JSON.stringify(db),
  tab = 'dashboard',
  installPrompt = null;
function save(options = {}) {
  if (storageReadIssue && !options.allowUnreadableReplace) {
    toast('Saved data could not be read. Export it or restore a valid backup first.', 5000);
    return false
  }
  try {
    const serialized = JSON.stringify(db);
    localStorage.setItem(KEY, serialized);
    lastSaved = serialized;
    storageReadIssue = '';
    unreadableStoredData = null;
    render();
    return true
  } catch (err) {
    db = lastSaved ? JSON.parse(lastSaved) : blank();
    render();
    const message = err?.name === 'QuotaExceededError'
      ? 'Storage is full. Changes were reverted; export a backup and free browser storage space.'
      : 'Could not save. Changes were reverted; check browser storage and try again.';
    toast(message, 5500);
    return false
  }
}
function toast(s, duration = 2800) {
  const e = document.createElement('div');
  e.className = 'toast';
  e.textContent = s;
  document.body.append(e);
  setTimeout(() => e.remove(), duration)
}
function productCost(p) {
  return num(p.purchaseCost) + db.costs.filter(c => c.productId === p.id).reduce((a, c) => a + num(c.amount), 0)
}
function saleFor(id) {
  return db.sales.find(s => s.productId === id)
}
function saleRepairCosts(s) {
  return db.costs.filter(c => c.productId === s.productId && c.date <= s.date)
}
function saleCostBasis(s) {
  const p = db.products.find(p => p.id === s.productId);
  return p ? num(p.purchaseCost) + saleRepairCosts(s).reduce((a, c) => a + num(c.amount), 0) : 0
}
function saleProfit(s) {
  return num(s.amount) - num(s.fees) - saleCostBasis(s)
}
function monthData(m) {
  const sales = db.sales.filter(x => x.date?.slice(0, 7) === m),
    services = db.services.filter(x => x.date?.slice(0, 7) === m),
    expenses = db.expenses.filter(x => x.date?.slice(0, 7) === m),
    unitCosts = db.costs.filter(c => {
      const sale = saleFor(c.productId);
      return sale && c.date > sale.date && c.date?.slice(0, 7) === m
    }),
    revenue = sales.reduce((a, x) => a + num(x.amount), 0),
    cogs = sales.reduce((a, x) => a + saleCostBasis(x), 0),
    fees = sales.reduce((a, x) => a + num(x.fees), 0),
    serviceRevenue = services.reduce((a, x) => a + num(x.amount), 0),
    serviceCost = services.reduce((a, x) => a + num(x.cost), 0),
    opex = expenses.reduce((a, x) => a + num(x.amount), 0),
    unitCostTotal = unitCosts.reduce((a, x) => a + num(x.amount), 0);
  return { sales, services, expenses, unitCosts, revenue, cogs, fees, serviceRevenue, serviceCost, opex, unitCostTotal, net: revenue - cogs - fees + serviceRevenue - serviceCost - opex - unitCostTotal }
}
function card(label, value, sub = '') {
  return `<div class="card"><div class="label">${label}</div><div class="value">${value}</div>${sub ? `<div class="hint">${sub}</div>` : ''}</div>`
}
function row(label, value, cl = '') {
  return `<div class="report-row"><span>${label}</span><strong class="${cl}">${value}</strong></div>`
}
function listFilterBar(scope, searchLabel, categories = [], statuses = [], months = []) {
  return `<div class="list-filters" data-filter-scope="${escapeHTML(scope)}"><input type="search" data-filter-search aria-label="${escapeHTML(searchLabel)}" placeholder="${escapeHTML(searchLabel)}">${categories.length ? `<select data-filter-category aria-label="Filter by classification"><option value="">All classifications</option>${categories.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('')}</select>` : ''}${statuses.length ? `<select data-filter-status aria-label="Filter by status"><option value="">All statuses</option>${statuses.map(s => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join('')}</select>` : ''}${months.length ? `<select data-filter-month aria-label="Filter by month"><option value="">All months</option>${months.map(m => `<option value="${escapeHTML(m)}">${escapeHTML(m)}</option>`).join('')}</select>` : ''}<span class="filter-count" data-filter-count></span></div>`
}
function filterAttrs(search, category, status = '', date = '') {
  return `data-filter-item data-search="${escapeHTML(search.toLowerCase())}" data-category="${escapeHTML(category)}" data-status="${escapeHTML(status)}" data-month="${escapeHTML(date.slice(0, 7))}"`
}
function groupedList(records, categories, getCategory, renderRecord) {
  const groups = new Map(categories.map(category => [category, []]));
  for (const record of records) {
    const category = getCategory(record) || 'Other';
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(record)
  }
  return [...groups].filter(([, items]) => items.length).map(([category, items]) => `<section class="record-group" data-category-group="${escapeHTML(category)}"><div class="group-head"><h3>${escapeHTML(category)}</h3><span data-group-count>${items.length} ${items.length === 1 ? 'item' : 'items'}</span></div>${items.map(renderRecord).join('')}</section>`).join('')
}
function monthChoices(records) {
  return [...new Set([monthNow(), ...records.map(record => record.date?.slice(0, 7)).filter(Boolean)])].sort().reverse()
}
function expenseCategoryOptions() {
  return [...new Set([...expenseCategories, ...db.expenses.map(e => e.category).filter(Boolean)])]
}
function applyListFilters(scope) {
  const key = scope.dataset.filterScope,
    list = document.getElementById('list_' + key);
  if (!list) return;
  const term = scope.querySelector('[data-filter-search]')?.value.trim().toLowerCase() || '',
    category = scope.querySelector('[data-filter-category]')?.value || '',
    status = scope.querySelector('[data-filter-status]')?.value || '',
    month = scope.querySelector('[data-filter-month]')?.value || '',
    items = [...list.querySelectorAll('[data-filter-item]')];
  let visible = 0;
  for (const item of items) {
    const matches = (!term || item.dataset.search.includes(term)) && (!category || item.dataset.category === category) && (!status || item.dataset.status === status) && (!month || item.dataset.month === month);
    item.hidden = !matches;
    if (matches) visible++
  }
  for (const group of list.querySelectorAll('[data-category-group]')) {
    const groupItems = [...group.querySelectorAll('[data-filter-item]')],
      shown = groupItems.filter(item => !item.hidden).length;
    group.hidden = shown === 0;
    const groupCount = group.querySelector('[data-group-count]');
    if (groupCount) groupCount.textContent = `${shown} ${shown === 1 ? 'item' : 'items'}`
  }
  const count = scope.querySelector('[data-filter-count]');
  if (count) count.textContent = `Showing ${visible} of ${items.length}`;
  const empty = list.querySelector('[data-filter-empty]');
  if (empty) empty.hidden = items.length === 0 || visible > 0
}
const tabs = [['dashboard', 'Dashboard'], ['inventory', 'Inventory'], ['sales', 'Sales'], ['services', 'Services'], ['expenses', 'Expenses'], ['reports', 'Reports'], ['settings', 'Backup']];
function render() {
  document.getElementById('tabs').innerHTML = tabs.map(([k, v]) => `<button data-tab="${k}" class="${tab === k ? 'active' : ''}">${v}</button>`).join('');
  const storageWarning = storageReadIssue ? `<div class="notice storage-warning" role="alert">${escapeHTML(storageReadIssue)}${unreadableStoredData !== null ? '<button id="exportUnreadable">Export raw saved data</button>' : ''}</div>` : '';
  document.getElementById('content').innerHTML = storageWarning + ({ dashboard: dashboard, inventory: inventory, sales: sales, services: services, expenses: expenses, reports: reports, settings: settings })[tab]();
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    tab = b.dataset.tab;
    render()
  });
  wire()
}
function dashboard() {
  const m = monthNow(),
    d = monthData(m),
    stock = db.products.filter(p => !saleFor(p.id)),
    stockValue = stock.reduce((a, p) => a + productCost(p), 0),
    allSales = db.sales.reduce((a, s) => a + saleProfit(s), 0) - db.costs.reduce((a, c) => {
      const sale = saleFor(c.productId);
      return a + (sale && c.date > sale.date ? num(c.amount) : 0)
    }, 0);
  return `<div class="section-head"><h2>Overview</h2><span class="pill">${m}</span></div><div class="cards">${card('Monthly net profit', money(d.net))}${card('Monthly sales', money(d.revenue))}${card('Inventory capital', money(stockValue), stock.length + ' unsold units')}${card('Operating expenses', money(d.opex))}</div><div class="panel"><h3>Quick actions</h3><div class="toolbar"><button class="primary" data-action="product">+ Add item</button><button data-action="sale">Record sale</button><button data-action="expense">Add expense</button><button data-action="service">Service income</button></div></div><div class="panel"><h3>This month's profit & loss</h3>${reportRows(d)}</div><div class="panel"><h3>Business notes</h3><p class="summary">${db.products.length ? '' : 'Your tracker is empty. Add your first inventory item to begin. '}Unsold purchases and repairs remain inventory value. Repairs dated on or before a sale are included in cost of goods sold for the sale month. Repairs dated after sale are charged in the repair month.</p><p class="hint">All-time laptop profit after post-sale costs: ${money(allSales)}. Figures depend on the transactions you enter.</p></div>`
}
function inventory() {
  const records = db.products.slice().sort((a, b) => a.category.localeCompare(b.category) || b.date.localeCompare(a.date));
  return `<div class="section-head"><h2>Inventory (${records.length})</h2><button class="primary" data-action="product">+ Add item</button></div><div class="panel">${listFilterBar('inventory', 'Search name, specs, serial or source', productCategories, ['In stock', 'Sold'], monthChoices(records))}<div id="list_inventory" class="organized-list">${records.length ? groupedList(records, productCategories, p => p.category, p => {
    const s = saleFor(p.id),
      c = productCost(p),
      costs = db.costs.filter(cost => cost.productId === p.id).slice().sort((a, b) => b.date.localeCompare(a.date)),
      repairsAtSale = s ? saleRepairCosts(s).reduce((a, cost) => a + num(cost.amount), 0) : c - num(p.purchaseCost),
      postSaleCosts = s ? c - num(p.purchaseCost) - repairsAtSale : 0,
      costSummary = s ? `Purchase ${money(p.purchaseCost)} · Repairs through sale ${money(repairsAtSale)} · After-sale ${money(postSaleCosts)}` : `Purchase ${money(p.purchaseCost)} · Repairs ${money(c - num(p.purchaseCost))}`,
      history = costs.length ? `<details class="cost-history"><summary>Cost history (${costs.length})</summary><div class="cost-list">${costs.map(cost => `<div class="cost-entry"><strong>${escapeHTML(cost.name)}</strong><span>${money(cost.amount)} · ${datefmt(cost.date)}</span><small>${!s ? 'Capitalized in inventory' : cost.date <= s.date ? 'Included in sale-month cost of goods sold' : 'Charged as a cost in ' + escapeHTML(cost.date.slice(0, 7))}</small>${cost.notes ? `<small>${escapeHTML(cost.notes)}</small>` : ''}</div>`).join('')}</div></details>` : '';
    return `<div class="item filter-item" ${filterAttrs([p.name, p.specs, p.serial, p.source].join(' '), p.category, s ? 'Sold' : 'In stock', p.date)}><div class="item-main"><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(p.specs || 'No specifications')} · Purchased ${datefmt(p.date)}</small><small>${costSummary}</small><span class="pill ${s ? 'sold' : ''}">${s ? 'Sold' : 'In stock'}</span>${history}</div><div class="right"><strong>${s ? money(s.amount) : money(p.askingPrice)}</strong><small>${s ? 'Profit ' + money(saleProfit(s)) : 'Total cost ' + money(c)}</small><div class="actions"><button data-action="product" data-id="${escapeHTML(p.id)}">Edit</button><button data-action="cost" data-id="${escapeHTML(p.id)}">+ Repair</button>${!s ? `<button data-action="sale" data-id="${escapeHTML(p.id)}">Sell</button>` : ''}</div></div></div>`
  }) : '<div class="empty">No inventory items yet. Tap Add item.</div>'}<div class="empty filter-empty" data-filter-empty hidden>No items match those filters. Try clearing one.</div></div></div>`
}
function sales() {
  const records = db.sales.slice().sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="section-head"><h2>Sales (${records.length})</h2><button class="primary" data-action="sale">+ Record sale</button></div><div class="panel">${listFilterBar('sales', 'Search item, serial or buyer', productCategories, [], monthChoices(records))}<div id="list_sales" class="organized-list">${records.length ? groupedList(records, productCategories, s => db.products.find(p => p.id === s.productId)?.category || 'Other', s => {
    const p = db.products.find(x => x.id === s.productId);
    const category = p?.category || 'Other';
    return `<div class="item filter-item" ${filterAttrs([p?.name, p?.serial, s.buyer].join(' '), category, '', s.date)}><div class="item-main"><strong>${escapeHTML(p?.name || 'Unknown item')}</strong><small>${datefmt(s.date)} ${s.buyer ? '· ' + escapeHTML(s.buyer) : ''}</small><small>Selling fees ${money(s.fees)}</small></div><div class="right"><strong>${money(s.amount)}</strong><small class="${saleProfit(s) >= 0 ? 'pos' : 'neg'}">Profit ${money(saleProfit(s))}</small><div class="actions"><button data-action="sale" data-id="${escapeHTML(s.id)}">Edit</button><button data-remove="sales" data-id="${escapeHTML(s.id)}">Delete</button></div></div></div>`
  }) : '<div class="empty">No completed sales yet.</div>'}<div class="empty filter-empty" data-filter-empty hidden>No sales match those filters. Try clearing one.</div></div></div>`
}
function services() {
  const records = db.services.slice().sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="section-head"><h2>Service jobs (${records.length})</h2><button class="primary" data-action="service">+ Add service job</button></div><div class="panel">${listFilterBar('services', 'Search service description', serviceCategories, serviceStatuses, monthChoices(records))}<div id="list_services" class="organized-list">${records.length ? groupedList(records, serviceCategories, s => s.category, s => `<div class="item filter-item" ${filterAttrs([s.name, s.category, s.status, s.notes].join(' '), s.category, s.status, s.date)}><div class="item-main"><strong>${escapeHTML(s.name)}</strong><small>${datefmt(s.date)} · Costs ${money(s.cost)}</small><span class="pill status-${s.status.toLowerCase().replaceAll(' ', '-')}">${escapeHTML(s.status)}</span></div><div class="right"><strong>${money(s.amount)}</strong><small>Customer paid · Profit ${money(num(s.amount) - num(s.cost))}</small><div class="actions"><button data-action="service" data-id="${escapeHTML(s.id)}">Edit</button><button data-remove="services" data-id="${escapeHTML(s.id)}">Delete</button></div></div></div>`) : '<div class="empty">No service jobs recorded yet.</div>'}<div class="empty filter-empty" data-filter-empty hidden>No service jobs match those filters. Try clearing one.</div></div></div>`
}
function expenses() {
  const records = db.expenses.slice().sort((a, b) => b.date.localeCompare(a.date));
  const categories = expenseCategoryOptions();
  return `<div class="section-head"><h2>Operating expenses (${records.length})</h2><button class="primary" data-action="expense">+ Add expense</button></div><div class="panel">${listFilterBar('expenses', 'Search expense description', categories, [], monthChoices(records))}<div id="list_expenses" class="organized-list">${records.length ? groupedList(records, categories, e => e.category || 'Other', e => `<div class="item filter-item" ${filterAttrs([e.name, e.category].join(' '), e.category || 'Other', '', e.date)}><div class="item-main"><strong>${escapeHTML(e.name)}</strong><small>${datefmt(e.date)}</small></div><div class="right"><strong>${money(e.amount)}</strong><div class="actions"><button data-action="expense" data-id="${escapeHTML(e.id)}">Edit</button><button data-remove="expenses" data-id="${escapeHTML(e.id)}">Delete</button></div></div></div>`) : '<div class="empty">No operating expenses recorded yet.</div>'}<div class="empty filter-empty" data-filter-empty hidden>No expenses match those filters. Try clearing one.</div></div></div><p class="hint">Laptop-specific repairs belong under Inventory → + Repair, not here, to prevent double-counting.</p>`
}
function reportRows(d) {
  return row('Laptop sales revenue', money(d.revenue)) + row('Cost of sold laptops (purchase + repairs through sale date)', `−${money(d.cogs)}`) + row('Sales fees', `−${money(d.fees)}`) + row('Service revenue', money(d.serviceRevenue)) + row('Service costs', `−${money(d.serviceCost)}`) + row('Operating expenses', `−${money(d.opex)}`) + row('Post-sale laptop costs', `−${money(d.unitCostTotal)}`) + row('Net recorded profit', money(d.net), d.net >= 0 ? 'pos' : 'neg')
}
function reports() {
  const postSaleCostMonths = db.costs.filter(c => {
    const sale = saleFor(c.productId);
    return sale && c.date > sale.date
  }).map(c => c.date.slice(0, 7));
  const months = [...new Set([monthNow(), ...db.sales.map(x => x.date.slice(0, 7)), ...db.services.map(x => x.date.slice(0, 7)), ...db.expenses.map(x => x.date.slice(0, 7)), ...postSaleCostMonths])].filter(Boolean).sort().reverse();
  const selected = window.reportMonth && months.includes(window.reportMonth) ? window.reportMonth : months[0],
    d = monthData(selected);
  return `<div class="section-head"><h2>Monthly reports</h2><div class="toolbar"><select id="monthSelect" aria-label="Report month">${months.map(m => `<option value="${escapeHTML(m)}" ${m === selected ? 'selected' : ''}>${escapeHTML(m)}</option>`).join('')}</select></div></div><div class="cards">${card('Net profit', money(d.net))}${card('Laptop revenue', money(d.revenue))}${card('Service revenue', money(d.serviceRevenue))}${card('Operating + post-sale costs', money(d.opex + d.unitCostTotal))}</div><div class="panel"><h3>Profit & loss · ${selected}</h3>${reportRows(d)}</div><div class="panel"><h3>Transactions</h3><p class="summary">${d.sales.length} laptop sales · ${d.services.length} service jobs · ${d.expenses.length} operating expenses · ${d.unitCosts.length} post-sale laptop costs</p><div class="toolbar"><button class="primary" id="downloadReport">Download CSV report</button><button id="printReport">Print / Save PDF</button></div></div><p class="hint">Repairs dated on or before a laptop's sale date are included in cost of goods sold for the sale month. Unit costs dated after sale are charged in their own transaction month. Unsold unit repairs remain in inventory value. This is a management report, not a tax-ready financial statement.</p>`
}
function settings() {
  return `<div class="section-head"><h2>Backup & settings</h2></div><div class="panel"><h3>Your data</h3><div class="notice">Your records are saved in this browser on this device. There is no account login, cloud sync, or automatic email sending in this version. Export backups regularly. Clearing browser data may erase records.</div><div class="toolbar" style="margin-top:15px"><button class="primary" id="export" ${storageReadIssue ? 'disabled' : ''}>Export JSON backup</button><button id="import">Import JSON backup</button><input type="file" id="importFile" accept="application/json,.json" hidden></div></div><div class="panel"><h3>Data management</h3><p class="hint">The app starts empty intentionally. Your previously discussed inventory and sales have not been imported because their current status needs confirmation.</p><button class="danger" id="clearAll" ${storageReadIssue ? 'disabled' : ''}>Clear all local data</button></div><div class="panel"><h3>Install</h3><p class="summary">On Android Chrome, open this app over HTTPS, then choose the browser menu → Add to Home screen or Install app.</p></div>`
}

function field(name, label, type = 'text', value = '', extra = '') {
  return `<div class="field"><label for="f_${name}">${label}</label><input id="f_${name}" name="${name}" type="${type}" value="${escapeHTML(value)}" ${extra}></div>`
}
function selectField(name, label, options, value = '') {
  return `<div class="field"><label for="f_${name}">${label}</label><select id="f_${name}" name="${name}">${options.map(([v, t]) => `<option value="${escapeHTML(v)}" ${v === value ? 'selected' : ''}>${escapeHTML(t)}</option>`).join('')}</select></div>`
}
function openForm(kind, id = '', pre = '') {
  let x = kind === 'product' ? db.products.find(x => x.id === id) : kind === 'sale' ? db.sales.find(x => x.id === id) : kind === 'cost' ? db.costs.find(x => x.id === id) : db[kind === 'expense' ? 'expenses' : 'services']?.find(x => x.id === id);
  x = x || {};
  let body = '',
    title = '';
  if (kind === 'product') {
    title = id ? 'Edit inventory item' : 'Add inventory item';
    body = field('name', 'Item name *', 'text', x.name, 'required') + selectField('category', 'Classification *', productCategories.map(c => [c, c]), x.category || 'Laptop') + field('date', 'Purchase date *', 'date', x.date || today(), 'required') + field('purchaseCost', 'Purchase price (₱) *', 'number', x.purchaseCost ?? '', 'min="0" step="0.01" required') + field('askingPrice', 'Asking price (₱)', 'number', x.askingPrice ?? '', 'min="0" step="0.01"') + `<div class="field full"><label>Specifications</label><textarea name="specs">${escapeHTML(x.specs || '')}</textarea></div>` + field('serial', 'Serial / inventory code', 'text', x.serial || '') + field('source', 'Purchased from', 'text', x.source || '') + `<div class="field full">${field('notes', 'Condition / notes', 'text', x.notes || '')}</div>`
  } else if (kind === 'sale') {
    title = id ? 'Edit sale' : 'Record sale';
    const available = db.products.filter(p => !saleFor(p.id) || saleFor(p.id)?.id === id);
    if (!available.length) {
      toast('Add an unsold laptop first');
      return
    }
    body = selectField('productId', 'Item *', available.map(p => [p.id, p.name]), x.productId || pre) + field('date', 'Sale date *', 'date', x.date || today(), 'required') + field('amount', 'Sold for (₱) *', 'number', x.amount ?? '', 'min="0" step="0.01" required') + field('fees', 'Selling fees (₱)', 'number', x.fees ?? 0, 'min="0" step="0.01"') + field('buyer', 'Buyer (optional)', 'text', x.buyer || '') + field('notes', 'Notes', 'text', x.notes || '')
  } else if (kind === 'cost') {
    title = 'Add unit repair / cost';
    const p = db.products.find(p => p.id === pre);
    if (!p) return;
    const sold = saleFor(p.id);
    const treatment = sold ? 'Costs dated on or before ' + datefmt(sold.date) + ' are included in that sale month. Later costs are charged in the month of the repair.' : 'Costs remain part of inventory value until sale.';
    body = `<div class="full notice">For: ${escapeHTML(p.name)}<br>${escapeHTML(treatment)}</div>` + field('date', 'Expense date *', 'date', today(), 'required') + field('name', 'Repair / item *', 'text', '', 'required') + field('amount', 'Amount (₱) *', 'number', '', 'min="0" step="0.01" required') + field('notes', 'Notes', 'text', '')
  } else if (kind === 'expense') {
    title = id ? 'Edit expense' : 'Add operating expense';
    body = field('date', 'Date *', 'date', x.date || today(), 'required') + selectField('category', 'Category', expenseCategoryOptions().map(c => [c, c]), x.category || 'Other') + field('name', 'Description *', 'text', x.name || '', 'required') + field('amount', 'Amount (₱) *', 'number', x.amount ?? '', 'min="0" step="0.01" required')
  } else {
    title = id ? 'Edit service' : 'Add service job';
    body = field('date', 'Job date *', 'date', x.date || today(), 'required') + selectField('category', 'Service type *', serviceCategories.map(c => [c, c]), x.category || 'Repair') + selectField('status', 'Job status *', serviceStatuses.map(s => [s, s]), x.status || 'In progress') + field('name', 'Service description *', 'text', x.name || '', 'required') + field('amount', 'Customer paid (₱) *', 'number', x.amount ?? '', 'min="0" step="0.01" required') + field('cost', 'Materials / service cost (₱)', 'number', x.cost ?? 0, 'min="0" step="0.01"') + field('notes', 'Notes', 'text', x.notes || '')
  }
  document.getElementById('overlay').innerHTML = `<div class="modalwrap" id="modalWrap"><div class="modal" role="dialog" aria-modal="true" aria-label="${title}"><h2>${title}</h2><form id="entryForm"><div class="formgrid">${body}</div><div class="form-actions"><button type="button" id="cancel">Cancel</button><button class="primary" type="submit">Save</button></div></form></div></div>`;
  document.getElementById('cancel').onclick = closeForm;
  document.getElementById('modalWrap').onclick = e => {
    if (e.target.id === 'modalWrap') closeForm()
  };
  document.getElementById('entryForm').onsubmit = e => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target));
    if (['product', 'sale', 'cost', 'expense', 'service'].includes(kind)) {
      for (const k of ['purchaseCost', 'askingPrice', 'amount', 'fees', 'cost']) if (k in raw) raw[k] = num(raw[k])
    }
    const key = { product: 'products', sale: 'sales', cost: 'costs', expense: 'expenses', service: 'services' }[kind];
    if (kind === 'cost') raw.productId = pre;
    if (kind === 'sale' && db.sales.some(s => s.productId === raw.productId && s.id !== id)) {
      alert('This laptop is already sold.');
      return
    }
    if (id) {
      const idx = db[key].findIndex(x => x.id === id);
      if (idx < 0) return;
      db[key][idx] = { ...db[key][idx], ...raw }
    } else db[key].push({ id: uid(), ...raw });
    closeForm();
    if (save()) toast('Saved successfully')
  };
  setTimeout(() => document.querySelector('#entryForm input')?.focus(), 30)
}
function closeForm() {
  document.getElementById('overlay').innerHTML = ''
}
function wire() {
  document.querySelectorAll('[data-action]').forEach(b => b.onclick = () => openForm(b.dataset.action, b.dataset.action === 'cost' ? '' : b.dataset.id || '', b.dataset.action === 'cost' ? b.dataset.id : b.dataset.action === 'sale' ? b.dataset.id || '' : ''));
  document.querySelectorAll('[data-filter-scope]').forEach(scope => {
    scope.addEventListener('input', () => applyListFilters(scope));
    scope.addEventListener('change', () => applyListFilters(scope));
    applyListFilters(scope)
  });
  document.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => {
    const k = b.dataset.remove,
      id = b.dataset.id;
    if (!confirm('Delete this record?')) return;
    db[k] = db[k].filter(x => x.id !== id);
    if (save()) toast('Record deleted')
  });
  const sel = document.getElementById('monthSelect');
  if (sel) sel.onchange = () => {
    window.reportMonth = sel.value;
    render()
  };
  const dl = document.getElementById('downloadReport');
  if (dl) dl.onclick = () => downloadCSV(window.reportMonth || monthNow());
  const pr = document.getElementById('printReport');
  if (pr) pr.onclick = () => printReport(window.reportMonth || monthNow());
  const ex = document.getElementById('export');
  if (ex) ex.onclick = () => download('donn-lappy-backup-' + today() + '.json', JSON.stringify(db, null, 2), 'application/json');
  const imp = document.getElementById('import');
  if (imp) imp.onclick = () => document.getElementById('importFile').click();
  const file = document.getElementById('importFile');
  if (file) file.onchange = async e => {
    try {
      const selectedFile = e.target.files?.[0];
      if (!selectedFile) return;
      const imported = validateDatabase(JSON.parse(await selectedFile.text()));
      const summary = data => `Inventory items: ${data.products.length}, sales: ${data.sales.length}, unit costs: ${data.costs.length}, services: ${data.services.length}, operating expenses: ${data.expenses.length}`;
      const current = storageReadIssue ? 'Current browser records could not be read.' : 'Current records: ' + summary(db);
      const incoming = 'Backup records: ' + summary(imported);
      if (!confirm(`Restore this backup? This replaces all current records in this browser.\n\n${current}\n${incoming}\n\nThe backup will be validated before replacing anything.`)) return;
      db = imported;
      if (save({ allowUnreadableReplace: true })) toast('Backup restored')
    } catch (err) {
      alert('Could not import backup: ' + err.message)
    } finally {
      e.target.value = ''
    }
  };
  const exportUnreadable = document.getElementById('exportUnreadable');
  if (exportUnreadable) exportUnreadable.onclick = () => download('donn-lappy-unreadable-backup-' + today() + '.json', unreadableStoredData, 'application/json');
  const clear = document.getElementById('clearAll');
  if (clear) clear.onclick = () => {
    if (confirm('Permanently remove all local records? Export a backup first.') && confirm('Are you absolutely sure?')) {
      db = blank();
      save()
    }
  }
}
function download(name, body, type) {
  const url = URL.createObjectURL(new Blob([body], { type })),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function downloadCSV(m) {
  const d = monthData(m),
    lines = [['DoNn Lappy monthly report', m], ['Metric', 'PHP'], ['Laptop sales revenue', d.revenue], ['Cost of sold laptops (purchase + repairs through sale date)', d.cogs], ['Sales fees', d.fees], ['Service revenue', d.serviceRevenue], ['Service costs', d.serviceCost], ['Operating expenses', d.opex], ['Post-sale laptop costs', d.unitCostTotal], ['Net profit', d.net], [], ['Type', 'Date', 'Description', 'Revenue', 'Purchase cost', 'Repairs through sale date', 'Selling fees', 'Service costs', 'Operating expenses', 'Post-sale laptop costs']];
  d.sales.forEach(s => {
    const p = db.products.find(p => p.id === s.productId),
      repairs = saleRepairCosts(s).reduce((a, c) => a + num(c.amount), 0);
    lines.push(['Laptop sale', s.date, p?.name || 'Unknown laptop', s.amount, p ? num(p.purchaseCost) : 0, repairs, num(s.fees), 0, 0, 0])
  });
  d.services.forEach(s => lines.push(['Service', s.date, s.name, s.amount, 0, 0, 0, s.cost, 0, 0]));
  d.expenses.forEach(e => lines.push(['Expense', e.date, e.name, 0, 0, 0, 0, 0, e.amount, 0]));
  d.unitCosts.forEach(c => {
    const p = db.products.find(p => p.id === c.productId);
    lines.push(['Post-sale laptop cost', c.date, `${p?.name || 'Unknown laptop'} — ${c.name}`, 0, 0, 0, 0, 0, 0, c.amount])
  });
  download('donn-lappy-report-' + m + '.csv', '\ufeff' + lines.map(r => r.map(v => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n'), 'text/csv;charset=utf-8')
}
function printReport(m) {
  const d = monthData(m);
  const w = window.open('', '_blank');
  if (!w) {
    alert('Allow popups to print report');
    return
  }
  w.document.write(`<html><head><title>DoNn Lappy ${m}</title><style>body{font:16px Arial;margin:35px;color:#16243b}h1{color:#123b70}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:10px}td:last-child{text-align:right}</style></head><body><h1>DoNn Lappy · Monthly Profit & Loss</h1><p>${m}</p><table>${[['Laptop sales', d.revenue], ['Cost of goods sold (purchase + repairs through sale date)', -d.cogs], ['Sales fees', -d.fees], ['Service revenue', d.serviceRevenue], ['Service costs', -d.serviceCost], ['Operating expenses', -d.opex], ['Post-sale laptop costs', -d.unitCostTotal], ['Net recorded profit', d.net]].map(([a, b]) => `<tr><td>${a}</td><td>${money(b)}</td></tr>`).join('')}</table><p>Generated ${today()}. Repairs before or on sale date are included in cost of goods sold for the sale month. Later unit costs are charged in their transaction month.</p></body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 350)
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
  document.getElementById('install').hidden = false
});
document.getElementById('install').onclick = async () => {
  if (installPrompt) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    document.getElementById('install').hidden = true
  }
};
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {
});
render();

