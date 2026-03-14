import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { claudePrompt } from './claude-cli.js';

/**
 * Execute an agent step using Claude Code CLI (uses subscription)
 */
export async function executeAgentStep(config, execution, step) {
  // Read agent definition
  const agentPrompt = await loadAgentPrompt(config.projectDir, execution.squadCode, step.agent);

  // Get input from previous step output or modification instructions
  const prevStepId = execution.currentStepIndex > 0
    ? execution.steps[execution.currentStepIndex - 1]?.id
    : null;
  const prevOutput = prevStepId ? execution.stepOutputs[prevStepId] : '';
  const modification = execution.stepOutputs._modification || '';

  // Build the prompt
  let userMessage = '';
  if (step.tasks?.length) {
    userMessage += `## Tarefas a executar:\n${step.tasks.join('\n')}\n\n`;
  }
  if (prevOutput) {
    userMessage += `## Input da etapa anterior:\n${prevOutput}\n\n`;
  }
  if (modification) {
    userMessage += `## Instruções de modificação do usuário:\n${modification}\n\n`;
    delete execution.stepOutputs._modification;
  }
  if (!userMessage) {
    userMessage = 'Execute sua tarefa principal conforme definido em sua persona.';
  }

  const output = await claudePrompt(userMessage, {
    systemPrompt: agentPrompt,
    cwd: config.projectDir,
    timeout: 180000,
  });

  // Save output to file
  const outputDir = join(config.projectDir, 'squads', execution.squadCode, 'output', execution.runId);
  await mkdir(outputDir, { recursive: true });
  await writeFile(
    join(outputDir, `${step.id}-output.md`),
    `# ${step.name || step.id}\n\n${output}`
  );

  return output;
}

/**
 * Load agent prompt from agent.md file
 */
async function loadAgentPrompt(projectDir, squadCode, agentId) {
  const agentDir = join(projectDir, 'squads', squadCode, 'agents', agentId);
  try {
    const files = await readdir(agentDir);
    const mdFile = files.find((f) => f.endsWith('.agent.md'));
    if (mdFile) {
      return readFile(join(agentDir, mdFile), 'utf-8');
    }
  } catch {
    // fallback
  }

  // Try flat structure
  try {
    return await readFile(join(projectDir, 'squads', squadCode, 'agents', `${agentId}.agent.md`), 'utf-8');
  } catch {
    return `Você é um agente chamado ${agentId}. Execute a tarefa solicitada com qualidade.`;
  }
}
