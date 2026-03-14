#!/usr/bin/env node

import 'dotenv/config';
import { Telegraf } from 'telegraf';
import { loadConfig } from './config.js';
import { authMiddleware } from './middleware/auth.js';
import { sessionMiddleware } from './middleware/session.js';
import {
  handleConversationMessage,
  handleConversationCallback,
  hasActiveConversation,
  cancelConversation,
} from './conversations/manager.js';
import { resumeAfterCheckpoint, isWaitingModification, handleModification } from './conversations/run-pipeline.js';

import { setupStartHandler } from './handlers/start.js';
import { setupListHandler } from './handlers/list.js';
import { setupCreateHandler } from './handlers/create.js';
import { setupEditHandler, startEditFlow } from './handlers/edit.js';
import { setupRunHandler, executeSquad } from './handlers/run.js';
import { setupMonitorHandler } from './handlers/monitor.js';
import { setupSkillsHandler, handleSkillInstall, handleSkillRemove } from './handlers/skills.js';
import { setupAgentsHandler, handleAgentInstall, handleAgentRemove } from './handlers/agents.js';
import { setupSettingsHandler, handleSettingsCallback } from './handlers/settings.js';
import { mainMenuKeyboard } from './ui/menus.js';
import { loadChatLocale, t } from './i18n.js';

const config = loadConfig();
await loadChatLocale(config.locale);
const bot = new Telegraf(config.token);

// Inject config into context
bot.use((ctx, next) => {
  ctx.config = config;
  return next();
});

// Log incoming messages
bot.use((ctx, next) => {
  if (ctx.from) {
    console.log(`📩 ${ctx.from.first_name || ''} (user: ${ctx.from.id}, chat: ${ctx.chat?.id})`);
  }
  return next();
});

// Middleware
bot.use(authMiddleware(config.adminIds));
bot.use(sessionMiddleware(config.sessionTimeout));

// Command handlers
setupStartHandler(bot);
setupListHandler(bot);
setupCreateHandler(bot);
setupEditHandler(bot);
setupRunHandler(bot);
setupMonitorHandler(bot);
setupSkillsHandler(bot);
setupAgentsHandler(bot);
setupSettingsHandler(bot);

// Cancel
bot.command('cancelar', (ctx) => {
  cancelConversation(ctx.session);
  ctx.reply(`❌ ${t('operationCancelled')}`, mainMenuKeyboard());
});

// Callback query router
bot.on('callback_query', async (ctx) => {
  const data = ctx.callbackQuery?.data;
  if (!data) return;

  await ctx.answerCbQuery();

  if (data === 'cancel') {
    cancelConversation(ctx.session);
    await ctx.reply(`❌ ${t('cancelled')}`, mainMenuKeyboard());
    return;
  }

  if (data.startsWith('sq:')) {
    const parts = data.split(':');
    const action = parts[1];
    const squadCode = parts.slice(2).join(':');
    if (action === 'run') await executeSquad(ctx, squadCode);
    else if (action === 'edit') startEditFlow(ctx, squadCode);
    else if (action === 'status') {
      const { getStatusSnapshot, startWatching } = await import('./services/state-watcher.js');
      const snapshot = await getStatusSnapshot(config.projectDir, squadCode);
      if (snapshot) {
        await ctx.reply(snapshot, { parse_mode: 'HTML' });
        startWatching(ctx, squadCode, config.projectDir, config.pollInterval);
      } else {
        await ctx.reply(`⏸️ ${t('squadIdleNoExecution')}`);
      }
    } else if (action === 'list') {
      const { listSquads, getSquadState } = await import('./services/squad-service.js');
      const { formatSquadInfoHtml } = await import('./ui/formatters.js');
      const { squadActionsButtons } = await import('./ui/menus.js');
      const squads = await listSquads(config.projectDir);
      for (const squad of squads) {
        const state = await getSquadState(config.projectDir, squad.code);
        await ctx.reply(formatSquadInfoHtml(squad, state), {
          parse_mode: 'HTML',
          ...squadActionsButtons(squad.code),
        });
      }
    }
    return;
  }

  if (data.startsWith('cp:')) {
    const parts = data.split(':');
    await resumeAfterCheckpoint(ctx, parts[2], parseInt(parts[3], 10), parts[1]);
    return;
  }

  if (data.startsWith('sk:')) {
    const parts = data.split(':');
    const skillId = parts.slice(2).join(':');
    if (parts[1] === 'install') await handleSkillInstall(ctx, skillId);
    else if (parts[1] === 'remove') await handleSkillRemove(ctx, skillId);
    return;
  }

  if (data.startsWith('ag:')) {
    const parts = data.split(':');
    const agentId = parts.slice(2).join(':');
    if (parts[1] === 'install') await handleAgentInstall(ctx, agentId);
    else if (parts[1] === 'remove') await handleAgentRemove(ctx, agentId);
    return;
  }

  // Onboarding callbacks
  if (data.startsWith('onboard:')) {
    if (hasActiveConversation(ctx.session)) {
      await handleConversationCallback(ctx, data);
    }
    return;
  }

  // Settings callbacks
  if (data.startsWith('settings:') || data.startsWith('lang:')) {
    await handleSettingsCallback(ctx, data);
    return;
  }

  // Conversation callbacks (edit, create, etc.)
  if (hasActiveConversation(ctx.session)) {
    await handleConversationCallback(ctx, data);
  }
});

// Text handler
bot.on('text', async (ctx) => {
  const text = ctx.message.text;

  if (isWaitingModification(ctx.chat.id)) {
    if (await handleModification(ctx, text)) return;
  }

  if (hasActiveConversation(ctx.session)) {
    if (await handleConversationMessage(ctx, text)) return;
  }
});

// Error handler
bot.catch((err) => {
  console.error('❌ Bot error:', err.message);
});

// Graceful shutdown
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));

// Launch
console.log('🤖 OpenSquad Chat Bot starting...');
console.log(`📡 Vendor: ${config.vendor}`);
console.log(`📁 Project: ${config.projectDir}`);
console.log(`🔒 Admin IDs: ${config.adminIds.length > 0 ? config.adminIds.join(', ') : 'unrestricted'}`);

bot.launch().then(async () => {
  // Register commands in Telegram menu
  await bot.telegram.setMyCommands([
    { command: 'start', description: 'Start / Restart bot' },
    { command: 'listar', description: t('menuListDesc') },
    { command: 'criar', description: t('menuCreateDesc') },
    { command: 'executar', description: t('menuRunDesc') },
    { command: 'status', description: t('menuStatusDesc') },
    { command: 'skills', description: t('menuSkillsDesc') },
    { command: 'agentes', description: t('menuAgentsDesc') },
    { command: 'editar', description: 'Edit squad' },
    { command: 'config', description: t('menuSettings') },
    { command: 'cancelar', description: t('btnCancel') },
    { command: 'help', description: t('commandsAvailable') },
  ]);
  console.log('✅ Bot running!');
});
