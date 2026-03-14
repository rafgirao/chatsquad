import { Markup } from 'telegraf';
import { mainMenuKeyboard } from '../ui/menus.js';
import { escapeHtml } from '../ui/formatters.js';
import { t } from '../i18n.js';

export const createSquadFlow = {
  name: 'create-squad',
  steps: [
    {
      id: 'ask-purpose',
      type: 'text',
      dataKey: 'purpose',
      parseMode: 'HTML',
      prompt: () => `🎯 <b>${t('askPurpose')}</b>\n\n${t('askPurposeHint')}`,
      validate: (text) => text.length < 10 ? t('validationMinChars') : null,
      next: 'ask-audience',
    },
    {
      id: 'ask-audience',
      type: 'text',
      dataKey: 'audience',
      parseMode: 'HTML',
      prompt: () => `👥 <b>${t('askAudience')}</b>\n\n${t('askAudienceHint')}`,
      next: 'ask-references',
    },
    {
      id: 'ask-references',
      type: 'text',
      dataKey: 'references',
      parseMode: 'HTML',
      prompt: () => `🔗 <b>${t('askReferences')}</b>\n\n${t('askReferencesHint')}`,
      next: 'ask-format',
    },
    {
      id: 'ask-format',
      type: 'text',
      dataKey: 'format',
      parseMode: 'HTML',
      prompt: () => `📐 <b>${t('askFormat')}</b>\n\n${t('askFormatHint')}`,
      next: 'ask-mode',
    },
    {
      id: 'ask-mode',
      type: 'choice',
      dataKey: 'mode',
      callbackPrefix: 'create:mode',
      parseMode: 'HTML',
      prompt: () => `⚡ <b>${t('askMode')}</b>`,
      keyboard: () => Markup.inlineKeyboard([
        [Markup.button.callback(`🚀 ${t('modeHighPerformance')}`, 'create:mode:alta-performance')],
        [Markup.button.callback(`⚖️ ${t('modeBalanced')}`, 'create:mode:balanced')],
        [Markup.button.callback(`💰 ${t('modeEconomical')}`, 'create:mode:economical')],
      ]),
      next: 'confirm',
    },
    {
      id: 'confirm',
      type: 'choice',
      dataKey: 'confirmed',
      callbackPrefix: 'create:confirm',
      parseMode: 'HTML',
      prompt: (data) => {
        const refs = (data.references === 'pular' || data.references === 'skip')
          ? t('none') : data.references;
        return [
          `📋 <b>${t('squadSummary')}</b>\n`,
          `🎯 <b>${t('labelPurpose')}:</b> ${escapeHtml(data.purpose)}`,
          `👥 <b>${t('labelAudience')}:</b> ${escapeHtml(data.audience)}`,
          `🔗 <b>${t('labelReferences')}:</b> ${escapeHtml(refs)}`,
          `📐 <b>${t('labelFormat')}:</b> ${escapeHtml(data.format)}`,
          `⚡ <b>${t('labelMode')}:</b> ${escapeHtml(data.mode)}`,
          `\n<b>${t('confirmCreate')}</b>`,
        ].join('\n');
      },
      keyboard: () => Markup.inlineKeyboard([
        [
          Markup.button.callback(`✅ ${t('btnCreate')}`, 'create:confirm:yes'),
          Markup.button.callback(`❌ ${t('btnCancel')}`, 'create:confirm:no'),
        ],
      ]),
      next: (answer) => (answer === 'yes' ? 'generate' : null),
    },
    {
      id: 'generate',
      type: 'action',
      action: async (ctx, data) => {
        await ctx.reply(`⏳ ${t('generatingSquad')}`);
        try {
          const { generateSquad } = await import('../services/squad-generator.js');
          const result = await generateSquad(ctx.config.projectDir, data);
          await ctx.reply(
            `✅ <b>${t('squadCreated')}</b>\n\n` +
            `📁 ${t('squadDirectory')}: <code>squads/${escapeHtml(result.code)}</code>\n` +
            `🤖 ${t('squadAgentsCount')}: ${result.agentCount}\n` +
            `📋 ${t('squadStepsCount')}: ${result.stepCount}\n\n` +
            t('useRunToExecute', { menuRun: t('menuRun') }),
            { parse_mode: 'HTML', ...mainMenuKeyboard() }
          );
        } catch (err) {
          await ctx.reply(`❌ ${t('errorGeneratingSquad', { error: err.message })}`, mainMenuKeyboard());
        }
      },
      next: null,
    },
  ],
};
