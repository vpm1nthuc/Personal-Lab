// One place for every Claude address and model name used in the Lab.
export const claudeLinks = {
  chat:'https://claude.ai/new',
  code:'https://claude.ai/code',
  usage:'https://claude.ai/settings/usage',
};
/** Suggestions only: any model id can be typed. */
export const claudeModels = [
  ['claude-opus-5-6','Claude Opus 5.6'],
  ['claude-sonnet-5-6','Claude Sonnet 5.6'],
  ['claude-haiku-5-5','Claude Haiku 5.5'],
];
export const defaultClaudeModel = claudeModels[0][0];
// Models whose refused requests Anthropic can re-run on another model in the same call.
export const canFallBack = model => /^claude-(?:opus-5(?:-[56])?|sonnet-5-[56]|fable-5-[12])$/.test(model);

/** Copies first: a tab opened before the copy would take the focus the clipboard needs. */
export async function copyAndOpenClaude(text, url=claudeLinks.chat) {
  await navigator.clipboard.writeText(text);
  // With noopener the return value is always null, so a blocked pop-up cannot be detected here.
  window.open(url,'_blank','noopener,noreferrer');
}
