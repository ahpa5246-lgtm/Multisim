import { useEffect, useState } from 'react';
import gear from './assets/pixel-art/brass-gear.png';
import { roles } from './contracts.ts';
import type { GuildRun, Role } from './contracts.ts';

const stageBrief: Record<Role, string> = {
  Scout: 'Review the brief and identify the evidence needed to proceed.',
  Blueprint: 'Draft the design and acceptance checks for your approval.',
  Spark: 'Describe the proposed code changes and how to test them.',
  Quill: 'Review the proposal for gaps and risks.',
};

export function WorkbenchPreview({ run }: { run?: GuildRun }) {
  const [speaking, setSpeaking] = useState(false);
  const stage = run?.stage ?? 'Scout';
  const latest = run?.events.findLast(event => event.kind === 'completed' && event.detail);
  const brief = run?.status === 'reviewed'
    ? run.artifact?.markdown ? 'Review the agreement draft before publishing.' : 'Proposal reviewed. Choose an output under Engineering task.'
    : run?.status === 'approval' ? 'Blueprint is ready. Review and approve the plan to continue.'
      : run?.status === 'paused' ? 'Workflow paused. Check the execution log before continuing.'
        : stage === 'Escalation' ? 'Blueprint is reconsidering the implementation approach.' : stageBrief[stage];
  const speech = typeof window.speechSynthesis !== 'undefined' ? window.speechSynthesis : undefined;
  const narration = [brief, latest?.detail].filter(Boolean).join(' ');
  useEffect(() => {
    return () => speech?.cancel();
  }, [speech, narration]);
  useEffect(() => { setSpeaking(false); }, [narration]);

  function download(content: string, filename: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function listen() {
    if (!speech) return;
    speech.cancel();
    if (speaking) { setSpeaking(false); return; }
    const utterance = new SpeechSynthesisUtterance(narration);
    utterance.onend = utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    speech.speak(utterance);
  }

  return <div className="workbench-preview">
    <div className="showcase-marquee">
      <img src={gear} alt="" width="54" height="54" />
      <div><h3>Mission workbench</h3><p>Review mission outputs.</p></div>
    </div>
    <ol className="stage-track" aria-label="Workflow stages">{roles.map(role => {
      const completed = run?.events.some(event => event.stage === role && event.kind === 'completed');
      return <li key={role} aria-current={role === stage && run?.status !== 'reviewed' ? 'step' : undefined}>
        <strong>{role}</strong><small>{role === stage && run?.status !== 'reviewed' ? run?.status ?? 'ready' : completed ? 'completed' : 'pending'}</small>
      </li>;
    })}</ol>
    <p role="status">{brief}</p>
    <div className="preview-controls">
      {speech && <button type="button" onClick={listen}>{speaking ? 'Stop audio' : 'Read update aloud'}</button>}
    </div>
    <div className="showcase-build">
      <img src={gear} alt="" width="72" height="72" />
      <h3>{run?.artifact?.markdown ? 'Commitment draft' : 'No agreement drafted yet'}</h3>
      {run?.artifact?.markdown && <>
        <pre className="preview-update">{run.artifact.markdown}</pre>
        <button type="button" onClick={() => download(run.artifact!.markdown, 'multizam.md', 'text/markdown')}>Download Markdown</button>
        {run.artifact.publication && <p><a href={run.artifact.publication.url}>View published agreement on GitHub</a></p>}
      </>}
    </div>
    {run?.applicationArtifact && <div className="showcase-build">
      <h3>Generated browser application</h3>
      {run.applicationArtifact.verification ? <>
        <p>Acceptance suite: {run.applicationArtifact.verification.suite}</p>
        <ul>{run.applicationArtifact.verification.checks.map((check, index) =>
          <li key={index}>{check.passed ? 'Passed' : 'Failed'} · {check.name}</li>)}</ul>
      </> : <p>Review the generated source before opening it. No acceptance results are available.</p>}
      {run.applicationArtifact.publication && <a href={run.applicationArtifact.publication.url}>View application source on GitHub</a>}
      <button type="button" onClick={() => download(run.applicationArtifact!.html, 'index.html', 'text/html')}>Download application</button>
    </div>}
    <section className="showcase-build" aria-label="Aegis final review">
      <h3>Aegis · Final reviewer</h3>
      {!run?.finalReviews?.length && <p>Awaiting independent acceptance evidence.</p>}
      {run?.finalReviews?.map((review, index) => <details key={index}>
        <summary>Attempt {index + 1} · {review.score.toFixed(1)}% of checks passed{review.restarted && ' · Restarted'}</summary>
        <p>Suite: {review.evidence.suite}{review.scoutQuery && ` · Scout research: ${review.scoutQuery}`}</p>
        <ul>{review.evidence.checks.map((check, checkIndex) =>
          <li key={checkIndex}>{check.passed ? 'Passed' : 'Failed'} · {check.name}</li>)}</ul>
        <p className="preview-update">{review.summary}</p>
        <ul>{roles.map(role => <li key={role}><strong>{role}:</strong> {review.corrections[role]}</li>)}</ul>
      </details>)}
    </section>
    {latest?.detail && <details><summary>Latest agent update · {latest.stage}</summary><p className="preview-update">{latest.detail}</p></details>}
  </div>;
}
