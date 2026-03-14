import { Markup } from 'telegraf';
import { loadChatLocale, t } from '../i18n.js';
import { mainMenuKeyboard } from '../ui/menus.js';

export function setupSettingsHandler(bot) {
  const handleSettings = async (ctx) => {
    await ctx.reply(
      `⚙️ <b>${t('settingsTitle')}</b>\n\n` +
      `🌐 ${t('settingsCurrentLang')}: <b>${getLangLabel(ctx.config.locale)}</b>`,
      {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [Markup.button.callback('🌐 Language / Idioma', 'settings:lang')],
        ]),
      }
    );
  };

  bot.command('config', handleSettings);
  bot.hears('⚙️ Config', handleSettings);
}

export async function handleSettingsCallback(ctx, data) {
  if (data === 'settings:lang') {
    await ctx.reply(
      '🌐 <b>Choose your language / Escolha seu idioma:</b>',
      {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [Markup.button.callback('🇧🇷 Português (Brasil)', 'lang:pt-BR')],
          [Markup.button.callback('🇺🇸 English', 'lang:en')],
          [Markup.button.callback('🇪🇸 Español', 'lang:es')],
        ]),
      }
    );
    return;
  }

  if (data.startsWith('lang:')) {
    const locale = data.split(':')[1];
    ctx.config.locale = locale;
    await loadChatLocale(locale);
    await ctx.reply(
      `✅ ${t('settingsLangChanged')}: <b>${getLangLabel(locale)}</b>`,
      { parse_mode: 'HTML', ...mainMenuKeyboard() }
    );
  }
}

function getLangLabel(code) {
  const labels = {
    'pt-BR': '🇧🇷 Português (Brasil)',
    'en': '🇺🇸 English',
    'es': '🇪🇸 Español',
  };
  return labels[code] || code;
}
