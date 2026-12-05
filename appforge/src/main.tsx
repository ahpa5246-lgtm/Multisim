import scoutArt from './assets/pixel-art/scout.png';
import blueprintArt from './assets/pixel-art/blueprint.png';
import sparkArt from './assets/pixel-art/spark.png';
import quillArt from './assets/pixel-art/quill.png';
import observatoryArt from './assets/atlas/observatory.svg?raw';
import surveyArt from './assets/atlas/survey.svg?raw';
import drawingsArt from './assets/atlas/drawings.svg?raw';
import archiveArt from './assets/atlas/archive.svg?raw';
import dispatchArt from './assets/atlas/dispatch.svg?raw';
import pressArt from './assets/atlas/press.svg?raw';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { Marquee } from './components/ui/marquee.tsx';
import { InteractiveHoverButton } from './components/ui/interactive-hover-button.tsx';
import type { FormEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { assignments, roles } from './contracts.ts';
import type { AgentState, GuildRun, GuildSnapshot, Mission, Role } from './contracts.ts';
import { WorkbenchPreview } from './WorkbenchPreview.tsx';
import { OperationalReports, MemoryVault, CourierAlerts } from './OperationsPanels.tsx';
import AnimatedPlate from './AnimatedPlate.tsx';
import type { OperationsSnapshot } from '../server/operations.ts';
import './style.css';
import './atlas.css';

const WebsiteStudio = lazy(() => import('./WebsiteStudio.tsx'));

const sections = ['Command Center', 'Mission Setup', 'Blueprints & Reports', 'Memory Vault', 'Courier & Alerts', 'Website Studio'] as const;
type Section = typeof sections[number];
const icons = ['◇', '⚙', '▤', '▣', '✉', '◈'];
const titles: Record<Role, string> = { Scout: 'Researcher', Blueprint: 'Architect', Spark: 'Developer', Quill: 'Auditor' };
const portraits: Record<Role, string> = {
  Scout: scoutArt, Blueprint: blueprintArt, Spark: sparkArt, Quill: quillArt,
};
const sectionArt: Record<Section, string> = {
  'Command Center': observatoryArt,
  'Mission Setup': surveyArt,
  'Blueprints & Reports': drawingsArt,
  'Memory Vault': archiveArt,
  'Courier & Alerts': dispatchArt,
  'Website Studio': pressArt,
};

function Portrait({ role }: { role: Role }) {
  return <img className="portrait" src={portraits[role]} width={64} height={80} alt="" />;
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel"><h2>{title}</h2>{children}</section>;
}

const epithets: Record<Role, string> = {
  Scout: 'The Trailfinder',
  Blueprint: 'The Cartographer',
  Spark: 'The Forgekeeper',
  Quill: 'The Examiner',
};

function AgentCard({ role, status, preference, save }: {
  role: Role;
  status: string;
  preference: string;
  save: (role: Role, instruction: string) => Promise<void>;
}) {
  const [origin, setOrigin] = useState<DOMRect>();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const hover = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dismiss = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hoverPreview = useRef(false);
  const openedAt = useRef(0);
  const reduceMotion = useReducedMotion();
  useEffect(() => () => {
    clearTimeout(hover.current);
    clearTimeout(dismiss.current);
  }, []);

  function cancelDismissal() {
    clearTimeout(dismiss.current);
    dismiss.current = undefined;
  }

  function scheduleDismissal() {
    if (!hoverPreview.current || dismiss.current) return;
    // An expanding card can briefly leave the pointer behind on its way to center.
    const delay = Math.max(140, 550 - (performance.now() - openedAt.current));
    dismiss.current = setTimeout(() => dialog.current?.close(), delay);
  }

  function open(fromHover = false) {
    clearTimeout(hover.current);
    hover.current = undefined;
    if (!dialog.current || dialog.current.open || !trigger.current) return;
    hoverPreview.current = fromHover;
    openedAt.current = performance.now();
    setOrigin(trigger.current.getBoundingClientRect());
    dialog.current.showModal();
  }

  function scheduleHover(pointerType: string) {
    if (pointerType !== 'mouse' || hover.current || dialog.current?.open) return;
    hover.current = setTimeout(() => open(true), 280);
  }
  const [draft, setDraft] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const id = `agent-${role.toLowerCase()}`;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await save(role, draft ?? preference);
      setDraft(undefined);
      setMessage('Instructions saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save instructions.');
    } finally {
      setSaving(false);
    }
  }
  return <article className={`agent trading-card ${role.toLowerCase()}`}>
    <button ref={trigger} type="button" className="card-face" aria-haspopup="dialog" aria-controls={id}
      onClick={() => open()} onPointerMove={event => scheduleHover(event.pointerType)}
      onPointerLeave={() => { clearTimeout(hover.current); hover.current = undefined; }}>
      <Portrait role={role} />
      <strong>{role}</strong>
      <span>{epithets[role]}</span>
      <small>{titles[role]} · {status}</small>
    </button>
    <dialog ref={dialog} id={id} className={`agent-dialog ${role.toLowerCase()}`} aria-label={`${role} agent card`}
      onClose={() => {
        cancelDismissal();
        hoverPreview.current = false;
        setOrigin(undefined);
        trigger.current?.focus();
      }}
      onPointerMove={event => {
        if (event.pointerType !== 'mouse') return;
        if (event.target === event.currentTarget) scheduleDismissal();
        else cancelDismissal();
      }}
      onPointerLeave={scheduleDismissal}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {origin && <motion.div className="agent-dossier" onPointerEnter={cancelDismissal} onPointerLeave={scheduleDismissal}
        initial={reduceMotion ? false : {
          x: origin.x + origin.width / 2 - window.innerWidth / 2,
          y: origin.y + origin.height / 2 - window.innerHeight / 2,
          scale: Math.min(.8, origin.width / Math.min(window.innerWidth - 24, 1120)),
          opacity: .65,
        }}
        animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 150, damping: 20 }}>
        <header className="dossier-header">
          <button type="button" className="dossier-close" onClick={() => dialog.current?.close()} autoFocus aria-label="Close agent card">×</button>
          <Portrait role={role} />
          <div><p className="card-label">{titles[role]} · {status}</p><h2>{role}</h2><p>{epithets[role]}</p></div>
          {!reduceMotion && <div className="dossier-sparks" aria-hidden="true">
            {Array.from({ length: 12 }, (_, index) => <i key={index} style={{ left: `${8 + index * 7}%`, animationDelay: `${index * 39}ms` }} />)}
          </div>}
        </header>
        <div className="dossier-content">
          <p className="card-label">System prompt · role instructions</p>
          <p className="role-prompt">{assignments[role]}</p>
          <form onSubmit={submit}>
            <label>Custom instructions<textarea maxLength={2000} value={draft ?? preference}
              onChange={event => { setDraft(event.target.value); setMessage(''); }} placeholder={`Leave a note for ${role}…`} /></label>
            <InteractiveHoverButton type="submit" className="guild-action" disabled={saving || (draft ?? preference) === preference}>
              {saving ? 'Saving…' : 'Save instructions'}
            </InteractiveHoverButton>
            <p role="status">{message}</p>
          </form>
        </div>
      </motion.div>}
    </dialog>
  </article>;
}

function Command({ data, act, save }: { data: GuildSnapshot; act: (action: string, taskId: string) => Promise<void>; save: (mission: Mission) => Promise<Mission> }) {
  const [tickerPaused, setTickerPaused] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const run = data.run;
  const runTask = data.tasks.find(task => task.id === run?.taskId);
  const readyTask = data.tasks.find(task => task.status === 'planned' || task.status === 'ready');
  const task = runTask ?? readyTask;
  const working: Record<Role, AgentState> = { Scout: 'Researching', Blueprint: 'Working', Spark: 'Working', Quill: 'Reviewing' };
  const runningRole = run?.stage === 'Escalation' ? 'Blueprint' : run?.stage;
  const usage = run?.events.flatMap(event => event.usage ? [event.usage] : []) ?? [];
  const escalationEnded = run?.stage === 'Escalation' && run.status === 'paused' && run.events.at(-1)?.kind === 'completed';
  async function submit(action: string, taskId: string) {
    setPending(true);
    setError('');
    try { await act(action, taskId); }
    catch (error) { setError(error instanceof Error ? error.message : 'The workflow request failed.'); }
    finally { setPending(false); }
  }
  return <>
    <div className="guild-ticker" data-paused={tickerPaused}>
    <Marquee className="guild-marquee" pauseOnHover repeat={2} aria-label="Guild roles">
      {roles.map(role => <span key={role}>{role} · {titles[role]}</span>)}
    </Marquee>
    <button type="button" onClick={() => setTickerPaused(value => !value)}>{tickerPaused ? 'Resume ticker' : 'Pause ticker'}</button>
    </div>
    <div className="brief">
      <div><p className="eyebrow">Active project</p><h2>{data.mission.application || "Set up a mission"}</h2><p>{data.mission.objectives}</p></div>
      {data.mission.repository && <div className="brief-details"><span>Target repository</span><a href={data.mission.repository}>{data.mission.repository}</a></div>}
    </div>
    {!data.persistentStorageConfigured && <p className="subtle" role="status">Durable storage is not confirmed for this deployment. If this service uses Render's temporary filesystem, saved missions, evidence and memory may be lost after a restart or redeploy. Attach a persistent disk and configure APPFORGE_DATA_DIR plus APPFORGE_PERSISTENT_STORAGE=true to mark durable storage as enabled.</p>}
    <h2 className="section-heading">Guild roster</h2>
    <div className="agents">{roles.map(role => <AgentCard key={role} role={role}
      status={runningRole === role ? run?.status === 'working' ? working[role]
        : run?.status === 'reviewed' ? 'Success' : 'Waiting' : 'Idle'}
      preference={data.mission.agents[role].preferences}
      save={async (agent, preferences) => {
        await save({ ...data.mission, agents: { ...data.mission.agents, [agent]: { ...data.mission.agents[agent], preferences } } });
      }} />)}</div>
    <Panel title="Workbench">
      <WorkbenchPreview run={run} />
    </Panel>
    <div className="dashboard-grid">
      <Panel title="Engineering task">
        <p className="subtle">{run ? `${run.stage} · ${run.status}` : 'No task running'}</p>
        {!task && <p>Add a repository, application name, and brief in Mission Setup.</p>}
        {task && <><h3>{task.feature}</h3><p>{task.expectedBehavior}</p>
          {!run?.projectCandidate && !run?.applicationArtifact && run?.stage !== 'Escalation' && run?.status !== 'working' &&
            <button type="button" disabled={pending || data.automaticBuild || !data.providerConfigured}
              onClick={() => void submit('build', task.id)}>Build application automatically</button>}
          {!run?.projectCandidate && data.applicationPublishingConfigured && !run?.applicationArtifact?.publication &&
            run?.stage !== 'Escalation' && run?.status !== 'working' &&
            <button type="button" disabled={pending || data.automaticBuild ||
              (!run?.applicationArtifact && !data.providerConfigured)}
              onClick={() => void submit('build-publish', task.id)}>Build, verify, and publish to GitHub</button>}
          {!run?.applicationArtifact && !run?.applicationCandidate && run?.stage !== 'Escalation' && !run?.projectPublication && <>
            <button type="button" disabled={pending || data.automaticBuild || !data.providerConfigured} onClick={() => void submit('build-project', task.id)}>Build multi-file project</button>
            <button type="button" disabled={pending || data.automaticBuild || !data.providerConfigured || !data.projectPublishingConfigured} onClick={() => void submit('build-project-publish', task.id)}>Verify and publish multi-file project</button>
            {!data.projectPublishingConfigured && <p className="subtle">Independent project verifier is not configured. Verified release is disabled; development drafts can still be saved to GitHub.</p>}
          </>}
          {!data.githubConfigured && <p role="alert">Set APPFORGE_GITHUB_TOKEN on the server (repository Contents: write) to save development drafts.</p>}
          {run?.projectDraft && <p><a href={run.projectDraft.url}>Open unverified development draft: {run.projectDraft.branch}</a></p>}
          {Boolean(run?.agentStages?.length) && <details open><summary>Specialist agent stages ({run?.agentStages?.length})</summary>{run?.agentStages?.map((stage,index)=><details key={index}><summary>{stage.role} / {stage.level} — {stage.verdict}</summary><pre>{stage.output}</pre></details>)}</details>}
          {run?.sparkCheckpoint?.integrationBlocked && <p>Integration repair budget reached. Resume multi-file project to start a new targeted repair cycle.</p>}
          {run?.sparkCheckpoint && <p role="status">Spark: {run.sparkCheckpoint.phase} · {run.sparkCheckpoint.files.length}/{run.sparkCheckpoint.plan?.files.length ?? '?'} files · integration round {run.sparkCheckpoint.integrationRound}</p>}
          {run?.projectCandidate && <details open><summary>Project files ({run.projectCandidate.files.length})</summary>
            <p>Entry: <code>{run.projectCandidate.entry}</code></p>
            <button type="button" onClick={() => { const url = URL.createObjectURL(new Blob([JSON.stringify(run.projectCandidate, null, 2)], {type:'application/json'})); const a = document.createElement('a'); a.href=url; a.download='appforge-project.json'; a.click(); window.setTimeout(()=>URL.revokeObjectURL(url),1000); }}>Export project manifest</button>
            {run.projectCandidate.files.map(file => <details key={file.path}><summary>{file.path}</summary><pre>{file.content}</pre></details>)}
            <p>{run.projectReview?.verdict === 'accept' ? 'Source review accepted; not proof of execution.' : 'Source review pending or rejected.'}</p>
            {run.projectDiagnostic && <p>GitHub execution diagnostic: {run.projectDiagnostic.status} — {run.projectDiagnostic.url && <a href={run.projectDiagnostic.url}>Execution evidence</a>}</p>}
            {run.projectReview && <><p className="subtle">AI source-review opinion only. Claims about execution or passing tests are not evidence.</p><p>{run.projectReview.feedback}</p></>}
            {run.projectVerification?.checks.map(check => <p key={check.requirementId}>{check.requirementId}: {check.passed ? 'Passed' : 'Failed'} — {check.evidence}</p>)}
            {run.projectPublication && <a href={run.projectPublication.url}>Published verified project</a>}
          </details>}
          {data.healingLabConfigured && <section><h3>Self-Healing Lab</h3><p>Run a separate fault-injection fixture with fixed acceptance checks. Does not modify the active project.</p><button disabled={pending||data.automaticBuild} onClick={()=>void submit('healing-lab' as Parameters<typeof submit>[0],task.id)}>Run Self-Healing Lab</button>{data.healingLab&&<><p>{data.healingLab.status}: {data.healingLab.detail}</p><p>Tokens: {data.healingLab.usageKnown?data.healingLab.input+' / '+data.healingLab.output:'Unknown'}</p>{data.healingLab.attempts.map(a=><p key={a.commit}>{a.commit.slice(0,7)} — {a.status} {a.url&&<a href={a.url}>Evidence</a>}</p>)}</>}</section>}
          {data.automaticBuild && <p role="status">Automatic build in progress. Follow the execution log for progress.</p>}
          {data.automaticBuildError && <p role="alert">{data.automaticBuildError}</p>}
          {!run && <p>Starting sends your mission brief to {data.mission.provider || 'the selected provider'}.</p>}
          {(!run || ['ready', 'paused', 'approval'].includes(run.status)) && !escalationEnded &&
            <button disabled={pending || data.automaticBuild || (!data.providerConfigured && run?.status !== 'approval')} onClick={() => void submit(run?.sparkCheckpoint || run?.projectCandidate || run?.agentStages?.length ? 'build-project' : run?.status === 'approval' ? 'approve' : 'advance', task.id)}>
              {pending ? 'Working…' : run?.status === 'approval' ? 'Approve plan' : !run || (run.stage === 'Scout' && !run.events.length) ? 'Start Scout' : run?.sparkCheckpoint || run?.projectCandidate || run?.agentStages?.length ? 'Resume multi-file project' : 'Run next stage'}
            </button>}
          {run && run.status !== 'working' && <button type="button" disabled={pending || data.automaticBuild} onClick={() => {
            if (window.confirm('Restart at Scout and clear this run’s results and logs? Mission settings are kept.')) {
              void submit('restart', task.id);
            }
          }}>Restart from scratch</button>}
          {run?.artifact?.markdown && !run.artifact.publication && <>
            <button type="button" disabled={pending || data.automaticBuild || !data.githubConfigured} onClick={() => {
              if (window.confirm(`Publish this draft to a new branch in ${data.mission.repository}?`)) void submit('publish', task.id);
            }}>Publish agreement to GitHub</button>
            {!data.githubConfigured && <p>Set APPFORGE_GITHUB_TOKEN on the server to enable publishing.</p>}
          </>}
          {!data.providerConfigured && <p className="subtle">Configure the selected model provider on the API server.</p>}
          {escalationEnded && <p>Blueprint escalation requires operator intervention.</p>}
          {run?.status === 'reviewed' && !run.projectCandidate && !run.applicationArtifact &&
            <button type="button" disabled={pending || data.automaticBuild || !data.providerConfigured}
              onClick={() => void submit('generate-application', task.id)}>Generate browser application</button>}
          {run?.status === 'reviewed' && !run.projectCandidate && !run.artifact?.markdown &&
            <button type="button" disabled={pending || data.automaticBuild || !data.providerConfigured}
              onClick={() => void submit('generate', task.id)}>{pending ? 'Generating…' : 'Generate agreement'}</button>}
        </>}
        {error && <p role="alert">{error}</p>}
      </Panel>
      <Panel title="Execution log">
        <p>Configured provider: <strong>{data.mission.provider || 'Not set'}</strong> · Default model: <strong>{data.mission.model || 'Not set'}</strong></p>
        <p className="subtle">{roles.map(role=>role+': '+(data.mission.agents[role].model||data.mission.model||'Not set')).join(' · ')}</p>
        {data.automaticBuildError && <p role="alert">{data.automaticBuildError}</p>}
        <p className="subtle">Previous events are retained for history. A new attempt adds a started event with its requested model.</p>
        <dl><dt>Reported input / output tokens</dt><dd>{usage.length
          ? `${usage.reduce((sum, item) => sum + item.input, 0)} / ${usage.reduce((sum, item) => sum + item.output, 0)}`
          : 'Unavailable'}</dd><dt>API cost</dt><dd>Unavailable</dd><dt>Retries</dt><dd>{run?.retries ?? 'No run'}</dd><dt>Project verifier</dt><dd>{data.projectPublishingConfigured ? 'Configured' : 'Not configured'}</dd><dt>Application verifier</dt><dd>{data.applicationPublishingConfigured ? 'Configured' : 'Not configured'}</dd></dl>
        {run?.events.length ? <ol>{run.events.map((event, index) => <li key={index}>
          <details open={event.kind === 'completed' || event.kind === 'failed' || index === run.events.length-1}>
            <summary>{event.stage} · {event.kind}</summary>
            {event.detail && <pre>{event.detail}</pre>}
          </details>
        </li>)}</ol> : <p className="log">No execution events recorded.</p>}
      </Panel>
    </div>
  </>;
}

function Setup({ mission, instructions, save, providerConfigured }: { mission: Mission; instructions: string; save: (m: Mission) => Promise<Mission>; providerConfigured?: boolean }) {
  const [draft, setDraft] = useState(mission);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const strings = [
    ['repository', 'Target repository'], ['application', 'Target application'], ['provider', 'API provider'], ['model', 'Default model'],
  ] as const;
  const numbers = [['retryLimit', 'Retry limit', 20], ['tokenBudget', 'Token budget', 1_000_000_000], ['costBudget', 'Cost budget (USD)', 1_000_000]] as const;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try { setDraft(await save(draft)); setMessage('Mission settings saved.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save settings.'); }
    finally { setSaving(false); }
  }
  return <form onSubmit={submit} className="stack">
    <Panel title="Project and provider">
      <div className="fields">{strings.map(([key, label]) => <label key={key}>{label}
        <input type={key === 'repository' ? 'url' : 'text'} required={key === 'repository' || key === 'application'} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} />
      </label>)}</div>
      <label>Objectives (optional)<textarea value={draft.objectives} onChange={e => setDraft({ ...draft, objectives: e.target.value })} /></label>
      <p className="subtle">For targeted repository discovery, add one <code>component: search terms</code> line per capability in Objectives.</p>
      <p className="subtle">Use OpenAI, Gemini, or Local. Configure the matching provider on the AppForge server.</p>
      <p role="status" className="subtle">{providerConfigured ? 'Selected AI provider is configured.' : 'No selected AI provider is configured on this server. Saving a mission will not enable AI generation until a provider is connected.'}</p>
    </Panel>
    <Panel title="Execution settings">
      <div className="fields">{numbers.map(([key, label, max]) => <label key={key}>{label}
        <input type="number" min={0} max={max} step={key === 'costBudget' ? '0.01' : 1} required value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.valueAsNumber })} />
      </label>)}</div>
      <p className="subtle">A zero token or cost budget leaves that limit unset. The token limit is checked between calls. Set a zero cost limit to enable calls until pricing is integrated.</p>
      <label>Execution restrictions<textarea value={draft.restrictions} onChange={e => setDraft({ ...draft, restrictions: e.target.value })} /></label>
    </Panel>
    <Panel title="Agent preferences">
      <button type="button" onClick={()=>setDraft({...draft,agents:Object.fromEntries(roles.map(role=>[role,{...draft.agents[role],model:''}])) as Mission['agents']})}>Use default model for all agents</button>
      <p className="subtle">Blank model fields inherit the default. Save mission to apply changes to the next attempt.</p>
      <div className="fields">{roles.map(role => <fieldset key={role}><legend>{role}</legend>
        <label>Model<input value={draft.agents[role].model} onChange={e => setDraft({ ...draft, agents: { ...draft.agents, [role]: { ...draft.agents[role], model: e.target.value } } })} /></label>
        <label>Preferences<textarea value={draft.agents[role].preferences} onChange={e => setDraft({ ...draft, agents: { ...draft.agents, [role]: { ...draft.agents[role], preferences: e.target.value } } })} /></label>
      </fieldset>)}</div>
    </Panel>
    <Panel title="Read-only system instructions"><pre>{instructions}</pre></Panel>
    <div className="actions"><button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save mission'}</button><span role="status">{message}</span></div>
  </form>;
}

function Reports({ data }: { data: GuildSnapshot }) {
  return <div className="stack">
    <Panel title="Task roadmap">{data.tasks.map(task => <details key={task.id}>
      <summary>{task.feature} <span className="status">{task.status}</span></summary>
      <p>{task.expectedBehavior}</p>
      <h3>Acceptance criteria</h3><ul>{task.acceptance.map(item => <li key={item}>{item}</li>)}</ul>
      <h3>Tests</h3><ul>{task.requiredTests.map(item => <li key={item}>{item}</li>)}</ul>
      <p>Depends on {task.dependencies.join(', ') || 'no other tasks'}.</p>
      <p>{task.verification.length ? task.verification.join(' · ') : 'Verification pending.'}</p>
      <ul className="paths">{task.files.map(file => <li key={file}><code>{file}</code></li>)}</ul>
    </details>)}</Panel>
    {data.run?.toolInventory && <Panel title="Scout tool and component inventory">
      <p>{data.run.toolInventory.summary}</p>
      {!data.run.toolInventory.tools.length && <p>No tools were identified in the available evidence.</p>}
      <ul>{data.run.toolInventory.tools.map((tool, index) => <li key={index}>
        <strong>{tool.name}</strong><p>{tool.workflow}</p>
        {tool.repository ? <p>
          <a href={tool.repository.url}>{tool.repository.name}</a> · Reported license: {tool.repository.reportedLicense}
          {tool.repository.revision && <> · Revision <code>{tool.repository.revision.slice(0, 12)}</code></>}
        </p> : <p>No matching repository candidate.</p>}
        {tool.source && <p><a href={tool.source.url}>{tool.source.path}</a> · {tool.source.excerpt
          ? 'Source excerpt retrieved' : 'Source excerpt unavailable'}</p>}
      </li>)}</ul>
    </Panel>}
    {data.run?.targetReferences && <Panel title="Published target references">
      <p>Search queries: {data.run.targetReferences.queries.join(' · ')}</p>
      {data.run.targetReferences.issues.map(issue => <p key={issue}>{issue}</p>)}
      <h3>Documentation and specifications</h3>
      {!data.run.targetReferences.sources.length && <p>No web references were retrieved.</p>}
      <ul>{data.run.targetReferences.sources.map(source => <li key={source.url}>
        <a href={source.url}>{source.title}</a><p>{source.excerpt}</p>
      </li>)}</ul>
      <h3>Published images</h3>
      {!data.run.targetReferences.images.length && <p>No image references were retrieved.</p>}
      <ul>{data.run.targetReferences.images.map(source => <li key={source.url}>
        <a href={source.url}>{source.title}</a> · {source.license ?? 'License unconfirmed'}
        {source.url === data.run?.targetReferences?.visualSource && ' · Sent to Scout as visual input'}
      </li>)}</ul>
      <p>Check the source and release before relying on it. Publication alone does not grant permission to reuse images.</p>
    </Panel>}
    {data.run?.research && <Panel title="Open-source repository research">
      <p>GitHub query: <code>{data.run.research.query}</code></p>
      {data.run.research.issue && <p>{data.run.research.issue}</p>}
      {!data.run.research.issue && !data.run.research.candidates.length && <p>No candidates with recognized license metadata were found.</p>}
      <ul>{data.run.research.candidates.map(candidate => <li key={candidate.name}>
        <a href={candidate.url}>{candidate.name}</a> · Reported license: {candidate.reportedLicense} · {candidate.stars} stars
        <p>{candidate.description}</p>
        {candidate.revision && <a href={`${candidate.url}/tree/${candidate.revision}`}>Browse source at {candidate.revision.slice(0, 12)}</a>}
        {candidate.rootEntries?.length ? <details><summary>Retrieved repository file list</summary><p>{candidate.rootEntries.join(' · ')}</p></details> : null}
        {candidate.documentation && <details><summary>README excerpt</summary><pre>{candidate.documentation}</pre></details>}
      </li>)}</ul>
      <p>Confirm the license and relevant functionality at a pinned revision before reuse.</p>
    </Panel>}
    <Panel title="Agreement status"><p>{data.run?.artifact?.publication ? 'Agreement published to GitHub.' : data.run?.artifact?.markdown ? 'Agreement draft ready for review.' : 'No agreement has been generated.'}</p></Panel>
  </div>;
}

const sectionEase = [0.22, 0.61, 0.36, 1] as const;

function SectionView({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  return <motion.div className="section-view" data-exiting={!present}
    inert={!present} aria-hidden={!present || undefined}
    initial={{ opacity: 0, scale: .975 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: .985 }}
    transition={{ duration: .35, ease: sectionEase }}>
    {children}
  </motion.div>;
}

function App() {
  const reduceMotion = useReducedMotion();
  const [section, setSection] = useState<Section>('Command Center');
  const [data, setData] = useState<GuildSnapshot>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [advancing, setAdvancing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    fetch('/api/guild', { signal: controller.signal, cache:'no-store' })
      .then(response => {
        if (!response.ok) throw new Error('The local AppForge API is unavailable.');
        return response.json() as Promise<GuildSnapshot>;
      })
      .then(snapshot => setData(current => {
        if (current?.run?.taskId === snapshot.run?.taskId && (current?.run?.revision ?? -1) > (snapshot.run?.revision ?? -1)) return current;
        return snapshot;
      }))
      .catch(() => { if (!controller.signal.aborted) setError('The local AppForge API is unavailable. Start it with npm run api and retry.'); });
    return () => controller.abort();
  }, [attempt]);

  async function save(mission: Mission) {
    const response = await fetch('/api/mission', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(mission),
    });
    if (!response.ok) {
      const body: { error?: string } = await response.json().catch(() => ({}));
      throw new Error(body.error ?? 'Local API could not save the mission.');
    }
    const saved = await response.json() as Mission;
    setData(current => current && { ...current, mission: saved });
    setAttempt(value => value + 1);
    return saved;
  }

  useEffect(() => {
    if (!advancing && !data?.automaticBuild && data?.run?.status !== 'working' && section !== 'Courier & Alerts') return;
    const timer = window.setTimeout(() => setAttempt(value => value + 1), 2000);
    return () => window.clearTimeout(timer);
  }, [advancing, data, attempt, section]);

  async function act(action: string, taskId: string) {
    setAdvancing(true);
    try {
      const response = await fetch(`/api/run/${action}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId, revision: data?.run?.revision }),
      });
      if (!response.ok) {
        const body: { error?: string } = await response.json().catch(() => ({}));
        setAttempt(value => value + 1);
        throw new Error(body.error ?? 'The workflow request failed.');
      }
      if (response.status === 202) {
        setData(current => current && { ...current, automaticBuild: true, automaticBuildError: undefined });
        setAttempt(value => value + 1);
        return;
      }
      const run = await response.json() as GuildRun;
      setData(current => current && { ...current, run });
      setAttempt(value => value + 1);
    } finally { setAdvancing(false); }
  }

  async function operation(action:string,input:Record<string,unknown>){
    const response=await fetch('/api/operations/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
    if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(body.error??'Operation failed.');}
    const operations=await response.json() as OperationsSnapshot;
    setData(current=>current&&({...current,operations}));
    setAttempt(v=>v+1);
  }
  async function recoverDraft(){
    const branch=window.prompt('Paste the existing AppForge draft branch name (appforge/drafts/...)');
    if(!branch)return;
    setAdvancing(true);setError('');
    try{
      const response=await fetch('/api/project/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({branch:branch.trim()})});
      if(!response.ok){const body=await response.json();throw Error(body.error??'Recovery failed');}
      const run=await response.json() as GuildRun;
      setData(current=>current&&({...current,run}));setAttempt(v=>v+1);
    }catch(e){setError(String(e));}finally{setAdvancing(false);}
  }
  const illustration = sectionArt[section];
  const sectionContent = <div className={`guild-section guild-section-${sections.indexOf(section)}`}>
    {section==='Command Center'&&data?.githubConfigured&&data.mission.repository&&!data.run&&<div className="actions"><button type="button" disabled={advancing||data.automaticBuild} onClick={()=>void recoverDraft()}>Recover existing GitHub project</button></div>}
    <header className="atlas-heading">
      <div><span className="atlas-phase">Phase 2 · Orchestration</span><h1>{section}</h1></div>
      <AnimatedPlate artwork={illustration} />
    </header>
    {data && section === 'Command Center' && <Command data={data} act={act} save={save} />}
    {data && section === 'Mission Setup' && <Setup mission={data.mission} instructions={data.instructions} save={save} providerConfigured={data.providerConfigured} />}
    {data && section === 'Blueprints & Reports' && <><OperationalReports data={data} approve={async()=>{if(!data.run)throw Error('No plan.');await act('approve',data.run.taskId);}}/><Reports data={data} /></>}
    {data && section === 'Memory Vault' && <MemoryVault data={data} act={operation} />}
    {data && section === 'Courier & Alerts' && <CourierAlerts data={data} act={operation} refresh={()=>setAttempt(v=>v+1)} />}
    {data && section === 'Website Studio' && <Suspense fallback={<p role="status">Loading Website Studio…</p>}><WebsiteStudio mission={data.mission} onCommand={()=>setSection('Command Center')}/></Suspense>}
  </div>;

  return <div className="shell">
    <a className="skip" href="#content">Skip to content</a>
    <aside className="sidebar">
      <div className="brand"><span className="crest" aria-hidden="true">◆</span><span>AppForge<strong>Guild</strong></span></div>
      <nav aria-label="Main navigation">{sections.map((name, index) =>
        <button key={name} aria-current={section === name ? 'page' : undefined} onClick={() => setSection(name)}>
          {section === name && (reduceMotion
            ? <span className="nav-indicator" aria-hidden="true" />
            : <motion.span className="nav-indicator" layoutId="guild-nav-indicator" aria-hidden="true"
                transition={{ duration: .25, ease: sectionEase }} />)}
          <span className="nav-icon" aria-hidden="true">{icons[index]}</span><span className="nav-label">{name}{name==='Courier & Alerts'&&Boolean(data?.operations?.alerts.some(a=>!a.read))&&<strong aria-label="Unread alerts"> ({data?.operations?.alerts.filter(a=>!a.read).length})</strong>}</span>
        </button>)}</nav>
      <div className="local"><span className={data ? 'online' : ''} />{data ? 'Connected' : 'Connecting'}</div>
    </aside>
    <main id="content">
      <div className="section-stage">
        {reduceMotion ? sectionContent : <AnimatePresence initial={false}>
          <SectionView key={section}>{sectionContent}</SectionView>
        </AnimatePresence>}
      </div>
      {error && <Panel title="Connection unavailable"><p role="alert">{error}</p><button onClick={() => setAttempt(attempt + 1)}>Retry connection</button></Panel>}
      {!data && !error && <p role="status">Loading guild…</p>}
    </main>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
