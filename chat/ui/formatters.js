import { t } from '../i18n.js';

/**
 * Escape HTML special characters for Telegram HTML parse mode.
 */
export function escapeHtml(text) {
  if (!text) return '';
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Format squad info for display (HTML)
 */
export function formatSquadInfoHtml(squad, state) {
  const icon = squad.icon || '🎯';
  const status = state ? formatStatus(state.status) : `⏸️ ${t('statusIdle')}`;

  let msg = `${icon} <b>${escapeHtml(squad.name || squad.code)}</b>\n`;
  if (squad.description) msg += `${escapeHtml(squad.description)}\n`;
  msg += `Status: ${status}`;

  if (state?.step) {
    msg += `\n${t('statusStep', { current: state.step.current, total: state.step.total })}`;
    if (state.step.label) msg += ` — ${escapeHtml(state.step.label)}`;
  }
  return msg;
}

function formatStatus(status) {
  const map = {
    idle: `⏸️ ${t('statusIdle')}`,
    running: `🟢 ${t('statusRunning')}`,
    paused: `⏳ ${t('statusPaused')}`,
    completed: `✅ ${t('statusCompleted')}`,
    error: `❌ ${t('statusError')}`,
  };
  return map[status] || status;
}

/**
 * Format agent status for monitoring (HTML)
 */
export function formatAgentStatusHtml(agent) {
  const icons = { idle: '⏸', working: '⏳', waiting: '⏸', done: '✅' };
  return `${icons[agent.status] || '❓'} ${agent.icon || '🤖'} ${escapeHtml(agent.name)} — ${agent.status}`;
}

/**
 * Format state into a status message (HTML)
 */
export function formatStateHtml(state) {
  let msg = `📊 <b>${t('statusTitle')} ${escapeHtml(state.squad)}</b>\n\n`;
  msg += `Status: ${formatStatus(state.status)}\n`;

  if (state.step) {
    msg += `${t('statusStep', { current: state.step.current, total: state.step.total })}`;
    if (state.step.label) msg += ` — ${escapeHtml(state.step.label)}`;
    msg += '\n';
  }

  if (state.agents?.length) {
    msg += `\n<b>${t('statusAgents')}</b>\n`;
    for (const agent of state.agents) msg += `  ${formatAgentStatusHtml(agent)}\n`;
  }

  if (state.startedAt) {
    const elapsed = Math.round((Date.now() - new Date(state.startedAt).getTime()) / 1000);
    msg += `\n⏱ ${t('statusTime', { mins: Math.floor(elapsed / 60), secs: elapsed % 60 })}`;
  }

  return msg;
}

/**
 * Split long messages for Telegram's 4096 char limit
 */
export function splitMessage(text, maxLength = 4096) {
  if (text.length <= maxLength) return [text];
  const parts = [];
  let remaining = text;
  while (remaining.length > 0) {
    if (remaining.length <= maxLength) { parts.push(remaining); break; }
    let i = remaining.lastIndexOf('\n', maxLength);
    if (i === -1 || i < maxLength / 2) i = maxLength;
    parts.push(remaining.slice(0, i));
    remaining = remaining.slice(i).replace(/^\n/, '');
  }
  return parts;
}
