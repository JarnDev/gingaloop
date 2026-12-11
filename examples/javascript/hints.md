## Hint 1
How many chunks do `n` items make? When `n` is not a multiple of `size`, where do the remaining
items go?

## Hint 2
Go through the array in steps of `size` items. Copy each step's items into a new array. Check the
`size` argument first, before all other work.

## Hint 3
`slice` never reads past the end of the array. So `items.slice(i, i + size)` gives a short last
chunk without an extra check. `Number.isInteger(size)` rejects `NaN`, `Infinity` and `2.5` in
one call.
