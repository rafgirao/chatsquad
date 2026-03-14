import { listInstalled, listAvailable, getAgentMeta, installAgent, removeAgent, getLocalizedDescription } from '../../src/agents.js';
import { Markup } from 'telegraf';
import { t } from '../i18n.js';
import { escapeHtml } from '../ui/formatters.js';

export function setupAgentsHandler(bot) {
  const handleAgents = async (ctx) => {
    try {
      const installed = await listInstalled(ctx.config.projectDir);
      const available = await listAvailable();
      const locale = ctx.config.locale;

      let msg = `🤖 <b>${t('agentsTitle')}</b>\n\n`;

      if (installed.length > 0) {
        msg += `<b>${t('agentsInstalled')}</b>\n`;
        for (const id of installed) msg += `✅ <code>${id}</code>\n`;
        msg += '\n';
      }

      const notInstalled = available.filter((a) => !installed.includes(a));
      if (notInstalled.length > 0) {
        msg += `<b>${t('agentsAvailable')}</b>\n`;
        for (const id of notInstalled) {
          const meta = await getAgentMeta(id);
          const desc = meta ? getLocalizedDescription(meta, locale) : '';
          const icon = meta?.icon || '🤖';
          msg += `📦 ${icon} <code>${id}</code>${desc ? ' — ' + escapeHtml(desc) : ''}\n`;
        }
      }

      const buttons = [];
      for (const id of notInstalled.slice(0, 8)) {
        buttons.push([Markup.button.callback(`📥 ${t('btnInstall', { name: id })}`, `ag:install:${id}`)]);
      }
      for (const id of installed.slice(0, 8)) {
        buttons.push([Markup.button.callback(`🗑️ ${t('btnRemove', { name: id })}`, `ag:remove:${id}`)]);
      }

      await ctx.reply(msg, {
        parse_mode: 'HTML',
        ...(buttons.length > 0 ? Markup.inlineKeyboard(buttons) : {}),
      });
    } catch (err) {
      await ctx.reply(`❌ ${t('errorListingAgents', { error: err.message })}`);
    }
  };

  bot.command('agentes', handleAgents);
  bot.hears('🤖 Agentes', handleAgents);
}

export async function handleAgentInstall(ctx, agentId) {
  try {
    await installAgent(agentId, ctx.config.projectDir);
    await ctx.answerCbQuery(`✅ ${agentId}`);
    await ctx.reply(`✅ ${t('agentInstalled', { name: agentId })}`, { parse_mode: 'HTML' });
  } catch (err) {
    await ctx.answerCbQuery('❌');
    await ctx.reply(`❌ ${t('errorInstallingAgent', { error: err.message })}`);
  }
}

export async function handleAgentRemove(ctx, agentId) {
  try {
    await removeAgent(agentId, ctx.config.projectDir);
    await ctx.answerCbQuery(`🗑️ ${agentId}`);
    await ctx.reply(`🗑️ ${t('agentRemoved', { name: agentId })}`, { parse_mode: 'HTML' });
  } catch (err) {
    await ctx.answerCbQuery('❌');
    await ctx.reply(`❌ ${t('errorRemovingAgent', { error: err.message })}`);
  }
}
