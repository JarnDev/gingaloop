# Count words in a C string: explanation

## Approach

A two-state machine: **inside a word** or **outside**. Walking the string once:

- whitespace → we are outside;
- non-whitespace while outside → a new word starts: count it and move inside.

Counting word *starts* is robust to any number of leading, trailing or repeated separators.

Trace for `"  ab c"`: ` ` out, ` ` out, `a` start (1), `b` inside, ` ` out, `c` start (2). Result 2.

## Under the hood

**A C string is bytes that end with a `'\0'` byte.** C does not store the length of a string. A
string is an array of `char` values, and one byte with the value 0 (written `'\0'`) marks the end.
So `"hi"` takes 3 bytes, not 2:

```
index:   0     1     2
       | 'h' | 'i' | '\0' |
```

`const char *s` holds only the address of index 0. The loop `for (; *s != '\0'; s++)` reads one
byte, tests it, and moves the address one byte forward. It stops at the first 0 byte, so it never
reads after the end. C works this way so that a string needs no header, and a pointer into the
middle of a string is also a valid string. The wrong mental model is "a string knows its length",
as in Python. Real values on this machine:

```c
sizeof("hi")      // 3  (the array, with the '\0')
strlen("hi")      // 2  (the bytes before the first '\0')
strlen("a\0b")    // 1  (the loop would also stop at the first 0 byte)
```

The pointer `s` is a copy of the caller's pointer. `s++` moves only the copy. The caller's pointer
still points to the first byte after the call.

**`char` can be negative, and `isspace` does not accept a negative `char`.** The C standard lets
each compiler choose whether plain `char` is signed. Here it is signed (`CHAR_MIN` is -128), so a
byte above 127 becomes a negative number. The byte `0xC3` is the first byte of `é` in UTF-8:

```c
const char *t = "caf\xc3\xa9";   // "café" in UTF-8
t[3]                    // -61   read as char
(unsigned char)t[3]     // 195   the same byte, read as unsigned char
```

`isspace(int c)` accepts only two kinds of value: a number from 0 to 255 (a byte read as
`unsigned char`) or `EOF`. For any other negative number the C standard says the behavior is
undefined. The function may use `c` as an index into a table, so a negative index can read outside
that table. The cast `(unsigned char)*s` turns -61 into 195, which is a valid argument. The wrong
mental model is "`char` and `unsigned char` are the same, so the cast does nothing". They hold the
same bits, but the cast changes the number that `isspace` receives. With the cast, `isspace(195)`
returns 0 (not a space), and `isspace(' ')` and `isspace('\t')` return a non-zero value.

## Complexity

O(n) time, a single pass; O(1) memory, with no allocation and no copies.

## Alternatives

- `strtok` counts tokens easily, but it **modifies** the string (writes `'\0'`s) and keeps hidden
  global state, so it is not usable on a `const char *` and not reentrant.
- `sscanf("%s")` in a loop with `%n` works, but it is slower and harder to read.
- Counting separators + 1 is the tempting shortcut. It is wrong for leading, trailing and repeated
  whitespace (see below).

## Common bugs

- **Counting separators** (`bugs/leading-space`): `"  spaced   out  "` gives 8 instead of 2. Caught by
  `[FAIL] leading and trailing whitespace`.
- **Only `' '` as whitespace** (`bugs/space-only-separator`): tabs and newlines glue words together.
  Caught by `[FAIL] tabs and newlines separate words`.
- **`isspace(*s)` with a plain `char`**: on platforms where `char` is signed, bytes ≥ 0x80 become
  negative, and passing them to `isspace` is undefined behavior. Always cast to `unsigned char`. The
  UTF-8 test exercises those bytes.
- **`strtok` with an incomplete delimiter list** (`bugs/strtok-partial-delims`): copying the string and tokenizing on `" \t\n"` works for common input but misses `\r`, `\v` and `\f`. Caught by `[FAIL] every isspace() character separates words`.

## Idioms

- `for (; *s != '\0'; s++)` walks a C string by pointer; the parameter is a local copy, so advancing
  it is fine.
- `<stdbool.h>` gives you `bool`, which makes state flags self-documenting.
- `(void)param;` silences unused-parameter warnings in stubs under `-Werror`.

## Level up

1. Write `size_t split_words(const char *s, const char **starts, size_t *lens, size_t cap)` that
   reports where each word is, without copying or allocating.
2. Count UTF-8 *characters* per word (a byte starts a character iff `(b & 0xC0) != 0x80`).
