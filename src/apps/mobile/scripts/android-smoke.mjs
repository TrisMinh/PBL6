export function evaluateColdStorageProof(first, second) {
  const valid = (p) =>
    p?.snapshotPersisted === true &&
    p.snapshotBytes > 0 &&
    Number.isInteger(p.coldLaunchCount) &&
    p.coldLaunchCount > 0 &&
    Number.isFinite(p.firstLaunchAt);
  return {
    ok:
      valid(first) &&
      valid(second) &&
      first.firstLaunchAt === second.firstLaunchAt &&
      second.coldLaunchCount > first.coldLaunchCount,
  };
}

import { main } from './fixture.mjs';
import { getOnlineAdbDevices } from './run-case.mjs';
import { dumpUiAutomatorHierarchy } from './native-device-utils.mjs';

if (main(import.meta.url)) {
  const { devices, error } = getOnlineAdbDevices({ serial: process.env.ANDROID_SERIAL });
  if (devices.length !== 1) throw Error(error || 'Set ANDROID_SERIAL to choose a device');
  const { nodes } = dumpUiAutomatorHierarchy('adb', devices[0], 160, { timeout: 10000 });
  const app = nodes.filter((n) => ['vn.blue.mobile', 'host.exp.exponent'].includes(n.packageName));
  if (!app.some((n) => /^(screen|driver|auth|booking|home|guest|foundation|search)\./.test(n.id)))
    throw Error('Open BLUE Mobile first');
  console.log('Android UI detected on', devices[0]);
}
