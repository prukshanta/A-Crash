'use client';

import { useEffect, useRef } from 'react';

// Models Lab: preview your own car / bike / truck / bird / stone / grass / ground texture. See src/game/custom/README.md.
export default function Models() {
  const ref = useRef(null);
  useEffect(() => {
    let stop = null, cancelled = false;
    import('../../game/custom/lab.js').then((m) => { if (!cancelled && ref.current) stop = m.startModelsLab(ref.current); });
    return () => { cancelled = true; if (stop) stop(); };
  }, []);
  return <div ref={ref} />;
}
