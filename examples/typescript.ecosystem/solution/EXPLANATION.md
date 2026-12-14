# Parse analytics events: explanation

## Approach

One schema per event variant, combined with `z.discriminatedUnion("type", [...])`: zod reads `type`
first and validates against the matching variant only, which is faster and gives clearer errors
than trying every variant. The static type comes from the same schema
(`type Event = z.infer<typeof EventSchema>`), so the type and the runtime check can't drift apart.

Each line has two failure modes, handled separately: `JSON.parse` throws on malformed text (caught,
index rejected), and `safeParse` returns `success: false` for well-formed JSON that isn't an event.
Valid events come from `result.data`, which also drops unknown fields (zod's default object mode).

Trace: `'{"type":"purchase","sku":"","cents":5}'` parses as JSON, the union picks the purchase
variant by `type`, and `sku: min(1)` fails, so index 2 is rejected.

## Under the hood

**`JSON.parse` has two outcomes, and valid JSON is not a valid event.** `JSON.parse` throws a
`SyntaxError` when the text is not JSON. When the text is JSON, it returns whatever value the text
describes, with no check on its shape:

```js
JSON.parse("{")                              // throws SyntaxError
JSON.parse("null")                           // null
JSON.parse("[]")                             // []
JSON.parse('{"type":"scroll"}')              // { type: 'scroll' }
JSON.parse('{"type":"click","x":1e400,"y":1}') // { type: 'click', x: Infinity, y: 1 }
```

The last line shows a surprise. The number `1e400` is too large for a JavaScript number, so it
becomes `Infinity`. A check for "is a number" passes `Infinity`. This is why the schema uses
`z.number().finite()`. A wrong mental model is "if parsing works, the data is good". Parsing
checks only the syntax. The code needs two separate steps: `try`/`catch` for syntax, and
`safeParse` for shape. This is also why the rejected indexes come from two places.

**TypeScript types are erased before the program runs.** `tsc` checks types, then removes them.
The running program has no `Event` type, so it cannot check anything with it. `JSON.parse`
returns the type `any`, which tells `tsc` to stop checking:

```ts
const bad: Event = JSON.parse('{"type":"scroll"}'); // compiles, no error
console.log(bad.type);                              // prints "scroll"
```

Here `bad` has the type `Event`, but the value is not an event. So the check must be code that
runs: the zod schema. `z.infer` reads the schema and gives the matching type, so the one schema
makes both the runtime check and the type. They cannot differ. If you write `unknown` instead of
`any`, `tsc` forces you to check first: `v.type` on an `unknown` value is the error
`TS2571: Object is of type 'unknown'`. The code uses `let value: unknown` for this reason.

**A union type needs a check before you read a field of one variant.** `Event` is a union of two
object shapes. The field `type` is in both, and it has a different literal value in each, so
it tells them apart (this is a "discriminated" union). `tsc` allows only the fields that both
variants have, until a check on `type` narrows the union:

```ts
function f(e: Event) {
  e.x;                          // error TS2339: Property 'x' does not exist on type 'Event'
  if (e.type === "click") e.x;  // ok: e is the click variant here
  else e.sku;                   // ok: e is the purchase variant here
}
```

`z.discriminatedUnion("type", [...])` uses the same idea at run time. It reads `type` first and
then checks the value against the one variant with that `type` (see Approach). A `type` of
`"scroll"` matches no variant, so the line is rejected. The extra field `debug` in the README
example does not stop the event: the output has only the fields in the schema.

## Complexity

O(total input size). The schemas are built once at module load.

## Alternatives

- `z.union([Click, Purchase])` works too, but it tries each variant in turn, and its error says "no
  variant matched" instead of pointing at the field.
- Hand-written type guards (`v is Event`) duplicate the schema in code that TypeScript can't verify
  (see the bugs).
- Throwing on the first bad line is simpler, but one malformed event would then drop a whole batch.

## Common bugs

- **`cents` without `.int()`** (`bugs/cents-allow-floats`): `19.99` gets through. Caught by "cents
  must be a positive whole number".
- **No try/catch around `JSON.parse`** (`bugs/throws-on-bad-json`): one malformed line throws out of
  the whole batch. Caught by "invalid JSON lines are rejected, not thrown".
- **A hand-rolled type guard** (`bugs/hand-rolled-guard`): it checks `"sku" in v` but not that it's a
  non-empty string, and it returns the raw object with extra fields. Caught by "sku must be a
  non-empty string".

## Idioms

- `z.discriminatedUnion` for tagged unions, `z.infer` for the type.
- `safeParse` in loops: failures are values, not exceptions.
- `forEach((line, index) => …)` when the index is part of the result.

## Level up

1. Report *why* each line was rejected (`{ index, reason }`), using `error.issues[0].path`.
2. Add a `version` field and migrate v1 events to v2 with `z.preprocess` or `.transform`.
