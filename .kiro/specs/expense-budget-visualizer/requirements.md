# Requirements Document

## Introduction

The Expense & Budget Visualizer is a mobile-friendly, single-page web application that helps users track their daily spending without needing a backend or account setup. All data is stored in the browser's Local Storage. The app displays a live total balance, a scrollable transaction history, and a pie chart that breaks down spending by category. It is built with HTML, one CSS file, and one JavaScript file — no frameworks or build tools required.

## Glossary

- **App**: The single-page Expense & Budget Visualizer web application.
- **Transaction**: A single spending entry consisting of an item name, a numeric amount, and a category.
- **Category**: One of three fixed spending labels — Food, Transport, or Fun.
- **Transaction_List**: The scrollable UI component that displays all stored transactions.
- **Balance_Display**: The UI component at the top of the page that shows the computed total amount spent.
- **Input_Form**: The UI form through which the user enters and submits a new transaction.
- **Chart**: The pie chart UI component that visualises spending distribution across categories.
- **Local_Storage**: The browser's built-in `localStorage` API used for persistent, client-side data storage.
- **Validator**: The client-side logic responsible for checking that all required form fields are filled before submission.

---

## Requirements

### Requirement 1: Persistent Data Storage

**User Story:** As a user, I want my transactions to be saved automatically, so that my spending history is still there when I reopen the app.

#### Acceptance Criteria

1. WHEN a transaction is successfully submitted, THE App SHALL write the updated transaction list to Local_Storage.
2. WHEN the App is loaded or refreshed, THE App SHALL read and restore all previously saved transactions from Local_Storage.
3. WHEN a transaction is deleted, THE App SHALL remove that transaction from Local_Storage and update the stored list.
4. IF Local_Storage is unavailable or throws an error, THEN THE App SHALL display a warning message indicating that data will not be saved.

---

### Requirement 2: Transaction Input Form

**User Story:** As a user, I want to enter spending details through a simple form, so that I can record a new transaction quickly.

#### Acceptance Criteria

1. THE Input_Form SHALL contain a text field for item name, a numeric field for amount, and a dropdown selector for category (Food, Transport, Fun).
2. WHEN the user submits the Input_Form with all fields filled and a positive numeric amount, THE App SHALL add the transaction to the transaction list and clear the form fields.
3. WHEN the user submits the Input_Form with one or more empty fields, THE Validator SHALL prevent submission and display an inline error message identifying the missing field(s).
4. WHEN the user enters a non-positive or non-numeric value in the amount field, THE Validator SHALL prevent submission and display an inline error message stating that amount must be a positive number.
5. WHEN a transaction is successfully added, THE Input_Form SHALL reset all fields to their default empty or placeholder state.

---

### Requirement 3: Transaction List Display

**User Story:** As a user, I want to see all my transactions in a scrollable list, so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display every stored transaction with its item name, amount, and category visible.
2. WHEN the transaction list exceeds the visible viewport height, THE Transaction_List SHALL be independently scrollable without affecting the rest of the page layout.
3. WHEN a new transaction is added, THE Transaction_List SHALL update immediately to include the new entry without requiring a page reload.
4. WHEN the transaction list is empty, THE Transaction_List SHALL display a placeholder message indicating that no transactions have been recorded yet.

---

### Requirement 4: Delete Transactions

**User Story:** As a user, I want to delete individual transactions, so that I can correct mistakes in my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL render a delete control (button or icon) alongside each transaction entry.
2. WHEN the user activates the delete control for a transaction, THE App SHALL remove that transaction from the list, update the Balance_Display, update the Chart, and persist the change to Local_Storage.
3. WHEN a transaction is deleted, THE Transaction_List SHALL update immediately without requiring a page reload.

---

### Requirement 5: Total Balance Display

**User Story:** As a user, I want to see my total amount spent at a glance, so that I can understand my overall spending at any time.

#### Acceptance Criteria

1. THE Balance_Display SHALL be positioned at the top of the page and remain visible without scrolling.
2. THE Balance_Display SHALL show the sum of all transaction amounts, formatted as a currency value with two decimal places.
3. WHEN a transaction is added or deleted, THE Balance_Display SHALL update immediately to reflect the new total.
4. WHEN no transactions exist, THE Balance_Display SHALL display a total of 0.00.

---

### Requirement 6: Category Pie Chart

**User Story:** As a user, I want a visual breakdown of my spending by category, so that I can see where most of my money is going.

#### Acceptance Criteria

1. THE Chart SHALL display a pie chart showing the proportional spending for each category (Food, Transport, Fun) relative to the total.
2. WHEN a transaction is added or deleted, THE Chart SHALL update immediately to reflect the new category distribution.
3. WHEN only one category has transactions, THE Chart SHALL render that category as a full circle.
4. WHEN no transactions exist, THE Chart SHALL display an empty or neutral state (e.g., a greyed-out placeholder) instead of an empty chart canvas.
5. THE Chart SHALL assign a distinct, visually distinguishable colour to each category and include a legend mapping colours to category names.

---

### Requirement 7: Responsive and Mobile-Friendly Layout

**User Story:** As a user on a phone, I want the app to be easy to use on a small screen, so that I can record and view transactions comfortably without needing a desktop.

#### Acceptance Criteria

1. THE App SHALL use a single-column layout on screens 480 px wide or narrower.
2. THE App SHALL use CSS media queries to adapt spacing, font sizes, and component widths to the available viewport width.
3. THE Input_Form fields and submit button SHALL be large enough to activate comfortably on a touch screen (minimum tap target height of 44 px per field or button).
4. THE App SHALL render without horizontal scrolling on screens as narrow as 320 px.

---

### Requirement 8: Performance and Load Time

**User Story:** As a user, I want the app to load and respond quickly, so that I am not waiting when I open it or add a transaction.

#### Acceptance Criteria

1. THE App SHALL load and become interactive within 3 seconds on a standard mobile connection (simulated 4G, approximately 20 Mbps).
2. WHEN the user submits the Input_Form or deletes a transaction, THE App SHALL reflect the change in the UI within 100 ms.
3. THE App SHALL load Chart.js (or an equivalent charting library) from a CDN so that no build step or local dependency installation is required.

---

### Requirement 9: Custom Categories

**User Story:** As a user, I want to create my own spending categories, so that I can track expenses that do not fit the default Food, Transport, or Fun labels.

#### Acceptance Criteria

1. THE Input_Form SHALL include a text input and a button that allow the user to type a name and add a new custom category.
2. WHEN the user submits a new custom category name that is non-empty and unique (case-insensitive), THE App SHALL add the category and persist it to Local_Storage alongside the transaction list.
3. WHEN the user submits a custom category name that is empty, THE Validator SHALL prevent the addition and display an inline error message stating that a category name is required.
4. WHEN the user submits a custom category name that duplicates an existing category name (case-insensitive, including built-in names), THE Validator SHALL prevent the addition and display an inline error message stating that the category name already exists.
5. WHEN a custom category is successfully added, THE Input_Form category dropdown SHALL include the new category alongside the built-in Food, Transport, and Fun options.
6. THE App SHALL auto-assign each custom category a distinct colour that does not duplicate any colour already assigned to an existing category.
7. WHEN a custom category is present, THE Chart SHALL include that category's slice and a corresponding legend entry using its assigned colour.
8. THE App SHALL provide a delete control for each custom category.
9. WHEN the user activates the delete control for a custom category that has no transactions associated with it, THE App SHALL remove the category from the dropdown, the legend, the Chart, and Local_Storage.
10. WHEN the user activates the delete control for a custom category that has one or more associated transactions, THE App SHALL prevent deletion and display an inline error message stating that the category cannot be deleted while transactions use it.
11. WHEN the App is loaded or refreshed, THE App SHALL restore all previously saved custom categories from Local_Storage.

---

### Requirement 10: Dark/Light Mode Toggle

**User Story:** As a user, I want to switch between a dark theme and a light theme, so that I can use the app comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE App SHALL display a toggle control (button or switch) that is visible at all times without scrolling.
2. WHEN the user activates the toggle control, THE App SHALL switch the entire page between light mode and dark mode immediately.
3. WHEN the user's theme preference is saved and the App is loaded or refreshed, THE App SHALL restore the previously saved theme from Local_Storage.
4. WHEN the App is loaded for the first time with no saved theme preference in Local_Storage, THE App SHALL default to light mode.
5. THE App SHALL maintain a minimum contrast ratio of 4.5:1 between text and background colours in both light mode and dark mode.
6. THE App SHALL apply consistent visual hierarchy — including typography scale, spacing, and component prominence — in both light mode and dark mode.

---

### Requirement 11: Sort Transactions

**User Story:** As a user, I want to sort my transaction list, so that I can find and compare entries more easily.

#### Acceptance Criteria

1. THE Transaction_List SHALL display a sort control above the list of transactions.
2. THE App SHALL offer the following sort options via the sort control: Amount ascending, Amount descending, and Category A–Z.
3. WHEN no sort option has been selected, THE Transaction_List SHALL display transactions in insertion order (most recently added last).
4. WHEN the user selects a sort option, THE Transaction_List SHALL reorder the displayed transactions according to that option immediately.
5. WHILE a sort option is selected and the user adds or deletes a transaction, THE Transaction_List SHALL re-apply the current sort order to the updated list.
6. THE App SHALL apply sorting to the display only and SHALL NOT alter the order in which transactions are stored in Local_Storage.
7. WHEN the App is loaded or refreshed, THE Transaction_List SHALL revert to the default insertion order (sort selection is not persisted across page loads).
