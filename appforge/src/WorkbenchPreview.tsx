import { useEffect, useState } from 'react';
import gear from './assets/pixel-art/brass-gear.png';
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
  const phase = -Math.atan(ratio);
  const wave = (amplitude: number, offset: number) => Array.from({ length: 81 }, (_, index) =>
    `${index * 4},${48 - 32 * amplitude * Math.sin(index * Math.PI / 20 + offset)}`).join(' ');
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
    <div className="showcase-scope">
      <p><strong>Signal monitor</strong> <span>◆ Input</span> <span>◇ Output</span></p>
      <svg viewBox="0 0 320 96" role="img" aria-label="Ideal input and output waveforms">
        <path d="M0 48H320" stroke="#567076" />
        <polyline points={wave(1, 0)} fill="none" stroke="#efbe76" strokeWidth="2" />
        <polyline points={wave(gain, phase)} fill="none" stroke="#8dd4ce" strokeWidth="2" strokeDasharray="5 3" />
      </svg>
    </div>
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
  const [view, setView] = useState<'design' | 'build'>(taskId === 'MS-001' ? 'design' : 'build');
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
    <div className="showcase-marquee">
      <img src={gear} alt="" width="54" height="54" />
      <div><h3>Prototype gallery</h3><p>Explore the concept and check for a runnable build.</p></div>
    </div>
    <ol className="stage-track" aria-label="Workflow stages">{roles.map(role => {
      const completed = run?.events.some(event => event.stage === role && event.kind === 'completed');
      return <li key={role} aria-current={role === stage && run?.status !== 'reviewed' ? 'step' : undefined}>
        <strong>{role}</strong><small>{role === stage && run?.status !== 'reviewed' ? run?.status ?? 'ready' : completed ? 'completed' : 'pending'}</small>
      </li>;
    })}</ol>
    <p role="status">{brief}</p>
    <div className="preview-controls">
      {taskId === 'MS-001' && <button type="button" aria-pressed={view === 'design'} onClick={() => setView('design')}>Design preview</button>}
      <button type="button" aria-pressed={view === 'build'} onClick={() => setView('build')}>Build status</button>
      {speech && <button type="button" onClick={listen}>{speaking ? 'Stop audio' : 'Read update aloud'}</button>}
    </div>
    {view === 'design' && taskId === 'MS-001' ? <RcPreview /> : <div className="showcase-build">
      <img src={gear} alt="" width="72" height="72" />
      <h3>No generated build yet</h3>
      <p>The current workflow produces proposals and reviews. A runnable artifact and verification evidence are required before a build can be showcased here.</p>
    </div>}
    {latest?.detail && <details><summary>Latest agent update · {latest.stage}</summary><p className="preview-update">{latest.detail}</p></details>}
  </div>;
}
