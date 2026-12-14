# Validate a signup form with zod: explanation

## Approach

Describe the accepted shape **once**, as a schema, and let zod both check and normalize:

- `z.string().trim().toLowerCase().email()`: string checks and transforms run in order, so the email
  is cleaned up before it's validated, and `data.email` comes out normalized.
- `z.number().int().min(13).optional()`: `optional()` allows the key to be missing, while `int()`
  rejects `13.5`.
- `z.boolean().default(false)` fills in the missing flag.
- `.strict()` turns unknown keys into an issue instead of silently dropping them.

`safeParse` never throws; on failure, each issue either has a `path` (the field) or, for unknown
keys, a `keys` list. Collect the first path element, de-duplicate with a `Set`, sort.

Trace: `{ email: "nope", password: "short", age: 1.5, zeta: 1 }` produces issues at `email` (not an
email), `password` (too short), `age` (not an int), `age` (below 13) and an unrecognized-keys issue
with `keys: ["zeta"]`, which becomes `["age", "email", "password", "zeta"]`.

## Under the hood

**`flatMap` maps and then joins one level.** The code needs 0, 1 or many field names from each
issue. An issue with a `path` gives 1 name. An issue about unknown keys gives a list of names.
`map` would give one array for each issue, and the result would be an array of arrays. `flatMap`
calls the function for each issue and puts the items of each returned array into one flat array.
It joins exactly one level:

```js
const issues = [{ path: ["age"] }, { path: [], keys: ["zeta", "admin"] }, { path: [] }];
const pick = (i) => (i.path.length ? [String(i.path[0])] : (i.keys ?? ["(input)"]));
issues.map(pick);      // [ [ 'age' ], [ 'zeta', 'admin' ], [ '(input)' ] ]
issues.flatMap(pick);  // [ 'age', 'zeta', 'admin', '(input)' ]
```

This is why each branch returns an array, even for one name. A wrong mental model is "`flatMap`
flattens all levels": it flattens one level. `[[["a"]]].flatMap((x) => x)` is `[ [ 'a' ] ]`, so a
deeper array stays nested.

**`??` replaces only `null` and `undefined`.** The expression `issue.keys ?? ["(input)"]` uses the
right side only when the left side is `null` or `undefined`. The operator `||` uses the right
side for each falsy value: `0`, `""`, `false`, `NaN`, `null` and `undefined`. Compare:

```js
0 ?? "d"           // 0
0 || "d"           // "d"
"" ?? "d"          // ""
undefined ?? "d"   // "d"
```

An issue without a `keys` property has `keys` equal to `undefined`, so the code uses `"(input)"`.
JavaScript has `??` because `||` cannot tell "no value" from "a valid value that is falsy".

**A `Set` removes duplicates and keeps the first-seen order.** `new Set(array)` stores each value
once. The `Set` treats `NaN` as equal to `NaN`, and `0` as equal to `-0`. It remembers the order in
which values entered. `[...set]` turns it back into an array in that order:

```js
[...new Set(["b", "a", "b", "c", "a"])]   // [ 'b', 'a', 'c' ]
new Set([1, "1"]).size                    // 2   a number and a string are different values
```

A field with two issues, such as `age: 1.5` (not whole, and below 13), gives the name `"age"`
two times. The `Set` makes it one time, as the contract says.

**`sort()` with no argument compares text, not numbers.** The default sort converts each item to
a string and compares the UTF-16 code units from left to right. It sorts the array in place and
returns the same array. For field names this gives the order the contract needs. It does not
give numeric order, and uppercase letters come before lowercase letters:

```js
[10, 9, 1, 100].sort()                  // [ 1, 10, 100, 9 ]   "10" < "9" as text
[10, 9, 1, 100].sort((p, q) => p - q)  // [ 1, 9, 10, 100 ]
["b", "a", "B"].sort()                  // [ 'B', 'a', 'b' ]
```

The function sorts the new array from `[...new Set(fields)]`. No other code owns that array, so
the change in place is safe.

## Complexity

O(size of the input) per call. The schema is built once at module load, not per request.

## Alternatives

- Hand-written `typeof` checks work for three fields, but they drift from the documentation, forget
  normalization and rarely reject unknown keys.
- `z.object(...).passthrough()` keeps unknown keys in `data`: useful for proxies, wrong for a signup
  where `admin: true` must never get through.
- `parse` + try/catch works, but `safeParse` makes the failure path an ordinary value.

## Common bugs

- **Checking before normalizing** (`bugs/no-normalize`): `z.string().email()` alone rejects
  `"  Ana@Example.COM "` or stores the unnormalized address. Caught by "normalizes the email".
- **Forgetting `.int()`** (`bugs/age-allows-floats`): `13.5` slips through. Caught by "age must be a
  whole number".
- **Relying on the default object mode** (`bugs/strips-unknown-keys`): zod's default *strips*
  unknown keys, so the call succeeds and `admin: true` silently disappears instead of being reported.
  Caught by "unknown fields are rejected".

## Idioms

- Schemas are values: build them once at module level and reuse them.
- `safeParse` + `result.error.issues` for structured error reporting.
- Test with `toEqual` on the whole result, so extra or missing keys fail the test too.

## Level up

1. Return per-field messages (`{ field, message }[]`) with custom texts via `z.string({ message })`.
2. Add `confirmPassword` and a `.refine()` that reports the mismatch on the right field.
