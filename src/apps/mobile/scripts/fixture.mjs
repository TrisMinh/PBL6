import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
export const main = (url) => process.argv[1] && url === pathToFileURL(process.argv[1]).href;
export function readFixture() {
  const i = process.argv.indexOf('--fixture');
  if (i < 0) throw Error('Provide --fixture <file>');
  return JSON.parse(fs.readFileSync(process.argv[i + 1], 'utf8'));
}
export function report(findings) {
  if (findings.length) {
    console.error(JSON.stringify(findings));
    process.exitCode = 1;
  } else console.log('PASS');
}
