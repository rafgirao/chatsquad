import { spawn } from 'node:child_process';
import { writeFile, unlink, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Execute a prompt via the `claude` CLI (uses Claude Code subscription)
 *
 * Uses a temp file for the prompt to avoid shell escaping issues,
 * and pipes it via stdin to `claude -p`.
 *
 * @param {string} prompt - The user prompt
 * @param {object} options
 * @param {string} [options.systemPrompt] - System prompt (prepended to user prompt)
 * @param {string} [options.cwd] - Working directory
 * @param {number} [options.timeout] - Timeout in ms (default: 300000 = 5min)
 * @returns {Promise<string>} - Claude's response text
 */
export async function claudePrompt(prompt, options = {}) {
  const { systemPrompt, cwd, timeout = 300000 } = options;

  // Build the full prompt
  let fullPrompt = '';
  if (systemPrompt) {
    fullPrompt += `${systemPrompt}\n\n---\n\n`;
  }
  fullPrompt += prompt;

  // Write prompt to temp file
  const tmpFile = join(tmpdir(), `opensquad-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`);
  await writeFile(tmpFile, fullPrompt);

  try {
    const output = await new Promise((resolve, reject) => {
      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const child = spawn('claude', ['-p'], {
        cwd: cwd || process.cwd(),
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...process.env,
          PATH: `/Applications/cmux.app/Contents/Resources/bin:${process.env.PATH}`,
        },
      });

      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        if (timedOut) return;
        if (code !== 0) {
          reject(new Error(`Claude CLI exited with code ${code}${stderr ? ': ' + stderr.trim() : ''}`));
          return;
        }
        resolve(stdout.trim());
      });

      child.on('error', (err) => {
        if (timedOut) return;
        reject(new Error(`Claude CLI spawn error: ${err.message}`));
      });

      // Pipe the prompt via stdin
      child.stdin.write(fullPrompt);
      child.stdin.end();

      // Timeout
      const timer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGTERM');
        reject(new Error(`Claude CLI timed out after ${timeout / 1000}s`));
      }, timeout);

      child.on('close', () => clearTimeout(timer));
    });

    return output;
  } finally {
    await unlink(tmpFile).catch(() => {});
  }
}
