'use strict';
// Spielschleife (fester 60-Hz-Step), Skalierung, Level-Verwaltung.
(function () {
  var cv = document.getElementById('c'), sc = cv.getContext('2d');
  var buf = document.createElement('canvas'), bx = buf.getContext('2d');
  var dpr = 1, scale = 1;
  G.view = {};

  // Dynamische Aufloesung: ganzzahlige Skala, G.W/G.H fuellen den ganzen Bildschirm
  function resize() {
    dpr = window.devicePixelRatio || 1;
    var rc = cv.getBoundingClientRect(); // Leinwand sitzt im sicheren Bereich (CSS safe-area)
    var dw = Math.round((rc.width || innerWidth) * dpr), dh = Math.round((rc.height || innerHeight) * dpr);
    scale = Math.max(1, Math.floor(dh / 144)); // abrunden: Spielhoehe immer >= 144 (Menue nie beschnitten)
    G.W = Math.ceil(dw / scale); G.H = Math.ceil(dh / scale);
    cv.width = dw; cv.height = dh;
    buf.width = G.W; buf.height = G.H;
    G.view = { dpr: dpr, scale: scale, ox: rc.left || 0, oy: rc.top || 0 };
    for (var i = 0; i < G.onResize.length; i++) G.onResize[i]();
    if (G.world && G.world.grid && G.player) G.world.camera(G.player, true);
  }
  addEventListener('resize', resize); resize();
  // iOS meldet Drehung + neue safe-area erst nach dem Layout
  addEventListener('orientationchange', function () { setTimeout(resize, 300); });

  G.levelIndex = 0; G.levelT = 0;
  G.fmtTime = function (f, tenth) { // Frames (60/s) -> M:SS[.T]
    var s = Math.floor(f / 60), m = Math.floor(s / 60); s %= 60;
    return m + ':' + (s < 10 ? '0' : '') + s + (tenth ? '.' + Math.floor((f % 60) / 6) : '');
  };
  G.loadLevel = function (i, quiet) {
    var wasHub = G.inHub; G.inHub = false;
    G.levelIndex = i; G.bowls = {}; G.levelT = 0;
    G.world.load(G.levels[i]);
    G.player.reset(G.world.start.x, G.world.start.y);
    G.world.camera(G.player, true);
    if (!quiet && G.save) G.save.write();
    if (wasHub && !quiet && G.music) G.music.play('cave');
  };
  // Dorf laden; from = Level-Index, vor dessen Tuer der Spieler steht (sonst Start)
  G.inHub = false;
  G.loadHub = function (from, quiet) {
    G.inHub = true;
    G.world.load(G.hub);
    var s = G.world.start, x = s.x, y = s.y;
    if (from != null) G.world.spawns.forEach(function (sp) { if (sp.ch === (G.doorChar ? G.doorChar(from) : String(from))) { x = sp.x; y = sp.y; } });
    G.player.reset(x, y);
    G.world.camera(G.player, true);
    if (G.village) G.village.enter();
    if (!quiet && G.save) G.save.write();
    if (!quiet && G.music) G.music.play('title');
  };
  // Neustart nach Tod: Level + Entities neu, Spieler am Rastpunkt
  G.restartLevel = function () {
    if (G.inHub) return G.loadHub(null, true);
    G.world.load(G.levels[G.levelIndex]);
    G.player.revive();
    G.world.camera(G.player, true);
  };
  G.nextLevel = function () {
    G.sfx('exit');
    if (G.hub && G.hub.map) { // Level geschafft -> zurueck ins Dorf
      var d = G.save.done, n = G.levelIndex;
      if (d.indexOf(n) < 0) d.push(n);
      var rec = false, t = G.levelT | 0, ex = n >= 21 && t > 0;
      if (ex) { var b = G.save.best; if (!b[n] || t < b[n]) { rec = true; b[n] = t; } }
      G.loadHub(n);
      if (ex && G.hud && G.hud.show) { G.hud.show('ZEIT ' + G.fmtTime(t, true) + (rec ? ' NEUER REKORD!' : '')); G.hud.msgT = 240; }
      else if (G.hud && G.hud.show && !G.village.chapterDue()) G.hud.show('DIE GLUT W\u00c4CHST');
      return;
    }
    for (var i = G.levelIndex + 1; i < G.levels.length; i++) if (G.levels[i] && G.levels[i].map) return G.loadLevel(i);
    G.loadLevel(G.levelIndex);
  };

  function update() {
    if (G.freeze > 0) { G.freeze--; return; }
    G.time++;
    G.input.poll();
    if (G.state !== 'play') { G.menu.update(); return; }
    G.menu.update();
    if (G.hud && G.hud.win) { if (G.hud.update) G.hud.update(); return; }
    if (G.inHub) {
      if (G.village && G.village.update()) { // ANGRIFF am Dorf-Objekt: kein Hieb
        var ip = G.input, op = ip.pressed;
        ip.pressed = function (n) { return n !== 'attack' && op.call(ip, n); };
        G.player.update(); ip.pressed = op;
      } else G.player.update();
    } else G.player.update();
    G.entities.update();
    G.fx.update();
    G.world.camera(G.player);
    if (G.cam.shake > 0) G.cam.shake--;
    if (G.hud && G.hud.update) G.hud.update();
  }

  function draw() {
    bx.fillStyle = G.C.BG; bx.fillRect(0, 0, G.W, G.H);
    if (G.state === 'title') { G.menu.draw(bx); blit(); return; }
    var sh = G.cam.shake > 0 ? Math.min(2, G.cam.shake >> 2) + 1 : 0;
    var cx = Math.round(G.cam.x + (sh ? G.rnd(-sh, sh) : 0)), cy = Math.round(G.cam.y + (sh ? G.rnd(-sh, sh) : 0));
    bx.save(); bx.translate(-cx, -cy);
    G.world.draw(bx, cx, cy);
    G.entities.draw(bx);
    G.player.draw(bx);
    G.fx.draw(bx);
    bx.restore();
    if (G.light) G.light.draw(bx, cx, cy);
    if (G.hud && G.hud.draw) G.hud.draw(bx);
    if (G.inHub && G.village && G.state === 'play') G.village.draw(bx);
    G.menu.draw(bx);
    G.input.draw(bx);
    blit();
  }
  function blit() {
    // kein Vollbild-Loeschen noetig: buf * scale deckt die Leinwand ganz ab
    sc.imageSmoothingEnabled = false;
    sc.drawImage(buf, 0, 0, G.W * scale, G.H * scale);
  }

  var STEP = 1000 / 60, acc = 0, last = performance.now(), dirty = true;
  G.onResize.push(function () { dirty = true; });
  function frame(t) {
    var dt = Math.min(t - last, 100); last = t;
    if (Math.abs(dt - STEP) < 1) dt = STEP; // VSync-Jitter glaetten
    acc += dt;
    var portrait = G.input.touch && innerHeight > innerWidth;
    var n = 0; // 120-Hz-Displays: nur zeichnen, wenn ein Schritt lief (spart Akku)
    while (acc >= STEP) { if (!portrait) update(); acc -= STEP; n++; }
    if (n || dirty) { draw(); dirty = false; }
    requestAnimationFrame(frame);
  }

  // Start: ?level=N (Testmodus, speichert nicht), sonst Titel; Level 0 = Testlevel
  G.firstLevel = G.levels.length > 1 ? 1 : 0;
  var qs = /[?&]level=(\d+)/.exec(location.search), li = qs ? +qs[1] : G.firstLevel;
  var hq = /[?&]hub\b/.test(location.search) && G.hub && G.hub.map;
  G.testMode = !!qs || !!hq;
  if (hq) G.loadHub(null, true);
  else if (qs) G.loadLevel(G.levels[li] && G.levels[li].map ? li : G.firstLevel);
  else { G.loadLevel(G.firstLevel, true); G.menu.toTitle(); }
  requestAnimationFrame(function (t) { last = t; frame(t); });
})();
