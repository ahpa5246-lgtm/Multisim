import { useEffect, useState } from 'react';
import workspaceImage from '../../docs/evidence/workspace-after.png';
import { roles } from './contracts.ts';
import type { GuildRun, Role } from './contracts.ts';

const stageBrief: Record<Role, string> = {
  Scout: 'Identify the existing solver and tests this feature can reuse.',
  Blueprint: 'Draft the design and acceptance checks for your approval.',
  Spark: 'Describe the proposed code changes and how to test them.',
  Quill: 'Review the proposal for gaps and risks.',
};

function RcPreview() {
  const [position, setPosition] = useState(50);
  const cutoff = 1 / (2 * Math.PI * 1000 * 1e-6);
  const ratio = 10 ** ((position - 50) / 25);
  const gain = 1 / Math.hypot(1, ratio);
  return <div className="preview-circuit">
    <p><strong>RC measurement preview</strong> · Interactive illustration</p>
    <svg viewBox="0 0 390 140" role="img" aria-label="Low-pass filter with a one kilohm series resistor and a one microfarad capacitor to ground">
      <g fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M35 50H95l8-9 10 18 10-18 10 18 10-18 10 18 8-9H350 M265 50v38m-16 0h32m-32 9h32m-16 0v22m-14 0h28m-22 6h16m-12 6h8"/>
        <circle cx="265" cy="50" r="4" />
      </g>
      <g fill="currentColor" fontFamily="monospace" fontSize="14">
        <text x="35" y="28">VIN</text><text x="106" y="28">1 kΩ</text>
        <text x="310" y="28">VOUT</text><text x="290" y="97">1 µF</text>
      </g>
    </svg>
    <label>Frequency · {(cutoff * ratio).toFixed(1)} Hz
      <input type="range" min="0" max="100" value={position}
        aria-valuetext={`${(cutoff * ratio).toFixed(1)} Hz`}
        onChange={event => setPosition(Number(event.target.value))} />
    </label>
    <p className="preview-readout"><span>Gain <strong>{gain.toFixed(3)}×</strong></span>
      <span>Level <strong>{(20 * Math.log10(gain)).toFixed(2)} dB</strong></span>
      <span>Phase <strong>{(-Math.atan(ratio) * 180 / Math.PI).toFixed(1)}°</strong></span></p>
    <small>Calculated for an ideal filter. This preview does not run ngspice.</small>
  </div>;
}

export function WorkbenchPreview({ run, taskId }: { run?: GuildRun; taskId?: string }) {
  const [view, setView] = useState<'design' | 'desktop'>(taskId === 'MS-001' ? 'design' : 'desktop');
  const [speaking, setSpeaking] = useState(false);
  const stage = run?.stage ?? 'Scout';
  const latest = run?.events.findLast(event => event.kind === 'completed' && event.detail);
  const brief = run?.status === 'reviewed'
    ? 'Proposal reviewed. Code changes, a build, and solver verification are still pending.'
    : run?.status === 'approval' ? 'Blueprint is ready. Review and approve the plan to continue.'
      : run?.status === 'paused' ? 'Workflow paused. Check the execution log before continuing.'
        : stage === 'Escalation' ? 'Blueprint is reconsidering the implementation approach.' : stageBrief[stage];
  const speech = typeof window.speechSynthesis !== 'undefined' ? window.speechSynthesis : undefined;
  const narration = [brief, latest?.detail].filter(Boolean).join(' ');
  useEffect(() => {
    return () => speech?.cancel();
  }, [speech, narration]);
  useEffect(() => { setSpeaking(false); }, [narration]);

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
    <ol className="stage-track" aria-label="Workflow stages">{roles.map(role => {
      const completed = run?.events.some(event => event.stage === role && event.kind === 'completed');
      return <li key={role} aria-current={role === stage && run?.status !== 'reviewed' ? 'step' : undefined}>
        <strong>{role}</strong><small>{role === stage && run?.status !== 'reviewed' ? run?.status ?? 'ready' : completed ? 'completed' : 'pending'}</small>
      </li>;
    })}</ol>
    <p role="status">{brief}</p>
    <div className="preview-controls">
      {taskId === 'MS-001' && <button type="button" aria-pressed={view === 'design'} onClick={() => setView('design')}>Design preview</button>}
      <button type="button" aria-pressed={view === 'desktop'} onClick={() => setView('desktop')}>Desktop baseline</button>
      {speech && <button type="button" onClick={listen}>{speaking ? 'Stop audio' : 'Read update aloud'}</button>}
    </div>
    {view === 'design' && taskId === 'MS-001' ? <RcPreview /> : <figure className="preview-baseline">
      <a href={workspaceImage} target="_blank" rel="noreferrer"><img src={workspaceImage} alt="Open Circuit Workbench desktop baseline" loading="lazy" /></a>
      <figcaption>Recorded desktop baseline. Open the image to view it at full size.</figcaption>
    </figure>}
    {latest?.detail && <details><summary>Latest agent update · {latest.stage}</summary><p className="preview-update">{latest.detail}</p></details>}
  </div>;
}
