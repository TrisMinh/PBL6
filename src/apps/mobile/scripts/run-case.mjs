import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { main } from './fixture.mjs';

export function getOnlineAdbDevices({
  serial,
  spawn = spawnSync,
  wait = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 350),
  bin = 'adb',
} = {}) {
  const diagnostics = [];
  function call(args) {
    const r = spawn(bin, args, { timeout: 5000, windowsHide: true, encoding: 'utf8' });
    diagnostics.push({
      status: r.status,
      stdout: r.stdout,
      stderr: r.stderr,
      errorCode: r.error?.code,
    });
    return r;
  }
  let error = 'No online Android device';
  for (let i = 0; i < 3; i++) {
    if (i) wait();
    const r = call(['devices']);
    if (r.status !== 0) {
      error = r.stderr || r.error?.message || 'ADB unavailable';
      continue;
    }
    const list = [...r.stdout.matchAll(/^(\S+)\s+device\s*$/gm)].map((m) => m[1]);
    const devices = list.filter((id) => {
      if (serial && serial !== id) return false;
      const state = call(['-s', id, 'get-state']);
      return state.status === 0 && state.stdout.trim() === 'device';
    });
    if (devices.length) return { devices, diagnostics };
  }
  return { devices: [], error, diagnostics };
}
if (main(import.meta.url)) {
  const args = process.argv.slice(2);
  const id = args.find((s) => !s.startsWith('--'));
  const file = 'tests/native/cases/' + id + '.yaml';
  if (!/^[A-Z0-9-]+$/.test(id) || !existsSync(file)) throw Error('Unknown case ID: ' + id);
  const home = process.env.MAESTRO_HOME || path.join(homedir(), '.maestro');
  const invocation = {
    shell: false,
    executable: process.platform === 'win32' ? 'java.exe' : 'java',
    args: [
      '-Dfile.encoding=UTF-8',
      '-Dsun.stdout.encoding=UTF-8',
      '-Dsun.stderr.encoding=UTF-8',
      '-cp',
      path.join(home, 'lib', '*'),
      'maestro.cli.AppKt',
      'test',
      file,
    ],
  };
  if (args.includes('--print-invocation')) console.log(JSON.stringify(invocation));
  else {
    const r = spawnSync(invocation.executable, invocation.args, {
      stdio: 'inherit',
      shell: false,
      timeout: 180000,
    });
    if (r.error) throw r.error;
    process.exitCode = r.status ?? 1;
  }
}
