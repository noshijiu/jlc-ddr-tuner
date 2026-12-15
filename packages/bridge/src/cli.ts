import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface EdaCliEnvelope<T = unknown> {
  ok: boolean;
  value?: T;
  error?: { code: string; message: string; cause?: unknown };
  logs?: unknown[];
  durationMs?: number;
}

export interface DetectedEdaClient {
  executable: string;
  command: 'lceda-pro' | 'easyeda-pro';
  edition: 'mainland' | 'international';
  version: string;
  connected: boolean;
  bridgeVersion?: string | null;
  versionMatch?: boolean;
  mode?: string;
}

export interface EdaSessionInfo {
  sessionId: string;
  renderId?: number;
  status?: string;
  headless?: boolean;
  origin?: 'cli' | 'user';
  path?: string | null;
  title?: string | null;
}

export function normalizeEdaPath(p: string): string {
  return path.resolve(p).replace(/\\/g, '/');
}

function findExecutableCandidates(): Array<{ executable: string; command: 'lceda-pro' | 'easyeda-pro'; edition: 'mainland' | 'international' }> {
  const candidates: Array<{ executable: string; command: 'lceda-pro' | 'easyeda-pro'; edition: 'mainland' | 'international' }> = [];

  if (process.env.JLCEDA_CLI) {
    const exe = process.env.JLCEDA_CLI;
    const isIntl = /easyeda-pro/i.test(path.basename(exe));
    candidates.push({
      executable: exe,
      command: isIntl ? 'easyeda-pro' : 'lceda-pro',
      edition: isIntl ? 'international' : 'mainland',
    });
  }

  // PATH candidates
  candidates.push(
    { executable: 'lceda-pro', command: 'lceda-pro', edition: 'mainland' },
    { executable: 'easyeda-pro', command: 'easyeda-pro', edition: 'international' },
  );

  // Common Windows/macOS/Linux locations
  if (process.platform === 'win32') {
    for (const drive of ['C', 'D', 'E']) {
      candidates.push(
        { executable: `${drive}:/Program Files/lceda-pro/lceda-pro.exe`, command: 'lceda-pro', edition: 'mainland' },
        { executable: `${drive}:/Program Files/easyeda-pro/easyeda-pro.exe`, command: 'easyeda-pro', edition: 'international' },
      );
    }
  } else if (process.platform === 'darwin') {
    candidates.push(
      { executable: '/Applications/JLCEDA-Pro.app/Contents/MacOS/lceda-pro', command: 'lceda-pro', edition: 'mainland' },
      { executable: '/Applications/EasyEDA-Pro.app/Contents/MacOS/easyeda-pro', command: 'easyeda-pro', edition: 'international' },
    );
  }

  return candidates;
}

/**
 * Execute an `lceda-pro` / `easyeda-pro` CLI command and return stdout/stderr/exitCode.
 */
export function runRawCli(
  executable: string,
  args: string[],
  timeoutMs = 60000,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
      reject(new Error(`EDA CLI timed out after ${timeoutMs}ms: ${executable} ${args.join(' ')}`));
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (!timedOut) {
        resolve({ code: code ?? 1, stdout: stdout.trim(), stderr: stderr.trim() });
      }
    });
  });
}

function parseEnvelope<T>(raw: string, context: string): EdaCliEnvelope<T> {
  // Find the last JSON object line in stdout in case client logs preceded it
  const trimmed = raw.trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error(`Invalid JSON output from EDA CLI (${context}): ${trimmed.slice(0, 400)}`);
  }
  const jsonText = trimmed.slice(firstBrace, lastBrace + 1);
  return JSON.parse(jsonText) as EdaCliEnvelope<T>;
}

/**
 * Auto-detect installed JLCEDA Pro / EasyEDA Pro CLI and probe bridge health & run mode.
 */
export async function detectEdaClient(): Promise<DetectedEdaClient> {
  const candidates = findExecutableCandidates();
  let lastErr = 'No installation found';

  for (const cand of candidates) {
    if (cand.executable.includes('/') || cand.executable.includes('\\')) {
      if (!fs.existsSync(cand.executable)) continue;
    }
    try {
      const helpRes = await runRawCli(cand.executable, ['--help'], 15000);
      if (helpRes.code !== 0 || !helpRes.stdout) continue;

      const verMatch = helpRes.stdout.match(/(?:JLCEDA Pro|EasyEDA Pro)\s+([0-9]+\.[0-9]+\.[0-9]+[^\s]*)/i);
      const version = verMatch ? verMatch[1] : 'unknown';

      let connected = false;
      let bridgeVersion: string | null = null;
      let versionMatch = false;
      let mode: string | undefined;

      try {
        const docRes = await runRawCli(cand.executable, ['doctor'], 10000);
        const docEnv = parseEnvelope<{
          connected: boolean;
          bridgeVersion?: string | null;
          versionMatch?: boolean;
        }>(docRes.stdout, 'doctor');
        if (docEnv.ok && docEnv.value) {
          connected = Boolean(docEnv.value.connected);
          bridgeVersion = docEnv.value.bridgeVersion ?? null;
          versionMatch = Boolean(docEnv.value.versionMatch);
        }
      } catch {
        connected = false;
      }

      try {
        const modeRes = await runRawCli(cand.executable, ['mode', 'query'], 10000);
        const modeEnv = parseEnvelope<{ mode: string }>(modeRes.stdout, 'mode query');
        if (modeEnv.ok && modeEnv.value) mode = modeEnv.value.mode;
      } catch {
        // optional
      }

      return {
        executable: cand.executable,
        command: cand.command,
        edition: cand.edition,
        version,
        connected,
        bridgeVersion,
        versionMatch,
        mode,
      };
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
  }

  throw new Error(
    `未检测到 JLCEDA Pro / EasyEDA Pro CLI (v4.1.70+)。最后错误：${lastErr}`,
  );
}

/**
 * High-level wrapper for driving JLCEDA Pro via CLI sessions and `--code-file` invocations.
 */
export class EdaCliDriver {
  constructor(public readonly client: DetectedEdaClient) {}

  static async create(): Promise<EdaCliDriver> {
    const client = await detectEdaClient();
    return new EdaCliDriver(client);
  }

  async listSessions(): Promise<EdaSessionInfo[]> {
    const res = await runRawCli(this.client.executable, ['session', 'list'], 15000);
    const env = parseEnvelope<EdaSessionInfo[]>(res.stdout, 'session list');
    if (!env.ok || !env.value) {
      throw new Error(`session list failed: ${env.error?.code ?? 'UNKNOWN'} ${env.error?.message ?? ''}`);
    }
    return env.value;
  }

  async openSession(projectPath?: string, headless = true): Promise<EdaSessionInfo> {
    const args = ['open', '--headless', headless ? 'true' : 'false'];
    if (projectPath) {
      args.push('--path', normalizeEdaPath(projectPath));
    }
    const res = await runRawCli(this.client.executable, args, 60000);
    const env = parseEnvelope<EdaSessionInfo>(res.stdout, 'open');
    if (!env.ok || !env.value) {
      throw new Error(`open session failed: ${env.error?.code ?? 'UNKNOWN'} ${env.error?.message ?? ''}`);
    }
    return env.value;
  }

  async closeSession(sessionId: string): Promise<void> {
    const res = await runRawCli(
      this.client.executable,
      ['session', 'close', '--session', sessionId, '--destroy'],
      20000,
    );
    const env = parseEnvelope(res.stdout, 'session close');
    if (!env.ok) {
      throw new Error(`session close failed: ${env.error?.code ?? 'UNKNOWN'} ${env.error?.message ?? ''}`);
    }
  }

  /**
   * Run async JavaScript inside an active JLCEDA Pro session using `--code-file`.
   * Embeds `args` inside the code file so large tuning plans never hit OS ENAMETOOLONG limits.
   */
  async invoke<T = unknown>(
    sessionId: string,
    code: string,
    args?: Record<string, unknown>,
    timeoutMs = 120000,
  ): Promise<T> {
    const tmpFile = path.join(os.tmpdir(), `jlc-ddr-invoke-${randomUUID()}.js`);
    const wrappedCode =
      args !== undefined
        ? `const __EMBEDDED_ARGS__ = ${JSON.stringify(args)};\n` +
          code.replace(/__CLI__\.args/g, '__EMBEDDED_ARGS__')
        : code;
    fs.writeFileSync(tmpFile, wrappedCode, 'utf8');
    try {
      const cliArgs = [
        'invoke',
        '--session',
        sessionId,
        '--code-file',
        normalizeEdaPath(tmpFile),
        '--timeout',
        String(timeoutMs),
      ];

      const res = await runRawCli(this.client.executable, cliArgs, timeoutMs + 15000);
      const env = parseEnvelope<T>(res.stdout, 'invoke');
      if (!env.ok) {
        throw new Error(
          `EDA invoke failed [${env.error?.code ?? 'ERROR'}]: ${env.error?.message ?? res.stderr}`,
        );
      }
      return env.value as T;
    } finally {
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        // ignore cleanup error
      }
    }
  }
}
