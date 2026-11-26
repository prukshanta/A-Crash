// The HUD / menus / bag markup. The game finds its elements by id (document.getElementById), so this is kept as plain markup.
// To move a piece of it to React later: render it as a component and delete it from here (keep the same ids).
export default `<canvas id="view" tabindex="0"></canvas>

<div id="intro">
  <div class="card">
    <h1>VERDANT ISLE</h1>
    <div class="sub">An open world to explore &middot; story mode: restore the light</div>
    <div id="modes">
      <button class="mode on" data-mode="story"><b>Story Mode</b><small>Crash-land on the island and find a way home.</small>
        <ul><li>You can be hurt and killed</li><li>Pick up guns, medkits and armour, then use them from your bag</li><li>No flying, no time or weather control</li><li>Settings: volume, sensitivity, render distance and display</li></ul></button>
      <button class="mode" data-mode="open"><b>Open World</b><small>Roam the island and the lost world with no goals.</small>
        <ul><li>You cannot die</li><li>Every weapon, ready from the start</li><li>Fly (G), set the time of day and weather, teleport</li><li>Photo mode, horror events on or off</li></ul></button>
    </div>
    <button id="go">Begin</button>
    <div class="bar"><i id="bar"></i></div>
    <p class="st" id="status"></p>
    <div class="keys" id="keysPC">
      <div><b>W A S D</b> move</div><div><b>Shift</b> sprint</div><div><b>Space</b> jump / swim up</div><div><b>C</b> crouch / dive</div>
      <div><b>Mouse</b> look</div><div><b>F</b> flashlight</div><div class="open-only"><b>T</b> pause time</div><div class="open-only"><b>[ ]</b> change time</div>
      <div><b>Click</b> fire &middot; <b>right-click</b> aim</div><div><b>1-7</b> choose weapon</div><div><b>B</b> reload</div><div><b>Z</b> heal (bandage / medkit)</div><div><b>Tab</b> bag / inventory</div><div class="open-only"><b>R</b> toggle rain</div><div><b>M</b> map</div><div class="open-only"><b>G</b> fly mode (Open World)</div><div><b>P</b> photo</div>
      <div><b>E</b> drive jeep / bike / truck</div><div><b>E</b> board / leave the helicopter</div><div><b>Space / C</b> helicopter up / down</div><div><b>Space</b> handbrake</div><div><b>Shift</b> boost</div><div><b>V</b> camera view</div>
      <div><b>Q / E</b> in air: flip</div><div><b>A / D</b> in air: roll</div><div><b>← →</b> in air: spin</div><div><b>J</b> story journal</div><div><b>R</b> upright (driving)</div><div><b>Q</b> bike: wheelie</div><div><b>X</b> bike: stoppie</div><div><b>Truck</b> climbs any slope</div><div><b>F</b> headlights (driving)</div>
    </div>
  </div>
</div>

<div id="hud" class="off">
  <div id="cross"></div>
  <div id="compass"><canvas width="1040" height="68"></canvas></div>
  <div id="clock"><svg id="clockIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></svg><div><span id="clockT">08:00</span><small id="clockW">Clear</small></div></div>
  <div id="place"></div>
  <div id="mini"><canvas width="440" height="440"></canvas><div class="info" id="miniInfo"></div></div>
  <div id="toast"></div>
  <div id="hp"><i id="hpBar"></i></div>
  <div id="prompt" class="hidden"></div>
  <div id="xh"></div>
  <div id="jz"></div>
  <div id="where"></div>
  <div id="armor"><i id="armorBar"></i></div>
  <div id="inv"></div>
  <div id="wpn" class="hidden"><div id="wName"></div><div id="wAmmo"></div><div id="wHint">B reload &middot; 1 2 switch &middot; Z medkit</div></div>
  <div id="slots" class="hidden"></div>
  <div id="useBar"><span id="useTxt"></span><div class="tr"><i id="useFill"></i></div></div>
  <div id="stunt"></div>
  <div id="bars"><u></u><u></u></div>
  <div id="wp"><div class="d"></div><div class="l"><b></b><small></small></div><div class="a"></div></div>
  <div id="card"><small></small><b></b><i></i></div>
  <div id="sub"><span></span></div>
  <div id="quest" class="hidden"><span id="qCh"></span><div id="qTx"></div><div id="qDist"></div><div id="qSh"></div></div>
  <div id="boss" class="hidden"><div class="bn" id="bossN">Elder Rex</div><div class="bb"><i id="bossB"></i></div></div>
  <div id="banner"><small id="bnSub"></small><b id="bnTx"></b></div>
  <div id="note" class="hidden"><small id="ntBy"></small><b id="ntT"></b><p id="ntX"></p></div>
  <div id="veh" class="hidden"><canvas id="vGauge" width="330" height="188"></canvas><div class="vfoot"><span id="vTrick"></span><span id="vScore"></span></div></div>
  <div id="tips"><b>Esc</b> menu &nbsp; <b>M</b> map &nbsp; <b>E</b> drive jeep / bike / truck &nbsp; <b>F</b> torch<br><b>Tab</b> bag &nbsp; <b>1-7</b> weapons<span class="open-only"><br><b>R</b> rain &nbsp; <b>T</b> freeze time &nbsp; <b>[ ]</b> time &nbsp; <b>G</b> fly</span></div>
</div>
<div id="scope"><svg viewBox="-50 -50 100 100" preserveAspectRatio="xMidYMid meet"><g stroke="#000" fill="none"><circle r="45" stroke-width=".6"/><line x1="-45" y1="0" x2="-3.5" y2="0" stroke-width=".35"/><line x1="3.5" y1="0" x2="45" y2="0" stroke-width=".35"/><line x1="0" y1="-45" x2="0" y2="-3.5" stroke-width=".35"/><line x1="0" y1="3.5" x2="0" y2="45" stroke-width=".35"/><line x1="-45" y1="0" x2="-14" y2="0" stroke-width=".9"/><line x1="14" y1="0" x2="45" y2="0" stroke-width=".9"/><line x1="0" y1="-45" x2="0" y2="-14" stroke-width=".9"/><line x1="0" y1="14" x2="0" y2="45" stroke-width=".9"/></g><g fill="#000"><circle cx="8" r=".5"/><circle cx="16" r=".5"/><circle cx="24" r=".5"/><circle cx="-8" r=".5"/><circle cx="-16" r=".5"/><circle cx="-24" r=".5"/><circle cy="8" r=".5"/><circle cy="16" r=".5"/><circle cy="24" r=".5"/><circle r=".35" fill="#d22"/></g></svg></div>
<div id="dread"></div><div id="scare"></div><div id="flash"></div>
<div id="fade"></div><div id="uw"></div><div id="rainfx"></div><div id="vig"></div><div id="hurt"></div>
<div id="dead"><h2 id="deadT">You were mauled</h2><p id="deadS">Waking up at the cabin…</p></div>

<div id="bag" class="hidden"><div class="bagwrap">
  <div class="bagtop"><b>Inventory</b><span class="tag" id="bagMode"></span><span class="k"><kbd>Tab</kbd> / <kbd>Esc</kbd> close &middot; click to select &middot; double-click to equip or use &middot; <kbd>1</kbd>-<kbd>7</kbd> weapons</span><button id="bagX">Close</button></div>
  <div class="bagcols">
    <section class="bcol"><h4>Weapons</h4><div id="bSlots"></div><h4>Body armour</h4><div id="bArmor"></div><h4>Condition</h4><div id="bVitals"></div></section>
    <section class="bcol"><h4>Backpack <small id="bWeight"></small></h4><div class="capbar"><i id="bCapBar"></i></div><div class="grid" id="bGrid"></div><div class="story-only"><h4>Story items</h4><div class="sti" id="bStory"></div></div></section>
    <section class="bcol"><h4>Selected</h4><div id="bDetail"></div><h4>On the ground nearby</h4><div id="bGround"></div></section>
  </div></div></div>
<div id="journal" class="hidden"><div class="panel" id="jBody"></div></div>
<div id="ending" class="hidden"><div class="box"><small id="enS">Escape from Verdant Isle</small><h1 id="enH">You Escaped</h1>
  <p id="enP1"></p>
  <p class="rad" id="enP2"></p>
  <div id="endStats"></div><div class="acts"><button id="eKeep">Keep exploring</button><button id="eAgain" class="alt">Play the story again</button></div></div></div>
<div id="menu" class="hidden">
  <div class="panel">
    <h2>Paused</h2><div class="sub" id="mSub">Verdant Isle &middot; a procedurally generated island</div>
    <div class="sub" id="lockNote" style="display:none;color:#f2c879;margin:6px 0 10px;line-height:1.4"></div>
    <div class="row open-only"><label>Time of day</label><input id="sTime" type="range" min="0" max="24" step="0.05"><span class="v" id="vTime"></span></div>
    <div class="row open-only"><label>Time speed</label><div class="seg" id="segSpeed"><button data-v="0">Frozen</button><button data-v="1">Normal</button><button data-v="6">Fast</button><button data-v="30">Very fast</button></div></div>
    <div class="row open-only"><label>Weather</label><div class="seg" id="segWeather"><button data-v="0">Clear</button><button data-v="0.55">Overcast</button><button data-v="1">Rain</button></div></div>
    <div class="row"><label>Mouse sensitivity</label><input id="sSens" type="range" min="0.3" max="2.5" step="0.05"><span class="v" id="vSens"></span></div>
    <div class="row"><label>Field of view</label><input id="sFov" type="range" min="55" max="100" step="1"><span class="v" id="vFov"></span></div>
    <div class="row"><label>Volume</label><input id="sVol" type="range" min="0" max="1" step="0.02"><span class="v" id="vVol"></span></div>
    <div class="row"><label>Render distance</label><input id="sDist" type="range" min="350" max="1800" step="50"><span class="v" id="vDist"></span></div>
    <div class="row"><label>Render scale</label><input id="sScale" type="range" min="0.5" max="2" step="0.05"><span class="v" id="vScale"></span></div>
    <div class="row"><label>Grass density</label><input id="sGrass" type="range" min="0" max="1" step="0.05"><span class="v" id="vGrass"></span></div>
    <div class="row"><label>Shadows</label><div class="seg" id="segShadow"><button data-v="0">Off</button><button data-v="1">On</button></div></div>
    <div class="row"><label>HUD</label><div class="seg" id="segHud"><button data-v="0">Minimal</button><button data-v="1">Full</button></div></div>
    <div class="row open-only"><label>Horror events</label><div class="seg" id="segHorror"><button data-v="0">Off</button><button data-v="0.5">Mild</button><button data-v="1">Full</button></div></div>
    <div class="actions"><button id="bJournal" class="story-only">Journal (J)</button><button id="bBag">Bag (Tab)</button><button id="bStory" class="story-only">Restart story</button><button id="bMode">Switch mode</button></div>
    <div class="actions"><button id="bTele" class="open-only">Teleport to cabin</button><button id="bPhoto">Take photo</button><button class="primary" id="bResume">Resume</button></div>
    <div class="help"><div><b>WASD</b>move</div><div><b>Arrows</b>look if no mouse lock</div><div><b>Shift</b>sprint</div><div><b>Space</b>jump</div><div><b>C</b>crouch</div><div><b>F</b>torch</div><div class="open-only"><b>G</b>fly</div><div><b>Tab</b>bag</div><div><b>M</b>map</div><div><b>H</b>hide HUD</div><div class="story-only"><b>J</b>journal</div><div class="story-only"><b>Y</b>switch goal</div><div><b>1-7</b>weapons</div><div><b>RMB</b>aim</div><div><b>B</b>reload</div><div><b>Z</b>heal</div><div><b>P</b>photo</div><div><b>E</b>drive / exit</div><div><b>V</b>view</div><div><b>Space</b>handbrake</div><div><b>Shift</b>boost</div><div><b>R</b>flip upright</div></div>
  </div>
</div>
<div id="lids"><u></u><u></u></div>
<div id="bigmap" class="hidden"><canvas width="1400" height="1400"></canvas><div id="mapObj"></div><div class="cap">M or Esc to close &middot; click a goal to track it &middot; Y switches goal in game<span class="open-only"> &middot; double-click the map to teleport</span></div></div>

<div id="shot" class="hidden"><img id="shotImg" alt="Screenshot of the island"><div class="cap">Right-click or long-press the picture to save it &middot; click anywhere to close</div></div>

<div id="touch" class="hidden"><div id="stick"><i></i></div><div id="tbtns"><button id="tEnter" class="hidden">DRIVE</button><button id="tJump">JUMP</button><button id="tRun">RUN</button><button id="tFire" class="hidden">FIRE</button></div></div>`;
