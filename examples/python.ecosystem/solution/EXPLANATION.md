# Top spenders: explanation

## Approach

Filter, aggregate, rank: each step is one vectorized pandas operation.

1. **Filter** the rows that count with a boolean mask: `orders["status"] == "paid"`.
2. **Aggregate** per customer with `groupby("customer")["amount"].sum()`. pandas' `sum` skips `NaN`
   by default (`skipna=True`), which is exactly "missing amounts are ignored".
3. **Drop** totals that are not positive, then **rank** with one `sort_values` on two keys: total
   descending, customer ascending. `kind="stable"` keeps the result deterministic.

Trace for the README example: paid rows are ana 30.0, bo 50.0, ana 25.5, bo NaN (cy is refunded).
Sums: ana 55.5, bo 50.0 (NaN skipped). Sorted: ana 55.5, bo 50.0.

## Under the hood

**`NaN` is a number that is not equal to anything.** A missing amount is stored as `NaN` ("not a
number"). `NaN` follows the IEEE 754 float rules: every comparison with it is false, and any
arithmetic with it gives `NaN`. It does not behave like `0` or like "nothing":

```python
>>> nan = float("nan")
>>> nan > 0, nan < 0, nan == nan
(False, False, False)
>>> 30.0 + nan
nan
```

So a plain loop with `total += amount` turns the whole total into `NaN` after one missing amount.
Then `total > 0` is false and the customer disappears (see `bugs/python-loop-nan`). numpy's `sum`
behaves the same way, and numpy's `nansum` skips the `NaN`:

```python
>>> a = np.array([30.0, 50.0, 25.5, np.nan])
>>> np.sum(a), np.nansum(a)
(nan, 105.5)
```

pandas chooses the second behavior for its `sum`: the argument `skipna=True` is the default, so
`groupby(...).sum()` ignores missing values. The solution relies on that default and does not
call `fillna`. A wrong mental model is "a missing value is 0". It is "unknown", and the
operations handle it by an explicit rule.

**A boolean mask selects rows in one step.** The expression `orders["status"] == "paid"` does not
give one `True` or `False`. It compares each row and gives one `True` or `False` for each row, as
a column of the same length. `orders.loc[mask, ...]` keeps the rows where the mask is `True`.
The loop runs inside compiled code, not in Python, which is why it is fast on 10^6 rows. The same
idea in numpy:

```python
>>> status = np.array(["paid", "paid", "refunded", "paid"])
>>> amount = np.array([30.0, 50.0, 25.5, np.nan])
>>> mask = status == "paid"
>>> mask
array([ True,  True, False,  True])
>>> amount[mask]
array([30., 50., nan])
```

The refunded row (25.5) is gone. The `NaN` is still there, so the sum step must handle it.

**A sort with one key keeps ties in the old order.** A stable sort keeps rows with equal keys in
the order they had before. For equal totals, the old order is the order in which each
customer first appeared, not the name. The tie rule needs a second key. The same effect in plain
Python, with `cy` first in the input:

```python
>>> tot = {"cy": 50.0, "bo": 50.0, "ana": 55.5}
>>> sorted(tot.items(), key=lambda kv: -kv[1])
[('ana', 55.5), ('cy', 50.0), ('bo', 50.0)]
>>> sorted(tot.items(), key=lambda kv: (-kv[1], kv[0]))
[('ana', 55.5), ('bo', 50.0), ('cy', 50.0)]
```

`sort_values(["amount", "customer"], ascending=[False, True])` does the second form: it compares
`amount` first, from high to low, and it compares `customer` only for equal amounts, from A to Z.
`nlargest(n)` has no second key, so it keeps the first-appearance order for ties.

**Floats store binary approximations, so round at the end.** A float cannot store most decimal
fractions exactly. Sums can show small errors, and `round(total, 2)` gives the 2 decimals the
contract asks for:

```python
>>> 0.1 + 0.2
0.30000000000000004
>>> round(0.1 + 0.2, 2)
0.3
```

The solution rounds only in the output list. The values of the sums stay unrounded until then.

## Complexity

O(n) for the mask and the group sums, plus O(k log k) to sort the k customers. Memory is O(n) for
the filtered view.

## Alternatives

- `totals.nlargest(n)` is shorter, but its ties follow first appearance, not the name, so it breaks
  the tie rule (see the bugs below).
- A Python loop over `itertuples()` is easy to read, but it's 50–100× slower on a million rows, and
  `+=` with a `NaN` silently turns the whole total into `NaN`.
- `pivot_table(index="customer", values="amount", aggfunc="sum")` works too, but it's more machinery
  for a single aggregate.

## Common bugs

- **Counting refunds** (`bugs/includes-refunds`): forgetting the status filter. Caught by
  `test_refunded_orders_are_not_counted`.
- **Keeping zero totals** (`bugs/keeps-zero-totals`): customers with only `0.0` or `NaN` paid orders
  stay in the ranking. Caught by `test_customers_with_nothing_paid_are_left_out`.
- **`nlargest` for the ranking** (`bugs/nlargest-tie-order`): correct totals, wrong order on ties.
  Caught by `test_ties_are_broken_alphabetically`.
- **A plain loop with `+=`** (`bugs/python-loop-nan`): one missing amount makes the total `NaN`, and
  `NaN > 0` is `False`, so the customer vanishes. Caught by `test_missing_amounts_are_ignored`.

## Idioms

- `df.loc[mask, columns]` filters rows and selects columns in one step, without chained indexing.
- `groupby(..., sort=False)` skips an unneeded sort when you sort the result anyway.
- `sort_values([a, b], ascending=[False, True], kind="stable")` for multi-key ranking.
- `pandas.testing.assert_frame_equal` and `pytest.approx` for comparing data in tests.

## Level up

1. Return a DataFrame with a `rank` column where ties share a rank (`rank(method="min")`).
2. Accept a date range and an `as_of` time zone, summing only orders inside it (`pd.Timestamp`,
   `tz_convert`).
