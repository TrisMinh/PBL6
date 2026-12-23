import fs from 'node:fs';
import { readFixture, report } from './fixture.mjs';
import {
  decodePngRgba,
  parseUiAutomatorXml,
  detectHierarchyOverlayContamination,
  detectCanvasPixelContamination,
  evaluateFoundationToggleInk,
} from './native-device-utils.mjs';
const args = process.argv.slice(2);
const issues = [];
if (args.includes('--fixture')) {
  const { reference, geometry, measured } = readFixture();
  if (!geometry.anchors.length) issues.push('empty-geometry');
  for (const key of ['width', 'height'])
    if (measured.logicalCanvas[key] !== reference.viewport[key])
      issues.push('canvas-size-mismatch');
  for (const a of geometry.anchors) {
    const box = measured.anchors[a.id];
    if (
      !box ||
      !['x', 'y', 'width', 'height'].every((k) => Math.abs(a[k] - box[k]) <= geometry.toleranceDp)
    )
      issues.push('anchor-offset-exceeded: ' + a.id);
  }
} else {
  const id = args[0];
  if (!/^[A-Z0-9-]+$/.test(id)) throw Error('Invalid case ID');
  const content = (flag, file) =>
    fs.readFileSync(
      args.includes(flag) ? args[args.indexOf(flag) + 1] : 'artifacts/' + id + '/' + file,
    );
  const image = decodePngRgba(content('--impl-png', 'implementation.png'));
  const nodes = parseUiAutomatorXml(content('--xml-dump', 'uiautomator-dump.xml').toString());
  if (args.includes('--fault-contaminate-overlay'))
    nodes.push({ packageName: 'com.android.systemui' });
  if (detectHierarchyOverlayContamination(nodes, id).length)
    issues.push('unexpected-overlay-contamination');
  if (id === 'FOUNDATION-SMOKE') {
    const boxes = ['foundation.anchor', 'foundation.status', 'foundation.toggle']
      .map((key) => nodes.find((n) => n.id === key))
      .filter(Boolean);
    if (boxes.length !== 3) issues.push('missing-foundation-elements');
    if (
      detectCanvasPixelContamination(image.data, image.width, image.height, boxes)
        .outsideContaminatedPixels
    )
      issues.push('canvas-pixel-contamination');
    const button = boxes.find((n) => n.id === 'foundation.toggle');
    if (!button || !evaluateFoundationToggleInk(image, button).valid)
      issues.push('clipped-toggle-label');
  }
}
report(issues);
