# Reverse the words of a sentence: explanation

## Approach

1. **Tokenize without copying**: scan once, skipping runs of spaces. Each word is recorded as a
   `std::string_view` into the original input, which is a pointer and a length with no allocation per word.
2. **Join backwards**: walk the vector with reverse iterators and append each word, adding a single
   `' '` before every word except the first. `reserve(s.size())` makes the output allocate once.

Trace for `"  hi  you "`: skip 2 spaces, word `hi`; skip 2, word `you`; skip 1, end. The views are
`[hi, you]`; joined backwards that gives `"you hi"`.

## Under the hood

**A `std::string_view` is a pointer and a length, not a copy.** A view holds the address of the
first character and a count. It owns nothing and allocates nothing. On this machine it takes 16
bytes (8 for the pointer, 8 for the length), whatever the text size. `s.substr(i, n)` on a view
only makes a new pointer and a new length. `substr` on a `std::string` copies the characters into
a new string instead. For `s = "  hi  you "`:

```
index:      0   1   2   3   4   5   6   7   8   9
s:        |   |   | h | i |   |   | y | o | u |   |
word "hi":          ^ pointer = s + 2, length = 2
```

The test confirms it: `s.substr(2, 2).data() - s.data()` is 2, so the word points into `s`. A
view stays valid only while the text it points to stays alive and does not move. If you change the
text, the view shows the change:

```cpp
std::string buf = "abc";
std::string_view v = buf;
buf[0] = 'X';
// v is now "Xbc"
```

The wrong mental model is "`string_view` is a cheap `string`". It is a window on text that
someone else owns. That is safe here because the caller owns `s` during the whole call.

**`reserve` sets the capacity, not the size.** A `std::string` has a size (characters in use) and a
capacity (characters its buffer can hold). When an append would pass the capacity, the string
allocates a bigger buffer, copies the old characters and frees the old buffer. `out.reserve(n)` asks
for a capacity of at least `n` and leaves the size at 0. Each later append that fits is then a plain
write. Here `s.size()` is enough: the output never has more characters than the input. It has the
same letters. A single space between two words is never more than the spaces the input has there. In
the test, after `reserve(10)` the string received 6 characters (`"you hi"`) and `data()` returned
the same address before and after. Without `reserve`, the buffer would grow in steps as the words
arrive.

**Reverse iterators walk from the back.** `rbegin()` points to the last item and `++` moves one
item toward the front. `rend()` is one step before the first item, and the loop never reads it:

```
words:   [ hi ] [ you ]
                     ^ rbegin (first item the loop reads)
         ^ rend is before "hi"; ++it moves left, toward it
```

For `[hi, you]` the loop appends `you`, then `hi`. The check `if (!out.empty()) out += ' '` adds
a space before every word except the first one appended, so the result is `"you hi"` with no
space at the start or at the end. The wrong mental model is "reverse the string": the
reverse iterator reverses the order of the words, and each word keeps its letters in order.

## Complexity

O(n) time: every character is visited a constant number of times. O(n) space for the output plus
O(w) views.

## Alternatives

- `std::istringstream` with `>> word` tokenizes on whitespace in two lines, but copies every word into
  a `std::string` and is much slower.
- The classic in-place trick: reverse the whole string, then reverse each word back. That uses O(1)
  extra space when you own a mutable buffer. It still needs a pass to collapse spaces.
- C++20 ranges: `s | std::views::split(' ')` then filter empties. Elegant, but it is easy to get the
  types wrong and harder to read at level 1.

## Common bugs

- **Splitting on every single space** (`bugs/keeps-extra-spaces`): runs of spaces produce empty words,
  so the output has double spaces. Caught by `[FAIL] collapses repeated spaces`.
- **Reversing characters instead of words** (`bugs/reverses-letters`): `std::reverse` on the whole
  string turns `"abc de"` into `"ed cba"`. Caught by `[FAIL] letters inside words keep their order`.
- **Dangling views**: a `std::string_view` must not outlive the string it points into. Here every view
  points into the caller's `s`, which outlives the function call, so it is safe.
- **`std::istringstream` with `>>`** (`bugs/istringstream-split`): the idiomatic tokenizer splits on *all* whitespace, but this spec only separates on `' '`, so `"a\tb"` wrongly becomes two words. Caught by `[FAIL] only spaces separate words`.

## Idioms

- `std::string_view` parameters accept literals, `std::string` and substrings without copies.
- `rbegin()`/`rend()` iterate backwards without index arithmetic.
- `reserve` before appending in a loop avoids repeated reallocation.

## Level up

1. Do it in place on a `std::string&` with O(1) extra memory (reverse all, then reverse each word,
   then compact the spaces).
2. Make it generic: `template <std::ranges::forward_range R> auto reverse_tokens(R&&, delimiter)`
   constrained with concepts.
