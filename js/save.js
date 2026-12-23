'use strict';
// Spielstand in localStorage ('glutlicht.v1'): Level, Faehigkeiten, Rastpunkt (Laternen-Kachel).
(function () {
  var KEY = 'glutlicht.v1';
  G.save = {
    done: [], best: {}, seen: {}, chap: 0, // geschaffte Level-Indizes, hoechstes gemeldetes Kapitel (0-5)
    won: false, stats: { time: 0, deaths: 0, sparks: 0 }, // Finale besiegt; Frames im Spiel, Tode, Glutfunken
    has: function () { return !!this.load(); },
    load: function () {
      try {
        var d = JSON.parse(localStorage.getItem(KEY));
        if (!(d && typeof d.level === 'number')) return null;
        var s = d.stats || {}; this.stats = { time: s.time | 0, deaths: s.deaths | 0, sparks: s.sparks | 0 }; this.won = !!d.won;
        this.seen = {}; if (d.seen) for (var q in d.seen) if (d.seen[q]) this.seen[q] = 1;
        this.best = {}; if (d.best) for (var k in d.best) if (d.best[k] > 0) this.best[k] = d.best[k] | 0;
        return d;
      } catch (e) { return null; }
    },
    write: function () {
      if (G.testMode) return; // ?level=N: echten Spielstand nicht anfassen
      try {
        var p = G.player, w = G.world, ab = {}, k, rest = null;
        for (k in p.abilities) if (p.abilities[k]) ab[k] = true;
        // Rastpunkt nur, wenn er nicht der Level-Start ist (= Laterne entzuendet)
        if (!G.inHub && !(p.respawnX === w.start.x + 1 && p.respawnY === w.start.y + G.T - p.h))
          rest = { x: p.respawnX - 1, y: p.respawnY - G.T + p.h };
        localStorage.setItem(KEY, JSON.stringify({ level: G.levelIndex, hub: !!G.inHub, done: this.done, best: this.best, seen: this.seen, chap: this.chap, abilities: ab, rest: rest, won: !!this.won, stats: this.stats }));
      } catch (e) {}
    },
    clear: function () { this.done = []; this.best = {}; this.seen = {}; this.chap = 0; this.won = false; this.stats = { time: 0, deaths: 0, sparks: 0 }; try { localStorage.removeItem(KEY); } catch (e) {} }
  };

  // Zaehler per Wrapper (Original-Dateien bleiben unberuehrt)
  var pu = G.player.update, pd = G.player.die, sf = G.entityTypes['*'], seen = {};
  G.player.update = function () {
    if (G.state === 'play' && !(G.hud && G.hud.win)) G.save.stats.time++;
    if (G.state === 'play' && !G.inHub && !(G.hud && G.hud.win)) G.levelT++;
    return pu.apply(this, arguments);
  };
  G.player.die = function () { if (!this.dead) G.save.stats.deaths++; return pd.apply(this, arguments); };
  if (sf) G.entityTypes['*'] = function (x, y) {
    var e = sf(x, y), u = e.update, key = G.levelIndex + ':' + x + ':' + y;
    e.update = function () {
      var was = this.dead; u.apply(this, arguments);
      if (!was && this.dead && !seen[key]) { seen[key] = 1; G.save.stats.sparks++; } // nach Tod respawnte Funken nicht doppelt zaehlen
    };
    return e;
  };
})();
