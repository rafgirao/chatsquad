import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { claudePrompt } from './claude-cli.js';
import YAML from 'yaml';

/**
 * Generate a squad from discovery data using Claude Code CLI
 */
export async function generateSquad(projectDir, data) {
  const systemPrompt = `Você é o Architect do OpenSquad, um framework de orquestração multi-agente.
Sua tarefa é projetar um squad (time de agentes IA) baseado nas informações do usuário.

Você DEVE responder APENAS com um JSON válido no seguinte formato (sem markdown, sem explicações):

{
  "name": "Nome do Squad",
  "code": "nome-do-squad",
  "description": "Descrição curta",
  "icon": "emoji",
  "agents": [
    {
      "id": "agent-id",
      "name": "Nome do Agente",
      "icon": "emoji",
      "title": "Título/Papel",
      "execution": "inline",
      "persona": "Descrição detalhada da persona, papel, e como deve agir"
    }
  ],
  "pipeline": [
    {
      "id": "step-01",
      "name": "Nome da Etapa",
      "type": "checkpoint ou agent",
      "agent": "agent-id (se type=agent)",
      "tasks": ["tarefa1", "tarefa2"]
    }
  ]
}

Regras:
- YAGNI: Crie apenas agentes estritamente necessários
- Cada agente tem responsabilidade única
- Sempre inclua um agente revisor
- Checkpoints DEVEM preceder etapas visuais/publicação
- Pipeline deve alternar entre agent steps e checkpoints nos pontos de decisão
- Mínimo: 1 checkpoint de entrada + agentes necessários + checkpoint de aprovação final`;

  const userMessage = `Crie um squad com as seguintes especificações:

**Propósito:** ${data.purpose}
**Público-alvo:** ${data.audience}
**Referências:** ${data.references === 'pular' ? 'Nenhuma' : data.references}
**Formato de saída:** ${data.format}
**Modo:** ${data.mode}`;

  const responseText = await claudePrompt(userMessage, {
    systemPrompt,
    cwd: projectDir,
    timeout: 180000,
  });

  // Parse JSON from response (handle possible markdown wrapping)
  let squadDesign;
  try {
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Resposta não contém JSON válido');
    squadDesign = JSON.parse(jsonMatch[0]);
  } catch (err) {
    throw new Error(`Falha ao parsear design do squad: ${err.message}`);
  }

  // Create squad directory structure
  const squadCode = squadDesign.code || data.format.replace(/\s+/g, '-').toLowerCase();
  const squadDir = join(projectDir, 'squads', squadCode);

  await mkdir(join(squadDir, 'agents'), { recursive: true });
  await mkdir(join(squadDir, 'pipeline', 'steps'), { recursive: true });
  await mkdir(join(squadDir, 'output'), { recursive: true });
  await mkdir(join(squadDir, '_memory'), { recursive: true });

  // Write squad.yaml
  const squadConfig = {
    name: squadDesign.name,
    code: squadCode,
    description: squadDesign.description,
    icon: squadDesign.icon || '🎯',
    version: '1.0.0',
    created: new Date().toISOString().split('T')[0],
    mode: data.mode,
    target_audience: data.audience,
    format: data.format,
    skills: [],
    agents: squadDesign.agents.map((a) => ({
      id: a.id,
      name: a.name,
      icon: a.icon,
    })),
    pipeline: {
      entry: 'pipeline/pipeline.yaml',
    },
    output_dir: 'output',
  };
  await writeFile(join(squadDir, 'squad.yaml'), YAML.stringify(squadConfig));

  // Write agent files
  for (const agent of squadDesign.agents) {
    const agentDir = join(squadDir, 'agents', agent.id);
    await mkdir(agentDir, { recursive: true });

    const agentContent = `---
id: ${agent.id}
name: ${agent.name}
title: ${agent.title || agent.name}
icon: ${agent.icon || '🤖'}
squad: ${squadCode}
execution: ${agent.execution || 'inline'}
---

# ${agent.name}

## Persona
${agent.persona || `Você é o ${agent.name}, responsável por ${agent.title}.`}

## Princípios
- Foque na qualidade do output
- Siga as instruções do pipeline
- Mantenha consistência com o tom do squad
`;
    await writeFile(join(agentDir, `${agent.id}.agent.md`), agentContent);
  }

  // Write pipeline.yaml
  const pipelineConfig = {
    name: `Pipeline - ${squadDesign.name}`,
    version: '1.0.0',
    squad: squadCode,
    mode: data.mode,
    steps: squadDesign.pipeline.map((step, i) => {
      const pipelineStep = {
        id: step.id || `step-${String(i + 1).padStart(2, '0')}`,
        name: step.name,
        type: step.type,
      };
      if (step.agent) pipelineStep.agent = step.agent;
      if (step.tasks) pipelineStep.tasks = step.tasks;
      if (i > 0) pipelineStep.depends_on = squadDesign.pipeline[i - 1].id || `step-${String(i).padStart(2, '0')}`;
      return pipelineStep;
    }),
  };
  await writeFile(join(squadDir, 'pipeline', 'pipeline.yaml'), YAML.stringify(pipelineConfig));

  // Write memories.md
  await writeFile(join(squadDir, '_memory', 'memories.md'), `# Memórias do Squad: ${squadDesign.name}\n\nCriado em ${new Date().toISOString().split('T')[0]}\n`);

  // Write state.json (idle)
  await writeFile(join(squadDir, 'state.json'), JSON.stringify({
    squad: squadCode,
    status: 'idle',
    step: { current: 0, total: pipelineConfig.steps.length, label: '' },
    agents: squadDesign.agents.map((a, i) => ({
      id: a.id,
      name: a.name,
      icon: a.icon || '🤖',
      status: 'idle',
      desk: { col: (i % 3) + 1, row: Math.floor(i / 3) + 1 },
    })),
    startedAt: null,
    updatedAt: new Date().toISOString(),
  }, null, 2));

  return {
    code: squadCode,
    name: squadDesign.name,
    agentCount: squadDesign.agents.length,
    stepCount: squadDesign.pipeline.length,
  };
}
