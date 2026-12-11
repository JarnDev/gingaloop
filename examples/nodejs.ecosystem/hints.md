## Hint 1
"Each instance has its own store" tells you *where* the store variable must be. The tests make two
apps. What happens to a variable at module level?

## Hint 2
Make the `Map` and the id counter inside `buildApp()`. Check the bodies with a zod schema
(`z.object({ title: z.string().trim().min(1).max(100) })`). Set the status codes with
`reply.code()`.

## Hint 3
`req.params.id` is a string, and `Map` keys `1` and `"1"` are different keys. Convert the id
with `Number(...)` before `store.get`. After an error reply, `return` the result of
`reply.code(400).send(...)`, so that the handler stops.
