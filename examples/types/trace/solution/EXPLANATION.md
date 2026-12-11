# Predict the output: explanation

## Approach

Trace each block and track **values vs references**:

1. `const b = a` doesn't copy: `a` and `b` name the same array, so `b.push(4)` makes it `[1,2,3,4]`.
   `[...a]` *does* copy, so `c` is a new array `[1,2,3,4]` and `c.push(5)` only changes `c`.
   Output: `4 4 5`.
2. `"5" + 3`: when either operand is a string, `+` concatenates, giving `"53"`. `"5" - 3`: `-` only
   works on numbers, so `"5"` becomes `5`, giving `2`. Output: `53 2 string number`.
3. `var i` is a single binding for the whole loop (function-scoped). The arrows capture *the
   variable*, not its value at push time, and after the loop it's `3`. Output: `3,3,3`.

## Under the hood

**A variable holds a reference to an array, not the array.** An array lives in one place in
memory. `const a = [1, 2, 3]` stores the address of that place in `a`. `const b = a` copies the
address, not the array:

```
a ──┐
    ├──► [1, 2, 3]
b ──┘
```

So `b.push(4)` changes the one array that both names point to, and `a === b` is `true`. The spread
`[...a]` makes a new array and copies each item into it, so `[...a] === a` is `false`. JavaScript
works this way because copying a large array on each assignment is slow, and often you want two
names for one object. The copy is shallow: if an item is itself an array, both arrays point to
that same inner array.

**`+` has two jobs; `-` has one.** `+` adds numbers and also joins strings. JavaScript decides
which job before it computes: if one operand is a string, `+` joins, so `"5" + 3` is `"53"`. `-`
has only the number job, so it converts `"5"` to the number `5` and gives `2`. The same rule gives
`"5" * "2"` → `10`. The wrong mental model is "JavaScript converts strings to numbers when it can":
it converts only when the operator has no string meaning.

**A closure keeps the variable, not a copy of its value.** `() => i` does not store the value of
`i` at the moment you create it. It stores a link to the variable `i`, and it reads `i` when it
runs. `var` makes one variable for the whole function, so all three arrows share it:

```
after the loop:  i = 3
arrow 0 ──┐
arrow 1 ──┼──► i
arrow 2 ──┘
```

When the arrows run, the loop is over and `i` is `3`, so each returns `3`. `let` in a `for` header
makes a new variable for each iteration, with the value of that iteration. With `let`, the same
loop gives `0,1,2`. `var` is older than `let`; `let` was added in 2015 to fix this surprise.

## Complexity

Not applicable: this is a reading exercise. Trace cost is linear in the program's steps.

## Alternatives

- With `let` instead of `var`, each iteration gets a fresh binding: `0,1,2`.
- `structuredClone(a)` or `a.slice()` copy like the spread does (deep vs shallow is the next
  question).
- Template literals (`${"5"}${3}`) make concatenation explicit and avoid the ambiguity of `+`.

## Common bugs

- **"Assignment copies"** (`bugs/copy-on-assign`): answering `3 4 5`. Caught by `line 1 matches`.
- **"`+` adds numbers"** (`bugs/numeric-plus`): answering `8 2 number number`. Caught by
  `line 2 matches`.
- **Reading `var` as `let`** (`bugs/let-semantics`): answering `0,1,2`. Caught by `line 3 matches`.

## Idioms

- `const` makes the *binding* constant, not the array: `b.push` is allowed.
- Prefer `let` in loops that create closures; prefer explicit `Number(x)` / `String(x)` over relying
  on coercion.

## Level up

1. Predict the output when the loop uses `let`, and when `fns.push(() => i)` becomes
   `fns.push(((j) => () => j)(i))`.
2. Add `setTimeout(() => console.log("later"))` and a `Promise.resolve().then(...)`: in which order
   do they print?
