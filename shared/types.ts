export type VarType =
  | 'int'
  | 'long long'
  | 'bool'
  | 'string'
  | 'char'
  | 'double'
  | 'vector<int>'
  | 'vector<long long>'
  | 'vector<bool>'
  | 'vector<string>'
  | 'vector<vector<int>>'
  | 'vector<vector<long long>>'
  | 'ListNode*'
  | 'TreeNode*'
  | 'map'
  | 'set'
  | 'pair'
  | 'other';

export interface TrackedVar {
  name: string;
  type: VarType;
  value: unknown;
}

export interface GridCoord {
  r: number;
  c: number;
}

export interface StepAccess {
  reads1D: Record<string, number[]>;
  writes1D: Record<string, number[]>;
  reads2D: Record<string, GridCoord[]>;
  writes2D: Record<string, GridCoord[]>;
}

export interface TraceStep {
  step: number;
  line: number;
  fn: string;
  vars: TrackedVar[];
  changedVars: string[];
  prevScalars: Record<string, string | number | boolean>;
  access: StepAccess;
}

export interface TraceRequest {
  code: string;
  input: string;
  maxSteps?: number;
}

export interface TraceError {
  stage: 'parse' | 'input' | 'compile' | 'runtime' | 'timeout';
  message: string;
  line?: number;
}

export interface TraceResponse {
  ok: boolean;
  steps: TraceStep[];
  stdout: string;
  returnValue: { type: string; value: unknown } | null;
  truncated: boolean;
  truncatedReason?: 'step_limit' | 'timeout';
  maxSteps: number;
  mode: 'solution' | 'main';
  entryPoint?: string;
  compileTimeMs: number;
  runTimeMs: number;
  error?: TraceError;
}

export interface Preset {
  id: string;
  name: string;
  shortName: string;
  category: string;
  description: string;
  code: string;
  input: string;
  inputHint: string;
}
