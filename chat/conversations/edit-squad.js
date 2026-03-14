import { editMenuButtons } from '../ui/menus.js';
import { escapeHtml } from '../ui/formatters.js';
import { getSquad, saveSquad, getSquadAgents } from '../services/squad-service.js';

export const editSquadFlow = {
  name: 'edit-squad',
  steps: [
    {
      id: 'show-menu',
      type: 'choice',
      dataKey: 'editAction',
      callbackPrefix: 'ed',
      parseMode: 'HTML',
      prompt: (data) => `✏️ <b>Editando squad:</b> ${escapeHtml(data.squadName)}\n\nEscolha o que deseja editar:`,
      keyboard: (data) => editMenuButtons(data.squadCode),
      next: (answer) => {
        const [action] = answer.split(':');
        if (action === 'agents') return 'edit-agents';
        if (action === 'config') return 'edit-config';
        if (action === 'skills') return 'edit-skills';
        if (action === 'pipeline') return 'edit-pipeline';
        return null;
      },
    },
    {
      id: 'edit-config',
      type: 'text',
      dataKey: 'newDescription',
      parseMode: 'HTML',
      prompt: '📝 <b>Editar descrição do squad</b>\n\nDigite a nova descrição (ou "cancelar" para voltar):',
      next: 'save-config',
    },
    {
      id: 'save-config',
      type: 'action',
      action: async (ctx, data) => {
        if (data.newDescription === 'cancelar') {
          await ctx.reply('↩️ Edição cancelada.');
          return;
        }
        try {
          const config = await getSquad(ctx.config.projectDir, data.squadCode);
          config.description = data.newDescription;
          await saveSquad(ctx.config.projectDir, data.squadCode, config);
          await ctx.reply(`✅ Descrição atualizada para: "${data.newDescription}"`);
        } catch (err) {
          await ctx.reply(`❌ Erro: ${err.message}`);
        }
      },
      next: null,
    },
    {
      id: 'edit-agents',
      type: 'action',
      action: async (ctx, data) => {
        try {
          const agents = await getSquadAgents(ctx.config.projectDir, data.squadCode);
          if (agents.length === 0) {
            await ctx.reply('Nenhum agente encontrado neste squad.');
            return;
          }

          let msg = '🤖 <b>Agentes do squad:</b>\n\n';
          agents.forEach((a, i) => {
            msg += `${i + 1}. ${a.icon} ${escapeHtml(a.name)} (<code>${escapeHtml(a.id)}</code>)\n`;
          });
          msg += '\nPara adicionar/remover agentes, use o menu de agentes globais.';
          await ctx.reply(msg, { parse_mode: 'HTML' });
        } catch (err) {
          await ctx.reply(`❌ Erro: ${err.message}`);
        }
      },
      next: null,
    },
    {
      id: 'edit-skills',
      type: 'action',
      action: async (ctx, data) => {
        try {
          const config = await getSquad(ctx.config.projectDir, data.squadCode);
          const skills = config.skills || [];

          let msg = '⚙️ <b>Skills do squad:</b>\n\n';
          if (skills.length === 0) {
            msg += 'Nenhuma skill configurada.';
          } else {
            skills.forEach((s, i) => {
              msg += `${i + 1}. ${escapeHtml(s)}\n`;
            });
          }
          msg += '\nUse /skills para gerenciar skills disponíveis.';
          await ctx.reply(msg, { parse_mode: 'HTML' });
        } catch (err) {
          await ctx.reply(`❌ Erro: ${err.message}`);
        }
      },
      next: null,
    },
    {
      id: 'edit-pipeline',
      type: 'action',
      action: async (ctx, data) => {
        try {
          const { getSquadPipeline } = await import('../services/squad-service.js');
          const pipeline = await getSquadPipeline(ctx.config.projectDir, data.squadCode);
          const steps = pipeline.steps || [];

          let msg = '📋 <b>Pipeline do squad:</b>\n\n';
          steps.forEach((step, i) => {
            const typeIcon = step.type === 'checkpoint' ? '🔲' : '🤖';
            msg += `${i + 1}. ${typeIcon} ${escapeHtml(step.name || step.id)}`;
            if (step.agent) msg += ` (${escapeHtml(step.agent)})`;
            msg += '\n';
          });
          msg += '\nEdição de pipeline via chat disponível em breve.';
          await ctx.reply(msg, { parse_mode: 'HTML' });
        } catch (err) {
          await ctx.reply(`❌ Erro ao ler pipeline: ${err.message}`);
        }
      },
      next: null,
    },
  ],
};
