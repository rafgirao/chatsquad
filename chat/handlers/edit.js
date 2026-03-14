import { listSquads } from '../services/squad-service.js';
import { squadPickerButtons } from '../ui/menus.js';
import { startConversation, sendStepPrompt, getCurrentStep, registerFlow } from '../conversations/manager.js';
import { editSquadFlow } from '../conversations/edit-squad.js';
import { t } from '../i18n.js';

export function setupEditHandler(bot) {
  registerFlow(editSquadFlow);

  const handleEdit = async (ctx) => {
    const args = ctx.message?.text?.split(' ').slice(1) || [];
    const squadName = args[0];

    if (squadName) {
      startEditFlow(ctx, squadName);
      return;
    }

    const squads = await listSquads(ctx.config.projectDir);
    if (squads.length === 0) {
      await ctx.reply(`📋 ${t('noSquadFound')}`);
      return;
    }
    await ctx.reply(`✏️ ${t('whichSquadToEdit')}`, squadPickerButtons(squads, 'edit'));
  };

  bot.command('editar', handleEdit);
  bot.hears('✏️ Editar', handleEdit);
}

export function startEditFlow(ctx, squadCode) {
  startConversation(ctx.session, 'edit-squad', { squadCode, squadName: squadCode });
  const step = getCurrentStep(ctx.session);
  if (step) sendStepPrompt(ctx, step);
}
