# A filterable list: explanation

## Approach

There's exactly **one** piece of state, the query, held by a **controlled** input
(`value={query}` + `onChange`). Everything else is *derived* on every render: the trimmed lowercase
query, the visible items, the counts, and whether to show the list or `No matches`. Nothing derived
is stored in state, so nothing can go out of sync.

`useId()` links the `<label>` to the input, which is good for accessibility and is how the tests find
it (`getByLabelText("Search")`). The status line uses `role="status"`, so screen readers announce
the count.

Trace: items `Apple, Banana, Cherry`, typing `an` goes `a`, then `an`. After each keystroke React
re-renders; `"an"` keeps only `banana`, so the result is `Banana` and `Showing 1 of 3`.

## Under the hood

**React runs your component function again after each state change.** The function
`FilterableList` is an ordinary function. React calls it to get the description of the screen.
When `setQuery` stores a new value, React calls the function again. The call returns the new
screen description. `useState` returns the saved value, and every other variable in the function
(`q`, `visible`) is new in each call. Nothing in the function remembers the last call. That is why
the derived values cannot go out of date: they are computed again from `query` and `items`.
For typing `an`, with the filter as the test checks it:

```
keystroke   query   q      visible (from Apple, Banana, Cherry)   status
(start)     ""      ""     Apple, Banana, Cherry                  Showing 3 of 3
"a"         "a"     "a"    Apple, Banana                          Showing 2 of 3
"n"         "an"    "an"   Banana                                 Showing 1 of 3
```

A wrong mental model is "`onChange` updates the list". `onChange` only stores the text. The list
changes because the next call of the function computes it from the new text.

**A controlled input shows what the state says.** With `value={query}`, the input shows the `query`
value that the last call of the function used. When the user types, `onChange` runs with the new
text in `e.target.value`, and `setQuery` stores it. The screen changes only after React calls the
function again. An input without `value` is "uncontrolled": the browser keeps the text, and React
does not know it until you read it. That is why the bug `filter-on-submit` does nothing while you
type.

**`includes("")` is `true`, and `0` is falsy.** Two plain JavaScript rules remove the special
cases. Each string contains the empty string, so an empty query matches all items. And `0` is
false in a condition, so `visible.length ? list : "No matches"` shows the message exactly when
no item matches:

```js
"Apple".includes("")            // true
[].length ? "list" : "No matches"   // "No matches"
```

The code trims the query before it uses it. The text `"  APP "` becomes `"app"`, which is
inside `"apple"`. Without `trim()`, the text `" app"` is not inside `"apple"`, and the list is
empty.

## Complexity

O(n · m) per render (n items, m = item length) for the `includes` checks, which is fine for UI
lists. For thousands of items, wrap the filter in `useMemo` and debounce the input.

## Alternatives

- Storing `visible` in state and updating it in `onChange` duplicates information and goes stale
  when `items` changes.
- An uncontrolled input read via a ref on submit is simpler, but it only filters after Enter (see
  the bugs).
- `useDeferredValue(query)` keeps typing smooth on huge lists while filtering in the background.

## Common bugs

- **Case-sensitive matching** (`bugs/case-sensitive`): `APP` doesn't find `Apple`. Caught by "filters
  case-insensitively".
- **No empty state** (`bugs/no-empty-state`): an empty `<ul>` and no message. Caught by "shows No
  matches when nothing matches".
- **Filtering on submit** (`bugs/filter-on-submit`): an uncontrolled input + `onSubmit` looks
  equivalent, but nothing happens while typing. Caught by "filters as you type".

## Idioms

- Controlled inputs, derived values, and no state for what can be computed.
- `useId` for label/input pairs; query the DOM by role and label in tests.
- `userEvent.type` over `fireEvent.change`: it simulates real keystrokes.

## Level up

1. Highlight the matching part of each item with `<mark>`.
2. Load the items from a `fetchItems()` prop with loading and error states, cancelling stale
   requests.
