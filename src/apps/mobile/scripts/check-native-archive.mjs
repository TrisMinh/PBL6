import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { decodePngRgba, evaluateFoundationToggleInk } from './native-device-utils.mjs';

// The historical captures are never substituted by Jest fixtures.
const archive = 'artifacts/agy/plan01/task02';
const clean = 'artifacts/FOUNDATION-SMOKE';
const before = archive + '/rework-01/before-fix';
function checkCapture(dir) {
  return spawnSync(
    process.execPath,
    [
      'scripts/check-visual.mjs',
      'FOUNDATION-SMOKE',
      '--impl-png',
      dir + '/implementation.png',
      '--xml-dump',
      dir + '/uiautomator-dump.xml',
    ],
    { encoding: 'utf8', timeout: 15000 },
  );
}
const log = readFileSync(archive + '/native-case-foundation-smoke.log', 'utf8');
assert.doesNotMatch(log, /DEP0190|DeprecationWarning/);
assert.match(log, /Sẵn sàng[\s\S]*Đã chạm/);
const contaminated = checkCapture(before);
assert.notEqual(contaminated.status, 0);
assert.match(contaminated.stderr, /unexpected-overlay-contamination/);
assert.match(contaminated.stderr, /canvas-pixel-contamination|anchor-obstructed-by-system-ui/);
const current = checkCapture(clean);
assert.equal(current.status, 0, current.stderr);
const clipped = decodePngRgba(readFileSync(archive + '/sol-handoff/clipped-canonical-before.png'));
assert.equal(
  evaluateFoundationToggleInk(clipped, { x: 20, y: 121, width: 120, height: 48 }).valid,
  false,
);
console.log('Verified native capture, negative controls and Maestro log.');
