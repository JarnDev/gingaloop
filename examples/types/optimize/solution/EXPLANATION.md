# Count pairs within a time budget: explanation

## Approach

The partner of `x` is fully determined: `target - x`. Walk the list once, keeping a `Counter` of
the values seen so far. Each new `x` forms one pair with **every earlier occurrence** of its partner,
so add `seen[target - x]`, *then* record `x`. Recording after the lookup is what keeps `i < j`: an
element never pairs with itself.

Trace for `[3, 3, 3]`, target 6:
- x=3, seen={}: +0, seen={3:1}
- x=3: +1, seen={3:2}
- x=3: +2, seen={3:3}

Total 3: the pairs (0,1), (0,2), (1,2).

## Under the hood

**A dictionary finds a key in one step, not by scanning.** A `dict` turns each key into a number,
called its hash. It uses that number to choose a slot in a table, and it looks in that slot first.
It does not compare the key with each stored key. So, on average, a lookup takes the same time for
10 keys and for 200 000 keys. A `Counter` is a kind of `dict`, so it works the same way. A list has
no such table. The test `x in nums` compares `x` with the items one by one, from the start:

```
Counter after reading [3, 3, 3]:    list [3, 3, 3]:
  key 3 ──► slot ──► 3                 3? no, 3? no, 3? yes
  (one step)                           (up to n steps)
```

Python works this way because a table trades some memory for speed: the cost of a lookup does not
grow with the number of keys. The wrong mental model is "a lookup searches the collection". For a
list that is true. For a `dict` it is not. This is why the solution does O(1) work for each number
and O(n) work in total.

**A `Counter` returns 0 for a key it does not have.** A plain `dict` raises `KeyError` for a
missing key. `Counter` is a `dict` that returns 0 instead, and it does not add the key:

```python
>>> c = Counter(); print(c[5], dict(c))
0 {}
>>> d = {}; d[5]
KeyError: 5
```

This is why `seen[target - x]` needs no `if` first. A number with no partner just adds 0. Because
the lookup does not add the key, it also does not change `seen`.

**The order of the two lines sets which pairs exist.** The loop first reads `seen[target - x]`
and then does `seen[x] += 1`. At the moment of the read, `seen` holds only the numbers at earlier
indexes. So each pair is counted once, when its later element arrives, and an element never meets
itself. If you swap the two lines, `x` is already in `seen` when you read it:

```
nums = [3], target = 6        look up first: seen = {}        → adds 0, total 0
                              record first:  seen = {3: 1}    → adds 1, total 1  (wrong)
```

The wrong version counts the pair (0, 0). The tests catch it because `[3]` with target 6 must give
0.

**A loop inside a call is still a loop.** `nums[:i].count(target - x)` looks like one step, but it
does two jobs. The slice `nums[:i]` copies the `i` earlier items into a new list. Then `count`
compares each of them with the partner. For `[3, 3, 3]` and target 6:

```
i=0: nums[:0] = []         → 0 items copied and compared
i=1: nums[:1] = [3]        → 1 item
i=2: nums[:2] = [3, 3]     → 2 items
```

The work for item `i` grows with `i`. Over the whole list it adds up to 0 + 1 + … + (n − 1) =
n(n − 1) / 2 items. For n = 200 000 this is 19 999 900 000, about 2 × 10^10, the same size as the
nested loops. The syntax has one loop, but the cost class is still O(n²). A dictionary lookup
has no hidden scan, so only it brings the cost down.

## Complexity

O(n) time and O(distinct values) space, against O(n²) for the nested loops. For n = 200 000 that's
about 2·10^5 dictionary operations instead of 2·10^10 additions: a factor of about 10^5, so the
result doesn't depend on how loaded the machine is.

## Alternatives

- **Sort + two pointers**: O(n log n). Correct only if runs of equal values are counted with care
  (the count of pairs between two runs is a product, and a run pairing with itself contributes
  `k·(k-1)/2`).
- **Counter of the whole list, then combinatorics**: count each value once, then add
  `c[x]·c[t-x]` for x < t-x and `c[x]·(c[x]-1)/2` for x == t-x. Also O(n), with more edge cases.
- `set` instead of `Counter`: fast, but wrong with duplicates (see the bugs).

## Common bugs

- **A set instead of a counter** (`bugs/set-loses-duplicates`): `[3,3,3]` gives 2. Caught by
  `test_duplicates_make_more_pairs`.
- **Recording before looking up** (`bugs/pairs-with-itself`): `[3]`, target 6 gives 1. Caught by
  `test_an_element_does_not_pair_with_itself`.
- **"One loop" that's still quadratic** (`bugs/still-quadratic`): `nums[:i].count(...)` hides an inner
  scan. Caught by `test_large_input_within_budget`.

## Idioms

- `collections.Counter` returns 0 for missing keys, so no `if key in` is needed.
- Measure with `time.perf_counter()`; guard long runs with `signal.setitimer` in tests.
- Keep the behavior identical while optimizing: run the correctness tests alone (`GINGA_PERF=0`).

## Level up

1. Return the pairs themselves for the first 10 matches, still in O(n + 10).
2. Stream version: numbers arrive one by one, and `add(x)` must return the running count in O(1).
