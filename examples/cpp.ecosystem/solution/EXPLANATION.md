# Merge booking intervals: explanation

## Approach

Validate, clean, sort, sweep:

1. **Validate** every interval first, so a bad one throws before any work is done, with its own
   numbers in the message.
2. **Drop empties** with `std::erase_if` (C++20).
3. **Sort by start** with `std::ranges::sort(v, {}, &Interval::start)`, using a projection instead of
   a lambda comparator.
4. **Sweep** once: if the next interval starts at or before the end of the last kept one (`<=`,
   because touching half-open intervals merge), extend that end with `max`; otherwise start a new
   interval.

Trace: `{[8,10),[1,3),[2,6)}` sorts to `[1,3),[2,6),[8,10)`. `[2,6)` starts at 2 ≤ 3, so the last
becomes `[1,6)`. `[8,10)` starts at 8 > 6, so it's kept separately. Result: `{[1,6),[8,10)}`.

## Under the hood

**`std::erase_if` removes items by moving the later ones forward.** A `std::vector` keeps its
items in one block of memory, side by side. It cannot leave a hole in the middle. So `erase_if`
moves each item it keeps toward the front, in the same order, and then shrinks the size. The
block is contiguous so that `v[i]` is one address calculation. The price is that a removal in the
middle moves the items after it. For `{[5,5), [0,1), [2,2), [3,4)}`, and a test that removes
empty intervals:

```
before:  | [5,5) | [0,1) | [2,2) | [3,4) |   size 4
after:   | [0,1) | [3,4) |                   size 2
```

The test printed `[0,1) [3,4)` and size 2. The kept items stay in their original order. The wrong
mental model is "the function marks items as deleted and the vector skips them": the size
changes, and no deleted item remains. `std::erase_if(v, pred)` is the C++20 form of the older
two-step idiom `v.erase(std::remove_if(...), v.end())`.

**A projection says what to compare, not how.** `std::ranges::sort(v, {}, &Interval::start)` has
three arguments: the range, a comparator and a projection. `{}` means the default comparator,
which is `<`. The projection `&Interval::start` is a pointer to the member `start`. The sort
applies it to each item before it compares, so the test is `a.start < b.start`. It is the same as
`[](auto& a, auto& b) { return a.start < b.start; }`, but with less code and no chance of mixing
up `a` and `b`. You need the `{}` because the arguments are by position: to reach the projection
you must fill the comparator slot. For `{[8,10), [1,3), [2,6)}` the result is `[1,3) [2,6) [8,10)`.
Only `start` is compared. If two intervals have the same `start`, `sort` does not promise their
order. That is safe here, because the sweep takes `max` of the ends.

**A by-value parameter is the function's own vector.** The signature takes
`std::vector<Interval> intervals`, not a reference. The compiler makes a copy when the caller
passes a named vector, and it moves the buffer when the caller passes a temporary or uses
`std::move`. Then `erase_if` and `sort` change only the function's vector:

```
caller:  a ──► [ [1,2) ]            a.size() is 1 after the call
call:    intervals ──► [ [1,2) ]    its own copy; the sort works here
```

In the test, a function with this signature that adds one item gave a result of size 2 and left `a`
at size 1. After `f(std::move(a))`, `a.size()` was 0 with this compiler; the standard promises only
that a moved-from vector is valid but its content is not specified. The wrong mental model is "pass
by value is always slow". Here the function needs a vector it can change, so a copy is necessary
anyway. A caller who does not need the original can avoid the copy with `std::move`.

## Complexity

O(n log n) for the sort and O(n) for the sweep. The vector is taken by value and sorted in place, so
the caller's copy is untouched and there's one move.

## Alternatives

- A boolean "timeline" array marked per minute is O(range) in memory and breaks with large values.
- `std::map<int,int>` with insert-and-merge supports incremental inserts (good for a live service),
  but it's more code and slower for a one-shot batch.
- Sorting by `(start, end)` isn't needed: ties in start are resolved by `max` on the end.

## Common bugs

- **`<` instead of `<=`** (`bugs/adjacent-not-merged`): `[1,3)` and `[3,5)` stay separate. Caught by
  `MergeIntervals.AdjacentIntervalsMerge`.
- **Keeping empty intervals** (`bugs/keeps-empty`): `[5,5)` shows up in the output. Caught by
  `MergeIntervals.EmptyIntervalsAreDropped`.
- **Assuming sorted input** (`bugs/assumes-sorted`): the textbook sweep, but without the sort; most
  hand-written examples happen to be sorted. Caught by `MergeIntervals.UnsortedInputIsHandled`.

## Idioms

- `bool operator==(const Interval&) const = default;` gives you comparison (and readable GoogleTest
  failures) for free.
- Range projections (`&Interval::start`) instead of comparator lambdas.
- `INSTANTIATE_TEST_SUITE_P` + `ValuesIn` for table-driven tests.

## Level up

1. Return the **free** slots between bookings within `[open, close)`.
2. Support incremental `add(Interval)` on a `class Calendar` in O(log n) per insert.
