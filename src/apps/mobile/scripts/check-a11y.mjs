import { readFixture, report } from './fixture.mjs';
const f = readFixture(),
  issues = [];
const roles = {
  Button: 'button',
  EditText: 'textbox',
  ImageView: 'image',
  CheckBox: 'checkbox',
  Switch: 'switch',
  TextView: 'text',
};
if (!f.nodes?.length) issues.push('missing-nodes');
if (f.talkBackVerified && (!f.talkBackServiceEnabled || !f.talkBackEvidence))
  issues.push('unsubstantiated-talkback-claim');
if (
  f.keyboardFocusVerified &&
  !f.nodes.some(
    (n) =>
      n.id === f.focusedNodeId && n.interactive && n.enabled !== false && n.focusable !== false,
  )
)
  issues.push('invalid-keyboard-focus-target');
for (const n of f.nodes) {
  if ((n.interactive || n.meaningful) && !n.accessibilityLabel?.trim())
    issues.push('missing-accessibility-label');
  if (n.observableRole && roles[n.nativeClassName?.split('.').pop()] !== n.observableRole)
    issues.push('fabricated-observable-role');
  if (n.interactive && (n.width < 48 || n.height < 48)) issues.push('small-touch-target');
}
report(issues);
