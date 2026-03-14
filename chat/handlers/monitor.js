import { listSquads, getSquadState } from '../services/squad-service.js';
import { getStatusSnapshot, startWatching } from '../services/state-watcher.js';
import { mainMenuKeyboard } from '../ui/menus.js';
import { t } from '../i18n.js';

export function setupMonitorHandler(bot) {
  const handleStatus = async (ctx) => {
    const args = ctx.message?.text?.split(' ').slice(1) || [];
    const squadName = args[0];

    if (squadName) {
      const snapshot = await getStatusSnapshot(ctx.config.projectDir, squadName);
      if (snapshot) {
        await ctx.reply(snapshot, { parse_mode: 'HTML' });
        startWatching(ctx, squadName, ctx.config.projectDir, ctx.config.pollInterval);
      } else {
        await ctx.reply(`⚠️ ${t('squadNotFoundOrNoState', { name: squadName })}`);
      }
      return;
    }

    const squads = await listSquads(ctx.config.projectDir);
    if (squads.length === 0) {
      await ctx.reply(`📋 ${t('noSquadsFound')}`, mainMenuKeyboard());
      return;
    }

    let hasActive = false;
    for (const squad of squads) {
      const state = await getSquadState(ctx.config.projectDir, squad.code);
      if (state && state.status !== 'idle') {
        hasActive = true;
        const snapshot = await getStatusSnapshot(ctx.config.projectDir, squad.code);
        if (snapshot) await ctx.reply(snapshot, { parse_mode: 'HTML' });
      }
    }

    if (!hasActive) {
      await ctx.reply(`📊 ${t('noSquadRunning')}`, mainMenuKeyboard());
    }
  };

  bot.command('status', handleStatus);
  bot.hears('📊 Status', handleStatus);
}
