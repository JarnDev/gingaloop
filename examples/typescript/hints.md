## Hint 1
Do two steps: count the words, then rank the different words. For the count, only how many times
each word occurs matters, not where. When two words have the same count, which word comes first?

## Hint 2
Make the text lowercase with `toLowerCase()`. Find the words with a global regex (`/[a-z']+/g`) and
count them in a `Map<string, number>`: it finds the count of a word in one step, without a scan of
all words. Then sort the entries: compare the counts first, then the words.

## Hint 3
Sort with one comparator: `b[1] - a[1]` compares the counts. When that is 0, compare the words
with `<` and `>`, so that the order is the same on each machine.
