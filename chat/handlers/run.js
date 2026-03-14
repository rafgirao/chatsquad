import { listSquads, getSquad } from '../services/squad-service.js';
import { squadPickerButtons, mainMenuKeyboard } from '../ui/menus.js';
import { startPipeline } from '../conversations/run-pipeline.js';
import { startWatching } from '../services/state-watcher.js';
import { t } from '../i18n.js';

export function setupRunHandler(bot) {
  const handleRun = async (ctx) => {
    const args = ctx.message?.text?.split(' ').slice(1) || [];
    const squadName = args[0];

    if (squadName) {
      await executeSquad(ctx, squadName);
      return;
    }

    const squads = await listSquads(ctx.config.projectDir);
    if (squads.length === 0) {
      await ctx.reply(`📋 ${t('noSquadFound')}`);
      return;
    }
    await ctx.reply(`▶️ ${t('whichSquadToRun')}`, squadPickerButtons(squads, 'run'));
  };

  bot.command('executar', handleRun);
  bot.hears('▶️ Executar', handleRun);
}

export async function executeSquad(ctx, squadCode) {
  try {
    const config = await getSquad(ctx.config.projectDir, squadCode);
    startWatching(ctx, squadCode, ctx.config.projectDir, ctx.config.pollInterval);
    await startPipeline(ctx, squadCode, config);
  } catch (err) {
    await ctx.reply(`❌ ${t('errorExecutingSquad', { name: squadCode, error: err.message })}`, mainMenuKeyboard());
  }
}
