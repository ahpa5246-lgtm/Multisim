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
  mission: Mission;
  tasks: Task[];
  inventory: Inventory;
  instructions: string;
};
