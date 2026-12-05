import type { OperationsSnapshot } from '../server/operations.ts';
export const roles = ['Scout', 'Blueprint', 'Spark', 'Quill'] as const;
export type Role = typeof roles[number];
export type AgentState = 'Idle' | 'Working' | 'Researching' | 'Testing' | 'Reviewing' | 'Success' | 'Error' | 'Waiting';
export type AgentPreference = { model: string; preferences: string };
export const taskStatuses = ['planned', 'ready', 'running', 'paused', 'blocked', 'verified'] as const;
export type TaskStatus = typeof taskStatuses[number];

export type Mission = {
  repository: string;
  application: string;
  objectives: string;
  provider: string;
  model: string;
  retryLimit: number;
  tokenBudget: number;
  costBudget: number;
  restrictions: string;
  agents: Record<Role, AgentPreference>;
};

export type Task = {
  id: string;
  feature: string;
  expectedBehavior: string;
  acceptance: string[];
  requiredTests: string[];
  dependencies: string[];
  files: string[];
  status: TaskStatus;
  verification: string[];
};

export type Inventory = {
  baseline: string;
  branch: string;
  surfaces: { path: string; role: string; revision?: string }[];
  evidence: { label: string; url: string; result: string }[];
  features: { id: string; feature: string; status: string; paths: string[]; evidence: string; next: string }[];
};

export type GuildSnapshot = {
  operations?: OperationsSnapshot;
  mission: Mission;
  tasks: Task[];
  instructions: string;
  run?: GuildRun;
  providerConfigured?: boolean;
  persistentStorageConfigured?: boolean;
  githubConfigured?: boolean;
  automaticBuild?: boolean;
  applicationPublishingConfigured?: boolean;
  projectPublishingConfigured?: boolean;
  automaticBuildError?: string;
  healingLabConfigured?: boolean;
  healingLab?: {status:'running'|'passed'|'failed'|'blocked';detail:string;attempts:{commit:string;digest:string;status:string;url?:string}[];input:number;output:number;usageKnown:boolean;branch?:string};
};

export type RunStage = Role | 'Escalation';
export type RunStatus = 'ready' | 'working' | 'approval' | 'paused' | 'reviewed';
export type RunEvent = {
  timestamp: string;
  stage: RunStage | 'Aegis';
  kind: 'started' | 'completed' | 'failed' | 'approved' | 'interrupted' | 'artifact' | 'published' | 'verification' | 'final-review';
  detail?: string;
  usage?: { input: number; output: number };
};
export type RepositoryResearch = {
  query: string;
  issue?: string;
  candidates: { name: string; url: string; reportedLicense: string; description: string;
    branch: string; pushedAt: string; stars: number; documentation?: string; revision?: string; rootEntries?: string[] }[];
};
export type ToolInventory = {
  summary: string;
  tools: {
    name: string;
    workflow: string;
    repository?: { name: string; url: string; revision?: string; reportedLicense: string };
    source?: { path: string; url: string; excerpt?: string };
  }[];
};
export type TargetReferences = {
  queries: string[];
  sources: { title: string; url: string; excerpt: string }[];
  images: { title: string; url: string; imageUrl: string; license?: string }[];
  visualSource?: string;
  issues: string[];
};
export type ApplicationVerification = {
  digest: string;
  suite: string;
  checks: { name: string; passed: boolean }[];
};
export type FinalReview = {
  score: number;
  evidence: ApplicationVerification;
  scoutQuery?: string;
  summary: string;
  corrections: Record<Role, string>;
  restarted: boolean;
};
export type ProviderStageRecord = {role:'Scout'|'Blueprint'|'Quill'|'Aegis';scope:string;level:string;verdict:'accept'|'revise';output:string};
export type SparkCheckpoint = {
  phase: 'architecture' | 'planning' | 'implementation' | 'integration' | 'complete';
  architecture?: string;
  plan?: {entry:string; files:{path:string; purpose:string; action:'write'|'keep'}[]};
  files: {path:string;content:string}[];
  integrationRound: number;
  integrationBlocked?: boolean;
  pending?: string[];
  feedback?: string;
};
export type GuildRun = {
  taskId: string;
  stage: RunStage;
  status: RunStatus;
  retries: number;
  planRetries?: number;
  revision: number;
  events: RunEvent[];
  research?: RepositoryResearch;
  targetReferences?: TargetReferences;
  toolInventory?: ToolInventory;
  finalReviews?: FinalReview[];
  attemptStart?: number;
  agentStages?: ProviderStageRecord[];
  sparkCheckpoint?: SparkCheckpoint;
  projectCandidate?: { version: 1; entry: string; files: { path: string; content: string }[] };
  projectVerification?: { digest: string; checks: { requirementId: string; passed: boolean; evidence: string }[] };
  projectPublication?: { branch: string; url: string };
  projectDraft?: {branch:string;url:string;commit:string;digest:string;paths:string[]};
  projectDiagnostic?: {digest:string;commit:string;status:'passed'|'failed'|'unavailable'|'pending';url?:string;detail:string};
  projectReview?: { digest: string; verdict: 'accept' | 'revise'; feedback: string };
  applicationCandidate?: { html: string; revise?: boolean };
  applicationArtifact?: { html: string; verification?: ApplicationVerification; publication?: { branch: string; url: string } };
  artifact?: { markdown: string; publication?: { branch: string; url: string } };
};

export const assignments: Record<RunStage, string> = {
  Scout: 'Assess the target workflows using public documentation, visual references and repository evidence. Identify the version if documented and distinguish observed controls from inferred behavior. Do not treat public images as permission to copy the interface or artwork. List potential open-source candidates and research still needed. Cite only verified evidence supplied in the input. Use the voice of a curious field researcher. Lead with what you found and what remains unknown.',
  Blueprint: 'Design a bounded implementation and acceptance plan for Spark to build. An existing finished application is not required. If you lack a reusable component but an original implementation is feasible, plan that implementation. Use revise only for blockers that prevent a workable plan. For each core workflow specify inputs, expected outputs, an independent reference where available, and measurable pass criteria. Identify unsupported features explicitly. Resolve constraints and preserve the working architecture. Use the voice of a methodical cartographer. Make dependencies and tradeoffs easy to trace.',
  Spark: 'Propose concrete implementation changes and tests for the new application against the approved plan. A working application is produced later. If prior feedback exists, address its concrete findings. Label any sample code as a proposal. Use the voice of a practical workshop engineer. Favor precise, small changes and concrete checks.',
  Quill: 'Review the proposed implementation independently against acceptance criteria. Judge the plan on whether it can produce the requested workflows; the application and its execution evidence are produced in later stages. Reject claims of parity without comparative evidence, and reject cosmetic substitutes for working tools. Use revise for material gaps and give precise feedback. Accept only a coherent proposal. Acceptance cannot verify a software feature. Use the voice of a skeptical but fair examiner. Name the strongest evidence and the most important gap.',
  Escalation: 'Reconsider the approach after retry exhaustion. Give the operator a concrete alternative or explain the remaining blocker.',
};
