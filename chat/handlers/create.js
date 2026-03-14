import { startConversation, sendStepPrompt, getCurrentStep, registerFlow } from '../conversations/manager.js';
import { createSquadFlow } from '../conversations/create-squad.js';

export function setupCreateHandler(bot) {
  registerFlow(createSquadFlow);

  const handleCreate = async (ctx) => {
    startConversation(ctx.session, 'create-squad');
    const step = getCurrentStep(ctx.session);
    if (step) {
      await sendStepPrompt(ctx, step);
    }
  };

  bot.command('criar', handleCreate);
  bot.hears('➕ Criar', handleCreate);
}
