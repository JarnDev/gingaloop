## Hint 1
For positive numbers, Python's `//` and JavaScript's division with `Math.trunc` give the same
result. Calculate `-1 // 10` with each of them.

## Hint 2
Use `Math.floor(v / size)` for floor division. To count, use a `Map<number, number>`: its keys stay
numbers. Object keys are strings, and they sort as strings.

## Hint 3
A `Map` keeps its keys in insertion order, not in number order. So sort the entries at the end,
with a number comparator: `(a, b) => a[0] - b[0]`. Without a comparator, `sort()` compares
strings and puts `10` before `9`.
