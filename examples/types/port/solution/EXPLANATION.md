# Port bucket counts: explanation

## Approach

Port the *behavior*, then express it in idiomatic TypeScript:

| Python | Pitfall | TypeScript |
|---|---|---|
| `v // size` (floor) | `Math.trunc` / `| 0` round toward zero | `Math.floor(v / size)` |
| `Counter` | object keys become strings | `Map<number, number>` |
| `sorted(items)` (tuples, numeric) | `.sort()` compares as strings | `.sort((a, b) => a[0] - b[0])` |
| `raise ValueError(...)` | | `throw new Error(...)` with the same message |

Trace: `[-1, 0, 9, 10, 25]` with size 10 gives floor quotients `-1, 0, 0, 1, 2`, so the counts are
`{-1:1, 0:2, 1:1, 2:1}`, sorted as `[[-1,1],[0,2],[1,1],[2,1]]`. A literal port with `Math.trunc`
would put `-1` in bucket `0`.

## Under the hood

**`//` floors, and `Math.trunc` cuts toward zero.** Floor division rounds the exact quotient down,
toward minus infinity. JavaScript has no `//`. Its `/` gives the exact quotient as a float, and
`Math.trunc` removes the decimals, which rounds toward zero. For positive numbers both rules give
the same result. For negative numbers they differ:

```
exact quotient:   -1.1    -1     -0.1     0      0.9
floor:            -2      -1     -1       0      0
trunc:            -1      -1     -0       0      0
```

```python
>>> -1 // 10, -11 // 10
(-1, -2)
```

```js
Math.floor(-1 / 10)   // -1
Math.trunc(-1 / 10)   // -0
Math.trunc(-11 / 10)  // -1
```

Python floors so that every bucket has the same width: bucket -1 holds -10…-1, and bucket 0 holds
0…9. With `trunc`, bucket 0 would also take -9…-1, so it would hold 19 values. The wrong
mental model is "`//` is the integer division of my other language". In C and Java, integer division rounds
toward zero, like `trunc`: in C, `-1 / 10` is `0`, and in Python, `-1 // 10` is `-1`.

Note that `Math.trunc(-1 / 10)` is `-0`, a special zero. A `Map` treats `-0` and `0` as the same
key, so the bug does not show as two buckets. It shows as one bucket with the wrong count: the value
`-1` goes into bucket `0`.

**An object has string keys, and it orders them by its own rules.** An object key is always a
string. `o[10]` stores the key `"10"`, and `Object.keys` returns strings. JavaScript lists the keys
that look like non-negative integers first, in ascending order. Then it lists the other keys in
insertion order. `"-1"` is not a non-negative integer, so it is in the second group:

```js
const o = {};
for (const b of [10, -1, 2, 0, -10]) o[b] = (o[b] ?? 0) + 1;
Object.keys(o)   // [ '0', '2', '10', '-1', '-10' ]
```

A Python `Counter` keeps its keys as `int`, and a dictionary keeps insertion order. A JavaScript
`Map` does the same: its keys keep their type, and it never reorders them. The wrong mental model is
"an object is the same as a dictionary". For number keys, use a `Map`.

**`.sort()` compares strings; `sorted` compares values.** Without a comparator,
`Array.prototype.sort` turns each item into a string and compares the text, one character at a
time. `"-10"` comes
before `"2"` because `"-"` is before `"2"`, and `"10"` comes before `"2"` because `"1"` is before
`"2"`:

```js
[-1, -10, 2, 10].sort()                 // [ -1, -10, 10, 2 ]
[-1, -10, 2, 10].sort((a, b) => a - b)  // [ -10, -1, 2, 10 ]
```

Python's `sorted` compares numbers as numbers and compares tuples one element at a time. That is
why `sorted(counts.items())` works. In JavaScript you write that rule yourself, as the comparator:
a negative result puts `a` first.

**Python raises an error on `// 0`; JavaScript does not.** In Python, `5 // 0` raises
`ZeroDivisionError`. In JavaScript, `/` never throws. It gives `Infinity` or `NaN`:

```js
Math.floor(10 / 0)   // Infinity
Math.floor(0 / 0)    // NaN
```

So a port that drops the check `size <= 0` does not fail: it returns a bucket named `Infinity`
or `NaN`. The Python source checks `size <= 0` itself and raises `ValueError`, so the port must
check it too. It must throw an error with the same message, because the caller expects it.

## Complexity

O(n + k log k): one pass to count, then sort the k distinct buckets (same as the Python version).

## Alternatives

- `((v % size) + size) % size` gives Python's modulo, and `(v - mod) / size` the floor quotient:
  correct but harder to read than `Math.floor`.
- Sorting the input first and counting runs avoids the Map, at O(n log n).
- For huge integers, `BigInt` division truncates too: floor needs an explicit adjustment.

## Common bugs

- **`Math.trunc` as `//`** (`bugs/trunc-division`): fine for positives, wrong for negatives. Caught
  by "negative values floor toward minus infinity".
- **An object as the Counter** (`bugs/object-keys-order`): string keys plus the default sort put
  `-1` before `-10`. Caught by "buckets are sorted numerically".
- **Dropping the validation** (`bugs/no-size-check`): size 0 yields `Infinity`/`NaN` buckets
  instead of an error. Caught by "size must be positive".

## Idioms

- `Map` for counters with non-string keys; `counts.get(k) ?? 0`.
- Labeled tuple types (`[bucket: number, count: number]`) document the output shape.
- Keep error messages identical across ports, since callers and logs depend on them.

## Level up

1. Port the inverse too: given bucket counts, rebuild a histogram string like Python's `"█" * n`.
2. Handle `size` as a float (Python's `//` works on floats too: what changes?).
