// PreToolUse hook. The model only presses the button: this file decides what is really sent to Gmail.
// It allows one kind of call per run and replaces every argument with the plan written by code.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

/** @returns {{allow:boolean, reason:string, input?:object}} */
export function decide(plan, call) {
  const short = String(call.tool_name || '').replace(/^mcp__.*__/, '');
  if (!plan || short !== plan.tool) return {allow: false, reason: 'Công cụ này không có trong kế hoạch của lần chạy.'};
  // Searching reads only, so the question stays the model's own; the mark proves that a search really ran.
  if (plan.tool === 'search_threads') return {allow: true, reason: 'Chỉ tìm kiếm.', input: undefined};
  if (plan.tool === 'send_message') {
    const to = [...(plan.input.to || []), ...(plan.input.cc || []), ...(plan.input.bcc || [])];
    if (!to.length || to.some(address => !plan.allowed.includes(address))) return {allow: false, reason: 'Người nhận không nằm trong danh sách được phép.'};
  }
  return {allow: true, reason: 'Nội dung lấy từ kế hoạch do code tạo.', input: plan.input};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let result;
  try {
    const call = JSON.parse(fs.readFileSync(0, 'utf8')), plan = JSON.parse(fs.readFileSync(process.env.LAB_MAIL_PLAN || '', 'utf8'));
    result = plan.tool !== 'search_threads' && fs.existsSync(process.env.LAB_MAIL_PLAN + '.used') ? {allow: false, reason: 'Kế hoạch này đã được dùng.'} : decide(plan, call);
    if (result.allow) fs.writeFileSync(process.env.LAB_MAIL_PLAN + '.used', '');
  } catch (error) {result = {allow: false, reason: 'Không đọc được kế hoạch gửi thư: ' + error.message};}
  process.stdout.write(JSON.stringify({hookSpecificOutput: {hookEventName: 'PreToolUse', permissionDecision: result.allow ? 'allow' : 'deny',
    permissionDecisionReason: result.reason, ...(result.input ? {updatedInput: result.input} : {})}}));
}
