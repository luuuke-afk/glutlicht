'use strict';
// Spieler: Laternentraeger. Werte in px pro Step (60 Hz). Hitbox 6x10, Sprite 8x12.
(function () {
  var K = G.PHYS = {
    RUN: 1.5, ACC: 0.4, DEC: 0.5, TURN: 0.7, AIR_ACC: 0.25, AIR_DEC: 0.1,
    GRAV: 0.22, FALL_GRAV: 0.3, HANG: 0.55, MAXFALL: 4.5,
    JUMP: 4.0, CUT: 0.4, COYOTE: 6, BUFFER: 7,
    ATK: 14, ATK_ACTIVE: 7, ATK_CD: 3, ATK_BUF: 6, POGO: 3.7, RECOIL: 1.4,
    INV: 70, STUN: 14,
    DJUMP: 3.6, BOUNCE: 6.0, DASH_SPD: 4.0, DASH_T: 10, DASH_CD: 20,
    GLIDE: 0.6, SLIDE: 1.5, WCOY: 6, WJ_VX: 1.5, WJ_VY: 3.8, WJ_LOCK: 9, WJ_ACC: 0.06,
    SLAM_HOLD: 10, SLAM_WAIT: 5, SLAM_V: 5.5, CHARGE: 18, SHOT_V: 3.2, SHOT_T: 40
  };
  // GLIMM, Russgeist: Sprite 12x14, Koerper Spalten 4..11 (nach rechts), Schwanz+Laterne links. Fuesse = Hitbox-Boden.
  var HEAD = ['.....w.w....', '......w.w...', '.....wwwwww.', '....wkkkkkkw', '....wkwwkwww', '....wkwwkwww', '....wkkkkkkw'];
  var HEADD = HEAD.slice(0, 4).concat(['....wkkkkkkw', '....wkwwkwww', '....wkwwkwww']);
  var HEADH = HEAD.slice(0, 4).concat(['....wkkkkkkw', '....wkwwkwww', '....wkkkkkkw']);
  var LST = ['.....ww.ww..', '.....ww.ww..'], LA = ['.....ww..ww.', '....ww....ww'], LB = ['.....wwww...', '.....wwww...'],
    LC = ['....ww..ww..', '...ww....ww.'], LJ = ['.....wwww...', '............'], LF = ['....w....w..', '...w......w.'],
    LW = ['....ww..ww..', '..........w.'];
  var TI = { y: 5, r: ['.ww.', 'w..w', 'w...', '.w..', '.w..', '.oo.', '.oo.', '.dd.'] },
    TI2 = { y: 6, r: TI.r }, TR1 = { y: 7, r: ['...w', '.ww.', 'w...', 'oo..', 'oo..', 'dd..'] },
    TR2 = { y: 6, r: TR1.r }, TJ = { y: 9, r: ['...w', '..w.', '.w..', '.oo.', '.dd.'] },
    TW = { y: 9, r: ['...w', '..w.', '..w.', '.oo.', '.dd.'] },
    TF = { y: 3, r: ['oo..', 'oo..', '.w..', '.w..', '..w.', '...w'] }, TA = { y: 9, r: ['ooww', 'dd..'] };
  // o: head, short (Atem-Stauchung), legs, tail. Rueckgabe: [Kern dunkel, Kern hell] (+ .rows fuer Nachbild)
  function FR(o) {
    var out = [];
    for (var c = 0; c < 2; c++) {
      var g = []; for (var y = 0; y < 14; y++) g.push('............'.split(''));
      var st = function (rows, y0) {
        for (var j = 0; j < rows.length; j++) for (var i = 0; i < 12 && i < rows[j].length; i++)
          if (rows[j][i] !== '.' && y0 + j < 14) g[y0 + j][i] = rows[j][i];
      };
      st(o.tail.r, o.tail.y);
      st(o.head || HEAD, o.short ? 1 : 0);
      var t = c ? 'oo' : 'dd', u = c ? 'ow' : 'oo';
      var b = ['....wkk' + t + 'kkw', '....wkk' + u + 'kkw'];
      if (!o.short) b.push('....wkkkkkkw');
      b.push('.....wkkkkw.', '......wwww..');
      st(b, o.short ? 8 : 7);
      st(o.legs, 12);
      var rows = g.map(function (r) { return r.join(''); });
      if (!c) out.rows = rows;
      out.push(G.sprite(rows));
    }
    return out;
  }
  var S = {
    idle: [FR({ legs: LST, tail: TI }), FR({ short: 1, legs: LST, tail: TI2 })],
    run: [FR({ legs: LA, tail: TR1 }), FR({ legs: LB, tail: TR2 }), FR({ legs: LC, tail: TR1 }), FR({ legs: LB, tail: TR2 })],
    jump: FR({ legs: LJ, tail: TJ }), fall: FR({ legs: LF, tail: TF }), wall: FR({ legs: LW, tail: TW }),
    atk: FR({ legs: LA, tail: TA }), atkD: FR({ head: HEADD, legs: LST, tail: TF }),
    hurt: FR({ head: HEADH, legs: LF, tail: TF }),
    glide: FR({ legs: ['..wwwwwwww..', '.w........w.'], tail: TA })
  };
  G.playerSprites = S; // fuer Abspann u. a.
  S.ghost = G.sprite(S.idle[0].rows.map(function (r) { return r.replace(/[^.]/g, 'd'); }));
  // Flammenklinge: orange Bogen, innen heiss (weiss)
  var slash = ['...dooo.....', '.....wwooo..', '.......wwoo.', '........wwoo', '.........wwo',
    '.........wwo', '........wwoo', '.......wwoo.', '.....wwooo..', '...dooo.....'];
  S.slash = G.sprite(slash);       // 12x10, nach vorne
  S.slashD = G.sprite(G.rot(slash)); // 10x12, nach unten

  var P = G.player = {
    x: 0, y: 0, w: 6, h: 10, vx: 0, vy: 0, face: 1, ground: false,
    abilities: {}, wallDir: 0, wallCoy: 0, wjLock: 0, sliding: false,
    glut: 4, maxGlut: 4, inv: 0, stun: 0, dead: 0,
    coyote: 0, jbuf: 0, abuf: 0, atk: 0, cd: 0, atkDown: false, hits: [], cut: false, anim: 0,
    dashT: 0, dashCd: 0, dashDir: 1, airDash: false, djump: false, gliding: false, tapDir: 0, tapT: 0, dashReq: false, ghosts: [],
    hold: 0, holdT: 0, slam: 0, shots: [], // hold: 1 = Hieb am Boden gehalten (Glutwurf laden), 2 = in der Luft (Glutstampfer)
    respawnX: 0, respawnY: 0, safeX: 0, safeY: 0,

    // (px,py) = linke obere Ecke einer Kachel (wie Spawn-Koordinaten); Fuesse auf Kachelboden
    setRespawn: function (px, py) { this.respawnX = px + 1; this.respawnY = py + G.T - this.h; },
    reset: function (px, py) { this.setRespawn(px, py); this.revive(); },
    revive: function () {
      this.x = this.safeX = this.respawnX; this.y = this.safeY = this.respawnY;
      this.maxGlut = this.abilities.glutherz4 ? 8 : this.abilities.glutherz3 ? 7 : this.abilities.glutherz2 ? 6 : this.abilities.glutherz ? 5 : 4; this.vx = this.vy = 0; this.glut = this.maxGlut; this.inv = 30; this.stun = this.dead = this.atk = this.cd = 0;
      this.jbuf = this.abuf = 0; this.ground = false; this.wallCoy = this.wjLock = 0; this.sliding = false;
      this.dashT = this.dashCd = this.tapT = 0; this.airDash = false; this.djump = false; this.gliding = false; this.dashReq = false; this.ghosts = [];
      this.hold = this.holdT = this.slam = 0; this.shots = [];
    },

    update: function () {
      if (this.dead) { if (--this.dead === 0) (G.restartLevel || this.revive.bind(this))(); return; }
      var I = G.input, W = G.world;
      if (this.inv > 0) this.inv--;
      var dir = (I.held('right') ? 1 : 0) - (I.held('left') ? 1 : 0);
      if (this.stun > 0) { this.stun--; dir = 0; }

      // Dash: Doppeltipp (2. Druck gleicher Richtung innerhalb 12 Steps) oder Shift/C
      var ab = this.abilities, wall = 0, dd = 0;
      if (W.crumbleUpdate) W.crumbleUpdate(this);
      if (this.dashCd > 0) this.dashCd--;
      // Doppeltipp-Fenster zaehlt erst ab Loslassen (Finger-Tipp dauert am Handy ~6 Steps), Halten max. 15 Steps
      if (this.tapT > 0 && !(I.held(this.tapDir > 0 ? 'right' : 'left') && ++this.tapHold < 15)) this.tapT--;
      var tl = I.pressed('left'), tr = I.pressed('right');
      if (tl || tr) { var td = tr ? 1 : -1; if (this.tapDir === td && this.tapT > 0) { dd = td; this.tapT = 0; } else { this.tapDir = td; this.tapT = 12; this.tapHold = 0; } }
      if (this.dashReq) { dd = dd || this.face; this.dashReq = false; }
      var sideWall = !W.free({ x: this.x + 1, y: this.y, w: this.w, h: this.h }) || !W.free({ x: this.x - 1, y: this.y, w: this.w, h: this.h });
      if (this.ground || (sideWall && ab.walljump)) { this.airDash = false; this.djump = false; } // Wand frischt nur mit Wandsprung auf (sonst Doppelsprung-Endlosklettern)
      if (dd && ab.dash && !this.slam && !this.dashT && !this.dashCd && !this.stun && (this.ground || !this.airDash)) {
        this.dashHit = []; this.dashT = K.DASH_T; this.dashCd = K.DASH_T + K.DASH_CD; this.dashDir = dd; this.face = dd; this.atk = 0;
        if (!this.ground) this.airDash = true;
        G.fx.burst(this.x + 3 - dd * 3, this.y + 7, G.C.WHITE, 5, 0.9); G.sfx('dash');
      }
      var dashing = this.dashT > 0;
      if (dashing) { this.dashT--; dir = 0; this.vx = this.dashDir * K.DASH_SPD; this.vy = 0; this.wjLock = 0;
        if (G.time % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, f: this.dashDir < 0, t: 10 }); }
      for (var gi = this.ghosts.length - 1; gi >= 0; gi--) if (--this.ghosts[gi].t <= 0) this.ghosts.splice(gi, 1);

      // Horizontal: schnell beschleunigen, schnell bremsen, sofort wenden
      // Wandkontakt (nur mit Faehigkeit, in der Luft): Rutschen nur mit Richtung zur Wand,
      // Wandsprung auch ohne (Zickzack im Schacht nur mit SPRUNG, ohne Pfeil-Wechsel)
      var touch = 0;
      if (ab.walljump && !this.ground) {
        if (dir && !W.free({ x: this.x + dir, y: this.y, w: this.w, h: this.h })) wall = touch = dir;
        else if (!W.free({ x: this.x + 1, y: this.y, w: this.w, h: this.h })) touch = 1;
        else if (!W.free({ x: this.x - 1, y: this.y, w: this.w, h: this.h })) touch = -1;
      }
      if (touch) { this.wallDir = touch; this.wallCoy = K.WCOY; } else this.wallCoy = this.ground ? 0 : Math.max(0, this.wallCoy - 1);
      if (this.wjLock > 0) this.wjLock--;
      if (this.ground || wall || dashing) this.wjFly = false; // nach Wandsprung ohne Pfeil: Schwung bis zur naechsten Wand halten
      var acc = this.ground ? (dir ? (this.vx * dir < 0 ? K.TURN : K.ACC) : K.DEC) : (dir ? (this.wjLock ? K.WJ_ACC : K.AIR_ACC) : (this.wjLock || this.wjFly ? 0 : K.AIR_DEC));
      if (!dashing) this.vx = G.approach(this.vx, dir * K.RUN, acc);
      if (dir && this.atk <= 0) this.face = dir;

      // Sprung: Coyote-Time + Puffer, variabel hoch
      this.coyote = this.ground ? K.COYOTE : Math.max(0, this.coyote - 1);
      this.jbuf = I.pressed('jump') ? K.BUFFER : Math.max(0, this.jbuf - 1);
      if (dashing || this.slam) { /* Sprung erst nach Dash/Stampfer (Puffer laeuft weiter) */ }
      else if (this.jbuf && this.coyote && !this.stun) {
        this.gliding = false; this.vy = -K.JUMP; this.jbuf = this.coyote = 0; this.ground = false; this.cut = true;
        G.fx.burst(this.x + 3, this.y + this.h, G.C.WHITE, 3, 0.6); G.sfx('jump');
      }
      else if (this.jbuf && this.wallCoy && !this.ground && !this.stun && ab.walljump) {
        var wd = this.wallDir;
        this.gliding = false; this.vx = -wd * K.WJ_VX; this.vy = -K.WJ_VY; this.face = -wd; this.wjLock = K.WJ_LOCK; this.wjFly = true;
        this.jbuf = this.wallCoy = this.coyote = 0; this.cut = true;
        G.fx.burst(this.x + (wd > 0 ? this.w : 0), this.y + 5, G.C.WHITE, 4, 0.8); G.sfx('walljump');
      }
      else if (this.jbuf && ab.djump && !this.djump && !this.ground && !this.stun && this.vy > -K.DJUMP) { // nie langsamer machen (Feder/Pogo-Schwung bleibt)
        this.gliding = false; this.vy = -K.DJUMP; this.jbuf = this.coyote = 0; this.djump = true; this.cut = true;
        for (var ri = 0; ri < 8; ri++) { var ra = ri * 0.785; G.fx.list.push({ x: this.x + 3 + Math.cos(ra) * 4, y: this.y + this.h + Math.sin(ra) * 1.5, vx: Math.cos(ra) * 0.8, vy: Math.sin(ra) * 0.3, life: 18, c: G.C.GLUT }); }
        G.sfx('djump');
      }
      if (this.cut && this.vy < 0 && !I.held('jump') && !this.wjLock) { this.vy *= K.CUT; this.cut = false; } // wjLock: Wandsprung hat Mindesthoehe (kurzes Tippen am Handy)
      if (this.vy >= 0) this.cut = false;
      if (!dashing) {
      var g = this.vy > 0 ? K.FALL_GRAV : K.GRAV;
      if (Math.abs(this.vy) < 0.6 && I.held('jump')) g *= K.HANG;
      this.vy = Math.min(this.vy + g, K.MAXFALL);
      // Gleiten: Sprung halten beim Fallen (mit Doppelsprung: erst nach dessen Nutzung)
      if (!ab.glide || this.ground || this.stun || !I.held('jump')) this.gliding = false;
      else if (this.vy > 0 && (!ab.djump || this.djump)) this.gliding = true;
      if (this.gliding && this.vy > K.GLIDE) this.vy = K.GLIDE;
      this.sliding = !!wall && this.vy > 0 && !(this.atk > 0 && this.atkDown);
      if (this.sliding) {
        this.vy = Math.min(this.vy, K.SLIDE);
        if (G.time % 7 === 0) G.fx.burst(this.x + (wall > 0 ? this.w : 0), this.y + 2, G.C.WHITE, 1, 0.4);
      }
      } else { this.sliding = false; this.gliding = false; }

      // Angriff: am Boden nach vorne, in der Luft nach unten
      this.abuf = I.pressed('attack') ? K.ATK_BUF : Math.max(0, this.abuf - 1);
      if (this.cd > 0) this.cd--;
      if (this.atk > 0) this.atk--;
      if (this.abuf && !this.cd && !this.stun && !dashing && !this.slam) {
        this.atk = K.ATK; this.cd = K.ATK + K.ATK_CD; this.abuf = 0; this.hits = []; this.atkDown = !this.ground; G.sfx('slash');
      }

      // Hieb halten: am Boden laden -> loslassen = Glutwurf; in der Luft = Glutstampfer
      if (I.pressed('attack') && !this.slam) { this.hold = this.ground ? 1 : 2; this.holdT = 0; } // auch waehrend der Hieb-Pause
      if (this.hold === 2 && this.ground) { this.hold = 1; this.holdT = 0; } // gelandet und weiter gehalten: laden
      if (this.hold) {
        if (this.stun) this.hold = 0;
        else if (I.held('attack')) {
          this.holdT++;
          if (this.hold === 1 && ab.wurf && this.holdT === K.CHARGE) G.sfx('select');
          if (this.hold === 2 && ab.slam && this.holdT >= K.SLAM_HOLD && !dashing) {
            this.hold = 0; this.slam = 1; this.atkDown = true; this.atk = 0; this.hits = []; G.sfx('dash');
          }
        } else {
          if (this.hold === 1 && ab.wurf && this.holdT >= K.CHARGE) this.throwGlut();
          this.hold = 0;
        }
      }
      if (this.slam) { // kurz schweben, dann senkrecht hinab
        this.slam++; this.vx = 0; this.vy = this.slam > K.SLAM_WAIT ? K.SLAM_V : 0;
        this.gliding = this.sliding = this.cut = false; this.wjLock = 0; this.wjFly = false;
        if (this.vy && G.time % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, f: this.face < 0, t: 8 });
      }

      // Kristallbrecher: Dash zerschlaegt Kristallwaende k und schadet Gegnern (1x pro Dash)
      if (dashing && ab.breaker) {
        W.breakAt(this, this.dashDir, Math.abs(this.vx) + 1);
        var self = this, db = { x: this.x - 2, y: this.y, w: this.w + 4, h: this.h };
        G.entities.list.forEach(function (e) {
          if (e.dead || e.hp === undefined || e.damage || e.title || !G.overlap(db, e) || self.dashHit.indexOf(e) >= 0) return;
          self.dashHit.push(e); G.hurtEnemy(e);
        });
      }
      // Bewegen + Kollision (mit Ecken-Korrektur beim Kopfstoss)
      if (W.moveX(this, this.vx)) { this.vx = 0; this.dashT = 0; }
      else if (dashing && !this.dashT) this.vx = this.dashDir * K.RUN;
      if (this.vy < 0 && !W.free({ x: this.x, y: this.y + this.vy, w: this.w, h: this.h })) {
        var d = [1, -1, 2, -2, 3, -3];
        for (var i = 0; i < 6; i++) if (W.free({ x: this.x + d[i], y: this.y + this.vy, w: this.w, h: this.h }) &&
          W.free({ x: this.x + d[i], y: this.y, w: this.w, h: this.h })) { this.x += d[i]; break; }
      }
      var air = !this.ground, fall = this.vy; this.fallVy = fall;
      var pf = this.y + this.h; this.ground = false;
      if (W.moveY(this, this.vy)) {
        if (this.vy > 0) { this.ground = true; if (air && fall > 2.5) G.fx.burst(this.x + 3, this.y + this.h, G.C.WHITE, 4, 0.7); }
        this.vy = 0;
      }
      // Bewegliche Plattformen (nur von oben fest)
      if (!this.ground && fall >= 0) {
        var EL = G.entities.list, nf = this.y + this.h;
        for (var pi = 0; pi < EL.length; pi++) {
          var pl = EL[pi];
          if (pl.plat && !pl.dead && this.x + this.w > pl.x && this.x < pl.x + pl.w && pf <= pl.y + 1 && nf >= pl.y) {
            this.y = pl.y - this.h; this.vy = 0; this.ground = true; if (air && fall > 2.5) G.fx.burst(this.x + 3, nf, G.C.WHITE, 4, 0.7); break;
          }
        }
      }
      if (this.slam && this.ground) this.slamLand();
      if (Math.abs(this.vx) > 0.3 && this.ground) this.anim++; else this.anim = 0;

      // Stege: nur von oben fest
      if (!this.ground && fall >= 0) {
        var pt = W.plank(this.x, this.w, pf, this.y + this.h);
        if (pt >= 0) { this.y = pt - this.h; this.vy = 0; this.ground = true; if (air && fall > 2.5) G.fx.burst(this.x + 3, pt, G.C.WHITE, 4, 0.7); if (this.slam) this.slamLand(); }
      }

      // Pogo auf Stacheln
      var box = this.attackBox();
      if (box && this.atkDown && W.spikeIn(box)) { G.fx.burst(this.x + 3, box.y + box.h - 3, G.C.GLUT, 6); this.pogo(); }

      // Sicherer Punkt (fuer Stachel-Respawn) und Gefahren
      // nur fester Fels (1) oder Kristallwand (6) zaehlt: Broeckelsteine (3) und Schalterbloecke (4/5) koennen verschwinden
      var fy = Math.floor((this.y + this.h + 1) / G.T), ta = W.tile(Math.floor(this.x / G.T), fy), tb = W.tile(Math.floor((this.x + this.w - 0.01) / G.T), fy);
      if (this.ground && (ta === 1 || ta === 6) && (tb === 1 || tb === 6) &&
        !W.spikeIn({ x: this.x - 8, y: this.y, w: this.w + 16, h: this.h + 2 })) { this.safeX = this.x; this.safeY = this.y; }
      if (W.spikeIn(this) || this.y > W.h * G.T + 16) this.hazard();
    },

    // Aktive Hieb-Hitbox oder null
    attackBox: function () {
      if (this.slam) return this.slam > K.SLAM_WAIT ? { x: this.x - 3, y: this.y + this.h - 2, w: 12, h: 12 } : null;
      if (this.atk <= K.ATK - K.ATK_ACTIVE) return null;
      if (this.atkDown) return { x: this.x - 2, y: this.y + this.h - 2, w: 10, h: 13 };
      return { x: this.face > 0 ? this.x + this.w - 1 : this.x - 12, y: this.y - 1, w: 13, h: 11 };
    },
    // Fuer Gegner: true genau einmal pro Hieb, wenn e getroffen wird (loest Pogo/Rueckstoss + Hitstop aus)
    hitTest: function (e) {
      if (this.shotAt(e)) { G.freeze = Math.max(G.freeze, 2); return true; }
      var b = this.attackBox();
      if (!b || this.hits.indexOf(e) >= 0 || !G.overlap(b, e)) return false;
      this.hits.push(e);
      if (this.slam && e.hp > 1 && !e.title) e.hp--; // Stampfer: doppelter Schaden
      if (this.atkDown) this.pogo(); else this.vx = -this.face * K.RECOIL;
      G.freeze = Math.max(G.freeze, 3); G.sfx('hit');
      G.fx.burst(e.x + e.w / 2, e.y + e.h / 2, G.C.GLUT, 6);
      return true;
    },
    // Glutwurf: Feuerball geradeaus (ca. 16 Kacheln), trifft alles, was ein Hieb trifft, und Glutschloesser
    throwGlut: function () {
      var f = this.face, self = this, s = {
        x: f > 0 ? this.x + this.w - 2 : this.x - 3, y: this.y + 2, w: 5, h: 4, t: 0, light: 26, shot: true,
        update: function () {
          this.x += f * K.SHOT_V;
          if (G.time % 3 === 0) G.fx.burst(this.x + 2, this.y + 2, G.C.DARK, 1, 0.4);
          if (++this.t > K.SHOT_T || !G.world.free(this)) { this.dead = true; G.fx.burst(this.x + 2, this.y + 2, G.C.GLUT, 6, 1.2); }
        },
        draw: function (ctx) {
          var x = Math.round(this.x), y = Math.round(this.y);
          ctx.fillStyle = G.C.GLUT; ctx.fillRect(x, y, 5, 4); ctx.fillRect(f > 0 ? x - 2 : x + 5, y + 1, 2, 2);
          ctx.fillStyle = G.C.WHITE; ctx.fillRect(x + 1 + ((this.t >> 1) & 1), y + 1, 2, 2);
        }
      };
      this.shots = this.shots.filter(function (q) { return !q.dead; }); this.shots.push(s); G.entities.add(s);
      this.vx -= f * 0.8; G.fx.burst(s.x + 2, s.y + 2, G.C.GLUT, 5, 1); G.sfx('throw');
    },
    // true, wenn ein Feuerball e trifft (Feuerball erlischt)
    shotAt: function (e) {
      for (var i = 0; i < this.shots.length; i++) {
        var s = this.shots[i];
        if (s.dead || !G.overlap(s, e)) continue;
        s.dead = true; G.sfx('hit'); G.fx.burst(s.x + 2, s.y + 2, G.C.GLUT, 8, 1.4); return true;
      }
      return false;
    },
    // Glutstampfer landet: morscher Boden bricht (Fall geht weiter), sonst Druckwelle
    slamLand: function () {
      if (G.world.smash(this)) { this.ground = false; this.vy = K.SLAM_V; return; }
      var self = this, fy = this.y + this.h;
      this.slam = 0; this.cd = 10; G.cam.shake = Math.max(G.cam.shake, 8); G.sfx('slam');
      for (var i = -1; i < 2; i += 2) G.fx.burst(this.x + 3 + i * 7, fy - 1, G.C.GLUT, 8, 1.8);
      G.entities.list.forEach(function (e) {
        if (e.dead || e.hp === undefined || e.damage || e.title || Math.abs(e.x + e.w / 2 - self.x - 3) > 24 || Math.abs(e.y + e.h - fy) > 10) return;
        G.hurtEnemy(e);
      });
    },
    bounce: function () {
      this.slam = this.hold = 0;
      this.vy = -K.BOUNCE; this.cut = false; this.coyote = this.jbuf = 0; this.ground = false; this.djump = false;
      this.atk = Math.min(this.atk, K.ATK - K.ATK_ACTIVE); this.cd = Math.min(this.cd, 4);
    },
    pogo: function () {
      this.slam = 0; if (this.hold === 2) this.hold = 0; // gehaltene Taste loest nach Pogo keinen Stampfer aus
      this.vy = -K.POGO; this.cut = false; this.coyote = this.jbuf = 0;
      this.atk = Math.min(this.atk, K.ATK - K.ATK_ACTIVE); this.cd = Math.min(this.cd, 4);
      G.freeze = Math.max(G.freeze, 2); G.sfx('pogo');
    },
    // Schaden von Gegner an Position fromX. Rueckgabe: true wenn Schaden genommen.
    hurt: function (fromX, dmg) {
      if (this.inv > 0 || this.dead) return false;
      this.glut -= dmg || 1;
      G.fx.burst(this.x + 3, this.y + 5, G.C.GLUT, 10, 2);
      G.freeze = 6; G.cam.shake = 10; G.sfx('hurt');
      if (this.glut <= 0) { this.die(); return true; }
      this.inv = K.INV; this.stun = K.STUN; this.atk = 0; this.dashT = 0; this.slam = this.hold = 0;
      this.vx = (this.x + this.w / 2 < fromX ? -1 : 1) * 2.2; this.vy = -2.4; this.cut = false;
      return true;
    },
    // Stacheln / Absturz: -1 Glut, zurueck zum letzten sicheren Boden
    hazard: function () {
      if (!this.inv) this.glut--;
      G.fx.burst(this.x + 3, this.y + 5, G.C.GLUT, 10, 2);
      G.cam.shake = 8; G.sfx('hurt');
      if (this.glut <= 0) return this.die();
      this.x = this.safeX; this.y = this.safeY; this.vx = this.vy = 0; this.atk = 0; this.dashT = 0; this.slam = this.hold = 0;
      this.inv = K.INV; G.freeze = 12;
    },
    die: function () {
      this.glut = 0; this.dead = 60; this.vx = this.vy = 0;
      G.fx.burst(this.x + 3, this.y + 5, G.C.GLUT, 24, 2.5);
      G.fx.burst(this.x + 3, this.y + 5, G.C.WHITE, 12, 1.5);
    },

    draw: function (ctx) {
      if (this.dead) return;
      for (var gi = 0; gi < this.ghosts.length; gi++) { var gh = this.ghosts[gi]; G.drawSprite(ctx, S.ghost, gh.x - (gh.f ? 1 : 5), gh.y + this.h - 14, gh.f); }
      var f = this.face < 0, x = this.x - (f ? 1 : 5), y = this.y + this.h - 14;
      var act = this.atk > K.ATK - K.ATK_ACTIVE || this.slam > K.SLAM_WAIT;
      if (act) {
        var b = this.attackBox();
        if (this.atkDown) G.drawSprite(ctx, S.slashD, b.x, b.y + 1, false);
        else G.drawSprite(ctx, S.slash, b.x + (f ? 0 : 1), b.y, f);
      }
      if (this.inv > 0 && (this.inv >> 2) & 1) return; // Blinken
      var s = this.stun > 0 ? S.hurt : this.slam ? S.atkD : this.atk > 0 ? (this.atkDown ? S.atkD : S.atk) : this.sliding && !this.ground ? S.wall :
        !this.ground ? (this.gliding ? S.glide : this.vy < 0 ? S.jump : S.fall) : this.anim ? S.run[(this.anim >> 2) & 3] : S.idle[(G.time >> 5) & 1];
      G.drawSprite(ctx, s[(G.time >> 4) & 1], x, y, f);
      if (this.hold === 1 && this.abilities.wurf && this.holdT > 6) { // Glutball laedt vor der Brust
        var q = this.holdT >= K.CHARGE, z = q ? 4 : 2, bx = Math.round(f ? this.x - 5 : this.x + this.w + 1), by = Math.round(this.y + 4 - z / 2);
        ctx.fillStyle = q && (G.time >> 2) & 1 ? G.C.WHITE : G.C.GLUT; ctx.fillRect(bx, by, z, z);
      }
    }
  };
  // Debug: Taste 1 = Wandsprung, 2 = Dash. Shift/C = Dash (PC)
  addEventListener('keydown', function (e) {
    if (e.repeat) return;
    if (e.code === 'Digit1') P.abilities.walljump = !P.abilities.walljump;
    else if (e.code === 'Digit2') P.abilities.dash = !P.abilities.dash;
    else if (e.code === 'Digit7') P.abilities.glide = !P.abilities.glide;
    else if (e.code === 'Digit9') P.abilities.breaker = !P.abilities.breaker;
    else if (e.code === 'Digit3') P.abilities.slam = !P.abilities.slam;
    else if (e.code === 'Digit4') P.abilities.wurf = !P.abilities.wurf;
    else if (e.code === 'Digit5') P.abilities.djump = !P.abilities.djump;
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') P.dashReq = true;
  });
})();
