// Keys live in one file beside the private data, never in the repository, a log line or an error message.
import {checkHome, readJson, writeJson} from './home.mjs';

/** gemini, groq: free AI keys · hub: address and pairing key of the script in the user's Google account */
const empty = {gemini: '', groq: '', hub: {url: '', key: '', hook: ''}};
export function loadSecrets() {
  const saved = readJson('khoa.json', {});
  return {...empty, ...saved, hub: {...empty.hub, ...saved.hub}};
}
export function saveSecrets(change) {
  checkHome();
  const now = loadSecrets(), next = {...now, ...change, hub: {...now.hub, ...change.hub}};
  writeJson('khoa.json', next);
  return next;
}
/** Removes every stored key from a text that may be shown or logged. */
export function hide(text, secrets = loadSecrets()) {
  return [secrets.gemini, secrets.groq, secrets.hub.key, secrets.hub.hook].filter(item => item?.length > 7).reduce((out, item) => out.replaceAll(item, '***'), String(text));
}
