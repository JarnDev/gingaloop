# The log summary that loses half the errors: explanation

## Approach

**Reading the symptom.** Exactly every other line is lost, and each lost line is valid on its own,
so something carries state from one iteration to the next. The only thing shared across iterations
(and calls) is the module-level `LINE` regex.

**The mechanism.** With the `g` (or `y`) flag, `RegExp.prototype.exec` and `test` start at
`regex.lastIndex` and update it:

1. Line 1 matches, so `lastIndex` becomes 15, the end of `"ERROR disk full"`.
2. Line 2 is searched from index 15. The pattern is anchored with `^`, so it fails, `exec` returns
   `null` and resets `lastIndex` to 0.
3. Line 3 matches again, line 4 fails, and so on.

The result is `{"ERROR":2}` for four lines. **The fix** is to remove the `g` flag (one match per line
is all that's needed), which makes the regex stateless.

## Under the hood

**A regex with `g` or `y` is an object with state.** The flag `g` (global) makes the regex object
remember a position, `lastIndex`. `exec` starts its search at `lastIndex`. After a match, it sets
`lastIndex` to the end of the match. This lets a loop find the next match in the same text. The
wrong mental model is "a regex is a pure function of its input". With `g`, the answer also depends on
what you did before. This is the trace for the four lines of the symptom:

```
line                  length  lastIndex before  match?  lastIndex after
"ERROR disk full"     15      0                 yes     15
"ERROR disk full"     15      15                no      0
"ERROR retry failed"  18      0                 yes     18
"ERROR giving up"     15      18                no      0
```

**A failed match resets `lastIndex` to 0.** When `exec` finds no match, it returns `null` and
sets `lastIndex` back to 0. The line after a failure is then searched from the start, and it
matches. So the regex alternates: match, fail, match, fail. The pattern starts with `^`, which
matches only at the start of the text, so any search that starts at index 15 or 18 fails. The
fourth line is 15 characters long and `lastIndex` is 18, past its end, so it fails too. Each failed
line is valid. The code loses it only because of the position that the previous line left behind.

**Without `g` and `y`, `lastIndex` is not used.** A regex with neither flag always searches from
index 0 and never changes `lastIndex`. This is why the fix is to remove `g`:

```js
const N = /^([A-Z]+) (.+)$/;
N.exec("ERROR a"); N.lastIndex   // 0
N.exec("ERROR a"); N.lastIndex   // 0, so the second line also matches
```

Each line needs one match from its start, so the state has no use here.

**A regex literal at the top of a module is created once.** `const LINE = /…/g` runs when the
module loads, and every call of `summarizeLog` uses that one object. So the position stays between
calls too. A second call with the same valid line can fail:

```js
// the line "ERROR a" has 7 characters
summarizeLog(["ERROR a"])   // { ERROR: 1 }   (lastIndex is 7 afterwards)
summarizeLog(["ERROR a"])   // {}             (the search starts at 7, so it fails)
```

This is why resetting `lastIndex` once at the start of each call (`bugs/reset-once`) is not a
fix: the lines inside one call still alternate. In the three lines `ERROR a`, `ERROR b`, `ERROR c`,
the result is `[true, false, true]`. A regex literal inside a function body is a new object each
time that line runs, so it has no state to carry over. Storing the regex outside the function is
faster, but it is only safe without `g` and `y`.

## Complexity

O(total characters) for the regex matching, as before. The fix doesn't change the complexity.

## Alternatives

- Keep `g` and set `LINE.lastIndex = 0` before **every** `exec`: it works, but it's fragile. Any other
  caller that forgets the reset brings the bug back.
- Use `line.match(LINE)` with a non-global regex: the same fix, shorter.
- Build the regex inside the function: correct, but it's recompiled on every call (cheap here).

## Common bugs

These are the wrong fixes a debugger reaches for:

- **Resetting once per call** (`bugs/reset-once`): consecutive lines in the same call still alternate.
  Caught by "calling it twice gives the same result" (and "consecutive lines are all counted").
- **A hard-coded list of levels** (`bugs/known-levels-only`): the symptom is gone, but `AUDIT` is no
  longer counted. Caught by "any uppercase level is counted".
- **Splitting on the first space** (`bugs/split-first-word`): the symptom is gone, but `"ERROR"`
  without a message now counts. Caught by "lines without a message are skipped".

## Idioms

- Avoid `g`/`y` on regexes stored in shared constants unless you need `lastIndex` on purpose
  (`matchAll`, tokenizers).
- When a bug alternates or depends on call order, look for state outside the function first.

## Level up

1. Return the messages per level too, using `String.prototype.matchAll` on the whole log text (where
   `g` is required).
2. Add a timestamp prefix (`2026-10-05T12:00:00Z ERROR …`) and count per minute.
