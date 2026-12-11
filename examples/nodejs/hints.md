## Hint 1
For most files, the number of `\n` bytes is the correct answer. For which type of file is it wrong?

## Hint 2
`fs.createReadStream(path)` is async-iterable: `for await (const chunk of stream)` gives you
Buffers. Count the newline bytes in each chunk. Also keep the LAST byte that you read.

## Hint 3
A file that does not end with a newline has one more line than its newline count. So after the
loop, add 1 if the file is not empty and its last byte is not `0x0a`. An empty file has 0 lines.
