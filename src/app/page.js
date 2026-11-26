'use client';

import dynamic from 'next/dynamic';

// WebGL needs the browser: never render the game on the server.
const Game = dynamic(() => import('../components/Game'), { ssr: false });

export default function Page() {
  return <Game />;
}
