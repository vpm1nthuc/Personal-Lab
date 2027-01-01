// Talks to the script in the user's own Google account (backend/google/tram.gs).
import fs from 'node:fs';
import path from 'node:path';
import {repoRoot} from '../core/home.mjs';
import {loadSecrets} from '../core/secrets.mjs';

export const hubReady = (secrets = loadSecrets()) => !!(secrets.hub.url && secrets.hub.key);
export const hubUrl = value => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(String(value).trim()) ? String(value).trim() : '';

/** @param {string} action @param {object} [data] */
export async function hub(action, data = {}, {secrets = loadSecrets(), request = fetch, timeout = 90e3} = {}) {
  if (!hubReady(secrets)) throw Error('Chưa nối trạm Google. Mở trang cài đặt để nối.');
  let reply;
  // Google answers a POST with a redirect to the result, which fetch follows by itself.
  try {reply = await request(secrets.hub.url, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({...data, action, key: secrets.hub.key}), signal: AbortSignal.timeout(timeout)});}
  catch (error) {throw Error('Trạm Google không trả lời: ' + error.message);}
  const body = await reply.text();
  let result;
  try {result = JSON.parse(body);} catch {throw Error(/accounts\.google|ServiceLogin|<html/i.test(body) ? 'Trạm Google chưa mở đúng quyền. Triển khai lại với "Người có quyền truy cập" là "Bất kỳ ai".' : 'Trạm Google trả về nội dung lạ (HTTP ' + reply.status + ').');}
  if (!result.ok) throw Error('Trạm Google: ' + result.error);
  return result;
}

/** The Facebook mail checks already exist for the group inbox, so the script borrows them instead of keeping a second copy. */
export function buildHub(key, root = repoRoot) {
  const read = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');
  const bridge = read('frontend/assets/group-inbox/mail-bridge.gs');
  const take = pattern => {const found = bridge.match(pattern);if (!found) throw Error('Không ghép được mã trạm: ' + pattern);return found[0].trimEnd();};
  const shared = [...['NEW_NOTICE', 'OTHER_NOTICE', 'CTA', 'INVITE'].map(name => take(new RegExp(`^const ${name} = .*$`, 'm'))),
    ...['textLimit_', 'groupKey_', 'decodeHtml_', 'plainHtml_', 'canonicalPost_', 'emailAddress_', 'authenticatedMail_', 'excerpt_'].map(name => take(new RegExp(`^function ${name}\\([\\s\\S]*?\\n\\}\\n`, 'm')))].join('\n');
  return read('backend/google/tram.gs').replace("'__LAB_PAIR_KEY__'", () => JSON.stringify(key)).replace('// __SHARED__', () => shared);
}
