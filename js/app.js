/* Expense & Budget Visualizer — app.js */

// ---------------------------------------------------------------------------
// State — single source of truth (Requirement 1.1, 1.2)
// ---------------------------------------------------------------------------
const state = {
  transactions: [],
  categories: [],
  sortOrder: 'default'
};

// ---------------------------------------------------------------------------
// Sort helpers (Requirements 11.2, 11.3, 11.6, 11.7)
// ---------------------------------------------------------------------------

/**
 * Returns a sorted shallow copy of state.transactions based on
 * state.sortOrder. Never mutates the original array.
 *
 * Supported sort orders:
 *   'amount-asc'    — ascending by amount
 *   'amount-desc'   — descending by amount
 *   'category-asc'  — alphabetically ascending by category name
 *   'default'       — insertion order preserved
 */
function getSortedTransactions() {
  const copy = [...state.transactions];
  switch (state.sortOrder) {
    case 'amount-asc':
      return copy.sort((a, b) => a.amount - b.amount);
    case 'amount-desc':
      return copy.sort((a, b) => b.amount - a.amount);
    case 'category-asc':
      return copy.sort((a, b) => a.category.localeCompare(b.category));
    default:
      return copy; // insertion order preserved
  }
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const CATEGORIES = {
  Food:      { color: '#2ecc71', label: 'Food' },
  Transport: { color: '#3498db', label: 'Transport' },
  Fun:       { color: '#e67e22', label: 'Fun' }
};

const CUSTOM_PALETTE = [
  '#9b59b6', // purple
  '#e74c3c', // red
  '#1abc9c', // teal
  '#f39c12', // yellow-orange
  '#2980b9', // darker blue
  '#d35400', // burnt orange
  '#27ae60'  // darker green
];

const LS_KEY = 'expense_tracker_transactions';
const LS_KEY_CATEGORIES = 'expense_tracker_categories';
const LS_KEY_THEME = 'expense_tracker_theme';

// ---------------------------------------------------------------------------
// Persistence helpers (Requirement 1.1, 1.2, 1.4)
// ---------------------------------------------------------------------------

/**
 * Serialises state.transactions to localStorage.
 * On failure, shows a dismissible warning banner in the DOM.
 */
function persist() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state.transactions));
    localStorage.setItem(LS_KEY_CATEGORIES, JSON.stringify(state.categories));
  } catch (err) {
    showStorageWarning();
  }
}

/**
 * Reads and parses transactions from localStorage.
 * Returns [] when the key is absent, the value is malformed JSON,
 * or any storage error occurs.
 */
function hydrate() {
  let transactions = [];
  let categories = [];
  try {
    const rawTx = localStorage.getItem(LS_KEY);
    if (rawTx !== null) transactions = JSON.parse(rawTx);
  } catch (err) {
    console.error('expense-tracker: failed to parse stored transactions', err);
  }
  try {
    const rawCats = localStorage.getItem(LS_KEY_CATEGORIES);
    if (rawCats !== null) categories = JSON.parse(rawCats);
  } catch (err) {
    console.error('expense-tracker: failed to parse stored categories', err);
  }
  return { transactions, categories };
}

// ---------------------------------------------------------------------------
// Storage warning banner (supports persist() — Requirement 1.4)
// ---------------------------------------------------------------------------

/** Shows a one-time dismissible banner when localStorage is unavailable. */
function showStorageWarning() {
  if (document.getElementById('storage-warning')) return; // already shown

  const banner = document.createElement('div');
  banner.id = 'storage-warning';
  banner.setAttribute('role', 'alert');
  banner.style.cssText = [
    'position:fixed', 'top:0', 'left:0', 'right:0', 'z-index:9999',
    'background:#f39c12', 'color:#fff', 'padding:0.75rem 1rem',
    'display:flex', 'justify-content:space-between', 'align-items:center',
    'font-family:sans-serif', 'font-size:0.9rem'
  ].join(';');

  const msg = document.createElement('span');
  msg.textContent =
    'Warning: data cannot be saved — localStorage is unavailable. ' +
    'Your transactions will be lost when you close the page.';

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Dismiss warning');
  closeBtn.style.cssText = [
    'background:none', 'border:none', 'color:#fff',
    'font-size:1rem', 'cursor:pointer', 'margin-left:1rem'
  ].join(';');
  closeBtn.addEventListener('click', () => banner.remove());

  banner.appendChild(msg);
  banner.appendChild(closeBtn);
  document.body.prepend(banner);
}

// ---------------------------------------------------------------------------
// Render: Balance Display (Requirements 5.1, 5.2, 5.3, 5.4)
// ---------------------------------------------------------------------------

/**
 * Computes the sum of all transaction amounts and writes the formatted
 * currency value to #balance-amount.
 *
 * Shows "$0.00" when state.transactions is empty.
 */
function renderBalance() {
  const total = state.transactions.reduce((sum, tx) => sum + tx.amount, 0);
  const el = document.getElementById('balance-amount');
  if (el) {
    el.textContent = `$${total.toFixed(2)}`;
  }
}

// ---------------------------------------------------------------------------
// Validation (Requirements 2.3, 2.4)
// ---------------------------------------------------------------------------

/**
 * Validates a plain-object form submission.
 *
 * @param {{ name: string, amount: string|number, category: string }} formData
 * @returns {{ valid: boolean, errors: { name?: string, amount?: string, category?: string } }}
 *
 * Pure function — no DOM side-effects.
 */
function validate(formData) {
  const errors = {};

  // --- name ---
  const name = typeof formData.name === 'string' ? formData.name : '';
  if (name.trim() === '') {
    errors.name = 'Item name is required.';
  }

  // --- amount ---
  const parsed = parseFloat(formData.amount);
  if (isNaN(parsed) || parsed <= 0) {
    errors.amount = 'Amount must be a positive number.';
  }

  // --- category ---
  const validCategoryNames = [
    ...Object.keys(CATEGORIES),
    ...state.categories.map(c => c.name)
  ];
  if (!validCategoryNames.includes(formData.category)) {
    errors.category = 'Please select a valid category.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

// ---------------------------------------------------------------------------
// Render: Pie Chart (Requirements 6.1, 6.2, 6.3, 6.4, 6.5)
// ---------------------------------------------------------------------------

/** Module-level Chart.js instance — created once, then updated in place. */
let chartInstance = null;

/**
 * Renders (or updates) the category pie chart on `#spending-chart`.
 *
 * First call: creates one Chart instance (type 'pie') with the built-in
 * legend disabled. Subsequent calls update the dataset and call chart.update()
 * — no destroy/recreate.
 *
 * When all category totals are zero, displays a single grey placeholder
 * segment so the canvas is never visually empty.
 *
 * Also rebuilds `#chart-legend` as a <ul> with one <li> per category on
 * every call.
 *
 * If Chart.js is not available (typeof Chart === 'undefined'), hides
 * `#chart-panel` and shows a "Chart unavailable" message instead.
 */
function renderChart() {
  // Guard: Chart.js not loaded (Requirement 6.5 / design error-handling table)
  if (typeof Chart === 'undefined') {
    const panel = document.getElementById('chart-panel');
    if (panel) {
      panel.style.display = 'none';

      // Insert an "unavailable" message immediately after the panel if not
      // already present so the user gets clear feedback.
      if (!document.getElementById('chart-unavailable-msg')) {
        const msg = document.createElement('p');
        msg.id = 'chart-unavailable-msg';
        msg.textContent = 'Chart unavailable';
        panel.insertAdjacentElement('afterend', msg);
      }
    }
    return;
  }

  // ── Build allCategories: built-ins first, then custom (Requirement 9.7) ─
  const allCategories = [
    ...Object.entries(CATEGORIES).map(([key, meta]) => ({ name: key, color: meta.color, label: meta.label })),
    ...state.categories.map(cat => ({ name: cat.name, color: cat.color, label: cat.name }))
  ];

  // ── Compute per-category totals (Requirement 6.1) ───────────────────────
  const totals = allCategories.map(cat =>
    state.transactions
      .filter(tx => tx.category === cat.name)
      .reduce((sum, tx) => sum + tx.amount, 0)
  );

  const allZero = totals.every(t => t === 0);

  // ── Data arrays — real totals or single grey placeholder (Requirement 6.4)
  const chartData   = allZero ? [1]         : totals;
  const chartColors = allZero ? ['#cccccc'] : allCategories.map(c => c.color);
  const chartLabels = allZero ? ['No data'] : allCategories.map(c => c.label);

  // ── Create or update the Chart.js instance ──────────────────────────────
  const canvas = document.getElementById('spending-chart');
  if (!canvas) return;

  if (!chartInstance) {
    // First call — create the instance (Requirement 6.1, 6.5)
    chartInstance = new Chart(canvas, {
      type: 'pie',
      data: {
        labels: chartLabels,
        datasets: [{
          data:            chartData,
          backgroundColor: chartColors,
          borderWidth:     1
        }]
      },
      options: {
        plugins: {
          legend: { display: false }  // built-in legend off (Requirement 6.5)
        }
      }
    });
  } else {
    // Subsequent calls — mutate and update, do NOT destroy/recreate
    // (Requirement 6.2)
    chartInstance.data.labels                       = chartLabels;
    chartInstance.data.datasets[0].data             = chartData;
    chartInstance.data.datasets[0].backgroundColor  = chartColors;
    chartInstance.update();
  }

  // ── Rebuild HTML legend (Requirement 6.5) ────────────────────────────────
  const legend = document.getElementById('chart-legend');
  if (legend) {
    legend.innerHTML = '';  // replace on every render call

    if (allZero) {
      // No categories to show when in placeholder state — render nothing,
      // or optionally a "no data" note; keeping the list empty is fine.
      return;
    }

    allCategories.forEach(cat => {
      const li = document.createElement('li');

      const swatch = document.createElement('span');
      swatch.className = 'legend-swatch';
      swatch.style.cssText = [
        'display:inline-block',
        'width:12px',
        'height:12px',
        'border-radius:2px',
        'margin-right:6px',
        `background:${cat.color}`
      ].join(';');

      const label = document.createElement('span');
      label.textContent = cat.label;

      li.appendChild(swatch);
      li.appendChild(label);
      legend.appendChild(li);
    });
  }
}

// ---------------------------------------------------------------------------
// Render: Transaction List (Requirements 3.1, 3.3, 3.4, 4.1)
// ---------------------------------------------------------------------------

function renderList() {
  const section = document.getElementById('transaction-list');
  if (!section) return;

  // Clear existing contents
  section.innerHTML = '';

  if (getSortedTransactions().length === 0) {
    // Requirement 3.4 — empty-state placeholder
    const placeholder = document.createElement('p');
    placeholder.className = 'empty-placeholder';
    placeholder.textContent = 'No transactions yet.';
    section.appendChild(placeholder);
    return;
  }

  // Requirement 3.1, 4.1 — one <li> per transaction
  getSortedTransactions().forEach(function (tx) {
    const li = document.createElement('li');
    li.className = 'transaction-item';
    li.dataset.id = tx.id;

    // Info wrapper
    const info = document.createElement('div');
    info.className = 'tx-info';

    // Item name
    const nameSpan = document.createElement('span');
    nameSpan.className = 'tx-name';
    nameSpan.textContent = tx.name;

    // Amount — formatted as $X.XX, styled via tx-amount (blue per design)
    const amountSpan = document.createElement('span');
    amountSpan.className = 'tx-amount';
    amountSpan.textContent = '$' + tx.amount.toFixed(2);

    // Category badge — lowercase class mirrors category name for colour coding
    const categorySpan = document.createElement('span');
    categorySpan.className = 'tx-category ' + tx.category.toLowerCase();
    categorySpan.textContent = tx.category;

    info.appendChild(nameSpan);
    info.appendChild(amountSpan);
    info.appendChild(categorySpan);

    // Delete button — data-id carries UUID for delete wiring (Requirement 4.1)
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-delete';
    deleteBtn.dataset.id = tx.id;
    deleteBtn.setAttribute('aria-label', 'Delete transaction');
    deleteBtn.textContent = 'Delete';

    li.appendChild(info);
    li.appendChild(deleteBtn);
    section.appendChild(li);
  });
}

// ---------------------------------------------------------------------------
// Add Transaction (Requirements 1.1, 2.2, 2.3, 2.4, 2.5, 3.3, 5.3, 6.2, 8.2)
// ---------------------------------------------------------------------------

/**
 * Validates formData, displays inline errors if invalid, or creates and stores
 * a new transaction then refreshes the UI.
 *
 * @param {{ name: string, amount: string, category: string }} formData
 */
function addTransaction(formData) {
  // ── 1. Clear previous error messages ────────────────────────────────────
  const errorSpanIds = ['item-name-error', 'amount-error', 'category-error'];
  errorSpanIds.forEach(function (id) {
    const span = document.getElementById(id);
    if (span) {
      span.textContent = '';
      span.classList.add('hidden');
    }
  });

  // ── 2. Validate ──────────────────────────────────────────────────────────
  const result = validate(formData);

  if (!result.valid) {
    // Map field names to their corresponding error span IDs
    const errorMap = {
      name:     'item-name-error',
      amount:   'amount-error',
      category: 'category-error'
    };

    Object.entries(result.errors).forEach(function ([field, message]) {
      const spanId = errorMap[field];
      if (!spanId) return;
      const span = document.getElementById(spanId);
      if (span) {
        span.textContent = message;
        span.classList.remove('hidden');
      }
    });

    return; // early return — do not add transaction
  }

  // ── 3. Build and store the new transaction ───────────────────────────────
  const transaction = {
    id:       crypto.randomUUID(),
    name:     formData.name.trim(),
    amount:   parseFloat(formData.amount),
    category: formData.category
  };

  state.transactions.push(transaction);

  // ── 4. Persist and re-render ─────────────────────────────────────────────
  persist();
  renderList();
  renderBalance();
  renderChart();

  // ── 5. Reset form fields ─────────────────────────────────────────────────
  const nameField     = document.getElementById('item-name');
  const amountField   = document.getElementById('amount');
  const categoryField = document.getElementById('category');

  if (nameField)     nameField.value     = '';
  if (amountField)   amountField.value   = '';
  if (categoryField) categoryField.value = 'Food';
}

// ---------------------------------------------------------------------------
// Render: Categories (Requirements 9.5, 9.7, 9.8, 9.9, 9.10)
// ---------------------------------------------------------------------------

/**
 * Rebuilds the category <select> in the transaction form and the custom
 * category list in the management panel.
 *
 * 1. Populates #category <select> with built-in CATEGORIES first, then any
 *    custom entries from state.categories (Requirement 9.5, 9.7).
 * 2. Renders #custom-category-list: one <li> per custom category with a
 *    colour swatch, name label, and a Delete button that is disabled when the
 *    category is referenced by at least one transaction (Requirements 9.8,
 *    9.9, 9.10).
 * 3. Calls renderChart() so the chart stays in sync with updated categories.
 */
function renderCategories() {
  // 1. Rebuild the category <select> in the transaction form
  const select = document.getElementById('category');
  if (select) {
    select.innerHTML = '';
    // Built-in categories first
    Object.entries(CATEGORIES).forEach(([key, meta]) => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = meta.label;
      select.appendChild(opt);
    });
    // Custom categories after
    state.categories.forEach(cat => {
      const opt = document.createElement('option');
      opt.value = cat.name;
      opt.textContent = cat.name;
      select.appendChild(opt);
    });
  }

  // 2. Rebuild the custom category list
  const list = document.getElementById('custom-category-list');
  if (list) {
    list.innerHTML = '';
    if (state.categories.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-placeholder';
      empty.textContent = 'No custom categories yet.';
      list.appendChild(empty);
      return;
    }
    state.categories.forEach(cat => {
      const inUse = state.transactions.some(tx => tx.category === cat.name);
      const li = document.createElement('li');

      const swatch = document.createElement('span');
      swatch.className = 'category-swatch';
      swatch.style.background = cat.color;

      const label = document.createElement('span');
      label.textContent = cat.name;

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn-delete-category';
      deleteBtn.dataset.id = cat.id;
      deleteBtn.textContent = 'Delete';
      deleteBtn.disabled = inUse;
      deleteBtn.title = inUse ? 'Cannot delete: category is in use' : 'Delete category';

      li.appendChild(swatch);
      li.appendChild(label);
      li.appendChild(deleteBtn);
      list.appendChild(li);
    });
  }

  // 3. Sync chart with updated categories
  renderChart();
}

// ---------------------------------------------------------------------------
// Add Category (Requirements 9.2, 9.3, 9.4, 9.6)
// ---------------------------------------------------------------------------

/**
 * Validates and adds a new custom category to state.
 *
 * @param {string} name - Raw input from the category name field
 */
function addCategory(name) {
  const trimmed = name.trim();
  const errorEl = document.getElementById('category-name-error');

  // Clear previous error
  if (errorEl) { errorEl.textContent = ''; errorEl.classList.add('hidden'); }

  // Validate: non-empty
  if (!trimmed) {
    if (errorEl) { errorEl.textContent = 'Category name cannot be empty.'; errorEl.classList.remove('hidden'); }
    return;
  }

  // Validate: case-insensitive uniqueness across built-in and custom
  const allNames = [
    ...Object.keys(CATEGORIES),
    ...state.categories.map(c => c.name)
  ].map(n => n.toLowerCase());

  if (allNames.includes(trimmed.toLowerCase())) {
    if (errorEl) { errorEl.textContent = 'A category with that name already exists.'; errorEl.classList.remove('hidden'); }
    return;
  }

  // Assign color from palette
  const color = CUSTOM_PALETTE[state.categories.length % CUSTOM_PALETTE.length];

  // Push to state
  state.categories.push({ id: crypto.randomUUID(), name: trimmed, color });

  // Persist and re-render
  persist();
  renderCategories();

  // Clear input
  const input = document.getElementById('new-category-name');
  if (input) input.value = '';
}

// ---------------------------------------------------------------------------
// Delete Category (Requirements 9.9, 9.10)
// ---------------------------------------------------------------------------

/**
 * Removes the custom category with the given `id` from state.
 * Does nothing if the category does not exist or is still referenced by any
 * transaction (the delete button should already be disabled in that case, but
 * this guard keeps state consistent regardless).
 *
 * @param {string} id - UUID of the category to remove
 */
function deleteCategory(id) {
  // Guard: cannot delete if any transaction uses this category
  const cat = state.categories.find(c => c.id === id);
  if (!cat) return;

  const inUse = state.transactions.some(tx => tx.category === cat.name);
  if (inUse) return; // button should be disabled in UI, but guard here too

  state.categories = state.categories.filter(c => c.id !== id);
  persist();
  renderCategories();
}

// ---------------------------------------------------------------------------
// Delete Transaction (Requirements 1.3, 4.2, 4.3, 5.3, 6.2)
// ---------------------------------------------------------------------------

/**
 * Removes the transaction with the given `id` from state, then persists and
 * re-renders the full UI.
 *
 * @param {string} id - UUID of the transaction to remove
 */
function deleteTransaction(id) {
  state.transactions = state.transactions.filter(function (t) {
    return t.id !== id;
  });

  persist();
  renderList();
  renderBalance();
  renderChart();
}

// ---------------------------------------------------------------------------
// Theme (Requirements 10.2, 10.3, 10.4)
// ---------------------------------------------------------------------------

/**
 * Applies `theme` ('dark' or 'light') to the document:
 *   - Sets data-theme attribute on <html>
 *   - Updates #theme-toggle button label and aria-label
 *   - Persists the choice to localStorage
 *   - Re-renders the chart so its colours adapt
 *
 * @param {'dark'|'light'} theme
 */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.textContent = theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
    btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
  try {
    localStorage.setItem(LS_KEY_THEME, theme);
  } catch (e) { /* ignore */ }
  // Re-render chart so its colors adapt if needed
  renderChart();
}

/**
 * Reads the current theme from data-theme on <html> and flips it.
 */
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

// ---------------------------------------------------------------------------
// Bootstrap — form wiring on DOMContentLoaded (Requirements 2.2, 4.2, 8.2)
// ---------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', function () {
  // ── Apply saved theme before first render (Requirement 10.2, 10.3) ───────
  const savedTheme = (() => {
    try { return localStorage.getItem(LS_KEY_THEME) || 'light'; } catch(e) { return 'light'; }
  })();
  applyTheme(savedTheme);

  // ── Hydrate from localStorage and populate the UI immediately ────────────
  // (Requirement 1.2) — must happen before attaching listeners so saved data
  // is visible as soon as the page loads.
  const saved = hydrate();
  state.transactions = saved.transactions;
  state.categories = saved.categories;
  renderList();
  renderBalance();
  renderChart();
  renderCategories();

  const form = document.getElementById('transaction-form');
  if (!form) return;

  form.addEventListener('submit', function (event) {
    event.preventDefault();

    const name     = (document.getElementById('item-name')    || {}).value || '';
    const amount   = (document.getElementById('amount')       || {}).value || '';
    const category = (document.getElementById('category')     || {}).value || '';

    addTransaction({ name, amount, category });
  });

  // ── Delete button — event delegation on the transaction list ─────────────
  const list = document.getElementById('transaction-list');
  if (list) {
    list.addEventListener('click', function (event) {
      if (event.target.classList.contains('btn-delete')) {
        const id = event.target.dataset.id;
        if (id) {
          deleteTransaction(id);
        }
      }
    });
  }

  // ── Add category button (Requirement 9.2, 9.3, 9.4, 9.6) ─────────────────
  const addCatBtn = document.getElementById('add-category-btn');
  if (addCatBtn) {
    addCatBtn.addEventListener('click', () => {
      const input = document.getElementById('new-category-name');
      addCategory(input ? input.value : '');
    });
  }

  // ── Delete category button — event delegation on custom category list ─────
  // (Requirements 9.9, 9.10)
  const customCatList = document.getElementById('custom-category-list');
  if (customCatList) {
    customCatList.addEventListener('click', (e) => {
      if (e.target.classList.contains('btn-delete-category')) {
        deleteCategory(e.target.dataset.id);
      }
    });
  }

  // ── Theme toggle button (Requirements 10.3, 10.4) ─────────────────────────
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

  // ── Sort control (Requirements 11.4, 11.5) ────────────────────────────────
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      state.sortOrder = sortSelect.value;
      renderList();
    });
  }
});
