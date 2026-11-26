# Implementation Plan: Expense & Budget Visualizer

## Overview

Three-file, zero-dependency single-page app (`index.html`, `css/styles.css`, `js/app.js`). Chart.js is loaded from jsDelivr CDN. All logic lives in `app.js` and follows a unidirectional data flow: user action → validation → state mutation → four synchronous render functions. `localStorage` is the only persistence layer.

## Tasks

- [x] 1. Create project file structure and HTML skeleton
  - Create `index.html` with the semantic section layout: page `<h1>`, `<section id="balance-section">`, `<form id="transaction-form">`, `<div id="bottom-grid">`, `<section id="transaction-list">`, `<section id="chart-panel">`
  - Add `<canvas id="spending-chart">` and `<ul id="chart-legend">` inside the chart panel
  - Add inline `<span class="field-error hidden">` placeholders below each form field for validation messages
  - Load Chart.js from jsDelivr CDN (`chart.umd.min.js@4`) and `js/app.js` just before `</body>`
  - Create empty `css/styles.css` and `js/app.js` files
  - _Requirements: 2.1, 8.3_

- [x] 2. Implement state, constants, and LocalStorage layer
  - [x] 2.1 Define `state`, `CATEGORIES` constant, and persistence helpers
    - Declare `const state = { transactions: [] }` as the single source of truth
    - Define `CATEGORIES` with colour codes (`#2ecc71` Food, `#3498db` Transport, `#e67e22` Fun)
    - Implement `persist()`: serialises `state.transactions` to `localStorage` key `"expense_tracker_transactions"` inside a `try/catch`; on error shows a dismissible warning banner
    - Implement `hydrate()`: reads and `JSON.parse`s from the same key; returns `[]` on missing key, quota error, or malformed JSON; logs to console on parse error
    - _Requirements: 1.1, 1.2, 1.4_

  - [ ]* 2.2 Write property test for persistence round-trip (Property 1)
    - **Property 1: Transaction persistence round-trip**
    - Use `fc.array(transactionArbitrary)` to generate random transaction lists
    - Call `persist()` then `hydrate()`; assert deep equality with the original list
    - Tag: `// Feature: expense-budget-visualizer, Property 1: Transaction persistence round-trip`
    - **Validates: Requirements 1.1, 1.2**

- [x] 3. Implement form validation
  - [x] 3.1 Write the `validate(formData)` function
    - Accept a `FormData` / plain object; check item-name non-empty after trim, amount parses to `> 0`, category is one of `Food | Transport | Fun`
    - Return `{ valid: boolean, errors: { field: string } }` without touching the DOM
    - _Requirements: 2.3, 2.4_

  - [ ]* 3.2 Write property test for validation — non-positive amounts (Property 4)
    - **Property 4: Validation rejects non-positive amounts**
    - Use `fc.oneof(fc.constant(0), fc.float({max: 0}), fc.string())` for the amount
    - Assert `validate(...)` always returns `valid: false` and leaves `state.transactions` unchanged
    - Tag: `// Feature: expense-budget-visualizer, Property 4: Validation rejects non-positive amounts`
    - **Validates: Requirements 2.4**

  - [ ]* 3.3 Write property test for validation — blank fields (Property 5)
    - **Property 5: Validation rejects blank fields**
    - Use `fc.record` to generate inputs with one or more fields blank or missing
    - Assert `validate(...)` always returns `valid: false`
    - Tag: `// Feature: expense-budget-visualizer, Property 5: Validation rejects blank fields`
    - **Validates: Requirements 2.3**

- [x] 4. Implement render functions
  - [x] 4.1 Implement `renderBalance()`
    - Sum all `state.transactions` amounts; write `$${total.toFixed(2)}` to `#balance-amount`
    - Show `$0.00` when the array is empty
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [ ]* 4.2 Write property test for balance calculation (Property 2)
    - **Property 2: Balance equals sum of amounts**
    - Use `fc.array(transactionArbitrary)` to set `state.transactions`
    - Call `renderBalance()`; assert the DOM text equals `parseFloat(sum).toFixed(2)`
    - Tag: `// Feature: expense-budget-visualizer, Property 2: Balance equals sum of amounts`
    - **Validates: Requirements 5.2, 5.3, 5.4**

  - [x] 4.3 Implement `renderList()`
    - Clear and repopulate `<section id="transaction-list">` with `<li class="transaction-item" data-id="...">` elements matching the design's HTML structure
    - Each item shows item name, `$amount.toFixed(2)`, category badge, and a `<button class="btn-delete">` with the transaction's UUID in `data-id`
    - Show a placeholder message when `state.transactions` is empty
    - _Requirements: 3.1, 3.3, 3.4, 4.1_

  - [x] 4.4 Implement `renderChart()`
    - On first call create one `Chart` instance on `#spending-chart` (type `'doughnut'` or `'pie'`); on subsequent calls update `chart.data.datasets[0].data` and call `chart.update()` — no teardown
    - Compute `[sumFood, sumTransport, sumFun]` from `state.transactions` and pass to the dataset
    - Render the full circle when only one category has transactions; show a greyed-out neutral placeholder when all totals are zero
    - Populate `#chart-legend` as an accessible `<ul>` with one `<li>` per category showing its colour swatch and label; disable Chart.js's built-in legend
    - Guard against `Chart` not being defined (`typeof Chart === 'undefined'`): hide chart panel and show "Chart unavailable"
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [ ]* 4.5 Write property test for chart data aggregation (Property 6)
    - **Property 6: Chart data matches category totals**
    - Use `fc.array(transactionArbitrary)` to set `state.transactions`
    - After `renderChart()`, assert the chart dataset equals `[sumFood, sumTransport, sumFun]` calculated directly from `state.transactions`
    - Tag: `// Feature: expense-budget-visualizer, Property 6: Chart data matches category totals`
    - **Validates: Requirements 6.1, 6.2**

- [x] 5. Checkpoint — verify render functions in isolation
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement add and delete transaction logic
  - [x] 6.1 Implement `addTransaction(formData)`
    - Run `validate(formData)`; display inline errors and return early if invalid
    - On valid input: generate UUID via `crypto.randomUUID()`, push new transaction to `state.transactions`, call `persist()`, `renderList()`, `renderBalance()`, `renderChart()`, then reset all form fields
    - Wire to `#transaction-form`'s `submit` event (prevent default)
    - _Requirements: 1.1, 2.2, 2.3, 2.4, 2.5, 3.3, 5.3, 6.2, 8.2_

  - [ ]* 6.2 Write property test for successful add clears form (Property 7)
    - **Property 7: Successful add clears the form**
    - Use `fc.record` to generate valid transaction inputs
    - After `addTransaction(input)`, assert item-name, amount, and category fields are empty / default
    - Tag: `// Feature: expense-budget-visualizer, Property 7: Successful add clears the form`
    - **Validates: Requirements 2.5**

  - [x] 6.3 Implement `deleteTransaction(id)`
    - Filter `state.transactions` to remove the entry matching `id`; call `persist()`, `renderList()`, `renderBalance()`, `renderChart()`
    - Wire to click events on `.btn-delete` buttons via event delegation on the list container
    - _Requirements: 1.3, 4.2, 4.3, 5.3, 6.2_

  - [ ]* 6.4 Write property test for delete removes exactly one transaction (Property 3)
    - **Property 3: Delete removes exactly one transaction**
    - Use `fc.array(transactionArbitrary, {minLength: 1})` and `fc.integer` to pick a random index
    - Call `deleteTransaction(picked.id)`; assert length is `original.length - 1` and no entry with that id remains
    - Tag: `// Feature: expense-budget-visualizer, Property 3: Delete removes exactly one transaction`
    - **Validates: Requirements 4.2, 1.3**

- [x] 7. Bootstrap on page load
  - Call `hydrate()` to populate `state.transactions` from `localStorage` before first render
  - Call `renderList()`, `renderBalance()`, and `renderChart()` on `DOMContentLoaded`
  - _Requirements: 1.2_

- [x] 8. Write CSS — base styles and mobile-first layout
  - Define CSS custom properties for the colour palette: `#2196F3` (balance card, primary button), `#f44336` (delete button), category colours, neutral background
  - Single-column layout as the default; apply `min-height: 44px` to all form fields and buttons for touch targets
  - Style `#transaction-list` with `overflow-y: auto` and a fixed `max-height` so it scrolls independently
  - Style `#balance-section` to stay at the top (sticky or static top position)
  - Add `@media (min-width: 481px)` rule that switches `#bottom-grid` to a two-column CSS grid
  - Ensure no horizontal overflow at 320 px viewport width
  - _Requirements: 7.1, 7.2, 7.3, 7.4_

- [x] 9. Final checkpoint — full integration and cross-browser smoke check
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Implement Custom Categories
  - [x] 10.1 Add `#manage-categories` section to `index.html`
    - Insert a `<section id="manage-categories">` between the Input Form and the Bottom Grid
    - Include `<input id="new-category-input">`, `<button id="add-category-btn">`, `<span id="category-error" class="field-error hidden">`, and `<ul id="custom-category-list">`
    - Each custom category item in the list renders a colour swatch, the category name, and a `<button class="btn-delete-cat">` that carries the category's UUID in `data-id`
    - _Requirements: 9.1, 9.8_

  - [x] 10.2 Extend state, constants, and persistence layer for categories
    - Add `categories: []` to the `state` object
    - Define `CUSTOM_PALETTE` constant with 7 hex colours that do not clash with built-in Food, Transport, or Fun colours
    - Add `localStorage` key `"expense_tracker_categories"` and extend `persist()` to serialise `state.categories` alongside transactions; extend `hydrate()` to restore `state.categories` from the same key (parse failure returns `[]` for that key only)
    - _Requirements: 9.2, 9.6, 9.11_

  - [x] 10.3 Implement `addCategory(name)`
    - Trim input; if blank show error "Category name is required." and return
    - Collect all names (case-lowered) from built-in `CATEGORIES` and `state.categories`; if the new name matches any, show error "Category name already exists." and return
    - Assign colour via `CUSTOM_PALETTE[state.categories.length % CUSTOM_PALETTE.length]` before pushing
    - Push new `{ id: crypto.randomUUID(), name, color }` to `state.categories`, call `persist()` then `renderCategories()`
    - Wire `click` event on `#add-category-btn`
    - _Requirements: 9.2, 9.3, 9.4, 9.6_

  - [x] 10.4 Implement `deleteCategory(id)`
    - If any `state.transactions` entry has `category` equal to the target category name, show inline error "Category cannot be deleted while transactions use it." and return without mutation
    - Otherwise filter `state.categories` to remove the matching entry, call `persist()` then `renderCategories()`
    - Wire `click` on `.btn-delete-cat` buttons via event delegation on `#custom-category-list`
    - _Requirements: 9.9, 9.10_

  - [x] 10.5 Implement `renderCategories()`
    - Rebuild `<select name="category">` in the transaction form: built-in options (`Food`, `Transport`, `Fun`) first, then one `<option>` per custom category in `state.categories`
    - Rebuild `#custom-category-list`: for each custom category emit a `<li>` with colour swatch, name, and a Delete button; set `disabled` on the button when `state.transactions` has any entry whose `category` matches that name
    - Call `renderChart()` at the end so legend and slice data stay in sync
    - _Requirements: 9.5, 9.7, 9.8, 9.9, 9.10_

  - [ ]* 10.6 Write property test for custom category persistence round-trip (Property 8)
    - **Property 8: Custom category persistence round-trip**
    - Use `fc.array(customCategoryArbitrary)` to populate `state.categories`; call `persist()` then `hydrate()`; assert deep equality with the original array
    - Tag: `// Feature: expense-budget-visualizer, Property 8: Custom category persistence round-trip`
    - **Validates: Requirements 9.2, 9.11**

  - [ ]* 10.7 Write property tests for custom category validation (Properties 9 and 10)
    - **Property 9: Custom category name uniqueness**
    - Use `fc.array(categoryNameArbitrary, {minLength:1})` for existing names; pick one and vary its case; assert `addCategory` rejects it and `state.categories` is unchanged
    - Tag: `// Feature: expense-budget-visualizer, Property 9: Custom category name uniqueness`
    - **Property 10: Empty category name rejected**
    - Use `fc.stringOf(fc.constantFrom(' ', '\t', '\n'))` for the name; assert `addCategory` rejects it and `state.categories` is unchanged
    - Tag: `// Feature: expense-budget-visualizer, Property 10: Empty category name rejected`
    - **Validates: Requirements 9.3, 9.4**

  - [ ]* 10.8 Write property tests for category delete guard (Properties 13 and 14)
    - **Property 13: Delete blocked when category is in use**
    - Use `fc.array(transactionArbitrary, {minLength:1})` and a matching category name; assert `deleteCategory` leaves `state.categories` unchanged
    - Tag: `// Feature: expense-budget-visualizer, Property 13: Delete blocked when category is in use`
    - **Property 14: Delete succeeds when category is unused**
    - Use `fc.array(customCategoryArbitrary, {minLength:1})`; ensure no transaction uses the target; assert `deleteCategory` removes exactly that entry
    - Tag: `// Feature: expense-budget-visualizer, Property 14: Delete succeeds when category is unused`
    - **Validates: Requirements 9.9, 9.10**

  - [x] 10.9 Update `renderChart()` to include custom categories
    - Build an `allCategories` array by concatenating built-in entries with `state.categories` mapped to `{ label, color, total }`
    - Pass `allCategories` labels, totals, and colours to the Chart.js dataset; rebuild `#chart-legend` from the same array
    - _Requirements: 9.7_

  - [x] 10.10 Update `validate()` to accept custom category names
    - Replace the hard-coded `['Food','Transport','Fun']` check with `[...Object.keys(CATEGORIES), ...state.categories.map(c => c.name)]`
    - _Requirements: 9.5_

- [x] 11. Implement Dark/Light Mode Toggle
  - [x] 11.1 Add theme toggle button to `index.html`
    - Wrap the existing `<h1>` in a `<header id="page-header">` element
    - Add `<button id="theme-toggle" aria-label="Toggle dark/light mode">🌙 Dark</button>` inside the header, positioned top-right via CSS (e.g. `display: flex; justify-content: space-between; align-items: center`)
    - _Requirements: 10.1_

  - [x] 11.2 Add dark-mode CSS to `css/styles.css`
    - Extend the existing `:root` block with light-mode custom properties: `--bg-page`, `--bg-card`, `--text-primary`, `--text-muted`, `--input-bg`, `--input-border`, `--shadow`
    - Add a `[data-theme="dark"]` block that overrides all seven properties with dark-mode values (e.g. `--bg-page: #1a1a2e`)
    - Migrate all existing hardcoded background, text, border, and box-shadow colour values in `styles.css` to reference the corresponding custom properties
    - Ensure contrast ratio ≥ 4.5:1 for normal text in both modes
    - _Requirements: 10.5, 10.6_

  - [x] 11.3 Implement `applyTheme(theme)` and `toggleTheme()` in `app.js`
    - `applyTheme(theme)`: sets `data-theme` on `document.documentElement` (`"dark"` or `""`), updates `#theme-toggle` label/icon (`☀️ Light` / `🌙 Dark`)
    - `toggleTheme()`: reads current theme from `document.documentElement`, flips it, writes the new value to `localStorage` key `"expense_tracker_theme"`, calls `applyTheme()` then `renderChart()` (so Chart.js colour defaults update)
    - In `DOMContentLoaded`, read `localStorage.getItem('expense_tracker_theme') ?? 'light'` and call `applyTheme()` before the first render; wire `click` on `#theme-toggle` to `toggleTheme()`
    - _Requirements: 10.2, 10.3, 10.4_

  - [ ]* 11.4 Write property tests for theme toggle round-trip (Properties 15 and 16)
    - **Property 15: Theme toggle is a round-trip**
    - Use `fc.constantFrom('dark', 'light')` for the initial theme; call `toggleTheme()` twice; assert `data-theme` and `localStorage` match the original value
    - Tag: `// Feature: expense-budget-visualizer, Property 15: Theme toggle is a round-trip`
    - **Property 16: Theme persistence round-trip**
    - Write a theme value to `localStorage` then call `applyTheme(localStorage.getItem(THEME_KEY))`; assert `data-theme` matches
    - Tag: `// Feature: expense-budget-visualizer, Property 16: Theme persistence round-trip`
    - **Validates: Requirements 10.2, 10.3**

- [x] 12. Implement Sort Transactions
  - [x] 12.1 Add sort control to `index.html`
    - Insert `<div id="sort-row">` with a `<label for="sort-select">` and `<select id="sort-select">` immediately above `<section id="transaction-list">`
    - Add four `<option>` elements: `value="default"` (Default), `value="amount-asc"` (Amount: low → high), `value="amount-desc"` (Amount: high → low), `value="category-asc"` (Category A–Z)
    - _Requirements: 11.1, 11.2_

  - [x] 12.2 Add `state.sortOrder`, implement `getSortedTransactions()`, and update `renderList()`
    - Add `sortOrder: 'default'` to the `state` object (not persisted; resets on each page load automatically)
    - Implement `getSortedTransactions()`: returns a shallow copy of `state.transactions` sorted according to `state.sortOrder`; never mutates the original array
    - Update `renderList()` to call `getSortedTransactions()` instead of iterating `state.transactions` directly
    - _Requirements: 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

  - [ ]* 12.3 Write property tests for sort behaviour (Properties 17, 18, and 19)
    - **Property 17: Sort does not mutate state**
    - Use `fc.array(transactionArbitrary)` and `fc.constantFrom('default','amount-asc','amount-desc','category-asc')`; call `renderList()`; assert `state.transactions` has the same order and elements as before
    - Tag: `// Feature: expense-budget-visualizer, Property 17: Sort does not mutate state`
    - **Property 18: Sort result satisfies order predicate**
    - For each of `amount-asc`, `amount-desc`, `category-asc`: assert every adjacent pair in the rendered list satisfies the corresponding ordering predicate
    - Tag: `// Feature: expense-budget-visualizer, Property 18: Sort result satisfies order predicate`
    - **Property 19: Default sort preserves insertion order**
    - With `state.sortOrder === 'default'`, assert the rendered order matches the original index order of `state.transactions`
    - Tag: `// Feature: expense-budget-visualizer, Property 19: Default sort preserves insertion order`
    - **Validates: Requirements 11.3, 11.4, 11.5, 11.6**

  - [x] 12.4 Wire sort control event
    - Add a `change` listener on `#sort-select` that sets `state.sortOrder = e.target.value` and calls `renderList()`
    - _Requirements: 11.4, 11.5_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Property-based tests use **fast-check** (dev dependency or CDN in test harness only — not in production bundle); run a minimum of 100 iterations each
- All property tests are tagged with `// Feature: expense-budget-visualizer, Property N: <text>` for traceability
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "3.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "4.1"] },
    { "id": 4, "tasks": ["4.2", "4.3", "4.4"] },
    { "id": 5, "tasks": ["4.5"] },
    { "id": 6, "tasks": ["5"] },
    { "id": 7, "tasks": ["6.1"] },
    { "id": 8, "tasks": ["6.2", "6.3"] },
    { "id": 9, "tasks": ["6.4", "7"] },
    { "id": 10, "tasks": ["8"] },
    { "id": 11, "tasks": ["9"] },
    { "id": 12, "tasks": ["10.1", "11.1", "12.1"] },
    { "id": 13, "tasks": ["10.2", "11.2", "12.2"] },
    { "id": 14, "tasks": ["10.3", "10.4"] },
    { "id": 15, "tasks": ["10.5", "10.9", "10.10", "11.3", "12.4"] },
    { "id": 16, "tasks": ["10.6", "10.7", "10.8", "11.4", "12.3"] }
  ]
}
```
