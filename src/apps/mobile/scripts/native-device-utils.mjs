import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import png from 'pngjs';

export function runAdb(bin, serial, args, { timeout = 8000 } = {}) {
  const result = spawnSync(bin, ['-s', serial, ...args], {
    timeout,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 8388608,
  });
  const timedOut = result.error?.code === 'ETIMEDOUT';
  return {
    ...result,
    timedOut,
    status: timedOut ? 124 : result.status,
    stderr: (result.stderr || '') + (timedOut ? '[runAdb:timeout]' : result.error?.message || ''),
  };
}
export function dumpUiAutomatorHierarchy(bin, serial, density, options) {
  const r = runAdb(bin, serial, ['exec-out', 'uiautomator', 'dump', '/dev/tty'], options);
  if (r.timedOut) throw Error('[dumpUiAutomatorHierarchy:timeout]');
  if (r.status !== 0) throw Error(r.stderr);
  const xml = r.stdout.slice(0, r.stdout.lastIndexOf('</hierarchy>') + 12);
  return { xml, nodes: parseUiAutomatorXml(xml, density) };
}
export function parseUiAutomatorXml(xml, density = 160) {
  if (!(density > 0) || !xml.includes('</hierarchy>')) throw Error('Invalid hierarchy or density');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return Array.from(doc.getElementsByTagName('node')).flatMap((n) => {
    const get = (k) => n.getAttribute(k) || '';
    const bounds = get('bounds').match(/-?\d+/g);
    if (bounds?.length !== 4) return [];
    const [x, y, right, bottom] = bounds.map((v) => (Number(v) * 160) / density);
    return [
      {
        id: get('resource-id').split(':id/').pop(),
        className: get('class'),
        packageName: get('package'),
        text: get('text'),
        contentDesc: get('content-desc'),
        x,
        y,
        width: right - x,
        height: bottom - y,
      },
    ];
  });
}
export function buildHarnessCaseUriArg(id, hideBars, fault) {
  const args = new URLSearchParams({ hideBars: hideBars ? '1' : '0' });
  if (fault) args.set('nativeFault', fault);
  return (
    "'bluemobile://debug/case/" + encodeURIComponent(id).replaceAll("'", '%27') + '?' + args + "'"
  );
}
const settings = [
  'system/font_scale',
  'global/policy_control',
  'secure/immersive_mode_confirmations',
  'global/window_animation_scale',
  'global/transition_animation_scale',
  'global/animator_duration_scale',
];
function shell(bin, id, ...args) {
  const r = runAdb(bin, id, ['shell', ...args]);
  if (r.status !== 0) throw Error(r.stderr);
  return r.stdout.trim();
}
function snapshot(bin, id) {
  const display = {};
  for (const k of ['size', 'density']) {
    const data = shell(bin, id, 'wm', k);
    if (!/Physical (size|density): \d+/.test(data)) throw Error('Missing display ' + k);
    display[k] = data.match(/Override \w+: ([\dx]+)/)?.[1] ?? 'reset';
  }
  const values = settings.map((k) => shell(bin, id, 'settings', 'get', ...k.split('/')));
  return { id, display, values };
}
export function saveDeviceRecoveryState(bin, id, file) {
  fs.writeFileSync(file, JSON.stringify(snapshot(bin, id)), { flag: 'wx' });
}
export function restoreAndVerifyDeviceState(bin, id, file) {
  const prev = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (prev.id !== id) throw Error('Device mismatch');
  const cur = snapshot(bin, id);
  for (const k of ['size', 'density'])
    if (prev.display[k] !== cur.display[k]) shell(bin, id, 'wm', k, prev.display[k]);
  settings.forEach((k, i) => {
    const v = prev.values[i];
    if (v === cur.values[i]) return;
    shell(
      bin,
      id,
      'settings',
      v === 'null' ? 'delete' : 'put',
      ...k.split('/'),
      ...(v === 'null' ? [] : [v]),
    );
  });
  const verified = JSON.stringify(snapshot(bin, id)) === JSON.stringify(prev);
  if (verified) fs.unlinkSync(file);
  return { verified };
}
export function validateNativeWindowTelemetry(t, spec) {
  return (
    !!t &&
    t.source === 'WindowManager.currentWindowMetrics+decorView.rootWindowInsets' &&
    ['width', 'height'].every(
      (k) =>
        t.windowBoundsPx?.[k] > 0 &&
        t.windowBoundsPx[k] === Math.round((spec[k] * spec.density) / 160),
    ) &&
    t.density === spec.density &&
    t.fontScale === Number(spec.fontScale) &&
    ['top', 'bottom', 'left', 'right'].every(
      (k) => Number.isFinite(t.systemBarsInsetsPx?.[k]) && t.systemBarsInsetsPx[k] >= 0,
    ) &&
    ['statusBarVisible', 'navigationBarVisible'].every((k) => typeof t[k] === 'boolean')
  );
}
export function requireNativeWindowTelemetry(profile, hideBars) {
  const t = profile.nativeWindowMetrics;
  if (
    !validateNativeWindowTelemetry(t, profile) ||
    hideBars === (t.statusBarVisible || t.navigationBarVisible)
  )
    throw Error('Window metrics mismatch');
  return t;
}
export function detectHierarchyOverlayContamination(nodes, caseId) {
  return nodes.filter(
    (n) =>
      (n.packageName && n.packageName !== 'vn.blue.mobile') ||
      n.className?.includes('ComposeView') ||
      [n.text, n.contentDesc].includes('Tools') ||
      (caseId === 'FOUNDATION-SMOKE' &&
        n.id &&
        !/^(foundation\.|screen\.FOUNDATION-SMOKE$)/.test(n.id)),
  );
}
export function detectCanvasPixelContamination(
  data,
  width,
  height,
  boxes,
  _mask,
  _region,
  { bgR = 255, bgG = 255, bgB = 255 } = {},
) {
  let outsideContaminatedPixels = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = 4 * (width * y + x);
      if (data[i] === bgR && data[i + 1] === bgG && data[i + 2] === bgB) continue;
      if (!boxes.some((b) => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height))
        outsideContaminatedPixels++;
    }
  return { outsideContaminatedPixels };
}
export const decodePngRgba = (buffer) => png.PNG.sync.read(buffer);
export function evaluateFoundationToggleInk(image, b) {
  const rows = new Set(),
    cols = new Set();
  for (let y = b.y + 4; y < b.y + b.height - 4; y++)
    for (let x = b.x + 6; x < b.x + b.width - 6; x++) {
      const i = (y * image.width + x) * 4;
      if (image.data[i] > 212 && image.data[i + 1] > 212 && image.data[i + 2] > 212) {
        rows.add(y);
        cols.add(x);
      }
    }
  return { valid: rows.size >= 8 && cols.size >= 24 && rows.size < b.height - 8 };
}
