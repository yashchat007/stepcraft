import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { TraceRequest, TraceResponse } from '../../shared/types.js';
import { analyzeTraceSteps, type RawTraceStep } from './accessAnalyzer.js';
import { instrumentCpp } from './instrumenter.js';
import { RUNTIME_HPP } from './runtimeHeader.js';

const COMPILE_TIMEOUT_MS = 12_000;
const RUN_TIMEOUT_MS = 3_000;
const MAX_STDOUT_BYTES = 64 * 1024;
const DEFAULT_MAX_STEPS = 300;

interface ProcResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

function runSubprocess(
  command: string,
  args: string[],
  options: {
    cwd: string;
    timeoutMs: number;
    env?: NodeJS.ProcessEnv;
    stdinData?: string;
    maxOutputBytes?: number;
  }
): Promise<ProcResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      windowsHide: true,
    });

    const limit = options.maxOutputBytes ?? MAX_STDOUT_BYTES;
    let stdout = '';
    let stderr = '';
    let stdoutTruncated = false;
    let timedOut = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
    }, options.timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdoutTruncated) return;
      const text = chunk.toString('utf8');
      if (stdout.length + text.length > limit) {
        stdout += text.slice(0, Math.max(0, limit - stdout.length)) + '\n...[stdout truncated]';
        stdoutTruncated = true;
      } else {
        stdout += text;
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < limit) {
        stderr += chunk.toString('utf8').slice(0, limit - stderr.length);
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ exitCode: code, stdout, stderr, timedOut });
      }
    });

    if (options.stdinData !== undefined) {
      child.stdin.write(options.stdinData);
      child.stdin.end();
    } else {
      child.stdin.end();
    }
  });
}

function mapCompilerDiagnostics(
  stderr: string,
  lineMap: number[]
): { message: string; firstLine?: number } {
  let firstLine: number | undefined;
  const lines = stderr.split(/\r?\n/);
  const remapped = lines.map((line) => {
    const m = line.match(/^(?:.*?main\.cpp):(\d+):(\d+:)?\s*(.*)$/);
    if (m) {
      const genLine = Number.parseInt(m[1], 10);
      const userLine = lineMap[Math.max(0, genLine - 1)] ?? genLine;
      if (firstLine === undefined) firstLine = userLine;
      const col = m[2] ? m[2] : '';
      return `Line ${userLine}:${col} ${m[3]}`;
    }
    return line;
  });

  return {
    message: remapped.join('\n').trim() || 'Compilation failed.',
    firstLine,
  };
}

export async function checkCompiler(): Promise<{ available: boolean; version?: string }> {
  try {
    const res = await runSubprocess('g++', ['--version'], {
      cwd: process.cwd(),
      timeoutMs: 4000,
    });
    if (res.exitCode === 0) {
      const firstLine = res.stdout.split(/\r?\n/)[0]?.trim();
      return { available: true, version: firstLine };
    }
    return { available: false };
  } catch {
    return { available: false };
  }
}

export async function executeTrace(req: TraceRequest): Promise<TraceResponse> {
  const maxSteps = Math.min(500, Math.max(1, Math.floor(req.maxSteps ?? DEFAULT_MAX_STEPS)));
  const userCode = req.code ?? '';
  const userInput = req.input ?? '';

  if (!userCode.trim()) {
    return {
      ok: false,
      steps: [],
      stdout: '',
      returnValue: null,
      truncated: false,
      maxSteps,
      mode: 'solution',
      compileTimeMs: 0,
      runTimeMs: 0,
      error: { stage: 'parse', message: 'Editor is empty. Paste C++ code or choose a preset.' },
    };
  }

  let instrumented;
  try {
    instrumented = instrumentCpp(userCode);
  } catch (err) {
    return {
      ok: false,
      steps: [],
      stdout: '',
      returnValue: null,
      truncated: false,
      maxSteps,
      mode: 'solution',
      compileTimeMs: 0,
      runTimeMs: 0,
      error: {
        stage: 'parse',
        message: err instanceof Error ? err.message : 'Failed to parse C++ source code.',
      },
    };
  }

  const tmpRoot = path.join(process.cwd(), '.tmp');
  const runDir = path.join(tmpRoot, `run-${randomUUID()}`);
  await fs.mkdir(runDir, { recursive: true });

  const headerPath = path.join(runDir, 'stepcraft_runtime.hpp');
  const cppPath = path.join(runDir, 'main.cpp');
  const exePath = path.join(runDir, process.platform === 'win32' ? 'main.exe' : 'main');
  const tracePath = path.join(runDir, 'trace.jsonl');
  const inputPath = path.join(runDir, 'input.txt');

  try {
    await Promise.all([
      fs.writeFile(headerPath, RUNTIME_HPP, 'utf8'),
      fs.writeFile(cppPath, instrumented.code, 'utf8'),
      fs.writeFile(inputPath, userInput, 'utf8'),
    ]);

    const compileStart = Date.now();
    const compileRes = await runSubprocess(
      'g++',
      ['-std=c++20', '-O0', '-Wno-unused-value', '-o', exePath, cppPath],
      {
        cwd: runDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      }
    );
    const compileTimeMs = Date.now() - compileStart;

    if (compileRes.timedOut) {
      return {
        ok: false,
        steps: [],
        stdout: '',
        returnValue: null,
        truncated: false,
        maxSteps,
        mode: instrumented.mode,
        entryPoint: instrumented.entryPoint,
        compileTimeMs,
        runTimeMs: 0,
        error: { stage: 'timeout', message: 'C++ compilation timed out.' },
      };
    }

    if (compileRes.exitCode !== 0) {
      const diag = mapCompilerDiagnostics(compileRes.stderr, instrumented.lineMap);
      return {
        ok: false,
        steps: [],
        stdout: '',
        returnValue: null,
        truncated: false,
        maxSteps,
        mode: instrumented.mode,
        entryPoint: instrumented.entryPoint,
        compileTimeMs,
        runTimeMs: 0,
        error: {
          stage: 'compile',
          message: diag.message,
          line: diag.firstLine,
        },
      };
    }

    const runStart = Date.now();
    const runRes = await runSubprocess(exePath, [], {
      cwd: runDir,
      timeoutMs: RUN_TIMEOUT_MS,
      stdinData: instrumented.mode === 'main' ? userInput : undefined,
      env: {
        ...process.env,
        STEPCRAFT_TRACE_FILE: tracePath,
        STEPCRAFT_INPUT_FILE: inputPath,
        STEPCRAFT_MAX_STEPS: String(maxSteps),
      },
    });
    const runTimeMs = Date.now() - runStart;

    let rawContent = '';
    try {
      rawContent = await fs.readFile(tracePath, 'utf8');
    } catch {
      rawContent = '';
    }

    const rawSteps: RawTraceStep[] = [];
    let truncated = false;
    let truncatedReason: 'step_limit' | 'timeout' | undefined;
    let returnValue: { type: string; value: unknown } | null = null;

    for (const line of rawContent.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const obj = JSON.parse(trimmed) as Record<string, unknown>;
        if (obj.__truncated) {
          truncated = true;
          truncatedReason = 'step_limit';
        } else if (obj.__return && typeof obj.__return === 'object') {
          returnValue = obj.__return as { type: string; value: unknown };
        } else if (typeof obj.step === 'number' && typeof obj.line === 'number') {
          rawSteps.push(obj as unknown as RawTraceStep);
        }
      } catch {
        // Ignore malformed partial line if process was killed mid-write
      }
    }

    const steps = analyzeTraceSteps(rawSteps, userCode);

    if (runRes.timedOut) {
      return {
        ok: steps.length > 0,
        steps,
        stdout: runRes.stdout,
        returnValue,
        truncated: true,
        truncatedReason: 'timeout',
        maxSteps,
        mode: instrumented.mode,
        entryPoint: instrumented.entryPoint,
        compileTimeMs,
        runTimeMs,
        error: {
          stage: 'timeout',
          message: `Execution exceeded ${RUN_TIMEOUT_MS / 1000}s timeout.`,
        },
      };
    }

    if (runRes.exitCode !== 0 && !truncated) {
      return {
        ok: false,
        steps,
        stdout: runRes.stdout,
        returnValue,
        truncated: false,
        maxSteps,
        mode: instrumented.mode,
        entryPoint: instrumented.entryPoint,
        compileTimeMs,
        runTimeMs,
        error: {
          stage: 'runtime',
          message: runRes.stderr.trim() || `Process exited with code ${runRes.exitCode}`,
        },
      };
    }

    return {
      ok: true,
      steps,
      stdout: runRes.stdout,
      returnValue,
      truncated,
      truncatedReason,
      maxSteps,
      mode: instrumented.mode,
      entryPoint: instrumented.entryPoint,
      compileTimeMs,
      runTimeMs,
    };
  } finally {
    await fs.rm(runDir, { recursive: true, force: true }).catch(() => {});
  }
}
