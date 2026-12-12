import { randomUUID } from 'node:crypto';
import { Sandbox } from '@vercel/sandbox';
import type { TraceRequest, TraceResponse } from '../../shared/types.js';
import { analyzeTraceSteps, type RawTraceStep } from './accessAnalyzer.js';
import { mapCompilerDiagnostics } from './executor.js';
import { instrumentCpp } from './instrumenter.js';
import { RUNTIME_HPP } from './runtimeHeader.js';

const DEFAULT_MAX_STEPS = 300;
const SANDBOX_NAME = 'stepcraft-cpp-runner';

async function getCppSandbox(): Promise<Sandbox> {
  return Sandbox.getOrCreate({
    name: SANDBOX_NAME,
    timeout: 5 * 60 * 1000,
    persistent: true,
    onCreate: async (sbx) => {
      const check = await sbx.runCommand('bash', ['-c', 'command -v g++']);
      if (check.exitCode !== 0) {
        await sbx.runCommand('bash', [
          '-c',
          'sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq g++',
        ]);
      }
    },
  });
}

export async function executeTraceInSandbox(req: TraceRequest): Promise<TraceResponse> {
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

  const sandbox = await getCppSandbox();
  const runId = randomUUID();
  const runDir = `/tmp/sc-${runId}`;
  const headerPath = `${runDir}/stepcraft_runtime.hpp`;
  const cppPath = `${runDir}/main.cpp`;
  const exePath = `${runDir}/main`;
  const tracePath = `${runDir}/trace.jsonl`;
  const inputPath = `${runDir}/input.txt`;

  try {
    await sandbox.runCommand('mkdir', ['-p', runDir]);
    await sandbox.writeFiles([
      { path: headerPath, content: Buffer.from(RUNTIME_HPP, 'utf8') },
      { path: cppPath, content: Buffer.from(instrumented.code, 'utf8') },
      { path: inputPath, content: Buffer.from(userInput, 'utf8') },
    ]);

    const compileStart = Date.now();
    const compileRes = await sandbox.runCommand('g++', [
      '-std=c++20',
      '-O0',
      '-Wno-unused-value',
      '-o',
      exePath,
      cppPath,
    ]);
    const compileTimeMs = Date.now() - compileStart;

    if (compileRes.exitCode !== 0) {
      const stderr = await compileRes.stderr();
      const diag = mapCompilerDiagnostics(stderr, instrumented.lineMap);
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
    const runCmd =
      instrumented.mode === 'main'
        ? `timeout 3s "${exePath}" < "${inputPath}"`
        : `timeout 3s "${exePath}"`;

    const runRes = await sandbox.runCommand({
      cmd: 'bash',
      args: ['-c', runCmd],
      env: {
        STEPCRAFT_TRACE_FILE: tracePath,
        STEPCRAFT_INPUT_FILE: inputPath,
        STEPCRAFT_MAX_STEPS: String(maxSteps),
      },
    });
    const runTimeMs = Date.now() - runStart;
    const stdout = (await runRes.stdout()).slice(0, 64 * 1024);
    const stderr = await runRes.stderr();
    const timedOut = runRes.exitCode === 124;

    const traceCat = await sandbox.runCommand('bash', [
      '-c',
      `[ -f "${tracePath}" ] && cat "${tracePath}" || true`,
    ]);
    const rawContent = await traceCat.stdout();

    const rawSteps: RawTraceStep[] = [];
    let truncated = false;
    let truncatedReason: 'step_limit' | 'timeout' | undefined;
    let returnValue: { type: string; value: unknown } | null = null;
    let inputErrorMsg: string | null = null;

    for (const line of rawContent.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const obj = JSON.parse(trimmed) as Record<string, unknown>;
        if (typeof obj.__input_error === 'string') {
          inputErrorMsg = obj.__input_error;
        } else if (obj.__truncated) {
          truncated = true;
          truncatedReason = 'step_limit';
        } else if (obj.__return && typeof obj.__return === 'object') {
          returnValue = obj.__return as { type: string; value: unknown };
        } else if (typeof obj.step === 'number' && typeof obj.line === 'number') {
          rawSteps.push(obj as unknown as RawTraceStep);
        }
      } catch {
        // Ignore partial line if killed mid-write
      }
    }

    if (inputErrorMsg) {
      return {
        ok: false,
        steps: [],
        stdout,
        returnValue: null,
        truncated: false,
        maxSteps,
        mode: instrumented.mode,
        entryPoint: instrumented.entryPoint,
        compileTimeMs,
        runTimeMs,
        error: { stage: 'input', message: inputErrorMsg },
      };
    }

    const steps = analyzeTraceSteps(rawSteps, userCode);

    if (timedOut) {
      return {
        ok: steps.length > 0,
        steps,
        stdout,
        returnValue,
        truncated: true,
        truncatedReason: 'timeout',
        maxSteps,
        mode: instrumented.mode,
        entryPoint: instrumented.entryPoint,
        compileTimeMs,
        runTimeMs,
        error: { stage: 'timeout', message: 'Execution exceeded 3s timeout.' },
      };
    }

    if (runRes.exitCode !== 0 && !truncated) {
      return {
        ok: false,
        steps,
        stdout,
        returnValue,
        truncated: false,
        maxSteps,
        mode: instrumented.mode,
        entryPoint: instrumented.entryPoint,
        compileTimeMs,
        runTimeMs,
        error: {
          stage: 'runtime',
          message: stderr.trim() || `Process exited with code ${runRes.exitCode}`,
        },
      };
    }

    return {
      ok: true,
      steps,
      stdout,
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
    await sandbox.runCommand('rm', ['-rf', runDir]).catch(() => {});
  }
}
