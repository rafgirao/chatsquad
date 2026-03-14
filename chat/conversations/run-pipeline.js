import { checkpointButtons } from '../ui/menus.js';
import { escapeHtml } from '../ui/formatters.js';

const executions = new Map();

function execKey(chatId, squadCode) {
  return `${chatId}:${squadCode}`;
}

export function getExecution(chatId, squadCode) {
  return executions.get(execKey(chatId, squadCode));
}

export function setExecution(chatId, squadCode, execution) {
  executions.set(execKey(chatId, squadCode), execution);
}

export function removeExecution(chatId, squadCode) {
  executions.delete(execKey(chatId, squadCode));
}

export async function startPipeline(ctx, squadCode, config) {
  const { getSquadPipeline, getSquadAgents, generateRunId, updateSquadState } = await import('../services/squad-service.js');
  const pipeline = await getSquadPipeline(ctx.config.projectDir, squadCode);
  const agents = await getSquadAgents(ctx.config.projectDir, squadCode);
  const runId = generateRunId();

  const execution = {
    chatId: ctx.chat.id,
    squadCode,
    runId,
    currentStepIndex: 0,
    steps: pipeline.steps || [],
    stepOutputs: {},
    agents,
    status: 'running',
    startedAt: new Date().toISOString(),
  };

  setExecution(ctx.chat.id, squadCode, execution);

  await updateSquadState(ctx.config.projectDir, squadCode, {
    squad: squadCode,
    status: 'running',
    step: { current: 1, total: execution.steps.length, label: execution.steps[0]?.name || '' },
    agents: agents.map((a, i) => ({
      id: a.id, name: a.name, icon: a.icon, status: 'idle',
      desk: { col: (i % 3) + 1, row: Math.floor(i / 3) + 1 },
    })),
    startedAt: execution.startedAt,
    updatedAt: execution.startedAt,
  });

  await ctx.reply(
    `▶️ <b>Executando squad:</b> ${escapeHtml(config.name || squadCode)}\n` +
    `📋 Pipeline: ${execution.steps.length} etapas\n` +
    `🆔 Run: <code>${runId}</code>`,
    { parse_mode: 'HTML' }
  );

  await executeNextStep(ctx, execution);
}

export async function executeNextStep(ctx, execution) {
  if (execution.currentStepIndex >= execution.steps.length) {
    await completePipeline(ctx, execution);
    return;
  }

  const step = execution.steps[execution.currentStepIndex];
  const { updateSquadState } = await import('../services/squad-service.js');

  await updateSquadState(ctx.config.projectDir, execution.squadCode, {
    squad: execution.squadCode,
    status: 'running',
    step: {
      current: execution.currentStepIndex + 1,
      total: execution.steps.length,
      label: step.name || step.id,
    },
    updatedAt: new Date().toISOString(),
  });

  if (step.type === 'checkpoint') {
    await handleCheckpoint(ctx, execution, step);
  } else if (step.type === 'agent') {
    await handleAgentStep(ctx, execution, step);
  }
}

async function handleCheckpoint(ctx, execution, step) {
  execution.status = 'waiting-checkpoint';

  const prevStepId = execution.currentStepIndex > 0
    ? execution.steps[execution.currentStepIndex - 1]?.id
    : null;
  const prevOutput = prevStepId ? execution.stepOutputs[prevStepId] : null;

  let msg = `🔲 <b>Checkpoint: ${escapeHtml(step.name || step.id)}</b>\n`;
  msg += `Etapa ${execution.currentStepIndex + 1}/${execution.steps.length}\n\n`;

  if (prevOutput) {
    const preview = prevOutput.length > 2000
      ? prevOutput.slice(0, 2000) + '...'
      : prevOutput;
    msg += `📄 <b>Output anterior:</b>\n<pre>${escapeHtml(preview)}</pre>\n\n`;
  }

  msg += 'Escolha uma ação:';

  await ctx.reply(msg, {
    parse_mode: 'HTML',
    ...checkpointButtons(execution.squadCode, execution.currentStepIndex),
  });
}

async function handleAgentStep(ctx, execution, step) {
  const agentName = step.agent || 'agent';
  const agent = execution.agents.find((a) => a.id === agentName);
  const icon = agent?.icon || '🤖';
  const displayName = agent?.name || agentName;

  await ctx.reply(`${icon} <b>${escapeHtml(displayName)}</b> está trabalhando... ⏳`, {
    parse_mode: 'HTML',
  });

  try {
    const { executeAgentStep } = await import('../services/pipeline-runner.js');
    const output = await executeAgentStep(ctx.config, execution, step);

    execution.stepOutputs[step.id] = output;
    execution.currentStepIndex++;

    const preview = output.length > 500 ? output.slice(0, 500) + '...' : output;
    await ctx.reply(
      `${icon} <b>${escapeHtml(displayName)}</b> concluiu! ✅\n\n<pre>${escapeHtml(preview)}</pre>`,
      { parse_mode: 'HTML' }
    );

    await executeNextStep(ctx, execution);
  } catch (err) {
    execution.status = 'error';
    await ctx.reply(`❌ Erro no agente ${displayName}: ${err.message}`);
  }
}

export async function resumeAfterCheckpoint(ctx, squadCode, stepIndex, decision) {
  const execution = getExecution(ctx.chat.id, squadCode);
  if (!execution) {
    await ctx.reply('⚠️ Nenhuma execução ativa encontrada para este squad.');
    return;
  }

  if (decision === 'approve') {
    await ctx.reply('✅ Aprovado! Continuando pipeline...');
    execution.currentStepIndex++;
    execution.status = 'running';
    await executeNextStep(ctx, execution);
  } else if (decision === 'reject') {
    execution.status = 'paused';
    await ctx.reply(
      '👎 Rejeitado. Pipeline pausado.\n\nVocê pode:\n' +
      '• Executar novamente com /executar\n' +
      '• Editar o squad com /editar'
    );
    removeExecution(ctx.chat.id, squadCode);
  } else if (decision === 'modify') {
    await ctx.reply('✏️ Digite suas instruções de modificação:');
    execution.status = 'waiting-modification';
  }
}

export async function handleModification(ctx, text) {
  for (const [key, execution] of executions) {
    if (key.startsWith(`${ctx.chat.id}:`) && execution.status === 'waiting-modification') {
      const prevStepIndex = execution.currentStepIndex - 1;
      if (prevStepIndex >= 0) {
        execution.stepOutputs._modification = text;
        execution.currentStepIndex = prevStepIndex;
        execution.status = 'running';
        await ctx.reply('🔄 Reprocessando com suas modificações...');
        await executeNextStep(ctx, execution);
        return true;
      }
    }
  }
  return false;
}

async function completePipeline(ctx, execution) {
  execution.status = 'completed';
  const { updateSquadState } = await import('../services/squad-service.js');

  await updateSquadState(ctx.config.projectDir, execution.squadCode, {
    squad: execution.squadCode,
    status: 'completed',
    step: { current: execution.steps.length, total: execution.steps.length, label: 'Concluído' },
    updatedAt: new Date().toISOString(),
  });

  await ctx.reply(
    `🎉 <b>Pipeline concluído!</b>\n\n` +
    `Squad: ${escapeHtml(execution.squadCode)}\n` +
    `Run: <code>${execution.runId}</code>\n` +
    `Etapas: ${execution.steps.length} concluídas`,
    { parse_mode: 'HTML' }
  );

  removeExecution(ctx.chat.id, execution.squadCode);
}

export function isWaitingModification(chatId) {
  for (const [key, execution] of executions) {
    if (key.startsWith(`${chatId}:`) && execution.status === 'waiting-modification') {
      return true;
    }
  }
  return false;
}
