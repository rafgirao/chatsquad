import { listInstalled, listAvailable, getSkillMeta, installSkill, removeSkill, getLocalizedDescription } from '../../src/skills.js';
import { Markup } from 'telegraf';
import { t } from '../i18n.js';
import { escapeHtml } from '../ui/formatters.js';

export function setupSkillsHandler(bot) {
  const handleSkills = async (ctx) => {
    try {
      const installed = await listInstalled(ctx.config.projectDir);
      const available = await listAvailable();
      const locale = ctx.config.locale;

      let msg = `⚙️ <b>${t('skillsTitle')}</b>\n\n`;

      if (installed.length > 0) {
        msg += `<b>${t('skillsInstalled')}</b>\n`;
        for (const id of installed) msg += `✅ <code>${id}</code>\n`;
        msg += '\n';
      }

      const notInstalled = available.filter((a) => !installed.includes(a));
      if (notInstalled.length > 0) {
        msg += `<b>${t('skillsAvailable')}</b>\n`;
        for (const id of notInstalled) {
          const meta = await getSkillMeta(id);
          const desc = meta ? getLocalizedDescription(meta, locale) : '';
          msg += `📦 <code>${id}</code>${desc ? ' — ' + escapeHtml(desc) : ''}\n`;
        }
      }

      const buttons = [];
      for (const id of notInstalled.slice(0, 8)) {
        buttons.push([Markup.button.callback(`📥 ${t('btnInstall', { name: id })}`, `sk:install:${id}`)]);
      }
      for (const id of installed.slice(0, 8)) {
        buttons.push([Markup.button.callback(`🗑️ ${t('btnRemove', { name: id })}`, `sk:remove:${id}`)]);
      }

      await ctx.reply(msg, {
        parse_mode: 'HTML',
        ...(buttons.length > 0 ? Markup.inlineKeyboard(buttons) : {}),
      });
    } catch (err) {
      await ctx.reply(`❌ ${t('errorListingSkills', { error: err.message })}`);
    }
  };

  bot.command('skills', handleSkills);
  bot.hears('⚙️ Skills', handleSkills);
}

export async function handleSkillInstall(ctx, skillId) {
  try {
    await installSkill(skillId, ctx.config.projectDir);
    await ctx.answerCbQuery(`✅ ${skillId}`);
    await ctx.reply(`✅ ${t('skillInstalled', { name: skillId })}`, { parse_mode: 'HTML' });
  } catch (err) {
    await ctx.answerCbQuery('❌');
    await ctx.reply(`❌ ${t('errorInstallingSkill', { error: err.message })}`);
  }
}

export async function handleSkillRemove(ctx, skillId) {
  try {
    await removeSkill(skillId, ctx.config.projectDir);
    await ctx.answerCbQuery(`🗑️ ${skillId}`);
    await ctx.reply(`🗑️ ${t('skillRemoved', { name: skillId })}`, { parse_mode: 'HTML' });
  } catch (err) {
    await ctx.answerCbQuery('❌');
    await ctx.reply(`❌ ${t('errorRemovingSkill', { error: err.message })}`);
  }
}
