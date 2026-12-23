'use strict';
// GLUTLICHT HUD: Glut-Flammen, Rastpunkt-Text, "LEVEL GESCHAFFT"-Overlay, Mini-Pixelschrift (3x5).
(function () {
  var F = {}, ACC = { 'Ä': 'A', 'Ö': 'O', 'Ü': 'U' };
  ('A:.X.|X.X|XXX|X.X|X.X;B:XX.|X.X|XX.|X.X|XX.;C:XXX|X..|X..|X..|XXX;D:XX.|X.X|X.X|X.X|XX.;' +
   'E:XXX|X..|XXX|X..|XXX;F:XXX|X..|XX.|X..|X..;G:XXX|X..|X.X|X.X|XXX;H:X.X|X.X|XXX|X.X|X.X;' +
   'I:XXX|.X.|.X.|.X.|XXX;J:..X|..X|..X|X.X|XX.;K:X.X|X.X|XX.|X.X|X.X;L:X..|X..|X..|X..|XXX;' +
   'M:X.X|XXX|XXX|X.X|X.X;N:XXX|X.X|X.X|X.X|X.X;O:XXX|X.X|X.X|X.X|XXX;P:XXX|X.X|XXX|X..|X..;' +
   'Q:XXX|X.X|X.X|XXX|..X;R:XX.|X.X|XX.|X.X|X.X;S:XXX|X..|XXX|..X|XXX;T:XXX|.X.|.X.|.X.|.X.;' +
   'U:X.X|X.X|X.X|X.X|XXX;V:X.X|X.X|X.X|X.X|.X.;W:X.X|X.X|XXX|XXX|X.X;X:X.X|X.X|.X.|X.X|X.X;' +
   'Y:X.X|X.X|.X.|.X.|.X.;Z:XXX|..X|.X.|X..|XXX;0:XXX|X.X|X.X|X.X|XXX;1:.X.|XX.|.X.|.X.|XXX;' +
   '2:XXX|..X|XXX|X..|XXX;3:XXX|..X|XXX|..X|XXX;4:X.X|X.X|XXX|..X|..X;5:XXX|X..|XXX|..X|XXX;' +
   '6:XXX|X..|XXX|X.X|XXX;7:XXX|..X|..X|.X.|.X.;8:XXX|X.X|XXX|X.X|XXX;9:XXX|X.X|XXX|..X|XXX;' +
   '?:XXX|..X|.X.|...|.X.;=:...|XXX|...|XXX|...;!:.X.|.X.|.X.|...|.X.;-:...|...|XXX|...|...;' +
   ',:...|...|...|.X.|X..;.:...|...|...|...|.X.;<:..X|.X.|X..|.X.|..X;>:X..|.X.|..X|.X.|X..;::...|.X.|...|.X.|...').split(';').forEach(function (s) {
    F[s[0]] = s.slice(2).split('|').join('');
  });
  // Text in Pixelschrift; scale = ganzzahlige Vergroesserung (Standard 1)
  function text(ctx, s, x, y, col, sc) {
    sc = sc || 1; ctx.fillStyle = col;
    for (var i = 0; i < s.length; i++, x += 4 * sc) {
      var c = s[i], a = ACC[c];
      if (a) { ctx.fillRect(x, y - 2 * sc, sc, sc); ctx.fillRect(x + 2 * sc, y - 2 * sc, sc, sc); c = a; }
      var g = F[c]; if (!g) continue;
      for (var k = 0; k < 15; k++) if (g[k] === 'X') ctx.fillRect(x + (k % 3) * sc, y + ((k / 3) | 0) * sc, sc, sc);
    }
  }
  function width(s, sc) { return (s.length * 4 - 1) * (sc || 1); }
  function center(ctx, s, y, col, sc) { text(ctx, s, (G.W - width(s, sc)) >> 1, y, col, sc); }

  var full = [
    G.sprite(['..o..', '..o..', '.ooo.', '.ooo.', 'ooooo', 'ooooo', '.ooo.']),
    G.sprite(['.o...', '..o..', '.ooo.', '.ooo.', 'ooooo', 'ooooo', '.ooo.'])
  ];
  var empty = G.sprite(['..d..', '..d..', '.d.d.', 'd...d', 'd...d', 'd...d', '.ddd.']);

  G.hud = {
    msg: '', msgT: 0, win: false, winT: 0, text: text, width: width, center: center,
    queue: [], // weitere Meldungen nacheinander
    show: function (s) { this.msg = s; this.msgT = 120; },
    update: function () {
      if (this.msgT > 0) this.msgT--;
      else if (this.queue.length) this.show(this.queue.shift());
      if (this.win && ++this.winT > 30 && G.input.pressed('jump')) { this.win = false; G.menu.toTitle(); }
    },
    draw: function (ctx) {
      var p = G.player, i;
      for (i = 0; i < (p ? p.maxGlut : 4); i++) {
        var on = p && i < p.glut;
        G.drawSprite(ctx, on ? full[((G.time >> 3) + i) & 1] : empty, 4 + i * 8, 4 + (on && ((G.time + i * 5) % 40 < 4) ? 1 : 0));
      }
      if (this.msgT > 0 && (this.msgT > 20 || (this.msgT >> 2) & 1)) center(ctx, this.msg, 22, G.C.GLUT);
      if (G.boss && G.boss.hud) G.boss.hud(ctx);
      if (this.win) {
        ctx.fillStyle = G.C.BG; var wy = (G.H - 144) >> 1; ctx.fillRect(0, wy + 48, G.W, 48);
        center(ctx, 'LEVEL GESCHAFFT', wy + 60, G.C.GLUT);
        if (this.winT > 30 && (G.time >> 5) & 1) center(ctx, 'SPRUNG', wy + 78, G.C.WHITE);
      }
    }
  };
})();
