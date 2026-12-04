import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { openOperations } from './operations.ts';
import { openWebsiteStore } from './website-store.ts';
import { openCraftStore } from './craft-engine.ts';
import { roles, taskStatuses } from '../src/contracts.ts';
import type { AgentPreference, GuildRun, Mission, Role, Task } from '../src/contracts.ts';

export const initialMission: Mission = {
  repository: 'https://github.com/ahpa5246-lgtm/Multisim',
  application: 'Open Circuit Workbench',
  objectives: 'Improve the existing desktop circuit workbench through small changes verified with real ngspice and native GUI tests.',
  provider: '',
  model: '',
  retryLimit: 4,
  tokenBudget: 0,
  costBudget: 0,
  restrictions: 'Local work only. Network disabled for generated code. Explicit approval for external or destructive operations.',
  agents: {
    Scout: { model: '', preferences: '' },
    Blueprint: { model: '', preferences: '' },
    Spark: { model: '', preferences: '' },
    Quill: { model: '', preferences: '' },
  },
};

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected an object.');
  return value as Record<string, unknown>;
}

function field(data: Record<string, unknown>, key: string, limit: number, required = false): string {
  const value = data[key];
  if (typeof value !== 'string' || value.length > limit || (required && !value.trim())) {
    throw new Error(`Invalid ${key}.`);
  }
  return value.trim();
}

function bounded(data: Record<string, unknown>, key: string, max: number, integer = true): number {
  const value = data[key];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max ||
      (integer && !Number.isInteger(value))) throw new Error(`Invalid ${key}.`);
  return value;
}

export function validateMission(input: unknown): Mission {
  const data = record(input);
  const repository = field(data, 'repository', 400, true);
  const url = URL.parse(repository);
  if (url?.origin !== 'https://github.com' || url.username || url.password || url.search || url.hash ||
      !/^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname)) {
    throw new Error('Use an HTTPS GitHub repository URL without credentials or query parameters.');
  }
  const preferences = record(data.agents);
  const agents = {} as Record<Role, AgentPreference>;
  for (const role of roles) {
    const agent = record(preferences[role]);
    agents[role] = { model: field(agent, 'model', 150), preferences: field(agent, 'preferences', 2000) };
  }
  const application = field(data, 'application', 120, true);
  return {
    repository, agents, application,
    objectives: field(data, 'objectives', 2000) || `Build an independently implemented free alternative to ${application}. Research the complete documented workflow scope; implement in verified milestones without silently reducing the goal. Report unsupported features explicitly. Choose the appropriate architecture and respect licenses.`,
    provider: field(data, 'provider', 100),
    model: field(data, 'model', 150),
    retryLimit: bounded(data, 'retryLimit', 20),
    tokenBudget: bounded(data, 'tokenBudget', 1_000_000_000),
    costBudget: bounded(data, 'costBudget', 1_000_000, false),
    restrictions: field(data, 'restrictions', 2000),
  };
}

function validateTasks(tasks: readonly Task[]): void {
  const byId = new Map(tasks.map(task => [task.id, task]));
  if (byId.size !== tasks.length) throw new Error('Task IDs must be unique.');
  const visited = new Set<string>();
  const visiting = new Set<string>();
  function visit(id: string): void {
    if (visited.has(id)) return;
    if (visiting.has(id)) throw new Error(`Task dependency cycle at ${id}.`);
    const task = byId.get(id);
    if (!task) throw new Error(`Unknown task dependency ${id}.`);
    if (!taskStatuses.includes(task.status)) throw new Error(`Invalid task status for ${id}.`);
    visiting.add(id);
    task.dependencies.forEach(visit);
    visiting.delete(id);
    visited.add(id);
  }
  tasks.forEach(task => visit(task.id));
}

export function openStore(path: string, tasks: readonly Task[]) {
  validateTasks(tasks);
  const generic = tasks.length === 0;
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS mission (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS guild_run (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        revision INTEGER NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS mission_run_archive (data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS mission_task (id INTEGER PRIMARY KEY CHECK (id = 1), task_id TEXT NOT NULL);
      BEGIN IMMEDIATE;
    `);
    db.prepare('INSERT OR IGNORE INTO mission VALUES (1, ?)').run(JSON.stringify(initialMission));
    if (generic) {
      const existing = JSON.parse(String(db.prepare('SELECT data FROM mission WHERE id = 1').get()?.data)) as Mission;
      if (existing.repository === initialMission.repository && existing.application === initialMission.application &&
          existing.objectives === initialMission.objectives) {
        const blank = { ...existing, repository: '', application: '', objectives: '' };
        db.prepare('UPDATE mission SET data = ? WHERE id = 1').run(JSON.stringify(blank));
      }
      const created = db.prepare('INSERT OR IGNORE INTO mission_task VALUES (1, ?)').run(randomUUID());
      if (created.changes) {
        db.exec('INSERT INTO mission_run_archive SELECT data FROM guild_run; DELETE FROM guild_run;');
      }
    }
    const seed = db.prepare('INSERT OR IGNORE INTO tasks VALUES (?, ?)');
    for (const task of tasks) seed.run(task.id, JSON.stringify(task));
    db.exec('COMMIT');
  } catch (error) {
    db.close();
    throw error;
  }
  const operations = openOperations(db);
  const websites = openWebsiteStore(db);
  const craft = openCraftStore(db);
  return {
    operations, websites, craft,
    getMission(): Mission {
      return JSON.parse(String(db.prepare('SELECT data FROM mission WHERE id = 1').get()?.data)) as Mission;
    },
    saveMission(input: unknown): Mission {
      const mission = validateMission(input);
      db.exec('BEGIN IMMEDIATE');
      try {
        const old = this.getMission();
        if (generic && (old.repository !== mission.repository || old.application !== mission.application ||
            old.objectives !== mission.objectives)) {
          if (this.getRun()?.status === 'working') throw new Error('Wait for the active stage before changing the project brief.');
          db.exec('INSERT INTO mission_run_archive SELECT data FROM guild_run; DELETE FROM guild_run;');
          db.prepare('UPDATE mission_task SET task_id = ? WHERE id = 1').run(randomUUID());
        }
        db.prepare('UPDATE mission SET data = ? WHERE id = 1').run(JSON.stringify(mission));
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return mission;
    },
    listTasks(): Task[] {
      if (generic) {
        const mission = this.getMission();
        if (!mission.repository || !mission.application || !mission.objectives) return [];
        return [{
          id: String(db.prepare('SELECT task_id FROM mission_task WHERE id = 1').get()?.task_id),
          feature: mission.application, expectedBehavior: mission.objectives,
          acceptance: [], requiredTests: [], dependencies: [], files: [], status: 'planned', verification: [],
        }];
      }
      return db.prepare('SELECT data FROM tasks ORDER BY id').all().map(row => JSON.parse(String(row.data)) as Task);
    },
    getRun(): GuildRun | undefined {
      const row = db.prepare('SELECT data FROM guild_run WHERE id = 1').get();
      return row ? JSON.parse(String(row.data)) as GuildRun : undefined;
    },
    saveRun(expected: number | undefined, run: GuildRun): void {
      if (run.revision !== (expected ?? -1) + 1) throw new Error('Invalid run revision.');
      const data = JSON.stringify(run);
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = expected === undefined
          ? db.prepare('INSERT OR IGNORE INTO guild_run VALUES (1, ?, ?)').run(run.revision, data)
          : db.prepare('UPDATE guild_run SET revision = ?, data = ? WHERE id = 1 AND revision = ?')
              .run(run.revision, data, expected);
        if (result.changes !== 1) throw new Error('Run changed. Reload before retrying.');
        operations.capture(this.getMission(), run);
        db.exec('COMMIT');
      } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    close() { db.close(); },
  };
}
