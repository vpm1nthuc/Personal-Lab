// Is the watcher on, and how to start or stop it from the setup page.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {alive, file, readJson, repoRoot, writeJson} from './home.mjs';

/** A process number alone may have been reused by another program, so the last sign of life must be recent too. */
export function running(now = Date.now()) {
  const last = readJson('truc.json', null);
  return !!last && now - last.at < 45 * 60e3 && alive(last.pid);
}
export const beat = () => writeJson('truc.json', {pid: process.pid, at: Date.now()});
export const leave = () => fs.rmSync(file('truc.json'), {force: true});
export const askStop = () => fs.writeFileSync(file('dung-truc'), '');
export const mustStop = () => fs.existsSync(file('dung-truc'));
export const clearStop = () => fs.rmSync(file('dung-truc'), {force: true});

export function start() {
  if (running()) return;
  clearStop();
  const script = path.join(repoRoot, 'backend/tro-ly/truc.mjs');
  // A hidden console of its own: it outlives the setup window, and the programs it calls open no windows either.
  if (process.platform === 'win32') {
    const quote = value => `'${value.replaceAll("'", "''")}'`;
    return spawn('powershell', ['-NoProfile', '-Command', `Start-Process -WindowStyle Hidden -WorkingDirectory ${quote(repoRoot)} -FilePath ${quote(process.execPath)} -ArgumentList ${quote(`"${script}"`)}`], {stdio: 'ignore', windowsHide: true}).on('error', () => {});
  }
  spawn(process.execPath, [script], {cwd: repoRoot, detached: true, stdio: 'ignore'}).on('error', () => {}).unref();
}
