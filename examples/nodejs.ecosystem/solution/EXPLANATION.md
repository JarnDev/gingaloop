# A small todo API with fastify: explanation

## Approach

`buildApp()` is a **factory**: the store (`Map`) and the id counter are created inside it, so every
app, and every test, starts clean. Routes stay thin: validate the body with a zod schema, look the
todo up, then set the status with `reply.code()` and send.

- `z.string().trim().min(1).max(100)` encodes "non-empty after trimming, at most 100" and returns the
  trimmed title, so validation and normalization are the same step.
- Ids come from the URL as strings: `Number("abc")` is `NaN`, which matches no key, so it naturally
  becomes a 404.
- Tests call `app.inject()`, which runs the full request lifecycle (routing, parsing, hooks) in
  memory with no socket.

Trace: `POST /todos {"title":"  buy milk "}` goes to safeParse, which gives `{ title: "buy milk" }`;
the handler creates `{ id: 1, title: "buy milk", done: false }` and replies `201`.

## Under the hood

**Each call of a factory makes new variables, and closures keep them.** Each call of
`buildApp()` runs the function body again. It creates a new `Map` and a new `nextId`. The route
handlers are functions defined inside that body, so they keep a link to the variables of the call
that made them. After `buildApp()` returns, those variables stay alive, because the handlers
still use them:

```
buildApp() call 1:  store1 = Map{}   nextId1 = 1  <── handlers of app 1
buildApp() call 2:  store2 = Map{}   nextId2 = 1  <── handlers of app 2
```

No code outside the handlers can reach `store1`, so the apps cannot affect each other. A variable
at the top of the module is different: it exists once, and all apps share it. This is a small
version of the same rule:

```js
function make() { let id = 1; return () => id++; }
const x = make(), y = make();
x(); x(); y();   // 1, 2, 1   y has its own counter
let g = 1;       // module level: one counter for all
const next = () => g++;
next(); next();  // 1, 2      a second user of `next` would continue at 3
```

The wrong mental model is "a variable inside a function is deleted when the function returns".
JavaScript deletes a variable only when no code can reach it any more. This is why a factory is
the standard way to make independent instances.

**`nextId++` returns the old value, then adds 1.** The postfix form `n++` has two steps. It reads
the current value of `n` as the result of the expression. Then it stores `n + 1`. The prefix
form `++n` does the steps in the other order:

```js
let n = 1;
const a = n++;   // a is 1, n is 2
let k = 1;
const b = ++k;   // b is 2, k is 2
```

In `{ id: nextId++, ... }` the new todo gets the current value, and the counter moves on. The first
todo gets id 1, as the contract says.

**A `Map` finds a key by type and value, and a stored todo is a shared object.** `store.get(1)`
finds the key `1` (a number). `store.get("1")` finds nothing, because the string `"1"` is a
different key. The URL gives `req.params.id` as a string, so the code converts it with `Number`.
`Number` is also permissive: it accepts text that you may not expect.

```js
const m = new Map([[1, "x"]]);
m.get(1)             // "x"
m.get("1")           // undefined   a string is not the number 1
m.get(Number("abc")) // undefined   Number("abc") is NaN, and no id is NaN
```

```
Number("1")    1     found
Number("abc")  NaN   not found
Number("1e0")  1     found      the text "1e0" means 1
Number(" 1")   1     found      spaces are ignored
Number("")     0     not found  no todo has id 0
Number("1.5")  1.5   not found
```

So `GET /todos/1e0` can return todo 1 with this code, and the contract does not cover it. The
`Map` stores a reference to the todo object. `store.get(id)` gives that same object, not a copy.
When the `PATCH` handler runs `todo.done = ...`, it changes the object in the `Map`, and the next
`GET` shows the change. This works because JavaScript passes objects by reference. If the code
returned a copy, the assignment would change only the copy.

## Complexity

O(1) per request (a `Map` lookup). Memory is O(number of todos) per app.

## Alternatives

- fastify's built-in JSON-schema validation (`schema: { body }`) is fast, but its default 400
  payload differs from this contract unless you add a custom error handler.
- A module-level store is simpler, but it leaks state between apps and tests (see the bugs).
- Testing through `listen()` + `fetch` exercises the network stack too, but it's slower and doesn't
  work in an offline sandbox; `inject` is the idiomatic way to test fastify.

## Common bugs

- **Replying 200 on create** (`bugs/create-returns-200`): fastify's default is 200, so `201 Created`
  must be explicit. Caught by "create returns 201 with the new todo".
- **Module-level state** (`bugs/shared-store`): a second app continues the first one's ids. Caught by
  "each app instance has its own store".
- **A truthiness check instead of a schema** (`bugs/truthy-title-check`): `"   "` and `42` are truthy,
  so they pass. Caught by "rejects blank or non-string titles".

## Idioms

- Factory functions for apps (`buildApp()`) make tests independent.
- `reply.code(n).send(body)` and returning it from the handler.
- `app.inject()` for HTTP tests; assert status **and** body together.

## Level up

1. Add `GET /todos?done=true&limit=10&cursor=…` with cursor pagination.
2. Make `POST` idempotent with an `Idempotency-Key` header (the same key returns the same todo).
