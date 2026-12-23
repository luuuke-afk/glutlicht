'use strict';
// Audio: alles per WebAudio synthetisiert. G.sfx(name), G.music.play/stop, G.sound (an/aus), Taste M.
(function () {
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, sfxG = null, musG = null, noiseBuf = null, unlocked = false;
  G.sound = true;
  try { if (localStorage.getItem('glutlicht.ton') === '0') G.sound = false; } catch (e) {}

  function init() {
    if (!AC) return false;
    if (!ctx) {
      try {
        ctx = new AC(); G.audioCtx = function () { return ctx; };
        master = ctx.createGain(); master.gain.value = G.sound ? 0.5 : 0; master.connect(ctx.destination);
        sfxG = ctx.createGain(); sfxG.gain.value = 0.55; sfxG.connect(master);
        musG = ctx.createGain(); musG.gain.value = 0.22; musG.connect(master);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        setInterval(tick, 25);
      } catch (e) { ctx = null; AC = null; return false; }
    }
    if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} } // iOS: auch 'interrupted' (Anruf, App-Wechsel)
    if (!unlocked) { // iOS Safari: stiller Puffer im Tipp-Ereignis entsperrt den Ton sicher
      try { var sb = ctx.createBufferSource(); sb.buffer = ctx.createBuffer(1, 1, 22050); sb.connect(ctx.destination); sb.start(0); unlocked = true; } catch (e) {}
    }
    return true;
  }
  ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'keydown'].forEach(function (ev) {
    addEventListener(ev, function () { init(); }, { passive: true });
  });

  function applyMaster() { if (master) master.gain.value = G.sound ? 0.5 : 0; }
  G.toggleSound = function () {
    G.sound = !G.sound; applyMaster();
    try { localStorage.setItem('glutlicht.ton', G.sound ? '1' : '0'); } catch (e) {}
    if (G.sound) G.sfx('select');
  };
  addEventListener('keydown', function (e) { if (e.code === 'KeyM' && !e.repeat) G.toggleSound(); });

  // Ton: Wellenform, Start-/Endfrequenz, Dauer, Lautstaerke, Verzoegerung, Ziel-Gain
  function tone(type, f0, f1, dur, vol, delay, dest, pulse) {
    var t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
    if (pulse) o.setPeriodicWave(pulse); else o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, delay, dest) {
    var t = ctx.currentTime + (delay || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = freq || 1000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxG); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  var SFX = {
    jump: function () { tone('square', 260, 520, 0.12, 0.25); },
    walljump: function () { tone('square', 330, 700, 0.14, 0.25); noise(0.05, 0.1, 3000); },
    dash: function () { noise(0.16, 0.3, 1500); tone('sawtooth', 700, 120, 0.15, 0.12); },
    slam: function () { noise(0.3, 0.45, 350); tone('square', 130, 40, 0.25, 0.3); },
    throw: function () { noise(0.12, 0.25, 1800); tone('sawtooth', 300, 800, 0.14, 0.16); },
    djump: function () { tone('square', 500, 900, 0.09, 0.2); tone('triangle', 800, 1200, 0.07, 0.12, 0.04); },
    crumble: function () { noise(0.25, 0.35, 700); tone('square', 120, 50, 0.2, 0.15); },
    bounce: function () { tone('square', 200, 700, 0.14, 0.28); tone('triangle', 500, 1000, 0.1, 0.15, 0.05); },
    slash: function () { noise(0.1, 0.3, 2500); tone('triangle', 500, 200, 0.08, 0.15); },
    pogo: function () { tone('square', 180, 480, 0.1, 0.25); tone('triangle', 400, 800, 0.08, 0.15, 0.04); },
    hit: function () { noise(0.07, 0.35, 1200); tone('square', 220, 90, 0.08, 0.25); },
    kill: function () { noise(0.2, 0.35, 600); tone('square', 300, 60, 0.2, 0.25); },
    hurt: function () { tone('square', 200, 50, 0.3, 0.35); noise(0.2, 0.3, 400); },
    glut: function () { tone('square', 880, 880, 0.05, 0.18); tone('square', 1320, 1320, 0.1, 0.18, 0.05); },
    lantern: function () { [262, 330, 392, 523].forEach(function (f, i) { tone('triangle', f, f, 0.35, 0.3, i * 0.09); }); },
    relic: function () { [392, 494, 587, 784, 988].forEach(function (f, i) { tone('square', f, f, i === 4 ? 0.5 : 0.11, 0.2, i * 0.1); }); },
    exit: function () { [392, 330, 262, 196].forEach(function (f, i) { tone('triangle', f, f, 0.25, 0.3, i * 0.1); }); },
    spit: function () { noise(0.1, 0.25, 900); tone('square', 420, 140, 0.1, 0.2); },
    hop: function () { tone('square', 150, 230, 0.05, 0.08); },
    select: function () { tone('square', 440, 440, 0.04, 0.15); },
    confirm: function () { tone('square', 523, 523, 0.06, 0.18); tone('square', 784, 784, 0.1, 0.18, 0.06); }
  };
  G.sfx = function (name) {
    if (!G.sound || !ctx || !SFX[name]) return;
    try { SFX[name](); } catch (e) {}
  };

  // ---- Musik: Noten als Text, 1 Token = 1 Achtel; '-' Pause, '_' haelt, Name+Oktave ('g#4') ----
  var NM = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  function fr(n) {
    var m = /^([a-g])(#?)(\d)$/.exec(n); if (!m) return 0;
    return 440 * Math.pow(2, (NM[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12 - 69) / 12);
  }
  function parse(bars) { return bars.join(' ').split(' '); }
  var TR = {
    // Titel: sanft, langsam (Am F C E Am F G E)
    title: {
      bpm: 64, pulse: 0.25, vol: 0.9,
      mel: parse(['e5 _ _ c5 _ b4 _ a4', 'a4 _ _ _ c5 _ - -', 'e5 _ _ g5 _ e5 _ c5', 'b4 _ _ _ g#4 _ b4 _',
        'c5 _ b4 _ a4 _ _ -', 'f4 _ a4 _ c5 _ a4 _', 'g4 _ b4 _ d5 _ b4 _', 'e5 _ _ _ _ _ - -']),
      bass: ['a2', 'f2', 'c3', 'e2', 'a2', 'f2', 'g2', 'e2'], fifth: ['e3', 'c3', 'g3', 'b2', 'e3', 'c3', 'd3', 'b2'],
      bassPat: 0, hat: [0, 0, 1, 0, 0, 0, 1, 0], hv: 0.05
    },
    // Cave: etwas mehr Puls (Am Am F F Dm E Am E)
    cave: {
      bpm: 78, pulse: 0.25, vol: 1,
      mel: parse(['a4 - c5 - e5 _ d5 c5', 'b4 _ c5 _ a4 _ - -', 'a4 - c5 - f5 _ e5 c5', 'd5 _ c5 _ a4 _ - -',
        'd5 - f5 - a5 _ g5 f5', 'e5 _ g#4 _ b4 _ - -', 'c5 - e5 - a5 _ g5 e5', 'd5 _ b4 _ g#4 _ e4 -']),
      bass: ['a2', 'a2', 'f2', 'f2', 'd2', 'e2', 'a2', 'e2'], fifth: ['e3', 'e3', 'c3', 'c3', 'a2', 'b2', 'e3', 'b2'],
      bassPat: 1, hat: [0, 1, 0, 1, 0, 1, 0, 1], hv: 0.07
    },
    // Boss: schnell, bedrohlich (Am F G E), Bass auf jeder Achtel, Takt 7-8 eine Oktave hoeher
    boss: {
      bpm: 117, pulse: 0.25, vol: 1,
      mel: parse(['a4 _ c5 d5 e5 - c5 a4', 'a4 - a4 c5 d5 e5 - -', 'f4 - a4 - c5 _ a4 f4', 'f4 _ a4 c5 d5 - c5 -',
        'd5 - f5 - d5 _ c5 d5', 'd5 _ c5 - a4 _ - -', 'e6 - g#5 - e6 _ d6 c6', 'e6 _ d6 - c6 _ a5 -']),
      bass: ['a2', 'a2', 'f2', 'f2', 'g2', 'g2', 'e2', 'e2'], fifth: ['e3', 'e3', 'c3', 'c3', 'd3', 'd3', 'b2', 'b2'],
      bassPat: 2, hat: [1, 1, 1, 1, 1, 1, 1, 1], hv: 0.06
    }
  };
  var pw = null;
  function pulseWave() {
    if (!pw) {
      var n = 24, re = new Float32Array(n), im = new Float32Array(n), d = 0.25;
      for (var k = 1; k < n; k++) im[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * d); // Puls 25 %
      pw = ctx.createPeriodicWave(re, im);
    }
    return pw;
  }

  var cur = null, step = 0, next = 0;
  function sched(tr, i, t) {
    var sec = 60 / tr.bpm / 2, bar = (i >> 3) % tr.bass.length, s = i & 7, tk = tr.mel[i % tr.mel.length], delay = t - ctx.currentTime;
    if (tk !== '_' && tk !== '-') {
      var len = 1; while (tr.mel[(i + len) % tr.mel.length] === '_') len++;
      tone('square', fr(tk), 0, len * sec * 0.95, 0.5 * tr.vol, delay, musG, pulseWave());
    }
    var b = null;
    if (tr.bassPat === 0) { if (s === 0) b = [tr.bass[bar], 4]; else if (s === 4) b = [tr.fifth[bar], 4]; }
    else if (tr.bassPat === 2) b = [tr.bass[bar], 1];
    else if (s % 2 === 0) b = [s === 4 ? tr.fifth[bar] : tr.bass[bar], 2];
    if (b) tone('triangle', fr(b[0]), 0, b[1] * sec * 0.9, 0.9, delay, musG);
    if (tr.hat[s]) noise(0.04, tr.hv, 6000, delay, musG);
  }
  function tick() {
    if (!ctx) return;
    var want = (G.state === 'title' || G.inHub) ? 'title' : 'cave';
    if (want !== tick.last) { tick.last = want; if (tick.auto) G.music.play(want); }
    if (ctx.state === 'suspended') return;
    musG.gain.value = G.state === 'pause' ? 0.11 : 0.22;
    if (!cur || !G.sound) return;
    var tr = TR[cur], sec = 60 / tr.bpm / 2, total = tr.bass.length * 8;
    while (next < ctx.currentTime + 0.15) {
      if (next < ctx.currentTime - 0.1) next = ctx.currentTime + 0.05; // nach Pause neu aufsetzen
      sched(tr, step % total, next); next += sec; step++;
    }
  }
  tick.auto = true;

  G.music = {
    play: function (name) {
      tick.auto = true; tick.last = G.state === 'title' ? 'title' : 'cave';
      if (!TR[name] || cur === name) return;
      cur = name; step = 0; next = ctx ? ctx.currentTime + 0.1 : 0;
    },
    stop: function () { cur = null; tick.auto = false; }
  };
  // Vor dem ersten Touch/Taste gibt es keinen ctx: Wunschtitel merken
  var _play = G.music.play;
  G.music.play = function (name) { if (!ctx) { cur = TR[name] ? name : null; step = 0; next = 0; tick.auto = true; return; } _play(name); };
  var _init = init;
  init = function () { var had = !!ctx, ok = _init(); if (ok && !had) { next = ctx.currentTime + 0.1; tick.last = null; } return ok; };
})();
// App im Hintergrund (Home-Taste, Anruf): Ton anhalten, beim Zurueckkehren fortsetzen
document.addEventListener('visibilitychange', function () {
  var a = G.audioCtx && G.audioCtx();
  if (!a) return;
  if (document.hidden) a.suspend(); else if (G.sound && a.state !== 'running') a.resume();
});
