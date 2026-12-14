## Hint 1
Two intervals can merge only if they overlap. If the intervals came in order of their start, which
interval would you need to compare each one with?

## Hint 2
First check each interval, and throw for an invalid one. Then remove the empty intervals and sort by
`start` with `std::ranges::sort`. After the sort, an interval that overlaps an earlier one always
overlaps the last kept interval, so one pass is enough. Then go through the list. If the next interval starts at or before the end of the last kept
interval, extend the last kept interval. If not, keep the next interval as a new one.

## Hint 3
The merge step needs `std::max`: `out.back().end = std::max(out.back().end, iv.end);`.
An interval can be completely inside the last kept interval. Example: `[1, 10]` and then `[2, 3]`
merge to `[1, 10]`, not to `[1, 3]`.
