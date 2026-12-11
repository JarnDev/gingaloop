## Hint 1
To encode, go through the string and find each position where the character changes. What must you
do after the loop ends?

## Hint 2
To encode, keep the current character and its count. Add `char + str(count)` to the result each
time the character changes, and one more time at the end. To decode, read one character. Then read
ALL the digits after it.

## Hint 3
A count can have more than one digit: `a12` is 12 `a` characters. After a character, read digits
until a character is not a digit (`str.isdigit()`). An empty count or a count of 0 is an error.
