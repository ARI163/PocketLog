// PocketLog: gestión de movimientos y estadísticas con localStorage.

const STORAGE_KEY = "pocketlog_transactions";
const MAX_RECENT_TRANSACTIONS = 6;

const $ = (id) => document.getElementById(id);

const dom = {
  form: $("transaction-form"),
  transactionList: $("transaction-list"),
  allTransactionList: $("all-transaction-list"),
  totalBalance: $("total-balance"),
  totalIncome: $("total-income"),
  totalExpenses: $("total-expenses"),
  statsIncome: $("stats-income"),
  statsExpenses: $("stats-expenses"),
  addTransactionBtn: $("add-transaction"),
  cancelFormBtn: $("cancel-form"),
  searchInput: $("search-transactions"),
  filterTypeSelect: $("filter-type"),
  currentDate: $("current-date"),
  pageTitle: $("page-title"),
  pageSubtitle: $("page-subtitle"),
  description: $("description"),
  amount: $("amount"),
  type: $("type"),
  category: $("category"),
  date: $("date"),
  monthlyChart: $("monthly-chart"),
  categoryChart: $("category-chart"),
  categorySummary: $("category-summary")
};

const pageInfo = {
  resumen: ["Resumen financiero", "Controla tus finanzas personales."],
  movimientos: ["Movimientos", "Consulta y administra todos tus registros."],
  estadisticas: ["Estadísticas", "Comprende cómo se mueve tu dinero."],
  categorias: ["Categorías", "Organiza tus ingresos y gastos."]
};

let transactions = loadTransactions();

function createId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeTransaction(item) {
  return {
    id: item.id ? String(item.id) : createId(),
    description: item.description.trim(),
    amount: Number(item.amount),
    type: item.type,
    category: (item.category || "Otros").trim() || "Otros",
    date: item.date
  };
}

function isValidTransaction(item) {
  return Boolean(
    item &&
    typeof item.description === "string" &&
    item.description.trim().length > 0 &&
    Number.isFinite(Number(item.amount)) &&
    Number(item.amount) > 0 &&
    (item.type === "income" || item.type === "expense") &&
    typeof item.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.date)
  );
}

function loadTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(isValidTransaction).map(normalizeTransaction)
      : [];
  } catch (error) {
    console.error("No se pudieron leer los movimientos guardados:", error);
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (error) {
    console.error("No se pudieron guardar los movimientos:", error);
  }
}

function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(Number(value) || 0);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, (month || 1) - 1, day || 1);
  return Number.isNaN(date.getTime())
    ? dateString
    : date.toLocaleDateString("es-EC", { day: "2-digit", month: "short", year: "numeric" });
}

function sortTransactionsDesc(items) {
  return [...items].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return String(b.id).localeCompare(String(a.id));
  });
}

function getTotals(items = transactions) {
  return items.reduce((totals, item) => {
    const amount = Number(item.amount);
    if (item.type === "income") totals.income += amount;
    else totals.expenses += amount;
    totals.balance = totals.income - totals.expenses;
    return totals;
  }, { income: 0, expenses: 0, balance: 0 });
}

function updateDashboard() {
  const totals = getTotals();

  if (dom.totalBalance) {
    dom.totalBalance.textContent = money(totals.balance);
    dom.totalBalance.classList.toggle("expense", totals.balance < 0);
    dom.totalBalance.classList.toggle("income", totals.balance >= 0);
  }
  if (dom.totalIncome) dom.totalIncome.textContent = money(totals.income);
  if (dom.totalExpenses) dom.totalExpenses.textContent = money(totals.expenses);
  if (dom.statsIncome) dom.statsIncome.textContent = money(totals.income);
  if (dom.statsExpenses) dom.statsExpenses.textContent = money(totals.expenses);
}

function transactionMarkup(item) {
  const sign = item.type === "income" ? "+" : "−";
  const typeLabel = item.type === "income" ? "Ingreso" : "Gasto";
  return `
    <article class="transaction-item">
      <div>
        <h4>${escapeHTML(item.description)}</h4>
        <p>${escapeHTML(item.category)} · ${formatDate(item.date)} · ${typeLabel}</p>
      </div>
      <div class="transaction-actions">
        <span class="transaction-value ${item.type}">${sign}${money(item.amount)}</span>
        <button
          class="delete-button"
          type="button"
          data-delete="${escapeHTML(item.id)}"
          aria-label="Eliminar ${escapeHTML(item.description)}"
        >
          Eliminar
        </button>
      </div>
    </article>`;
}

function renderRecentTransactions() {
  if (!dom.transactionList) return;
  const latest = sortTransactionsDesc(transactions).slice(0, MAX_RECENT_TRANSACTIONS);
  dom.transactionList.innerHTML = latest.length
    ? latest.map(transactionMarkup).join("")
    : '<p class="empty-message">Todavía no hay movimientos registrados.</p>';
}

function renderAllTransactions() {
  if (!dom.allTransactionList) return;
  const search = (dom.searchInput?.value || "").trim().toLowerCase();
  const type = dom.filterTypeSelect?.value || "all";

  const filtered = sortTransactionsDesc(transactions).filter((item) => {
    const matchesType = type === "all" || item.type === type;
    const matchesText = `${item.description} ${item.category}`.toLowerCase().includes(search);
    return matchesType && matchesText;
  });

  dom.allTransactionList.innerHTML = filtered.length
    ? filtered.map(transactionMarkup).join("")
    : '<p class="empty-message">No hay movimientos que coincidan con la búsqueda.</p>';
}

function buildLastSixMonths(now = new Date()) {
  const months = [];
  for (let offset = 5; offset >= 0; offset--) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    months.push({
      key,
      label: date.toLocaleDateString("es-EC", { month: "short" }),
      income: 0,
      expenses: 0
    });
  }
  return months;
}

function renderStatistics() {
  if (!dom.monthlyChart || !dom.categoryChart) return;

  const months = buildLastSixMonths();
  const monthMap = new Map(months.map((m) => [m.key, m]));

  transactions.forEach((item) => {
    const entry = monthMap.get(item.date.slice(0, 7));
    if (!entry) return;
    if (item.type === "income") entry.income += item.amount;
    else entry.expenses += item.amount;
  });

  const maxValue = Math.max(1, ...months.flatMap((m) => [m.income, m.expenses]));
  const barsHTML = months.map((month) => {
    const incomeHeight = (month.income / maxValue) * 100;
    const expenseHeight = (month.expenses / maxValue) * 100;
    return `
      <div class="month-column" title="${month.key}">
        <div class="bar-pair">
          <div class="bar income-bar" style="height:${incomeHeight}%" title="Ingresos: ${money(month.income)}"></div>
          <div class="bar expense-bar" style="height:${expenseHeight}%" title="Gastos: ${money(month.expenses)}"></div>
        </div>
        <span class="month-label">${escapeHTML(month.label)}</span>
      </div>`;
  }).join("");

  const legendHTML = `
    <div class="chart-legend">
      <span><i class="legend-dot legend-income"></i>Ingresos</span>
      <span><i class="legend-dot legend-expense"></i>Gastos</span>
    </div>`;

  dom.monthlyChart.innerHTML = barsHTML + legendHTML;

  const expensesByCategory = new Map();
  transactions
    .filter((item) => item.type === "expense")
    .forEach((item) => {
      expensesByCategory.set(item.category, (expensesByCategory.get(item.category) || 0) + item.amount);
    });

  const entries = [...expensesByCategory.entries()].sort((a, b) => b[1] - a[1]);
  const totalExpenses = entries.reduce((sum, [, amount]) => sum + amount, 0);

  dom.categoryChart.innerHTML = entries.length
    ? entries.map(([name, amount]) => {
        const percentage = totalExpenses ? (amount / totalExpenses) * 100 : 0;
        return `
          <div class="category-row">
            <span>${escapeHTML(name)}</span>
            <div class="progress-track">
              <div class="progress-fill" style="width:${percentage}%"></div>
            </div>
            <span class="category-amount">${money(amount)}</span>
          </div>`;
      }).join("")
    : '<p class="empty-message">Registra gastos para ver su distribución por categoría.</p>';
}

function renderCategorySummary() {
  if (!dom.categorySummary) return;

  const totals = new Map();
  transactions.forEach((item) => {
    const current = totals.get(item.category) || { income: 0, expenses: 0 };
    if (item.type === "income") current.income += item.amount;
    else current.expenses += item.amount;
    totals.set(item.category, current);
  });

  const entries = [...totals.entries()].sort(
    (a, b) => (b[1].income + b[1].expenses) - (a[1].income + a[1].expenses)
  );

  dom.categorySummary.innerHTML = entries.length
    ? entries.map(([name, values]) => `
        <div class="category-summary-item">
          <span>${escapeHTML(name)}</span>
          <span>Ingresos: <strong class="income">${money(values.income)}</strong></span>
          <span>Gastos: <strong class="expense">${money(values.expenses)}</strong></span>
        </div>`).join("")
    : '<p class="empty-message">Aún no hay categorías con movimientos registrados.</p>';
}

function renderAll() {
  renderRecentTransactions();
  renderAllTransactions();
  updateDashboard();
  renderStatistics();
  renderCategorySummary();
}

function todayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function openForm() {
  showView("resumen");
  if (!dom.form) return;
  dom.form.classList.remove("hidden");
  dom.description?.focus();
}

function closeForm() {
  if (!dom.form) return;
  dom.form.reset();
  dom.form.classList.add("hidden");
  if (dom.date) dom.date.value = todayISO();
}

function showView(view) {
  const targetView = pageInfo[view] ? view : "resumen";

  document.querySelectorAll(".view-section").forEach((section) => {
    section.classList.add("hidden");
  });

  const activeSection = $(`view-${targetView}`);
  if (activeSection) activeSection.classList.remove("hidden");

  document.querySelectorAll(".nav-link").forEach((link) => {
    const isActive = link.dataset.view === targetView;
    link.classList.toggle("active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  if (dom.pageTitle) dom.pageTitle.textContent = pageInfo[targetView][0];
  if (dom.pageSubtitle) dom.pageSubtitle.textContent = pageInfo[targetView][1];

  if (targetView === "movimientos") renderAllTransactions();
  if (targetView === "estadisticas") renderStatistics();
  if (targetView === "categorias") renderCategorySummary();
}

dom.form?.addEventListener("submit", (event) => {
  event.preventDefault();

  const description = (dom.description?.value || "").trim();
  const amount = Number(dom.amount?.value);
  const type = dom.type?.value;
  const category = dom.category?.value || "Otros";
  const date = dom.date?.value || "";

  if (!description || !Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    alert("Revisa los datos. El importe debe ser mayor que cero y la fecha válida.");
    return;
  }

  transactions.push({
    id: createId(),
    description,
    amount,
    type,
    category,
    date
  });

  saveTransactions();
  closeForm();
  renderAll();
});

dom.addTransactionBtn?.addEventListener("click", openForm);
dom.cancelFormBtn?.addEventListener("click", closeForm);

document.querySelectorAll("[data-open-form]").forEach((button) => {
  button.addEventListener("click", openForm);
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  const id = button.dataset.delete;
  if (!confirm("¿Seguro que deseas eliminar este movimiento?")) return;

  transactions = transactions.filter((item) => String(item.id) !== String(id));
  saveTransactions();
  renderAll();
});

dom.searchInput?.addEventListener("input", renderAllTransactions);
dom.filterTypeSelect?.addEventListener("change", renderAllTransactions);

document.querySelectorAll(".nav-link").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    showView(link.dataset.view);
  });
});

if (dom.currentDate) {
  dom.currentDate.textContent = new Date().toLocaleDateString("es-EC", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
}

if (dom.date) {
  dom.date.value = todayISO();
}

renderAll();
showView("resumen");