# Count lines with a stream: explanation

## Approach

`fs.createReadStream` reads the file in chunks (64 KiB by default) and is async-iterable, so
`for await` gives one `Buffer` at a time. Memory stays constant no matter how big the file is.

In each chunk we count `0x0a` bytes with `Buffer.indexOf`, which searches natively and doesn't decode
to a string. The only line *without* a newline is a final one, so we remember the last byte of the
file. If the file is non-empty and doesn't end in `\n`, we add one.

Trace for `"a\nb"`: one chunk `[61 0a 62]`, one newline → count 1; last byte `0x62` is not a newline
→ count 2.

## Under the hood

**A stream gives the file in chunks, and a chunk does not respect lines.** `createReadStream`
reads the file from the disk in pieces. Each piece is a `Buffer`, which is a block of raw bytes.
The default piece size is 65536 bytes (64 KiB). The stream cuts the file at that size, with no
regard for where a line ends. To see the effect, set a piece size of 4 bytes (`highWaterMark: 4`)
and read the file `"ab\ncd\nef"`:

```
file bytes:  61 62 0a 63 | 64 0a 65 66
chunk 1:     <Buffer 61 62 0a 63>      "ab\nc"
chunk 2:     <Buffer 64 0a 65 66>      "d\nef"
```

The line `cd` is split between the two chunks. The count does not care: it only counts `0x0a` bytes,
and each `0x0a` byte is in exactly one chunk, so the total is 2. The last byte works the same way.
The code overwrites `lastByte` in each non-empty chunk, so after the loop it holds the last byte
of the file. That byte tells if the file ends with `\n`. A wrong mental model is "one chunk is
one line": code that works on this model gives wrong results on any file larger than one chunk.
An empty file gives no chunks at all, so `lastByte` stays `null`, and the result is 0.

**`for await` waits for each chunk without blocking the process.** Node.js runs your JavaScript
on one thread. A file read takes time, so the stream asks the operating system to read and
continues with other work. `for await (const chunk of stream)` pauses the async function at
each step until the next chunk is ready. While it waits, the thread is free for other code. The
stream also stops reading when you are slow to process a chunk. This is called backpressure, and
it keeps the memory use at about one chunk. Here is the order of the output for a function that
reads a file with `for await`:

```js
console.log("1");
const p = countAll();      // starts reading, then returns a pending promise
console.log("2");          // runs BEFORE any chunk is processed
await p;                   // the chunk loop and "done" run later
// output: 1, 2, chunk, done
```

The wrong mental model is "an `async` function runs to the end before the next line": it runs only
until its first `await`. If the file does not exist, the stream emits an `ENOENT` error. The
`for await` loop throws that error inside the function, so the promise rejects with
`ENOENT: no such file or directory, open 'nope.txt'`.

**Bytes and characters are different, and `0x0a` is safe in UTF-8.** A `Buffer` holds bytes.
A string holds characters. In UTF-8, one character takes 1 to 4 bytes. The character `é` takes
2 bytes: `c3 a9`. The text `"héllo\n"` is 6 characters but 7 bytes. A chunk boundary can fall
inside a character: with `highWaterMark: 1`, the file `é\n` arrives as `<Buffer c3>`, `<Buffer a9>`
and `<Buffer 0a>`. If you call `toString()` on each of the first two chunks, you get the
replacement character `�` instead of `é`. Counting bytes avoids that problem. It also finds
each newline correctly, because UTF-8 never uses the byte `0x0a` inside a multi-byte character:
every byte of such a character is `0x80` or more.

```js
Buffer.from("日本")                   // <Buffer e6 97 a5 e6 9c ac>   6 bytes, no 0a
Buffer.from("a\nb").indexOf(0x0a)     // 1
Buffer.from("a\nb").indexOf(0x0a, 2)  // -1   search from index 2: no more newlines
```

`indexOf(byte, from)` returns the index of the first match at or after `from`, or `-1`. The loop
in the code starts the next search at `i + 1`, so it finds each newline once and ends at `-1`.

## Complexity

O(n) time over the file's bytes, O(1) extra memory (one chunk at a time).

## Alternatives

- `readline.createInterface({ input: stream })` and counting `line` events is simpler to read, but it
  decodes to strings and allocates one string per line, which is noticeably slower on large files.
- `fs.readFile` plus `split("\n")` is the shortest, but it loads the whole file into memory.
- `split("\n").length` is also wrong for files ending in `\n`: it counts an extra empty "line".

## Common bugs

- **Missing the last line** (`bugs/misses-last-line`): only counting `\n` gives 1 for `"a\nb"`.
  Caught by "counts a last line without a trailing newline".
- **Empty file counts as one line** (`bugs/empty-file-counts-one`): checking "last byte isn't `\n`"
  without checking that there *was* a last byte. Caught by "an empty file has zero lines".
- **`split("\n").length`** (`bugs/split-length`): the classic one-liner counts an empty "line" after a final `\n` and returns 1 for an empty file, and it reads the whole file into memory. Caught by "counts newline-terminated lines".

## Idioms

- Readable streams are async iterables: `for await (const chunk of stream)` handles backpressure and
  errors (a missing file rejects the loop with `ENOENT`).
- Work on `Buffer`s with `indexOf(byte, from)` instead of `toString()` when you only need bytes.

## Level up

1. Also return the length of the longest line, still in one pass and constant memory (careful: lines
   can span chunks).
2. Support `\r\n` files so that a `\r` before `\n` isn't part of the line length.
