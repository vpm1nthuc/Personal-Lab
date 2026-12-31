// Runs Claude Code in the background with the user's own subscription. No API key is needed.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {home} from '../core/home.mjs';

/** The editor extension ships the program in a folder named after its version, so look it up on every run. */
export function claudePath(env = process.env, root = path.join(os.homedir(), '.vscode/extensions')) {
  if (env.LAB_CLAUDE) return env.LAB_CLAUDE;
  const version = name => name.match(/(\d+)\.(\d+)\.(\d+)/)?.slice(1).map(Number) || [0, 0, 0];
  const found = (fs.existsSync(root) ? fs.readdirSync(root) : []).filter(name => name.startsWith('anthropic.claude-code-'))
    .sort((a, b) => version(b).reduce((sum, n, i) => sum || n - version(a)[i], 0))
    .map(name => path.join(root, name, 'resources/native-binary', process.platform === 'win32' ? 'claude.exe' : 'claude'));
  return found.find(item => fs.existsSync(item)) || 'claude';
}

/** Started from inside another Claude Code session, the child would inherit that session's switches and lose the Gmail connector. */
export const ownEnv = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([name]) => !/^(CLAUDE|MCP_|AI_AGENT)/i.test(name) || /^CLAUDE_(CONFIG_DIR|CODE_OAUTH_TOKEN|CODE_GIT_BASH_PATH)$/i.test(name)));

export class LimitError extends Error {}
const limitText = /usage limit|limit reached|rate limit|hit your .*limit|out of .*usage|overloaded/i;

/**
 * @param {string[]} args
 * @param {{input?:string, timeout?:number, env?:Record<string,string>}} [options]
 */
export function runClaude(args, {input = '', timeout = 240e3, env = {}} = {}) {
  return new Promise((done, fail) => {
    const cwd = path.join(home, 'tam');
    fs.mkdirSync(cwd, {recursive: true});
    const child = spawn(claudePath(), ['-p', '--output-format', 'json', '--no-session-persistence', ...args], {cwd, env: {...ownEnv(), ...env}, windowsHide: true});
    let out = '', err = '';
    const timer = setTimeout(() => {child.kill();fail(Error('Claude không trả lời sau ' + timeout / 1000 + ' giây.'));}, timeout);
    child.stdout.on('data', chunk => {out += chunk;});
    child.stderr.on('data', chunk => {err += chunk;});
    child.on('error', error => {clearTimeout(timer);fail(Error('Không mở được Claude Code: ' + error.message));});
    child.on('close', () => {
      clearTimeout(timer);
      let reply;
      try {reply = JSON.parse(out);} catch {fail(new (limitText.test(out + err) ? LimitError : Error)('Claude trả về nội dung không đọc được: ' + (err || out).slice(0, 300)));return;}
      if (reply.is_error) fail(new (limitText.test(String(reply.result)) ? LimitError : Error)('Claude báo lỗi: ' + String(reply.result || reply.subtype).slice(0, 300)));
      else done(reply);
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

/** Everything that counts against the plan: fresh input, cached input and output. */
export const tokens = reply => ({in: ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens'].reduce((sum, name) => sum + (reply.usage?.[name] || 0), 0), out: reply.usage?.output_tokens || 0});

/**
 * Asks for structured data. The model gets no tools and no connectors, so text from a job post
 * or an article can at worst produce a wrong answer; it can never act on anything.
 * @param {{system:string, input:string, schema:object, model:string, effort?:string, timeout?:number, onUsage?:(used:{in:number,out:number})=>void}} request
 */
export async function ask({system, input, schema, model, effort = 'medium', timeout, onUsage}) {
  const reply = await runClaude(['--restricted', '--strict-mcp-config', '--tools', '', '--system-prompt', system, '--json-schema', JSON.stringify(schema), '--model', model, '--effort', effort], {input, timeout});
  onUsage?.(tokens(reply));
  if (!reply.structured_output) throw Error('Claude không trả về dữ liệu đúng khuôn.');
  return reply.structured_output;
}
