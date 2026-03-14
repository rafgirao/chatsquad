import { listSquads, getSquadState } from '../services/squad-service.js';
import { formatSquadInfoHtml } from '../ui/formatters.js';
import { squadActionsButtons, mainMenuKeyboard } from '../ui/menus.js';
import { t } from '../i18n.js';

export function setupListHandler(bot) {
  const handleList = async (ctx) => {
    try {
      const squads = await listSquads(ctx.config.projectDir);

      if (squads.length === 0) {
        await ctx.reply(
          `📋 <b>${t('noSquadsFound')}</b>\n\n${t('createFirst', { menuCreate: t('menuCreate') })}`,
          { parse_mode: 'HTML', ...mainMenuKeyboard() }
        );
        return;
      }

      await ctx.reply(`📋 <b>${t('yourSquads', { count: squads.length })}</b>`, { parse_mode: 'HTML' });

      for (const squad of squads) {
        const state = await getSquadState(ctx.config.projectDir, squad.code);
        const info = formatSquadInfoHtml(squad, state);
        await ctx.reply(info, {
          parse_mode: 'HTML',
          ...squadActionsButtons(squad.code),
        });
      }
    } catch (err) {
      await ctx.reply(`❌ ${err.message}`);
    }
  };

  bot.command('listar', handleList);
  bot.hears('📋 Listar', handleList);
}
