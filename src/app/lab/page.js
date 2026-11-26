'use client';

import { useEffect, useRef } from 'react';

// Creature Lab: drop a .glb and see how the game will place and animate it. See src/game/creatures/README.md.
export default function Lab() {
  const ref = useRef(null);
  useEffect(() => {
    let stop = null, cancelled = false;
    import('../../game/creatures/lab.js').then((m) => { if (!cancelled && ref.current) stop = m.startLab(ref.current); });
    return () => { cancelled = true; if (stop) stop(); };
  }, []);
  return <div ref={ref} />;
}
