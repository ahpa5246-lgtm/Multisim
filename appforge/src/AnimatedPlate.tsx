import { useEffect, useRef, useState } from 'react';

const preference = 'appforge.plate-motion';
export default function AnimatedPlate({ artwork }: { artwork: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(() => {
    try { return localStorage.getItem(preference) === 'paused'; } catch { return false; }
  });
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let onscreen = true;
    const update = () => setVisible(onscreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      update();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', update);
    update();
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);
  function toggle() {
    setPaused(!paused);
    try { localStorage.setItem(preference, paused ? 'playing' : 'paused'); } catch { /* Session preference still applies. */ }
  }
  return <div ref={host} className="plate-frame" data-still={paused || !visible}>
    {/* Only bundled, authored illustrations reach this markup. */}
    <div className="atlas-plate" aria-hidden="true" dangerouslySetInnerHTML={{ __html: artwork }} />
    <button type="button" className="plate-control" onClick={toggle} aria-label={paused ? 'Play illustration' : 'Pause illustration'} title={paused ? 'Play illustration' : 'Pause illustration'}>{paused ? '▶' : 'Ⅱ'}</button>
  </div>;
}
