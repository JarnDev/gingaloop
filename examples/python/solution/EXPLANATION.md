# Run-length encoding: explanation

## Approach

**Encode**: `itertools.groupby` splits the string into runs of equal consecutive characters, which is
exactly what run-length encoding needs. For each run we emit the character and the run's length.

Trace for `"OOOXXO"`: groupby yields `('O', OOO)`, `('X', XX)`, `('O', O)`, giving `O3`, `X2`, `O1`,
which joins to `O3X2O1`.

**Decode**: walk with an index. At position `i` there must be a character; then consume every digit
that follows (`j` advances while `isdigit()`). The digits `encoded[i+1:j]` are the count. Empty digits
or a zero count is malformed input, so we raise `ValueError` with the position.

Trace for `"a12b1"`: `i=0`, char `a`, digits `12` → `j=3`, append 12 × `a`; `i=3`, char `b`, digits
`1` → `j=5`, append `b`; done.

## Under the hood

**`groupby` groups only neighbors.** `groupby` reads the input one item at a time. It starts a new
group each time an item is different from the item before it. It never looks back, so it does not
sort and it does not collect equal items from different places:

```python
>>> [(k, len(list(g))) for k, g in groupby("aabba")]
[('a', 2), ('b', 2), ('a', 1)]
```

The last `a` is a new group because a `b` comes between. That is exactly a run, so `groupby` fits
run-length encoding. A wrong mental model is "groupby is like SQL `GROUP BY`": that version would
give `a3b2` and lose the order.

**A group is not a list.** Each group is an iterator that reads from the same input as `groupby`.
When `groupby` moves to the next group, the old group is used up. So count each group before you
move on:

```python
>>> [(k, list(g)) for k, g in list(groupby("aab"))]
[('a', []), ('b', [])]
```

`list(groupby(...))` moved through all the groups first, so each group was empty when `list(g)`
read it. Python works this way to keep memory constant: it never stores a whole run.

**A slice stops before its stop index.** `encoded[i + 1 : j]` takes the indexes `i + 1` up to
`j - 1`. Picture the indexes on the borders between the characters:

```
index:  0   1   2   3   4   5
        | a | 1 | 2 | b | 1 |
```

For `i = 0` and `j = 3`, the slice is from border 1 to border 3: `"12"`. Index 3 (`b`) is not in
it. Because the stop is excluded, the length of a slice is `j - (i + 1)`, and the next loop step
can start at `i = j` with no gap and no overlap. When `j == i + 1`, the slice is empty (`""`):
that is why the code checks `j == i + 1` before it calls `int`.

**Strings cannot change.** A Python string is immutable: `s += "x"` makes a new string and copies
all of `s` into it. In a loop, the copies grow each time, so the total work can be O(n²). CPython
sometimes avoids the copy, but the language does not promise it, and other Python implementations
(such as PyPy) do not do it. A list can grow in place, and `"".join(parts)` copies each character
exactly once. This is why the decoder collects `parts` and joins once at the end.

## Complexity

Both are O(n) time and O(n) extra space for the output. Collecting parts in a list and joining once
avoids the quadratic cost of repeated string concatenation in a loop.

## Alternatives

- A manual loop with `current`/`count` variables for encoding works too, but you must remember to
  flush the last run after the loop (the classic bug, see below). `groupby` makes that impossible.
- `re.findall(r"(\D)(\d+)", encoded)` decodes in one line, but silently skips malformed parts
  (`"a"` would decode to `""`) unless you also check that the matches cover the whole string.

## Common bugs

- **Forgetting the last run** (`bugs/drops-last-run`): with a manual loop, runs are written when the
  character *changes*, so the final run is never written. Caught by `test_encode_keeps_the_last_run`.
- **Reading one digit only** (`bugs/single-digit-decode`): treating `"a12"` as `a×1` then a stray `2`.
  Caught by `test_decode_multi_digit_counts`.
- **A regex that skips what it can't parse** (`bugs/regex-skips-malformed`): `re.findall(r"(\D)(\d+)", s)` looks like a one-line decoder, but it silently ignores malformed parts, so `"a"` decodes to `""` instead of raising. Caught by `test_decode_rejects_missing_count`, which also checks the exact error message.

## Idioms

- `itertools.groupby` groups *consecutive* equal items: exactly runs. (It does not sort.)
- `sum(1 for _ in it)` counts an iterator without building a list.
- `"".join(parts)` for building strings in loops.
- `f"{char!r}"` puts quotes around the character in error messages.

## Level up

1. Make the encoding binary-safe: digits in the input must also round-trip (hint: an escape character,
   or always write the count first with a separator).
2. Write a streaming `rle_encode_iter(chunks)` that accepts an iterable of string chunks, where a run
   may span two chunks.
