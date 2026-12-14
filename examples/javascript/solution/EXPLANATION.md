# Chunk an array: explanation

## Approach

Validate `size` first: a `0` size would otherwise make the loop never advance, and a `NaN` size
gives `[[]]`. Then walk the array in steps of `size` and copy each window with
`slice(i, i + size)`. `slice` clamps the end at `items.length`, so the last, shorter window comes
out naturally.

Trace for `chunk([1,2,3,4,5], 2)`: `i=0` → `[1,2]`; `i=2` → `[3,4]`; `i=4` → `slice(4, 6)` = `[5]`;
`i=6` stops the loop. Result `[[1,2],[3,4],[5]]`.

## Under the hood

**`slice` copies a half-open range and clamps it.** `items.slice(start, end)` makes a new array
with the items from index `start` up to index `end - 1`. The index `end` is excluded. If `end` is
larger than the length, `slice` uses the length. If `start` is past the last item, `slice`
returns an empty array. It does not throw in either case:

```js
const a = [1, 2, 3, 4, 5];
a.slice(4, 6);   // [ 5 ]        end 6 is clamped to 5
a.slice(6, 8);   // []           start is past the last item
a.slice(2, 100); // [ 3, 4, 5 ]
```

This is why the last, shorter chunk needs no special code: `slice(4, 6)` on 5 items is `[5]`. The
next window starts at `i + size`, which is exactly the excluded end of this window, so no item
appears twice and no item is lost. The copy is shallow. A chunk holds the same inner objects as
the input, and only the outer array is new. A wrong mental model is "`slice` is a view of the
original": it is a new array, so `push` on a chunk never changes the input.

**`splice` changes the array, `slice` does not.** The names look alike, but `splice(0, size)`
removes items from the array you call it on and returns them. Picture the input before and after:

```js
const b = [1, 2, 3, 4, 5];
b.splice(0, 2);  // returns [ 1, 2 ]
b;               // [ 3, 4, 5 ]   the caller's array lost its first 2 items
```

The input array is an object that the caller and the function share. A function that calls
`splice` on it changes the caller's data, even if the function returns a new array. JavaScript
does not copy arguments: it passes the reference. So the contract "do not change the input"
needs a method that only reads, and `slice` is such a method.

**A comparison does not check the type of a number.** A check such as `size <= 0` looks enough,
but many wrong values pass it. `Number.isInteger(x)` is `true` only for a number value without a
fraction. This table shows the difference:

```
value      Number.isInteger   value > 0
0          true               false
1.5        false              true     a bad size passes `size > 0`
NaN        false              false    every comparison with NaN is false
"2"        false              true     the string passes `size > 0`
Infinity   false              true
```

`NaN` is a number value that means "not a valid number". `NaN <= 0` is `false`, so the check
`size <= 0` lets `NaN` through. Then `slice(0, NaN)` is `[]`, and `i += NaN` makes `i` equal to
`NaN`. The test `i < items.length` is then `false`, so the loop stops after one step. A string
size is worse: `i += "2"` joins text instead of adding. `bad` below is `chunk` with only the
check `size <= 0`:

```js
bad([1, 2, 3], NaN)          // [ [] ]
bad([1, 2, 3, 4, 5], "2")    // [ [ 1, 2 ], [ 3, 4, 5 ] ]   i becomes "02", then "022"
```

Both calls return a wrong result and no error. JavaScript converts types without a warning, so
the function must check the type itself. `Number.isInteger` returns `false` for `NaN`, `Infinity`,
`1.5` and `"2"`. After this check, only `size <= 0` is left to test. The loop step `i += size`
then always moves forward by at least 1.

## Complexity

O(n) time and O(n) extra space: every element is copied once into exactly one chunk.

## Alternatives

- `Array.from({ length: Math.ceil(n / size) }, (_, k) => items.slice(k * size, (k + 1) * size))`
  computes the chunk count up front; same complexity, a bit more arithmetic to get right.
- `splice` in a loop is shorter but destroys the caller's array (see below). Copying first
  (`[...items]`) fixes that, but each `splice(0, size)` shifts the rest of the array, which is
  O(n²) overall.
- A generator (`function* chunks()`) avoids building all chunks at once, which is good for streaming
  huge inputs.

## Common bugs

- **Dropping the leftover items** (`bugs/drops-partial-chunk`): a loop condition like
  `i + size <= items.length` only emits full chunks. Caught by "keeps the last partial chunk".
- **Mutating the input** (`bugs/mutates-input`): `splice` removes elements from the caller's array.
  Caught by "does not mutate the input array".
- **A truthy size check** (`bugs/truthy-size-check`): `if (!(size > 0))` accepts `1.5`, and `Math.ceil`/`Math.round` quietly produce chunks of mixed sizes. Caught by "rejects a non-positive or non-integer size", which also checks the exact `RangeError` message.

## Idioms

- `slice` never throws on out-of-range ends: it clamps them, so you don't need `Math.min`.
- `Number.isInteger(x)` rejects `NaN`, `Infinity`, `1.5` and non-numbers in one check.
- `RangeError` is the built-in error for "argument outside the allowed range".

## Level up

1. Write `function* chunked(iterable, size)` that works on any iterable (e.g. a Set or a generator)
   without converting it to an array first.
2. Add an option `{ pad: value }` that fills the last chunk up to `size`.
