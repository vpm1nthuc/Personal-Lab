// Uses the browser installed inside the project (.playwright) when there is one.
// Playwright reads the path while loading, so it has to be set before the import.
import fs from 'node:fs';
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('.playwright')) process.env.PLAYWRIGHT_BROWSERS_PATH = fs.realpathSync('.playwright');
export const {chromium, devices, expect} = await import('@playwright/test');

/** Prints local requests that failed or never finished, so a blank page in E2E explains itself. */
export function traceLocal(page, name) {
  const open = new Map(), started = Date.now(), since = () => ((Date.now()-started)/1000).toFixed(1)+' s';
  const local = request => request.url().startsWith('http://127.0.0.1');
  page.on('request',request=>{if (local(request)) open.set(request,since());});
  page.on('requestfinished',request=>open.delete(request));
  page.on('requestfailed',request=>{open.delete(request);if (local(request) && !/ABORTED|DISCONNECTED/.test(request.failure()?.errorText||'')) console.error(name,'request failed',request.url(),request.failure()?.errorText,since());});
  page.on('response',response=>{if (local(response.request()) && response.status()>=400) console.error(name,response.status(),response.url());});
  return () => {for (const [request,at] of open) console.error(name,'request still open',request.url(),'from',at);};
}
