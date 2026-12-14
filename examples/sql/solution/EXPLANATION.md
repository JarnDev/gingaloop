# Paid orders per customer: explanation

## Approach

"Every customer, even without matches" means a **LEFT JOIN** from `customers` to `orders`. The key
detail is *where* the `status` filter goes:

- In the **`ON`** clause, it decides which orders match. Customers without paid orders still get one
  row, with `NULL` order columns.
- In **`WHERE`**, it runs *after* the join and throws away those `NULL` rows, turning the LEFT JOIN
  back into an inner one.

Then aggregate per customer: `COUNT(o.id)` counts only non-`NULL` ids (0 for no match), and
`SUM` of nothing is `NULL`, hence `COALESCE(..., 0)`. Order by total, then name, so ties are
deterministic.

Trace for bo with one `pending` order: the join finds no paid order, so the row is `(bo, NULL…)`;
`COUNT(o.id)` = 0 and `SUM` = `NULL`, which becomes 0. The result is `(bo, 0, 0)`.

## Under the hood

**`ON` decides which rows match; `WHERE` filters the finished rows.** For a `LEFT JOIN`, the
database keeps every row of the left table. For each left row it looks for right rows that satisfy
`ON`. If it finds none, it still outputs the left row once, with `NULL` in every right column. Only
after that does `WHERE` remove rows. The engine can run the steps in another order. The result is
always the same as in this order. With the data from the examples (ana has two paid orders, bo has
one pending order, cy has none):

```
filter in ON:     (ana,10) (ana,11) (bo,NULL) (cy,NULL)
filter in WHERE:  (ana,10) (ana,11)
```

With the filter in `ON`, bo has no matching row, so bo gets one row with `NULL`. With the filter
in `WHERE`, that `NULL` row is checked as well and removed, and bo and cy vanish. The wrong mental
model is "ON and WHERE are two places for the same condition". For an inner `JOIN` they give the
same rows. For a `LEFT JOIN` they do not.

**`NULL` means "unknown", and a comparison with it is not false.** `NULL = 'paid'` is not true and
not false. It is `NULL`. `WHERE` keeps a row only when the condition is true, so a `NULL` result
removes the row. The same holds for `NULL <> 'paid'` and `NOT (NULL = 'paid')`. Only `IS NULL`
asks the question directly:

```sql
SELECT NULL = 'paid', NULL <> 'paid', NOT (NULL = 'paid'), NULL IS NULL;
-- NULL | NULL | NULL | 1
```

The database works this way because a missing value could be equal to anything or to nothing, so
it cannot answer yes or no. The wrong mental model is "`NULL` is like `0` or an empty string":
those are real values, and they compare as equal or different.

**Aggregates skip `NULL`, and a sum of no values is `NULL`.** `COUNT(column)` counts the rows in
which the column is not `NULL`. `COUNT(*)` counts rows. `SUM` ignores `NULL` values, and when it
has no value to add, it returns `NULL`, not 0. For bo, the join makes one row with `NULL` in the
order columns:

```sql
-- bo's group: one row, o.* is NULL
COUNT(*)                            -- 1
COUNT(o.id)                         -- 0
SUM(o.amount_cents)                 -- NULL
COALESCE(SUM(o.amount_cents), 0)    -- 0
```

`COALESCE(a, b)` returns the first argument that is not `NULL`. The database does not choose 0
for an empty sum because 0 would look like a real total. A sum over no rows at all is also `NULL`
(`SELECT COUNT(*), SUM(amount_cents) FROM orders WHERE status = 'none'` returns `0` and `NULL`).
That is why the query uses `COUNT(o.id)` and `COALESCE`.

## Complexity

One pass over both tables with a hash or index join: O(customers + orders). An index on
`orders(customer_id, status)` makes the join a cheap lookup on large tables.

## Alternatives

- A correlated subquery per customer (`(SELECT COUNT(*) FROM orders WHERE ...)`) is correct and
  readable, but it's two subqueries per row and harder for the planner.
- A CTE that pre-aggregates paid orders, then `LEFT JOIN`s it: great when you need several stats
  from `orders`.
- `SUM(CASE WHEN o.status = 'paid' THEN o.amount_cents END)` with the filter in the aggregate
  works too, and lets you compute paid and pending side by side.

## Common bugs

- **`JOIN` instead of `LEFT JOIN`** (`bugs/inner-join`): customers with no paid orders disappear.
  Caught by `test_customers_without_orders_are_listed`.
- **`COUNT(*)`** (`bugs/count-star`): counts the single `NULL` row of an orderless customer as 1.
  Caught by `test_zero_orders_counts_as_zero`.
- **Filtering in `WHERE`** (`bugs/filter-in-where`): even with the `OR o.id IS NULL` patch, a
  customer whose only orders are unpaid matches *something*, so their row is filtered out. Caught by
  `test_customers_with_only_unpaid_orders_are_listed`.

## Idioms

- Conditions on the optional side of a LEFT JOIN belong in `ON`.
- `COUNT(column)` vs `COUNT(*)`: the former skips `NULL`s.
- Always add a tie-breaker to `ORDER BY` when the first key can repeat.

## Level up

1. Add each customer's **rank** by paid total with `RANK()` (window function), ties sharing a rank.
2. Show customers whose paid total dropped compared to the previous month (CTE + `LAG`).
