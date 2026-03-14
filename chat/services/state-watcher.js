import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { formatStateHtml } from '../ui/formatters.js';

const watchers = new Map();

export function startWatching(ctx, squadCode, projectDir, pollInterval = 3000) {
  const key = `${ctx.chat.id}:${squadCode}`;
  if (watchers.has(key)) return;

  let lastState = null;
  let messageId = null;

  const interval = setInterval(async () => {
    try {
      const statePath = join(projectDir, 'squads', squadCode, 'state.json');
      const raw = await readFile(statePath, 'utf-8');
      const state = JSON.parse(raw);

      const stateKey = JSON.stringify({ status: state.status, step: state.step });
      if (lastState === stateKey) return;
      lastState = stateKey;

      const msg = formatStateHtml(state);

      if (messageId) {
        try {
          await ctx.telegram.editMessageText(ctx.chat.id, messageId, null, msg, {
            parse_mode: 'HTML',
          });
        } catch {
          const sent = await ctx.reply(msg, { parse_mode: 'HTML' });
          messageId = sent.message_id;
        }
      } else {
        const sent = await ctx.reply(msg, { parse_mode: 'HTML' });
        messageId = sent.message_id;
      }

      if (state.status === 'completed' || state.status === 'error') {
        stopWatching(ctx.chat.id, squadCode);
      }
    } catch {
      // state.json might not exist yet
    }
  }, pollInterval);

  watchers.set(key, { interval, messageId });
}

export function stopWatching(chatId, squadCode) {
  const key = `${chatId}:${squadCode}`;
  const watcher = watchers.get(key);
  if (watcher) {
    clearInterval(watcher.interval);
    watchers.delete(key);
  }
}

export async function getStatusSnapshot(projectDir, squadCode) {
  try {
    const statePath = join(projectDir, 'squads', squadCode, 'state.json');
    const raw = await readFile(statePath, 'utf-8');
    const state = JSON.parse(raw);
    return formatStateHtml(state);
  } catch {
    return null;
  }
}
