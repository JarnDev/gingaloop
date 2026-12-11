## Hint 1
Do two separate steps: find the words, then join them in reverse order. How can you refer to a word
without a copy of it?

## Hint 2
Read `s` one time. Put each word into a vector as a `std::string_view`, and skip each sequence of
spaces. Then make the result from the vector, from the last word to the first.

## Hint 3
A sequence of spaces makes empty words. Push a word only when it has at least one character
(`j > i`). Example: `"a  b"` has 2 words, not 3. `s` is a `std::string_view`, so
`s.substr(i, j - i)` does not copy the characters.
