'use client';

import { useEffect } from 'react';
import hudMarkup from '../game/hud-markup';

/**
 * Mounts the HUD markup, then boots the game engine (src/game/main.js).
 * main.js looks its elements up by id when it first runs, so it is imported only after the markup is in the DOM.
 * ES modules evaluate once, so the engine starts exactly once per page load.
 */
export default function Game() {
  useEffect(() => {
    import('../game/main.js').catch((err) => {
      console.error('Verdant Isle failed to start', err);
      window.__error = String(err && err.stack ? err.stack : err);
    });
  }, []);

  return <div id="verdant-root" dangerouslySetInnerHTML={{ __html: hudMarkup }} />;
}
