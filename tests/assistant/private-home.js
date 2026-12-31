// Imported first by tests that touch the assistant, so none of them ever reads or writes the user's real folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
export const testHome = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-test-'));
process.env.LAB_AGENT_HOME = testHome;
process.on('exit', () => fs.rmSync(testHome, {recursive: true, force: true}));
