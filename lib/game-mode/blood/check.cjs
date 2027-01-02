const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
(async () => {
  const { hashSeed, seededRandom } = await import(pathToFileURL(process.argv[2]).href);
  const expected = [];
  for (const seed of ['', 'a', 'matura', '123', 'test-42']) {
    expected.push(hashSeed(seed));
    const random = seededRandom(seed);
    for (let i = 0; i < 10; i++) expected.push(random() * 4294967296);
  }
  const actual = execFileSync(process.env.PORT_BIN, {encoding:'utf8'}).trimEnd().split('\n').map(Number);
  assert.deepEqual(actual, expected);
  console.log('game: 55 usporedba prošla');
})().catch(err => { console.error(err); process.exitCode = 1; });
