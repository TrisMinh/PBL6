import { main, readFixture, report } from './fixture.mjs';
export function collectLayoutElements(id, nodes, geometry, viewport = {}) {
  const wanted = new Map(
    geometry.anchors.filter((a) => !a.id.startsWith('screen.')).map((a) => [a.id, a]),
  );
  if (id === 'FIGMA-64-634')
    for (const key of ['auth.login.rememberGroup', 'auth.login.forgotPassword'])
      if (!wanted.has(key)) wanted.set(key, { id: key });
  const elements = [],
    missingIds = [];
  for (const [key, anchor] of wanted) {
    const el = nodes.find(
      (n) =>
        n.id === key &&
        n.height >= Math.max(1, (anchor.height ?? 0) - 2) &&
        n.width > 0 &&
        (viewport.top === undefined || n.y > viewport.top) &&
        (viewport.bottom === undefined || n.y + n.height < viewport.bottom),
    );
    if (!el) missingIds.push(key);
    else elements.push({ ...el, parentId: anchor.parentId });
  }
  return { elements, missingIds };
}
export function evaluateLayoutFixture({ profiles }) {
  const findings = [];
  if (!profiles?.length) findings.push({ code: 'missing-profiles' });
  for (const p of profiles ?? []) {
    const fail = (code, id) => findings.push({ code, id, profile: p.name });
    const { top = 0, left = 0, right = 0, bottom = 0 } = p.contentInsets ?? {};
    for (const frame of [p, ...(p.scrollSnapshots ?? [])]) {
      const els = frame.elements ?? [];
      if (!els.length) fail('empty-profile-elements');
      if (frame.missingIds?.length) fail('missing-profile-elements', frame.missingIds);
      if (frame.unexpectedOverlayNodes?.length) fail('unexpected-overlay-contamination');
      els.forEach((a, i) => {
        if (!(
          a.width > 0 &&
          a.height > 0 &&
          a.x >= left &&
          a.y >= top &&
          a.x + a.width <= p.viewportWidth - right &&
          a.y + a.height <= p.viewportHeight - bottom
        ))
          fail('outside-viewport', a.id);
        for (const b of els.slice(0, i))
          if (
            a.parentId === b.parentId &&
            a.x < b.x + b.width &&
            b.x < a.x + a.width &&
            a.y < b.y + b.height &&
            b.y < a.y + a.height
          )
            fail('sibling-overlap', [a.id, b.id]);
      });
    }
  }
  return { findings, verdict: findings.length ? 'FAIL' : 'PASS' };
}
export function captureLayoutHierarchy(read, recover) {
  for (let i = 0; ; i++) {
    try {
      return read();
    } catch (err) {
      if (i === 2) throw err;
      recover(err);
    }
  }
}
export function buildLayoutSwipe(nodes, { density, logicalCanvas, contentInsets }) {
  const view = nodes.find(
    (n) => n.packageName === 'vn.blue.mobile' && n.className === 'android.widget.ScrollView',
  );
  if (!view) throw Error('App ScrollView missing');
  const start = Math.max(view.y, contentInsets.top),
    end = Math.min(view.y + view.height, logicalCanvas.height - contentInsets.bottom);
  const x = view.x + view.width / 2,
    dy = (end - start) / 4;
  if (dy <= 0) throw Error('ScrollView not visible');
  return [
    'shell',
    'input',
    'swipe',
    ...[x, end - dy, x, start + dy].map((v) => String(Math.round((v * density) / 160))),
    '400',
  ];
}
export function isLoginProfileReady(nodes, spec, insets) {
  const key = [
    'auth.login.profile.w' + spec.width,
    'f' + Number(spec.fontScale),
    'bars' + Number(!spec.hideBars),
    'top' + insets.top,
  ].join('.');
  return nodes.some((n) => n.id === key);
}
export function remainingProfileBudget(deadline, now = Date.now) {
  const remaining = deadline - now();
  if (remaining <= 0) throw Error('Profile deadline exceeded');
  return Math.min(remaining, 8000);
}
if (main(import.meta.url)) report(evaluateLayoutFixture(readFixture()).findings);
