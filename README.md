# Bug Report — Task Manager API

Bugs discovered through automated testing (90 test cases, Jest + Supertest).

---

## Bug 1: Pagination — Off-by-one error

**File:** `src/services/taskService.js`, function `getPaginated`

### Expected behavior
When the API consumer requests `GET /tasks?page=1&limit=10`, page 1 should return items **1–10** (first 10 items). Page 2 should return items **11–20**, following the standard 1-indexed pagination that the route documentation implies.

### Actual behavior
Page 1 returns items 11–20. The offset is calculated as `page * limit`, so for `page=1, limit=10` the slice starts at index 10, skipping the first 10 tasks entirely.

### How it was discovered
Unit tests in `taskService.test.js > getPaginated > should return first page correctly` and the corresponding integration test `GET /tasks > should return paginated results` both failed when asserting that page 1 begins with "Task 1".

### Root cause
```js
const offset = page * limit;   // ❌ page=1 → offset=10
```

### Fix
```js
const offset = (page - 1) * limit;   // ✅ page=1 → offset=0
```

**Status: ✅ Fixed**

---

## Bug 2: Status filter uses substring matching

**File:** `src/services/taskService.js`, function `getByStatus`

### Expected behavior
`GET /tasks?status=todo` should return **only** tasks whose `status` is exactly `"todo"`. Similarly, a bogus value like `status=do` should return zero matches.

### Actual behavior
The filter uses `String.prototype.includes`, so `status=do` matches both `"todo"` and `"done"` (and `"in_progress"` even contains a `do`-like segment in substring tests). Any query whose string is a substring of a real status will incorrectly return tasks.

### How it was discovered
Unit test `getByStatus > should perform exact match, not substring match` passed a query of `"do"` and asserted zero matches; instead it got three tasks back.

### Root cause
```js
tasks.filter((t) => t.status.includes(status));   // ❌ substring match
```

### Fix
```js
tasks.filter((t) => t.status === status);   // ✅ exact match
```

**Status: ✅ Fixed**

---

## Bug 3: `completeTask` silently resets `priority` to `medium`

**File:** `src/services/taskService.js`, function `completeTask`

### Expected behavior
Marking a task as completed via `PATCH /tasks/:id/complete` should set `status: done` and `completedAt: <now>`. The original `priority` value (and other unrelated fields) must be preserved.

### Actual behavior
The function hardcodes `priority: 'medium'` in the update object, wiping out any `low` or `high` priority the task had. Data is lost on every call to complete.

### How it was discovered
Unit test `completeTask > should preserve original priority when completing` and integration test `PATCH /tasks/:id/complete > should preserve high priority on completed task` both expected `priority === 'high'` and received `'medium'`.

### Root cause
```js
const updated = {
  ...task,
  priority: 'medium',     // ❌ destructive override
  status: 'done',
  completedAt: new Date().toISOString(),
};
```

### Fix
Remove the `priority: 'medium'` line entirely — spreading `...task` already carries the original priority forward.

**Status: ✅ Fixed**

---

## Bug 4: `findById` returns `undefined` instead of `null`

**File:** `src/services/taskService.js`, function `findById`

### Expected behavior
All lookup functions in the service (`update`, `remove`, `completeTask`) return `null` (or `false` for remove) as a sentinel when a task does not exist. `findById` should be consistent and return `null` so callers can rely on a single null-vs-object contract.

### Actual behavior
`findById` returns the raw result of `Array.prototype.find`, which is `undefined` when no element matches. This is inconsistent with sibling functions and with the API route handlers that compare with `if (!task)` (which works for both, but downstream code might differentiate).

### How it was discovered
Unit test `findById > should return null when task does not exist` asserted `toBeNull()` and received `undefined`.

### Root cause
```js
const findById = (id) => tasks.find((t) => t.id === id);   // ❌ returns undefined
```

### Fix
```js
const findById = (id) => tasks.find((t) => t.id === id) || null;   // ✅ consistent null
```

**Status: ✅ Fixed**

---

## Bug 5 (not fixed): `dueDate` validation accepts invalid calendar dates

**File:** `src/utils/validators.js`, both `validateCreateTask` and `validateUpdateTask`

### Expected behavior
Passing a date that does not exist on the calendar, e.g. `"2021-02-30"` (February 30), should be rejected by the validator with a `dueDate` error.

### Actual behavior
`Date.parse('2021-02-30')` does **not** return `NaN` in JavaScript — it happily returns a timestamp for March 2 because the Date object wraps overflowing day-of-month values. As a result, clearly bogus ISO dates slip through validation.

### How it was discovered
Validator test used `"2021-02-30"` expecting a validation error; instead the validator returned `null` (valid).

### Why not fixed
This is a deeper validator design issue that requires a decision: should dates be validated for calendar-existence only, or strictly parsed per-ISO-8601, or rejected if `new Date(s).toISOString().slice(0,10) !== s`? Without product guidance, it's safer to flag this and ask the team rather than risk changing the parsing semantics in a way that breaks existing callers.

### Suggested fix (tentative)
```js
if (body.dueDate) {
  const d = new Date(body.dueDate);
  if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== body.dueDate.slice(0, 10)) {
    return 'dueDate must be a valid ISO date string';
  }
}
```
This round-trips the date and rejects when the normalized form does not match the input.

**Status: ⚠️ Documented, not fixed — pending product decision**
