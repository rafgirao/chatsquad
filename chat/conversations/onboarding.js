import { Markup } from 'telegraf';
import { stat, mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadChatLocale, t } from '../i18n.js';
import { mainMenuKeyboard } from '../ui/menus.js';
import { escapeHtml } from '../ui/formatters.js';

/**
 * Check if onboarding is needed (no company.md or preferences.md)
 */
export async function needsOnboarding(projectDir) {
  try {
    await stat(join(projectDir, '_opensquad', '_memory', 'company.md'));
    return false;
  } catch {
    return true;
  }
}

/**
 * Load saved locale from preferences if available
 */
export async function loadSavedLocale(projectDir) {
  try {
    const prefs = await readFile(join(projectDir, '_opensquad', '_memory', 'preferences.md'), 'utf-8');
    const match = prefs.match(/\*\*Output Language:\*\*\s*(.+)/);
    if (match) {
      const langMap = {
        'Português (Brasil)': 'pt-BR',
        'English': 'en',
        'Español': 'es',
      };
      return langMap[match[1].trim()] || null;
    }
  } catch {
    // No preferences yet
  }
  return null;
}

export const onboardingFlow = {
  name: 'onboarding',
  steps: [
    {
      id: 'ask-lang',
      type: 'choice',
      dataKey: 'language',
      callbackPrefix: 'onboard:lang',
      prompt: '🌐 <b>Choose your language / Escolha seu idioma:</b>',
      parseMode: 'HTML',
      keyboard: Markup.inlineKeyboard([
        [Markup.button.callback('🇧🇷 Português (Brasil)', 'onboard:lang:pt-BR')],
        [Markup.button.callback('🇺🇸 English', 'onboard:lang:en')],
        [Markup.button.callback('🇪🇸 Español', 'onboard:lang:es')],
      ]),
      next: 'apply-lang',
    },
    {
      id: 'apply-lang',
      type: 'action',
      action: async (ctx, data) => {
        await loadChatLocale(data.language);
        ctx.config.locale = data.language;
      },
      next: 'ask-name',
    },
    {
      id: 'ask-name',
      type: 'text',
      dataKey: 'userName',
      parseMode: 'HTML',
      prompt: () => `👤 <b>${t('onboardAskName')}</b>`,
      next: 'ask-company',
    },
    {
      id: 'ask-company',
      type: 'text',
      dataKey: 'companyName',
      parseMode: 'HTML',
      prompt: () => `🏢 <b>${t('onboardAskCompany')}</b>\n\n${t('onboardAskCompanyHint')}`,
      next: 'ask-company-desc',
    },
    {
      id: 'ask-company-desc',
      type: 'text',
      dataKey: 'companyDesc',
      parseMode: 'HTML',
      prompt: () => `📝 <b>${t('onboardAskCompanyDesc')}</b>\n\n${t('onboardAskCompanyDescHint')}`,
      next: 'ask-audience',
    },
    {
      id: 'ask-audience',
      type: 'text',
      dataKey: 'audience',
      parseMode: 'HTML',
      prompt: () => `👥 <b>${t('onboardAskAudience')}</b>\n\n${t('onboardAskAudienceHint')}`,
      next: 'ask-tone',
    },
    {
      id: 'ask-tone',
      type: 'text',
      dataKey: 'tone',
      parseMode: 'HTML',
      prompt: () => `🎯 <b>${t('onboardAskTone')}</b>\n\n${t('onboardAskToneHint')}`,
      next: 'confirm',
    },
    {
      id: 'confirm',
      type: 'choice',
      dataKey: 'confirmed',
      callbackPrefix: 'onboard:confirm',
      parseMode: 'HTML',
      prompt: (data) => [
        `📋 <b>${t('onboardSummary')}</b>\n`,
        `👤 <b>${t('onboardName')}:</b> ${escapeHtml(data.userName)}`,
        `🏢 <b>${t('onboardCompany')}:</b> ${escapeHtml(data.companyName)}`,
        `📝 <b>${t('onboardDescription')}:</b> ${escapeHtml(data.companyDesc)}`,
        `👥 <b>${t('onboardAudienceLabel')}:</b> ${escapeHtml(data.audience)}`,
        `🎯 <b>${t('onboardTone')}:</b> ${escapeHtml(data.tone)}`,
        `\n<b>${t('onboardConfirm')}</b>`,
      ].join('\n'),
      keyboard: () => Markup.inlineKeyboard([
        [
          Markup.button.callback(`✅ ${t('btnCreate')}`, 'onboard:confirm:yes'),
          Markup.button.callback(`🔄 ${t('onboardRedo')}`, 'onboard:confirm:no'),
        ],
      ]),
      next: (answer) => (answer === 'yes' ? 'save' : 'ask-name'),
    },
    {
      id: 'save',
      type: 'action',
      action: async (ctx, data) => {
        const projectDir = ctx.config.projectDir;
        const memDir = join(projectDir, '_opensquad', '_memory');
        await mkdir(memDir, { recursive: true });

        // Write company.md
        const companyContent = `# ${data.companyName}

## About
${data.companyDesc}

## Target Audience
${data.audience}

## Tone of Voice
${data.tone}
`;
        await writeFile(join(memDir, 'company.md'), companyContent, 'utf-8');

        // Write preferences.md
        const langLabels = { 'pt-BR': 'Português (Brasil)', 'en': 'English', 'es': 'Español' };
        const prefsContent = `# Opensquad Preferences

- **User Name:** ${data.userName}
- **Output Language:** ${langLabels[data.language] || data.language}
- **Date Format:** YYYY-MM-DD
`;
        await writeFile(join(memDir, 'preferences.md'), prefsContent, 'utf-8');

        // Create squads dir
        await mkdir(join(projectDir, 'squads'), { recursive: true });
        await mkdir(join(projectDir, 'skills'), { recursive: true });
        await mkdir(join(projectDir, 'agents'), { recursive: true });

        await ctx.reply(
          `✅ <b>${t('onboardComplete')}</b>\n\n${t('onboardNextSteps')}`,
          { parse_mode: 'HTML', ...mainMenuKeyboard() }
        );
      },
      next: null,
    },
  ],
};
