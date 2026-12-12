// Download all three parquet splits of 0xn0cta/bugbounty-hunter-v1 and write full.json.
// The HF rows API rate-limits (HTTP 429) after ~300 pages, so read the parquet files directly.
// Requires: Node 18+ and `npm i hyparquet` in this folder (pure JS, handles SNAPPY, which these files use).
// Output: full.json = [{split, i, u, a}], 52,743 rows (train 42,194, validation 5,274, test 5,275).
import fs from 'fs';
import { parquetReadObjects } from 'hyparquet';

const rows = [];
for (const split of ['train', 'validation', 'test']) {
  const file = `${split}.parquet`;
  if (!fs.existsSync(file)) {
    const url = `https://huggingface.co/datasets/0xn0cta/bugbounty-hunter-v1/resolve/main/data/${split}-00000-of-00001.parquet`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} -> ${r.status}`);
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  const b = fs.readFileSync(file);
  const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  const objs = await parquetReadObjects({ file: ab, columns: ['user', 'assistant'] });
  objs.forEach((x, i) => rows.push({ split, i, u: x.user, a: x.assistant }));
  console.log(split, objs.length);
}
fs.writeFileSync('full.json', JSON.stringify(rows));
console.log('total', rows.length);
