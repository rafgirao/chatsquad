import { mainMenuKeyboard } from '../ui/menus.js';
import { t } from '../i18n.js';
import { needsOnboarding } from '../conversations/onboarding.js';
import { startConversation, sendStepPrompt, getCurrentStep, registerFlow } from '../conversations/manager.js';
import { onboardingFlow } from '../conversations/onboarding.js';

export function setupStartHandler(bot) {
  registerFlow(onboardingFlow);

  bot.start(async (ctx) => {
    const shouldOnboard = await needsOnboarding(ctx.config.projectDir);

    if (shouldOnboard) {
      // Start onboarding — first question is always language selection
      startConversation(ctx.session, 'onboarding');
      const step = getCurrentStep(ctx.session);
      if (step) {
        await sendStepPrompt(ctx, step);
      }
      return;
    }

    // Normal welcome
    ctx.reply(
      `👋 <b>${t('welcomeTitle')}</b>\n\n` +
      `${t('welcomeSubtitle')}\n\n` +
      `📋 <b>${t('menuList')}</b> — ${t('menuListDesc')}\n` +
      `➕ <b>${t('menuCreate')}</b> — ${t('menuCreateDesc')}\n` +
      `▶️ <b>${t('menuRun')}</b> — ${t('menuRunDesc')}\n` +
      `📊 <b>${t('menuStatus')}</b> — ${t('menuStatusDesc')}\n` +
      `⚙️ <b>${t('menuSkills')}</b> — ${t('menuSkillsDesc')}\n` +
      `🤖 <b>${t('menuAgents')}</b> — ${t('menuAgentsDesc')}\n\n` +
      `${t('commandsHint')}\n` +
      '/listar /criar /executar /status /skills /agentes',
      { parse_mode: 'HTML', ...mainMenuKeyboard() }
    );
  });

  bot.help((ctx) => {
    ctx.reply(
      `<b>${t('commandsAvailable')}</b>\n\n` +
      `/listar — ${t('menuListDesc')}\n` +
      `/criar — ${t('menuCreateDesc')}\n` +
      `/executar — ${t('menuRunDesc')}\n` +
      `/editar — Edit squad\n` +
      `/status — ${t('menuStatusDesc')}\n` +
      `/skills — ${t('menuSkillsDesc')}\n` +
      `/agentes — ${t('menuAgentsDesc')}\n` +
      `/cancelar — ${t('btnCancel')}`,
      { parse_mode: 'HTML', ...mainMenuKeyboard() }
    );
  });
}
