import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import YAML from 'yaml';

/**
 * List all squads in the project
 */
export async function listSquads(targetDir) {
  const squadsDir = join(targetDir, 'squads');
  try {
    const entries = await readdir(squadsDir, { withFileTypes: true });
    const squads = [];

    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      try {
        const yamlPath = join(squadsDir, entry.name, 'squad.yaml');
        const raw = await readFile(yamlPath, 'utf-8');
        const config = YAML.parse(raw);
        squads.push({ code: entry.name, ...config });
      } catch {
        // Skip invalid squads
      }
    }
    return squads;
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

/**
 * Get a single squad config
 */
export async function getSquad(targetDir, squadName) {
  const yamlPath = join(targetDir, 'squads', squadName, 'squad.yaml');
  const raw = await readFile(yamlPath, 'utf-8');
  return YAML.parse(raw);
}

/**
 * Get squad execution state
 */
export async function getSquadState(targetDir, squadName) {
  try {
    const statePath = join(targetDir, 'squads', squadName, 'state.json');
    const raw = await readFile(statePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Update squad state
 */
export async function updateSquadState(targetDir, squadName, state) {
  const statePath = join(targetDir, 'squads', squadName, 'state.json');
  await writeFile(statePath, JSON.stringify(state, null, 2));
}

/**
 * Get squad pipeline definition
 */
export async function getSquadPipeline(targetDir, squadName) {
  const pipelinePath = join(targetDir, 'squads', squadName, 'pipeline', 'pipeline.yaml');
  const raw = await readFile(pipelinePath, 'utf-8');
  return YAML.parse(raw);
}

/**
 * Get squad agent definitions
 */
export async function getSquadAgents(targetDir, squadName) {
  const agentsDir = join(targetDir, 'squads', squadName, 'agents');
  try {
    const entries = await readdir(agentsDir, { withFileTypes: true });
    const agents = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try {
        const agentFiles = await readdir(join(agentsDir, entry.name));
        const mdFile = agentFiles.find((f) => f.endsWith('.agent.md'));
        if (mdFile) {
          const raw = await readFile(join(agentsDir, entry.name, mdFile), 'utf-8');
          const fmMatch = raw.match(/^---\n([\s\S]*?)\n---/);
          if (fmMatch) {
            const fm = fmMatch[1];
            const id = fm.match(/^id:\s*(.+)$/m)?.[1]?.trim() || entry.name;
            const name = fm.match(/^name:\s*(.+)$/m)?.[1]?.trim() || id;
            const icon = fm.match(/^icon:\s*(.+)$/m)?.[1]?.trim() || '🤖';
            agents.push({ id, name, icon, dir: entry.name });
          }
        }
      } catch {
        // Skip invalid agents
      }
    }
    return agents;
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

/**
 * Read a step file from the pipeline
 */
export async function getStepFile(targetDir, squadName, stepFile) {
  const filePath = join(targetDir, 'squads', squadName, 'pipeline', 'steps', stepFile);
  return readFile(filePath, 'utf-8');
}

/**
 * Save squad config
 */
export async function saveSquad(targetDir, squadName, config) {
  const squadDir = join(targetDir, 'squads', squadName);
  await mkdir(squadDir, { recursive: true });
  const yamlPath = join(squadDir, 'squad.yaml');
  await writeFile(yamlPath, YAML.stringify(config));
}

/**
 * Get squad output runs
 */
export async function listRuns(targetDir, squadName) {
  const outputDir = join(targetDir, 'squads', squadName, 'output');
  try {
    const entries = await readdir(outputDir, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

/**
 * Generate a run ID based on current timestamp
 */
export function generateRunId() {
  const now = new Date();
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}
