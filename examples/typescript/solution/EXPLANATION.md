# Top word frequencies: explanation

## Approach

Two phases:

1. **Count**: lowercase the text once, then `matchAll(/[a-z']+/g)` yields every word (maximal runs of
   letters/apostrophes; anything else separates words). A `Map<string, number>` accumulates counts.
2. **Rank**: spread the map into `[word, count]` entries and sort with a two-key comparator: count
   descending (`countB - countA`), and when that is `0`, word ascending. `slice(0, limit)` keeps the top.

Trace for `"b a c b a"`: counts `b→2, a→2, c→1` (insertion order b, a, c). The sort compares `b` and
`a` with equal counts, so the tie-break puts `a` first: `[a,2], [b,2], [c,1]`.

## Under the hood

**A comparator returns a sign, and `||` joins two comparators.** `sort` calls your function with two
entries, `x` and `y`. A negative result means `x` goes first. A positive result means `y` goes
first. `0` means "equal": the two entries keep the order they had. So `countB - countA` is
positive when `y` has the higher count, which puts the higher count first:

```
entries:  [b,2]  [a,2]  [c,1]
compare [b,2] and [a,2]:  2 - 2 = 0   -> tie, keep order (b first)
compare [c,1] and [a,2]:  2 - 1 = 1   -> positive, so [a,2] goes before [c,1]
```

`0 || x` is `x`, and any other number stays as it is. So `countB - countA || tieBreak` runs the
tie-break only when the counts are equal. Without it, JavaScript keeps ties in the order the
entries had before the sort (the sort is stable). For `"b a c b a"` that gives `b` before `a`:

```js
[...counts].sort(([, x], [, y]) => y - x)   // [["b",2], ["a",2], ["c",1]]
[...counts].sort(cmpWithTieBreak)           // [["a",2], ["b",2], ["c",1]]
```

A wrong mental model is "`sort()` knows how to sort my tuples". Without a comparator, `sort`
converts each item to a string and compares text, so `[10, 9, 1].sort()` gives `[1, 10, 9]`.

**A `Map` remembers insertion order.** `new Map()` stores entries in the order of the first
`set` for each key. A later `set` for an existing key changes the value and keeps the position.
The spread `[...counts]` reads the entries in that order and makes a new array of
`[word, count]` pairs. For `"b a c b a"` the pairs are `[b,2]`, `[a,2]`, `[c,1]`, the order in
which the words first appeared. That order is the starting point of the sort, and it is why the
missing tie-break fails on ties: `b` appeared before `a`. `counts.get(word) ?? 0` gives `0` for a
word that is not in the map yet, so the first `set` stores `1`.

**`matchAll` and the `g` flag.** The pattern `[a-z']+` matches the longest run of letters and
apostrophes that starts at the current position. The `g` flag tells the engine to continue after
each match and find all of them. `matchAll` needs this flag and throws a `TypeError` without it.
The class `[a-z]` has only lowercase letters, so the code calls `toLowerCase()` first:

```js
"THE cat".matchAll(/[a-z']+/g)               // matches: "cat"
"THE cat".toLowerCase().matchAll(/[a-z']+/g) // matches: "the", "cat"
"don't stop, don't!".match(/[a-z']+/g)       // ["don't", "stop", "don't"]
```

Each match is an array. Its first item, `match[0]`, is the matched text. The destructuring
`for (const [word] of ...)` takes that first item.

## Complexity

Counting is O(n) in the text length. Sorting the k distinct words is O(k log k). Memory is O(k).

## Alternatives

- `a.localeCompare(b)` as the tie-break reads nicely, but it is locale-dependent (and slower). For
  ASCII words, plain `<` comparison is deterministic everywhere.
- For a small `limit` and a huge `k`, a bounded min-heap of size `limit` gives O(k log limit) instead
  of sorting everything.
- `text.split(/[^a-z']+/)` works too, but produces empty strings at the edges that you must filter.

## Common bugs

- **No tie-break** (`bugs/ties-unsorted`): `Array.prototype.sort` is stable, so equal counts keep
  insertion order (`b` before `a`). That looks right on many inputs and fails on ties. Caught by
  "ties are ordered alphabetically".
- **Case-sensitive counting** (`bugs/case-sensitive`): `"THE"` and `"the"` become two entries. Caught
  by "counts words case-insensitively".
- **Splitting on `\W+`** (`bugs/word-regex-split`): `\W` treats digits and `_` as word characters and splits on apostrophes, so `"abc123abc"` stays one word and `"don't"` becomes two. Caught by "digits are separators".

## Idioms

- `readonly [word: string, count: number]` is a labeled, read-only tuple: self-documenting and it
  stops callers from mutating results.
- `map.get(k) ?? 0` handles the missing-key case without an `if`.
- `countB - countA || tieBreak` chains comparators: `||` falls through only when the first is `0`.

## Level up

1. Return `{ word, count, share }` objects where `share` is the fraction of all words, typed with a
   `satisfies` check.
2. Accept a `stopWords: ReadonlySet<string>` option and make `topWords` generic over a tokenizer
   function.
