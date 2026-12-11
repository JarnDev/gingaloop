## Hint 1
For each block, ask three questions. Does the code make a new value, or do two names point to the
same value? Does `+` add numbers or join strings? Which `i` does each arrow function see?

## Hint 2
`const b = a` copies the *reference*. `[...a]` makes a new array. When one operand of `+` is a
string, `+` joins strings. `-` always converts its operands to numbers. A `var` loop has one `i`
for the whole loop.

## Hint 3
Line 3 is the hardest. A `var` loop has one `i` for the whole loop. Each arrow function reads
that `i` when it runs, not when it was made. So all three functions see the value of `i` after the
loop ended.
