/** Copies the real source into public/source, so the published copy cannot drift from what runs. */

import fs from 'node:fs';

const page = fs.readFileSync('src/pages/TransparencyPage.tsx', 'utf8');
const files = [...page.matchAll(/\{ name: '([^']+)', desc:/g)].map((m) => m[1]);
if (files.length < 10) throw new Error('Could not read the file list from TransparencyPage.tsx');

fs.rmSync('public/source', { recursive: true, force: true });
fs.mkdirSync('public/source', { recursive: true });
for (const file of files) fs.copyFileSync(file, `public/source/${file.replaceAll('/', '-')}.txt`);
console.log(`Published ${files.length} source files.`);
