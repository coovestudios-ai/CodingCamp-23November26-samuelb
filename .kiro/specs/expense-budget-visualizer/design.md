# Design Document

## Overview

The Expense & Budget Visualizer is a zero-dependency, single-page web application delivered as three files: `index.html`, `css/styles.css`, and `js/app.js`. It runs entirely in the browser — no server, no build step, no login. `localStorage` holds all data between sessions. Chart.js (loaded from jsDelivr CDN) renders the category pie chart.

**Key design goals:**

- Every UI update (add, delete, balance, chart) happens synchronously in under 100 ms after the triggering user action.
- No page reload is ever required; the DOM is mutated directly.
- The layout is mobile-first: a single column on screens ≤ 480 px, a two-column bottom section on wider viewports.

---

## Architecture

The app follows a **unidirectional data flow** pattern implemented without a framework:

```
User Action
    │
    ▼
Input Validation  (validator.js logic embedded in app.js)
    │  valid
    ▼
State Mutation  (addTransaction / deleteTransaction)
    │
    ├──► persist()       ── writes to localStorage
    ├──► renderList()    ── repaints transaction list
    ├──► renderBalance() ── updates balance card
    └──► renderChart()   ── updates Chart.js instance
```

There is a single source of truth: an in-memory array `state.transactions`. Every render function reads from that array. `localStorage` is kept in sync on every mutation; on page load, state is hydrated from `localStorage` before the first render.

### File layout

```
index.html          ← markup skeleton, CDN script tag
css/
  styles.css        ← all visual rules, media queries
js/
  app.js            ← state, validation, DOM, Chart.js wiring
```

---

## Components and Interfaces

### 1. HTML Skeleton (`index.html`)

Sections (top to bottom):

| Section | Element | Role |
|---|---|---|
| Page header | `<h1>` | App title |
| Balance card | `<section id="balance-section">` | Shows total spent |
| Input form | `<form id="transaction-form">` | Add transaction |
| Bottom grid | `<div id="bottom-grid">` | Two-column container |
| Transaction list | `<section id="transaction-list">` | Scrollable entries |
| Chart panel | `<section id="chart-panel">` | Pie chart + legend |

Chart.js is loaded via CDN just before `</body>`:

```html
<script src="https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js"></script>
<script src="js/app.js"></script>
```

### 2. Input Form

Fields and their HTML attributes:

| Field | Type | `name` | Validation rules |
|---|---|---|---|
| Item Name | `text` | `item-name` | Required, non-empty after trim |
| Amount | `number` | `amount` | Required, `> 0`, numeric |
| Category | `select` | `category` | Required, one of `Food \| Transport \| Fun` |

Inline error messages appear in `<span class="field-error">` elements immediately below each field, toggled by adding/removing the `hidden` CSS class.

### 3. Transaction List

Each transaction renders as:

```html
<li class="transaction-item" data-id="<uuid>">
  <div class="tx-info">
    <span class="tx-name">Item Name</span>
    <span class="tx-amount">$12.50</span>
    <span class="tx-category food">Food</span>
  </div>
  <button class="btn-delete" aria-label="Delete transaction">Delete</button>
</li>
```

The `data-id` attribute carries the transaction's UUID so the delete handler can identify the correct entry without scanning the array by index.

### 4. Balance Display

```html
<p id="balance-amount">$0.00</p>
```

`renderBalance()` formats the sum using `toFixed(2)` and writes it into this element's `textContent`.

### 5. Pie Chart

A single `<canvas id="spending-chart">` is the chart mount point. `app.js` creates one `Chart` instance at startup and calls `chart.data.datasets[0].data = [...]` + `chart.update()` on every mutation — avoiding teardown/recreation overhead.

The legend is rendered as an HTML `<ul id="chart-legend">` beneath the canvas so it is accessible and styleable independently of Chart.js's built-in legend (which is disabled).

### 6. LocalStorage Interface

All persistence goes through two functions:

```js
// Serialises state.transactions to localStorage
function persist() { ... }

// Reads and parses from localStorage; returns [] on error/missing
function hydrate() { ... }
```

If `localStorage` throws (e.g. storage quota exceeded, private-browsing restriction), the error is caught and a dismissible warning banner is shown at the top of the page. The app continues to work in-memory for the current session.

---

## Data Models

### Transaction object

```js
{
  id:       String,  // crypto.randomUUID() — collision-free, no external lib needed
  name:     String,  // trimmed item name
  amount:   Number,  // positive float, stored as-is, displayed with toFixed(2)
  category: String   // 'Food' | 'Transport' | 'Fun'
}
```

### Application state

```js
const state = {
  transactions: []   // Transaction[]  — single source of truth
};
```

### LocalStorage schema

Key: `"expense_tracker_transactions"`  
Value: `JSON.stringify(state.transactions)`

### Category metadata (constant)

```js
const CATEGORIES = {
  Food:      { color: '#2ecc71', label: 'Food' },
  Transport: { color: '#3498db', label: 'Transport' },
  Fun:       { color: '#e67e22', label: 'Fun' }
};
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction persistence round-trip

*For any* valid transaction object, serialising the transaction list to `localStorage` and then deserialising it must produce a list that is deeply equal to the original.

**Validates: Requirements 1.1, 1.2**

---

### Property 2: Balance equals sum of amounts

*For any* list of transactions (including the empty list), the value shown in `Balance_Display` must equal the arithmetic sum of all transaction amounts, rounded to two decimal places.

**Validates: Requirements 5.2, 5.3, 5.4**

---

### Property 3: Delete removes exactly one transaction

*For any* transaction list containing at least one transaction, deleting a transaction by its `id` must produce a list whose length is exactly one less than before, and that no longer contains any entry with that `id`.

**Validates: Requirements 4.2, 1.3**

---

### Property 4: Validation rejects non-positive amounts

*For any* input where the amount field is zero, negative, or non-numeric, the validator must reject the submission and leave `state.transactions` unchanged.

**Validates: Requirements 2.4**

---

### Property 5: Validation rejects blank fields

*For any* input where any required field (name after trim, amount, category) is empty or missing, the validator must reject the submission and leave `state.transactions` unchanged.

**Validates: Requirements 2.3**

---

### Property 6: Chart data matches category totals

*For any* transaction list, the data array passed to the Chart.js instance must equal `[sumFood, sumTransport, sumFun]` where each sum is computed from `state.transactions` filtered by the corresponding category.

**Validates: Requirements 6.1, 6.2**

---

### Property 7: Successful add clears the form

*For any* valid transaction submission, after the transaction is added the form's item-name, amount, and category fields must all return to their default empty/placeholder state.

**Validates: Requirements 2.5**

---

## Error Handling

| Scenario | Detection | Response |
|---|---|---|
| `localStorage` unavailable | `try/catch` around every `localStorage` call | Show dismissible warning banner; app continues in-memory |
| `localStorage` parse error | `JSON.parse` wrapped in `try/catch` inside `hydrate()` | Return `[]`, log to console; treat as fresh state |
| Negative/zero amount | Validator checks `parseFloat(value) > 0` | Inline error on the amount field; block submit |
| Empty required field | Validator checks `value.trim() !== ''` | Inline error per field; block submit |
| Chart.js not loaded | `typeof Chart === 'undefined'` check | Hide chart panel, show "Chart unavailable" message |

---

## Testing Strategy

### Unit tests (example-based)

Tested in isolation with plain JavaScript (no test framework dependency required; `console.assert` or a lightweight runner like uvu):

- `hydrate()` returns `[]` when `localStorage` is empty
- `hydrate()` returns `[]` when stored JSON is malformed
- `persist()` writes the correct JSON string under the correct key
- Validator blocks submit with empty name, zero amount, negative amount
- Validator passes a well-formed transaction object through
- `renderBalance()` formats `0` as `$0.00` and `3.5` as `$3.50`
- Delete removes the correct entry by `id` and not others

### Property-based tests

The app uses pure data-transformation functions (`hydrate`, `persist`, balance calculation, category aggregation, validator) that are well-suited to property-based testing. The recommended library is **fast-check** (loaded as a dev dependency or via CDN in the test harness — not included in the production bundle).

Each property test runs a minimum of **100 iterations**.

| Property | Test description | fast-check arbitraries |
|---|---|---|
| P1 – Persistence round-trip | Serialise then deserialise; deep equal | `fc.array(transactionArbitrary)` |
| P2 – Balance equals sum | Sum of amounts matches `renderBalance` output | `fc.array(transactionArbitrary)` |
| P3 – Delete removes exactly one | Delete any transaction by id | `fc.array(transactionArbitrary, {minLength:1})`, `fc.integer` to pick index |
| P4 – Reject non-positive amounts | Validator always returns invalid | `fc.oneof(fc.constant(0), fc.float({max:0}), fc.string())` |
| P5 – Reject blank fields | Validator always returns invalid | `fc.record` with one or more blank fields |
| P6 – Chart data matches totals | Category sums equal chart data array | `fc.array(transactionArbitrary)` |
| P7 – Add clears form | Form fields empty after valid add | `fc.record` for valid transaction input |

Tag format for each test: `// Feature: expense-budget-visualizer, Property N: <property_text>`

### Integration / smoke tests

- App loads in Chrome, Firefox, Edge, Safari without console errors
- Chart renders after adding one transaction of each category
- Transactions survive a page reload (localStorage persisted correctly)
- Layout does not overflow at 320 px viewport width (Chrome DevTools device emulation)
- `localStorage` warning banner appears when storage is blocked (tested in Safari private mode)

---

## Requirement 9: Custom Categories

### HTML additions (`index.html`)

A new "Manage Categories" section is added between the Input Form and the Bottom Grid. It is a self-contained card so it can be hidden or repositioned without touching other sections.

```html
<section id="manage-categories">
  <h2>Manage Categories</h2>
  <div id="add-category-row">
    <input id="new-category-input" type="text" placeholder="Category name" />
    <button id="add-category-btn" type="button">Add</button>
  </div>
  <span id="category-error" class="field-error hidden"></span>
  <ul id="custom-category-list">
    <!-- Rendered by renderCategories() -->
  </ul>
</section>
```

Each custom category renders as:

```html
<li class="category-item" data-id="<uuid>">
  <span class="cat-swatch" style="background:<color>"></span>
  <span class="cat-name">My Category</span>
  <button class="btn-delete-cat" aria-label="Delete category" [disabled]>Delete</button>
</li>
```

The delete button carries the HTML `disabled` attribute when any transaction in `state.transactions` has `category === item.name`. The attribute is re-evaluated on every `renderCategories()` call.

### Data model additions

```js
// Extended state object (state.transactions stays unchanged)
const state = {
  transactions: [],   // Transaction[] — unchanged
  categories:   []    // CustomCategory[]
};

// CustomCategory shape
{
  id:    String,  // crypto.randomUUID()
  name:  String,  // trimmed, unique (case-insensitive against all names)
  color: String   // hex string from CUSTOM_PALETTE
}
```

### Color palette

```js
// 7 colors chosen to not clash with built-in Food (#2ecc71), Transport (#3498db), Fun (#e67e22)
const CUSTOM_PALETTE = [
  '#9b59b6', // purple
  '#e74c3c', // red
  '#1abc9c', // teal
  '#f39c12', // yellow
  '#d35400', // burnt orange
  '#2980b9', // steel blue
  '#8e44ad'  // dark violet
];
```

Color assignment: `CUSTOM_PALETTE[state.categories.length % CUSTOM_PALETTE.length]` evaluated at the moment of addition (before the new entry is pushed into the array).

### LocalStorage additions

A second key stores custom categories independently of transactions:

```
Key:   "expense_tracker_categories"
Value: JSON.stringify(state.categories)
```

The existing `persist()` and `hydrate()` functions are extended:

```js
function persist() {
  localStorage.setItem('expense_tracker_transactions', JSON.stringify(state.transactions));
  localStorage.setItem('expense_tracker_categories',   JSON.stringify(state.categories));
}

function hydrate() {
  state.transactions = JSON.parse(localStorage.getItem('expense_tracker_transactions') ?? '[]');
  state.categories   = JSON.parse(localStorage.getItem('expense_tracker_categories')   ?? '[]');
}
```

Both calls are wrapped in the existing `try/catch`; a parse failure on either key returns `[]` for that key only and shows the existing warning banner.

### Category select rebuild

`renderCategories()` is responsible for three things simultaneously:

1. Repopulating the `<select name="category">` in the transaction form — built-in options first, then custom.
2. Re-rendering `#custom-category-list` with correct disabled state on each delete button.
3. Calling `renderChart()` so the chart legend and slice array stay in sync.

```js
function renderCategories() {
  // 1. Rebuild <select>
  const select = document.querySelector('[name="category"]');
  select.innerHTML = '';
  for (const key of Object.keys(CATEGORIES)) {
    select.append(new Option(CATEGORIES[key].label, key));
  }
  for (const cat of state.categories) {
    select.append(new Option(cat.name, cat.name));
  }

  // 2. Rebuild custom category list
  const list = document.getElementById('custom-category-list');
  list.innerHTML = '';
  const usedNames = new Set(state.transactions.map(t => t.category));
  for (const cat of state.categories) {
    const inUse = usedNames.has(cat.name);
    list.insertAdjacentHTML('beforeend', `
      <li class="category-item" data-id="${cat.id}">
        <span class="cat-swatch" style="background:${cat.color}"></span>
        <span class="cat-name">${cat.name}</span>
        <button class="btn-delete-cat" aria-label="Delete category"
          ${inUse ? 'disabled' : ''}>Delete</button>
      </li>`);
  }

  // 3. Sync chart
  renderChart();
}
```

### Validation additions

Before calling `addCategory()`:

1. Trim the input value; if blank → show error "Category name is required."
2. Collect all names (case-lowered) from `Object.keys(CATEGORIES)` and `state.categories.map(c => c.name)`; if the new name matches any → show error "Category name already exists."

Category validation in the transaction form is extended from checking `['Food','Transport','Fun']` to checking `[...Object.keys(CATEGORIES), ...state.categories.map(c => c.name)]`.

### renderChart() additions

The data and label arrays now include custom categories:

```js
const allCategories = [
  ...Object.entries(CATEGORIES).map(([k, v]) => ({ label: v.label, color: v.color,
      total: state.transactions.filter(t => t.category === k).reduce((s,t) => s+t.amount, 0) })),
  ...state.categories.map(c => ({ label: c.name, color: c.color,
      total: state.transactions.filter(t => t.category === c.name).reduce((s,t) => s+t.amount, 0) }))
];
chart.data.labels             = allCategories.map(c => c.label);
chart.data.datasets[0].data   = allCategories.map(c => c.total);
chart.data.datasets[0].backgroundColor = allCategories.map(c => c.color);
chart.update();
```

The HTML legend (`#chart-legend`) is rebuilt using the same `allCategories` array.

---

## Requirement 10: Dark/Light Mode Toggle

### HTML additions (`index.html`)

The toggle button is placed in the page header, floated right:

```html
<header id="page-header">
  <h1>Expense & Budget Visualizer</h1>
  <button id="theme-toggle" aria-label="Toggle dark/light mode">🌙 Dark</button>
</header>
```

### CSS additions (`css/styles.css`)

Custom properties are defined in two blocks. The existing `:root` block is **extended** (not replaced) to become the light-mode defaults; a new `[data-theme="dark"]` block overrides them:

```css
/* Light mode defaults (extend existing :root) */
:root {
  --bg-page:      #f4f4f4;
  --bg-card:      #ffffff;
  --text-primary: #111111;
  --text-muted:   #555555;
  --input-bg:     #ffffff;
  --input-border: #cccccc;
  --shadow:       rgba(0, 0, 0, 0.1);
}

/* Dark mode overrides */
[data-theme="dark"] {
  --bg-page:      #1a1a2e;
  --bg-card:      #16213e;
  --text-primary: #e0e0e0;
  --text-muted:   #a0a0b0;
  --input-bg:     #0f3460;
  --input-border: #374e70;
  --shadow:       rgba(0, 0, 0, 0.4);
}
```

All existing color declarations in `styles.css` that specify background colors, text colors, border colors, and box-shadow values are migrated to reference these custom properties (e.g. `background: var(--bg-card)`). This is the only change to existing CSS rules.

The contrast ratios for both modes meet the WCAG AA 4.5:1 requirement for normal text:
- Light: `#111111` on `#ffffff` → ~21:1
- Dark: `#e0e0e0` on `#1a1a2e` → ~8.5:1

### JavaScript additions (`js/app.js`)

```js
const THEME_KEY = 'expense_tracker_theme';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : '');
  document.getElementById('theme-toggle').textContent = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
  renderChart(); // update chart colors after theme switch
}

// In DOMContentLoaded, before first render:
const savedTheme = localStorage.getItem(THEME_KEY) ?? 'light';
applyTheme(savedTheme);
document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
```

`applyTheme` sets `data-theme="dark"` on `<html>` for dark mode and sets it to an empty string (removing the override) for light mode. Chart.js chart colors (grid lines, tick labels) must also be updated when the theme changes; `renderChart()` reads the current computed style of `--text-primary` via `getComputedStyle` to set `Chart.defaults.color`.

### Theme persistence

Theme uses its own localStorage key (`"expense_tracker_theme"`) separate from transactions and categories. It is read once at `DOMContentLoaded` before the first `hydrate()` call so the page never flashes the wrong theme.

---

## Requirement 11: Sort Transactions

### HTML additions (`index.html`)

A sort control is inserted immediately above `#transaction-list`:

```html
<div id="sort-row">
  <label for="sort-select">Sort by:</label>
  <select id="sort-select">
    <option value="default">Default (insertion order)</option>
    <option value="amount-asc">Amount: low → high</option>
    <option value="amount-desc">Amount: high → low</option>
    <option value="category-asc">Category A–Z</option>
  </select>
</div>
```

### State addition

```js
const state = {
  transactions: [],
  categories:   [],
  sortOrder:    'default'   // 'default' | 'amount-asc' | 'amount-desc' | 'category-asc'
};
```

`sortOrder` is **not** persisted to `localStorage` (Requirement 11.7); it resets to `'default'` on every page load automatically because the state initialiser hard-codes the value.

### renderList() additions

`renderList()` sorts a **shallow copy** of `state.transactions` before iterating. The original array is never mutated:

```js
function getSortedTransactions() {
  const copy = [...state.transactions];
  switch (state.sortOrder) {
    case 'amount-asc':    return copy.sort((a, b) => a.amount - b.amount);
    case 'amount-desc':   return copy.sort((a, b) => b.amount - a.amount);
    case 'category-asc':  return copy.sort((a, b) => a.category.localeCompare(b.category));
    default:              return copy; // insertion order preserved
  }
}

function renderList() {
  const list = document.getElementById('transaction-list');
  const sorted = getSortedTransactions();
  list.innerHTML = '';
  if (sorted.length === 0) {
    list.innerHTML = '<p class="empty-msg">No transactions yet.</p>';
    return;
  }
  for (const tx of sorted) {
    list.insertAdjacentHTML('beforeend', `...`); // existing template
  }
}
```

### Event wiring

```js
document.getElementById('sort-select').addEventListener('change', e => {
  state.sortOrder = e.target.value;
  renderList();
});
```

`addTransaction()` and `deleteTransaction()` already call `renderList()` as the last step of their mutation cycle, so the current sort is automatically re-applied with no additional changes needed to those functions.

---

## Updated Data Models (Full Reference)

The complete application state after Requirements 9–11:

```js
const state = {
  transactions: [],   // Transaction[]      — persisted under "expense_tracker_transactions"
  categories:   [],   // CustomCategory[]   — persisted under "expense_tracker_categories"
  sortOrder:    'default'                   // not persisted; resets on each page load
};
```

| localStorage key | Content | Persisted on |
|---|---|---|
| `"expense_tracker_transactions"` | `Transaction[]` | every add / delete |
| `"expense_tracker_categories"` | `CustomCategory[]` | every add / delete category |
| `"expense_tracker_theme"` | `"dark"` or `"light"` | every theme toggle |

---

## Correctness Properties (Requirements 9–11)

*Extends the Correctness Properties section above. Properties are numbered continuing from P7.*

### Property 8: Custom category persistence round-trip

*For any* array of custom category objects, serialising `state.categories` to `localStorage` and then deserialising it must produce an array that is deeply equal to the original.

**Validates: Requirements 9.2, 9.11**

---

### Property 9: Custom category name uniqueness

*For any* existing set of category names (built-in and custom), attempting to add a category whose name matches any existing name under case-insensitive comparison must be rejected and must leave `state.categories` unchanged.

**Validates: Requirements 9.4**

---

### Property 10: Empty category name rejected

*For any* string composed entirely of whitespace (including the empty string), the add-category validator must reject it and leave `state.categories` unchanged.

**Validates: Requirements 9.3**

---

### Property 11: Custom category color uniqueness

*For any* sequence of custom categories added in order, every assigned color must be distinct from all other custom categories' colors when the palette has not yet been fully cycled; and all assigned colors must be distinct from the three built-in category colors.

**Validates: Requirements 9.6**

---

### Property 12: Category dropdown completeness

*For any* valid custom category that has been added to `state.categories`, calling `renderCategories()` must produce a `<select>` whose `options` collection contains an entry with the matching value.

**Validates: Requirements 9.5**

---

### Property 13: Delete blocked when category is in use

*For any* custom category whose name appears in at least one transaction's `category` field, invoking the delete action must leave `state.categories` unchanged.

**Validates: Requirements 9.10**

---

### Property 14: Delete succeeds when category is unused

*For any* custom category whose name does not appear in any transaction's `category` field, invoking the delete action must remove exactly that category from `state.categories` and from no other entry.

**Validates: Requirements 9.9**

---

### Property 15: Theme toggle is a round-trip

*For any* initial theme state (`"dark"` or `"light"`), activating the theme toggle twice must restore `data-theme` on `<html>` to its original value and restore `localStorage` to its original value.

**Validates: Requirements 10.2**

---

### Property 16: Theme persistence round-trip

*For any* theme value written to `localStorage` under `"expense_tracker_theme"`, loading the app must apply that theme before the first render, with no visible flash of the opposite theme.

**Validates: Requirements 10.3**

---

### Property 17: Sort does not mutate state

*For any* transaction list and any value of `state.sortOrder`, calling `renderList()` must leave `state.transactions` in the same order (same elements, same indices) as before the call.

**Validates: Requirements 11.6**

---

### Property 18: Sort result satisfies order predicate

*For any* transaction list and sort option `amount-asc`, `amount-desc`, or `category-asc`, the displayed list must satisfy the corresponding strict ordering predicate for every adjacent pair of rendered entries.

**Validates: Requirements 11.2, 11.4, 11.5**

---

### Property 19: Default sort preserves insertion order

*For any* transaction list and `state.sortOrder === 'default'`, the order of entries rendered by `renderList()` must match the original index order of `state.transactions`.

**Validates: Requirements 11.3**

---

## Updated Testing Strategy (Requirements 9–11)

### Additional unit tests

| Scenario | Assertion |
|---|---|
| `addCategory()` with blank input | Error shown; `state.categories` length unchanged |
| `addCategory()` with duplicate name (different case) | Error shown; `state.categories` length unchanged |
| `addCategory()` with valid name | Category added; `localStorage` updated; select contains new option |
| Color assignment for first 7 categories | All colors distinct and not matching any built-in color |
| `deleteCategory()` on a used category | Returns error; `state.categories` unchanged |
| `deleteCategory()` on an unused category | Category removed; `localStorage` updated |
| `hydrate()` loads both keys on refresh | `state.categories` restored correctly |
| `toggleTheme()` once from light | `data-theme="dark"` on `<html>`, `localStorage = "dark"` |
| `toggleTheme()` twice from light | `data-theme` cleared, `localStorage = "light"` |
| Load with `localStorage = "dark"` | `data-theme="dark"` applied before render |
| Load with no theme key | Light mode applied by default |
| `getSortedTransactions()` with `amount-asc` | Returned copy is in ascending order by amount |
| `getSortedTransactions()` with `category-asc` | Returned copy is in A–Z order by category string |
| `renderList()` does not mutate `state.transactions` | Array reference and element order unchanged after call |

### Additional property-based tests

Extend the existing property test table with the following entries (minimum 100 iterations each):

| Property | Test description | fast-check arbitraries |
|---|---|---|
| P8 – Custom category round-trip | Serialise + deserialise `state.categories`; deep equal | `fc.array(customCategoryArbitrary)` |
| P9 – Duplicate name rejected | Any name from existing set → rejected | `fc.array(categoryNameArbitrary, {minLength:1})`, pick existing name, vary case |
| P10 – Empty name rejected | Any whitespace-only string → rejected | `fc.stringOf(fc.constantFrom(' ', '\t', '\n'))` |
| P11 – Color uniqueness | N categories → all colors distinct | `fc.array(fc.string(), {minLength:1, maxLength:7})` for names |
| P12 – Select completeness | Added category appears in select options | `fc.array(customCategoryArbitrary)` |
| P13 – Delete blocked (in use) | Category with ≥1 transaction → delete rejected | `fc.array(transactionArbitrary, {minLength:1})`, matching category |
| P14 – Delete succeeds (unused) | Unused category → removed exactly | `fc.array(customCategoryArbitrary, {minLength:1})` |
| P15 – Theme toggle round-trip | Two toggles → original theme | `fc.constantFrom('dark', 'light')` |
| P16 – Theme persistence | Write then read → same theme | `fc.constantFrom('dark', 'light')` |
| P17 – Sort non-mutation | Any sort → `state.transactions` unchanged | `fc.array(transactionArbitrary)`, `fc.constantFrom(...)` for sort |
| P18 – Sort order predicate | Sorted pairs satisfy ordering | `fc.array(transactionArbitrary)`, `fc.constantFrom('amount-asc','amount-desc','category-asc')` |
| P19 – Default preserves insertion | Default sort = original order | `fc.array(transactionArbitrary)` |

Tag format for each test: `// Feature: expense-budget-visualizer, Property N: <property_text>`

### Additional integration / smoke tests

- Add a custom category and verify the chart gains a new slice and legend entry.
- Delete a custom category and verify the slice and legend entry disappear from the chart.
- Attempt to delete a category that has a transaction — verify the delete button is disabled.
- Toggle dark mode: verify the chart background and text colors update.
- Toggle dark mode twice: verify the page returns to light mode.
- Select `amount-asc` sort, add a new transaction, verify list remains sorted by amount.
- Reload the page: verify sort resets to insertion order and custom categories are restored.
