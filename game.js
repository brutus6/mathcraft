/* MathCraft — a blocky mining & crafting game for practising the 2–12 times tables.
 * Everything (art, sounds, world) is generated in code. Progress is saved in localStorage. */
(function () {
  'use strict';

  // ================= utilities =================
  var $ = function (s) { return document.querySelector(s); };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mulberry(seed) { var a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function h2(x, y, s) { var h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise1(x, s) { var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h2(i, 0, s), h2(i + 1, 0, s), u); }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('mc.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('mc.' + k, JSON.stringify(v)); } catch (e) { } }
  };

  // ================= blocks, items, recipes =================
  var W = 160, H = 80;
  var B = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, COAL: 4, IRON: 5, GOLD: 6, DIAMOND: 7, BEDROCK: 8, LOG: 9, LEAVES: 10, PLANKS: 11, TORCH: 12, LADDER: 13 };
  var BLOCK = [];
  function def(id, o) { BLOCK[id] = Object.assign({ solid: true, tier: 0, tables: [2, 5, 10], drop: null, name: '', instant: false }, o); }
  def(B.AIR, { solid: false, name: 'Air' });
  def(B.GRASS, { name: 'Grass', drop: 'dirt' });
  def(B.DIRT, { name: 'Dirt', drop: 'dirt' });
  def(B.STONE, { name: 'Stone', drop: 'stone', tier: 1, tables: [3, 4, 11] });
  def(B.COAL, { name: 'Coal ore', drop: 'coal', tier: 1, tables: [3, 4] });
  def(B.IRON, { name: 'Iron ore', drop: 'iron', tier: 2, tables: [6, 7] });
  def(B.GOLD, { name: 'Gold ore', drop: 'gold', tier: 3, tables: [8, 9] });
  def(B.DIAMOND, { name: 'Diamond ore', drop: 'diamond', tier: 3, tables: [12], hard: true });
  def(B.BEDROCK, { name: 'Bedrock', tier: 99 });
  def(B.LOG, { name: 'Log', drop: 'log' });
  def(B.LEAVES, { name: 'Leaves', drop: 'leaves', tables: [2, 10] });
  def(B.PLANKS, { name: 'Planks', drop: 'planks' });
  def(B.TORCH, { name: 'Torch', drop: 'torch', solid: false, instant: true });
  def(B.LADDER, { name: 'Ladder', drop: 'ladder', solid: false, instant: true });

  var ITEMS = {
    dirt: { name: 'Dirt', block: B.DIRT }, stone: { name: 'Stone', block: B.STONE }, log: { name: 'Log', block: B.LOG },
    leaves: { name: 'Leaves', block: B.LEAVES }, planks: { name: 'Planks', block: B.PLANKS }, torch: { name: 'Torch', block: B.TORCH },
    ladder: { name: 'Ladder', block: B.LADDER }, stick: { name: 'Stick' }, coal: { name: 'Coal' }, iron: { name: 'Iron' },
    gold: { name: 'Gold' }, diamond: { name: 'Diamond' }, apple: { name: 'Apple', use: 'eat' }, slime: { name: 'Slimeball' },
    bench: { name: 'Crafting bench' }, bed: { name: 'Bed', use: 'sleep' },
    pick1: { name: 'Wooden pickaxe', tool: 1 }, pick2: { name: 'Stone pickaxe', tool: 2 }, pick3: { name: 'Iron pickaxe', tool: 3 }, pick4: { name: 'Diamond pickaxe', tool: 4 },
    crown: { name: 'Golden Crown' }
  };
  var TOOLNAME = ['your hands', 'a wooden pickaxe', 'a stone pickaxe', 'an iron pickaxe', 'a diamond pickaxe'];

  var RECIPES = [
    { id: 'planks', out: 'planks', n: 4, need: { log: 1 }, q: 1, tables: [2], desc: 'Chop a log into 4 planks' },
    { id: 'stick', out: 'stick', n: 4, need: { planks: 2 }, q: 1, tables: [2, 10], desc: 'Handles for tools' },
    { id: 'bench', out: 'bench', n: 1, need: { planks: 4 }, q: 2, tables: [5], once: true, desc: 'Unlocks tools and more' },
    { id: 'pick1', out: 'pick1', n: 1, need: { planks: 3, stick: 2 }, bench: true, q: 3, tables: [2, 5, 10], once: true, desc: 'Mines stone and coal' },
    { id: 'pick2', out: 'pick2', n: 1, need: { stone: 3, stick: 2 }, bench: true, q: 3, tables: [3, 4], once: true, desc: 'Mines iron' },
    { id: 'torch', out: 'torch', n: 4, need: { coal: 1, stick: 1 }, q: 1, tables: [3, 4], desc: 'Lights up dark caves' },
    { id: 'ladder', out: 'ladder', n: 3, need: { stick: 3 }, bench: true, q: 1, tables: [3, 11], desc: 'Climb up and down shafts' },
    { id: 'bed', out: 'bed', n: 1, need: { planks: 3, leaves: 3 }, bench: true, q: 2, tables: [4, 11], once: true, desc: 'Sleep through the night' },
    { id: 'pick3', out: 'pick3', n: 1, need: { iron: 3, stick: 2 }, bench: true, q: 4, tables: [6, 7], once: true, desc: 'Mines gold and diamonds' },
    { id: 'pick4', out: 'pick4', n: 1, need: { diamond: 3, stick: 2 }, bench: true, q: 5, tables: [8, 9, 12], once: true, desc: 'Double drops from every ore!' },
    { id: 'crown', out: 'crown', n: 1, need: { gold: 5, diamond: 2 }, bench: true, q: 8, tables: [6, 7, 8, 9, 12], hard: true, once: true, desc: 'The ultimate MathCraft trophy' }
  ];

  var SHIRTS = [{ c: '#2f7de0', lv: 1 }, { c: '#d63c3c', lv: 1 }, { c: '#3aa845', lv: 2 }, { c: '#8e4fd6', lv: 3 }, { c: '#f08a1c', lv: 4 }, { c: '#e85aa8', lv: 5 }, { c: '#1e1e1e', lv: 6 }, { c: '#1fc6c6', lv: 7 }, { c: '#f5c518', lv: 9 }];
  var HELMETS = [{ c: '#f5c518', lv: 1 }, { c: '#e04848', lv: 2 }, { c: '#dfe6f0', lv: 4 }, { c: '#5ff0e6', lv: 6 }, { c: '#8e4fd6', lv: 8 }, { c: '#1e1e1e', lv: 10 }];

  // ================= profile (learning progress, kept across worlds) =================
  var ALL_TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  var P = Object.assign({
    name: '', look: { shirt: SHIRTS[0].c, helmet: HELMETS[0].c }, xp: 0, level: 1, facts: {}, review: [], qCount: 0,
    stats: { answered: 0, correct: 0, fast: 0, playMs: 0, bestCombo: 0 },
    settings: { tables: ALL_TABLES.slice(), sound: true, slimeTimer: true }, crowned: false
  }, store.get('profile', {}));
  P.settings = Object.assign({ tables: ALL_TABLES.slice(), sound: true, slimeTimer: true }, P.settings);
  function saveProfile() { store.set('profile', P); }

  // ================= world =================
  var T = new Uint8Array(W * H), SURF = new Int16Array(W);
  var SKY = new Uint8Array(W * H), BLK = new Uint8Array(W * H);
  var S = null; // world save state

  function idx(x, y) { return y * W + x; }
  function tileAt(x, y) { if (x < 0 || x >= W || y >= H) return B.BEDROCK; if (y < 0) return B.AIR; return T[idx(x, y)]; }
  function solidAt(x, y) { if (x < 0 || x >= W || y >= H) return true; if (y < 0) return false; return BLOCK[T[idx(x, y)]].solid; }

  function genWorld(seed) {
    var r = mulberry(seed);
    T.fill(B.AIR);
    function heightAt(x) { return 22 + Math.round((noise1(x / 16, seed) - 0.5) * 12 + (noise1(x / 5, seed + 7) - 0.5) * 3); }
    for (var x = 0; x < W; x++) {
      var h = Math.abs(x - W / 2) <= 4 ? heightAt(W / 2) : heightAt(x);   // a flat spot to spawn on
      SURF[x] = h;
      var dirtDepth = 3 + (h2(x, 1, seed) > 0.5 ? 1 : 0);
      for (var y = h; y < H; y++) {
        var t = y === h ? B.GRASS : y <= h + dirtDepth ? B.DIRT : B.STONE;
        if (y >= H - 1 || (y === H - 2 && h2(x, y, seed) < 0.6) || (y === H - 3 && h2(x, y, seed + 1) < 0.25)) t = B.BEDROCK;
        T[idx(x, y)] = t;
      }
    }
    // caves
    for (var c = 0; c < 22; c++) {
      var cx = Math.floor(r() * W), cy = 34 + Math.floor(r() * (H - 42)), ang = r() * Math.PI * 2, len = 30 + Math.floor(r() * 50);
      for (var s = 0; s < len; s++) {
        ang += (r() - 0.5) * 0.8; cx += Math.cos(ang); cy += Math.sin(ang) * 0.6;
        var rad = 1 + (r() < 0.35 ? 1 : 0);
        for (var dx = -rad; dx <= rad; dx++) for (var dy = -rad; dy <= rad; dy++) {
          var tx = Math.round(cx + dx), ty = Math.round(cy + dy);
          if (tx < 1 || tx >= W - 1 || ty >= H - 3 || ty < SURF[clamp(tx, 0, W - 1)] + 8) continue;
          if (dx * dx + dy * dy <= rad * rad + 1) T[idx(tx, ty)] = B.AIR;
        }
      }
    }
    // ore veins: [block, count, min depth below surface, size]
    function vein(b, n, minDepth, size, nearSpawn) {
      for (var v = 0; v < n; v++) {
        var vx = nearSpawn ? W / 2 - 12 + Math.floor(r() * 24) : Math.floor(r() * W);
        var top = SURF[clamp(vx, 0, W - 1)] + minDepth;
        var vy = nearSpawn ? top + Math.floor(r() * 4) : top + Math.floor(r() * Math.max(1, H - 4 - top));
        var k = size[0] + Math.floor(r() * (size[1] - size[0] + 1));
        for (var i = 0; i < k; i++) {
          if (vx > 0 && vx < W && vy > 0 && vy < H && T[idx(vx, vy)] === B.STONE) T[idx(vx, vy)] = b;
          if (r() < 0.5) vx += r() < 0.5 ? -1 : 1; else vy += r() < 0.5 ? -1 : 1;
        }
      }
    }
    vein(B.COAL, 80, 5, [3, 7]); vein(B.COAL, 4, 5, [4, 6], true);
    vein(B.IRON, 50, 15, [3, 5]); vein(B.IRON, 2, 15, [3, 4], true);
    vein(B.GOLD, 26, 28, [2, 4]);
    vein(B.DIAMOND, 14, 42, [1, 3]);
    // trees
    for (var tx2 = 4; tx2 < W - 4; tx2 += 5 + Math.floor(r() * 5)) {
      if (Math.abs(tx2 - W / 2) < 3) continue;
      var gy = SURF[tx2];
      if (Math.abs(SURF[tx2 - 1] - gy) > 1 || Math.abs(SURF[tx2 + 1] - gy) > 1) continue;
      var th = 4 + Math.floor(r() * 2);
      for (var ly = gy - th - 2; ly <= gy - th + 1; ly++) for (var lx = tx2 - 2; lx <= tx2 + 2; lx++) {
        var edge = (Math.abs(lx - tx2) === 2) && (ly === gy - th - 2 || ly === gy - th + 1);
        if (!edge && ly >= 0 && T[idx(lx, ly)] === B.AIR) T[idx(lx, ly)] = B.LEAVES;
      }
      for (var k2 = 1; k2 <= th; k2++) T[idx(tx2, gy - k2)] = B.LOG;
      T[idx(tx2, gy)] = B.DIRT;
    }
    // one tree close to spawn so the first quest is quick
    var nt = W / 2 + 6, ngy = SURF[nt];
    if (T[idx(nt, ngy - 1)] === B.AIR) {
      for (var ly2 = ngy - 7; ly2 <= ngy - 4; ly2++) for (var lx2 = nt - 2; lx2 <= nt + 2; lx2++) if (ly2 >= 0 && T[idx(lx2, ly2)] === B.AIR) T[idx(lx2, ly2)] = B.LEAVES;
      for (var k3 = 1; k3 <= 5; k3++) T[idx(nt, ngy - k3)] = B.LOG;
    }
  }

  function isLightPassable(t) { return !BLOCK[t].solid || t === B.LEAVES; }
  function computeLight() {
    SKY.fill(0); BLK.fill(0);
    var q = [], q2 = [];
    for (var x = 0; x < W; x++) {
      for (var y = 0; y < H; y++) {
        var i = idx(x, y), t = T[i];
        if (!isLightPassable(t)) { SKY[i] = 15; q.push(i); break; }
        SKY[i] = 15; q.push(i);
      }
    }
    for (var j = 0; j < W * H; j++) if (T[j] === B.TORCH) { BLK[j] = 14; q2.push(j); }
    spread(SKY, q); spread(BLK, q2);
  }
  function spread(L, q) {
    // light travels 1 level per block through air, but soaks only a few blocks into solid ground
    function go(n, v) { var nv = v - (isLightPassable(T[n]) ? 1 : 3); if (nv > 0 && L[n] < nv) { L[n] = nv; q.push(n); } }
    for (var h = 0; h < q.length; h++) {
      var i = q[h], v = L[i];
      if (v <= 1) continue;
      var x = i % W, y = (i / W) | 0;
      if (x > 0) go(i - 1, v);
      if (x < W - 1) go(i + 1, v);
      if (y > 0) go(i - W, v);
      if (y < H - 1) go(i + W, v);
    }
  }

  // ================= textures (16×16 pixel art made in code) =================
  var TEX = [], ICON = {}, ICONURL = {};
  function mk(draw) {
    var c = document.createElement('canvas'); c.width = c.height = 16;
    var g = c.getContext('2d');
    draw(function (x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }, g);
    return c;
  }
  function pal(p, x, y, s) { return p[Math.floor(h2(x, y, s) * p.length)]; }
  var PAL = {
    dirt: ['#8a5a3b', '#7a4e33', '#94653f', '#6d452c', '#9c6c45'],
    grass: ['#62ad3b', '#55a031', '#6fbd45', '#4a8f2a'],
    stone: ['#8d8d8d', '#808080', '#969696', '#757575', '#9e9e9e'],
    bed: ['#2e2e2e', '#555555', '#1c1c1c', '#454545', '#6a6a6a'],
    log: ['#6b4a2b', '#5c3e23', '#7a5532'],
    leaves: ['#3f8f2f', '#347d26', '#4ca33a', '#2c6e21'],
    planks: ['#c39a5c', '#b88e52', '#cfa66a']
  };
  function drawMap(px, rows, colors) {
    for (var y = 0; y < rows.length; y++) for (var x = 0; x < rows[y].length; x++) { var ch = rows[y][x]; if (colors[ch]) px(x, y, colors[ch]); }
  }
  function stoneBase(px, s) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(x, y, pal(PAL.stone, x, y, s)); }
  function ore(colors, s) {
    return mk(function (px) {
      stoneBase(px, s);
      [[3, 3], [11, 2], [6, 9], [12, 11], [2, 12]].forEach(function (c, i) {
        var pts = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2]];
        pts.slice(0, 3 + (i % 3)).forEach(function (p, k) { px(c[0] + p[0], c[1] + p[1], colors[(k + i) % colors.length]); });
      });
    });
  }
  function buildTextures() {
    TEX[B.DIRT] = mk(function (px) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(x, y, pal(PAL.dirt, x, y, 3)); });
    TEX[B.GRASS] = mk(function (px) {
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(x, y, pal(PAL.dirt, x, y, 3));
      for (var x2 = 0; x2 < 16; x2++) { var d = 3 + (h2(x2, 0, 9) > 0.55 ? 1 : 0) + (h2(x2, 1, 9) > 0.8 ? 1 : 0); for (var y2 = 0; y2 < d; y2++) px(x2, y2, pal(PAL.grass, x2, y2, 4)); }
    });
    TEX[B.STONE] = mk(function (px) { stoneBase(px, 5); [[4, 5], [5, 5], [11, 9], [12, 10], [7, 13]].forEach(function (p) { px(p[0], p[1], '#6a6a6a'); }); });
    TEX[B.COAL] = ore(['#262626', '#3a3a3a', '#141414'], 6);
    TEX[B.IRON] = ore(['#d9a684', '#c48a66', '#ebc3a3'], 7);
    TEX[B.GOLD] = ore(['#ffd93d', '#f2b01e', '#fff08a'], 8);
    TEX[B.DIAMOND] = ore(['#5ef2e6', '#22c2c8', '#c4fffb'], 9);
    TEX[B.BEDROCK] = mk(function (px) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(x, y, pal(PAL.bed, x, y, 10)); });
    TEX[B.LOG] = mk(function (px) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(x, y, x % 4 === 0 ? '#4a321b' : pal(PAL.log, x, y >> 1, 11)); });
    TEX[B.LEAVES] = mk(function (px) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(x, y, h2(x, y, 12) < 0.12 ? '#1f5418' : pal(PAL.leaves, x, y, 13)); });
    TEX[B.PLANKS] = mk(function (px) {
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var row = y >> 2, seamX = row % 2 ? 4 : 11;
        px(x, y, (y % 4 === 3 || x === seamX) ? '#8a6638' : pal(PAL.planks, x >> 2, y, 14));
      }
    });
    TEX[B.TORCH] = mk(function (px) {
      for (var y = 6; y < 16; y++) { px(7, y, '#8a6638'); px(8, y, '#6b4c28'); }
      drawMap(px, ['', '', '.......ff', '......fYYf', '......fOOf', '.......RR'], { f: '#ffe680', Y: '#ffd23f', O: '#ff9a1c', R: '#e05a12' });
    });
    TEX[B.LADDER] = mk(function (px) {
      for (var y = 0; y < 16; y++) { px(2, y, '#8a6638'); px(3, y, '#6b4c28'); px(12, y, '#8a6638'); px(13, y, '#6b4c28'); }
      [2, 7, 12].forEach(function (y) { for (var x = 4; x < 12; x++) { px(x, y, '#b48a50'); px(x, y + 1, '#8a6638'); } });
    });
    TEX.bg = mk(function (px) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) { var c = pal(PAL.stone, x, y, 15); px(x, y, shade(c, 0.42)); } });
    TEX.bgDirt = mk(function (px) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(x, y, shade(pal(PAL.dirt, x, y, 16), 0.45)); });

    // item icons
    ['dirt', 'stone', 'log', 'leaves', 'planks', 'torch', 'ladder'].forEach(function (k) { ICON[k] = TEX[ITEMS[k].block]; });
    ICON.stick = mk(function (px) { for (var i = 0; i < 11; i++) { px(3 + i, 13 - i, '#8a6638'); px(4 + i, 13 - i, '#6b4c28'); } });
    ICON.coal = mk(function (px) { drawMap(px, ['', '', '', '.....aab', '....abbbaa', '...abbcbbba', '...bbbbbcba', '..abcbbbbbba', '..abbbbcbbb', '...bbcbbbba', '....abbbba', '.....aaa'], { a: '#4a4a4a', b: '#262626', c: '#101010' }); });
    function ingot(l, m, d) { return mk(function (px) { drawMap(px, ['', '', '', '', '', '....LLLLLLLL', '...LMMMMMMMMd', '..LMMMMMMMMMdd', '.LMMMMMMMMMddd', '.dddddddddddd', '..dddddddddd'], { L: l, M: m, d: d }); }); }
    ICON.iron = ingot('#ffffff', '#d8d8d8', '#9a9a9a');
    ICON.gold = ingot('#fff6b0', '#ffd23f', '#c98f12');
    ICON.diamond = mk(function (px) { drawMap(px, ['', '', '', '.....LLLLLL', '....LcccccbL', '...LccLccccbL', '..LcccccccccbL', '..bbbbbbbbbbbb', '...bccccccccb', '....bccccccb', '.....bccccb', '......bccb', '.......bb'], { L: '#e8fffd', c: '#5ef2e6', b: '#1aa8ae' }); });
    ICON.apple = mk(function (px) { drawMap(px, ['', '.......g', '.......sgg', '.......s', '...rrrr.rrr', '..rRRRrRRRRr', '..rRWRRRRRRr', '..rRRRRRRRRr', '..rRRRRRRRRr', '..rRRRRRRRRr', '...rRRRRRRr', '....rRRRRr', '.....rrrr'], { g: '#3aa845', s: '#5c3e23', r: '#9e1b1b', R: '#e03131', W: '#ff9a9a' }); });
    ICON.slime = mk(function (px) { drawMap(px, ['', '', '', '', '....aaaaaa', '...abbbbbba', '..abbcbbbbba', '..abbbbbbbba', '..abbbbbbbba', '..abbbbbbcba', '...abbbbbba', '....aaaaaa'], { a: '#2e8b2e', b: '#6ad46a', c: '#b8ffb8' }); });
    ICON.bench = mk(function (px) {
      for (var y = 2; y < 15; y++) for (var x = 1; x < 15; x++) px(x, y, pal(PAL.planks, x >> 2, y, 17));
      for (var x2 = 1; x2 < 15; x2++) { px(x2, 2, '#6b4c28'); px(x2, 6, '#6b4c28'); }
      [5, 10].forEach(function (x3) { for (var y3 = 2; y3 < 7; y3++) px(x3, y3, '#6b4c28'); });
      for (var y4 = 7; y4 < 15; y4++) { px(1, y4, '#4a321b'); px(14, y4, '#4a321b'); }
      px(6, 10, '#9a9a9a'); px(7, 10, '#9a9a9a'); px(8, 11, '#6b4c28'); px(9, 12, '#6b4c28');
    });
    ICON.bed = mk(function (px) { drawMap(px, ['', '', '', '', '', '', '.WWWW', '.WWWWRRRRRRRRRR', '.WWWWRRRRRRRRRR', '.RRRRRRRRRRRRRR', '.PPPPPPPPPPPPPP', '.P............P', '.P............P'], { W: '#f4f4f4', R: '#d63c3c', P: '#8a6638' }); });
    function pick(head, dark) {
      return mk(function (px) {
        drawMap(px, ['', '.....HHHHHH', '...HHhhhhhHHH', '..HhhD....DhHH', '..HD......S.DH', '.HD......S...DH', '.H......S.....H', '.......S', '......S', '.....S', '....S', '...S', '..S', '.S'], { H: dark, h: head, D: dark, S: '#8a6638' });
      });
    }
    ICON.pick1 = pick('#c39a5c', '#6b4c28'); ICON.pick2 = pick('#9e9e9e', '#555555');
    ICON.pick3 = pick('#eeeeee', '#8a8a8a'); ICON.pick4 = pick('#7ff7ee', '#1aa8ae');
    ICON.crown = mk(function (px) { drawMap(px, ['', '', '', '..Y.....Y.....Y', '..YY...YYY...YY', '..YYY.YYYYY.YYY', '..YYYYYYYYYYYYY', '..YYYYYYYYYYYYY', '..YYRYYYBYYYGYY', '..YYYYYYYYYYYYY', '..ooooooooooooo', '..ooooooooooooo'], { Y: '#ffd23f', o: '#c98f12', R: '#e03131', B: '#5ef2e6', G: '#3aa845' }); });
    ICON.heart = mk(function (px) { drawMap(px, ['', '', '..kkk...kkk', '.kRRRk.kRRRk', 'kRWRRRkRRRRRk', 'kRRRRRRRRRRRk', 'kRRRRRRRRRRRk', '.kRRRRRRRRRk', '..kRRRRRRRk', '...kRRRRRk', '....kRRRk', '.....kRk', '......k'], { k: '#000', R: '#e03131', W: '#ffb3b3' }); });
    ICON.heartE = mk(function (px) { drawMap(px, ['', '', '..kkk...kkk', '.kDDDk.kDDDk', 'kDDDDDkDDDDDk', 'kDDDDDDDDDDDk', 'kDDDDDDDDDDDk', '.kDDDDDDDDDk', '..kDDDDDDDk', '...kDDDDDk', '....kDDDk', '.....kDk', '......k'], { k: '#000', D: '#3a2d4a' }); });
    Object.keys(ICON).forEach(function (k) { try { ICONURL[k] = ICON[k].toDataURL(); } catch (e) { ICONURL[k] = ''; } });
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgb(' + Math.round((n >> 16 & 255) * f) + ',' + Math.round((n >> 8 & 255) * f) + ',' + Math.round((n & 255) * f) + ')';
  }

  // ================= sound =================
  var AC = null;
  function ac() {
    if (!P.settings.sound) return null;
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(f, d, type, vol, when, slide) {
    var c = ac(); if (!c) return;
    var t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.03);
  }
  var noiseBuf = null;
  function crunch(d, vol, freq, when) {
    var c = ac(); if (!c) return;
    if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 0.4, c.sampleRate); var ch = noiseBuf.getChannelData(0); for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
    var t = c.currentTime + (when || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq || 1200;
    g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + d + 0.02);
  }
  var sfx = {
    key: function () { tone(880, 0.03, 'triangle', 0.05); },
    right: function () { tone(660, 0.08, 'square', 0.06); tone(990, 0.12, 'square', 0.06, 0.07); },
    wrong: function () { tone(220, 0.18, 'triangle', 0.1, 0, 150); },
    mine: function () { crunch(0.18, 0.35, 900); crunch(0.12, 0.25, 500, 0.06); },
    pop: function () { tone(523, 0.06, 'triangle', 0.09); tone(784, 0.08, 'triangle', 0.09, 0.05); },
    place: function () { crunch(0.08, 0.3, 400); },
    jump: function () { tone(260, 0.1, 'square', 0.03, 0, 420); },
    craft: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.14, 'square', 0.06, i * 0.07); }); },
    level: function () { [392, 523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.18, 'square', 0.06, i * 0.08); }); },
    hurt: function () { tone(300, 0.15, 'sawtooth', 0.07, 0, 120); },
    slime: function () { tone(180, 0.12, 'sine', 0.12, 0, 90); crunch(0.1, 0.2, 300); },
    quest: function () { [659, 784, 988, 1319].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.09, i * 0.09); }); }
  };

  // ================= world state & saving =================
  function newWorldState(seed) {
    return { v: 1, seed: seed, inv: {}, hearts: 5, time: 40, questIdx: 0, counts: { mined: {}, crafted: {} }, sel: null, px: 0, py: 0, saved: false };
  }
  function encodeTiles() { var s = ''; for (var i = 0; i < T.length; i += 4096) s += String.fromCharCode.apply(null, T.subarray(i, i + 4096)); return btoa(s); }
  function decodeTiles(b64) { var s = atob(b64); for (var i = 0; i < s.length && i < T.length; i++) T[i] = s.charCodeAt(i); }
  function saveWorld() {
    if (!S || !game.started) return;
    S.px = player.x; S.py = player.y; S.saved = true;
    store.set('world', Object.assign({}, S, { tiles: encodeTiles() }));
    saveProfile();
  }
  function loadOrCreateWorld() {
    var w = store.get('world', null);
    if (w && w.tiles && w.seed != null) {
      genWorld(w.seed); decodeTiles(w.tiles); S = Object.assign(newWorldState(w.seed), w); delete S.tiles;
    } else {
      var seed = Math.floor(Math.random() * 1e9); genWorld(seed); S = newWorldState(seed);
    }
    computeLight();
  }

  // ================= entities =================
  var player = { x: 0, y: 0, w: 0.7, h: 1.68, vx: 0, vy: 0, onGround: false, face: 1, walk: 0, hurtT: 0, swing: 0 };
  var slimes = [], particles = [];
  var keys = { left: false, right: false, up: false, down: false };
  function spawnPlayer(atSave) {
    if (atSave && S.saved) { player.x = S.px; player.y = S.py; }
    else { var sx = W / 2; player.x = sx + 0.15; player.y = SURF[sx] - player.h - 0.01; }
    player.vx = player.vy = 0;
  }
  function overlapsTile(e, tx, ty) { return e.x < tx + 1 && e.x + e.w > tx && e.y < ty + 1 && e.y + e.h > ty; }
  function onLadder(e) {
    for (var y = Math.floor(e.y); y <= Math.floor(e.y + e.h - 0.01); y++) for (var x = Math.floor(e.x); x <= Math.floor(e.x + e.w - 0.01); x++) if (tileAt(x, y) === B.LADDER) return true;
    return false;
  }
  function physics(e, dt) {
    e.hitWall = 0;
    e.x += e.vx * dt;
    var y0 = Math.floor(e.y), y1 = Math.floor(e.y + e.h - 0.001);
    if (e.vx > 0) { var rx = Math.floor(e.x + e.w); for (var y = y0; y <= y1; y++) if (solidAt(rx, y)) { e.x = rx - e.w - 0.001; e.vx = 0; e.hitWall = 1; break; } }
    else if (e.vx < 0) { var lx = Math.floor(e.x); for (var y2 = y0; y2 <= y1; y2++) if (solidAt(lx, y2)) { e.x = lx + 1.001; e.vx = 0; e.hitWall = -1; break; } }
    e.y += e.vy * dt; e.onGround = false;
    var x0 = Math.floor(e.x), x1 = Math.floor(e.x + e.w - 0.001);
    if (e.vy > 0) { var by = Math.floor(e.y + e.h); for (var x = x0; x <= x1; x++) if (solidAt(x, by)) { e.y = by - e.h; e.vy = 0; e.onGround = true; break; } }
    else if (e.vy < 0) { var ty = Math.floor(e.y); for (var x2 = x0; x2 <= x1; x2++) if (solidAt(x2, ty)) { e.y = ty + 1; e.vy = 0; break; } }
    e.x = clamp(e.x, 0, W - e.w);
  }

  var GRAV = 28, SPEED = 4.6, JUMP = 9.6;
  function updatePlayer(dt) {
    var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir) player.face = dir;
    player.vx = lerp(player.vx, dir * SPEED, Math.min(1, dt * 14));
    var ladder = onLadder(player);
    if (ladder) {
      player.vy = keys.up ? -3.8 : keys.down ? 3.8 : 0;
    } else {
      player.vy = Math.min(player.vy + GRAV * dt, 20);
      if (keys.up && player.onGround) { player.vy = -JUMP; sfx.jump(); }
    }
    physics(player, dt);
    // auto-hop up one-block steps, like auto-jump
    if (player.hitWall && dir && player.onGround && !ladder) {
      var wx = dir > 0 ? Math.floor(player.x + player.w + 0.05) : Math.floor(player.x - 0.05), fy = Math.floor(player.y + player.h - 0.01);
      if (solidAt(wx, fy) && !solidAt(wx, fy - 1) && !solidAt(wx, fy - 2) && !solidAt(Math.floor(player.x + player.w / 2), Math.floor(player.y) - 1)) player.vy = -8.2;
    }
    player.walk = dir && player.onGround ? player.walk + dt * 10 : 0;
    if (player.hurtT > 0) player.hurtT -= dt;
    if (player.swing > 0) player.swing -= dt;
    if (player.y > H + 5) spawnPlayer(false);
  }

  // ================= slimes & day/night =================
  var DAY = 420;
  function phase() { return (S.time % DAY) / DAY; }
  function daylight() {
    var p = phase();
    if (p < 0.66) return 1;
    if (p < 0.72) return lerp(1, 0.38, (p - 0.66) / 0.06);
    if (p < 0.94) return 0.38;
    return lerp(0.38, 1, (p - 0.94) / 0.06);
  }
  function isNight() { var p = phase(); return p > 0.70 && p < 0.96; }
  function nearSurface() { var cx = clamp(Math.floor(player.x + 0.35), 0, W - 1); return player.y + player.h <= SURF[cx] + 3; }
  function updateSlimes(dt) {
    if (isNight() && nearSurface() && slimes.length < 3 && Math.random() < dt * 0.25) {
      var side = Math.random() < 0.5 ? -1 : 1, sx = clamp(Math.floor(player.x + side * (9 + Math.random() * 7)), 2, W - 3);
      var sy = 0; while (sy < H && !solidAt(sx, sy)) sy++;
      if (sy > 0 && sy < H && BLK[idx(sx, sy - 1)] < 6) slimes.push({ x: sx + 0.05, y: sy - 0.8, w: 0.9, h: 0.8, vx: 0, vy: 0, onGround: false, hop: 1 + Math.random(), sq: 0 });
    }
    for (var i = slimes.length - 1; i >= 0; i--) {
      var s = slimes[i];
      if (!isNight() || Math.abs(s.x - player.x) > 32) { poof(s, false); slimes.splice(i, 1); continue; }
      s.hop -= dt;
      if (s.onGround) { s.vx *= 0.8; if (s.hop <= 0) { s.vy = -7.2 - Math.random() * 2; s.vx = (player.x > s.x ? 1 : -1) * (2 + Math.random()); s.hop = 1.1 + Math.random() * 1.2; } }
      s.vy = Math.min(s.vy + GRAV * dt, 20);
      physics(s, dt);
      s.sq = lerp(s.sq, s.onGround ? 0 : clamp(-s.vy / 10, -0.3, 0.3), dt * 10);
      if (player.hurtT <= 0 && s.x < player.x + player.w && s.x + s.w > player.x && s.y < player.y + player.h && s.y + s.h > player.y) hurt(s);
    }
  }
  function hurt(src) {
    player.hurtT = 1.3; S.hearts = Math.max(0, S.hearts - 1);
    player.vx = (player.x < src.x ? -1 : 1) * 7; player.vy = -6;
    sfx.hurt(); renderHearts(true);
    if (S.hearts <= 0) { openModal('mFaint'); }
  }
  function poof(e, drop) {
    for (var i = 0; i < 14; i++) particles.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 6, life: 0.7, c: i % 2 ? '#6ad46a' : '#b8ffb8', s: 0.16 });
  }

  // ================= learning engine =================
  var FAST_MS = 6000;
  var HARD = [[6, 7], [6, 8], [7, 8], [7, 7], [8, 8], [6, 9], [7, 9], [8, 9], [9, 9], [7, 12], [8, 12], [9, 12], [11, 12], [12, 12], [6, 12], [4, 8], [3, 7], [4, 7], [6, 6], [8, 6]];
  var BOXW = [4, 3, 2, 1.2, 0.6, 0.3], recent = [];
  function fkey(a, b) { return a < b ? a + 'x' + b : b + 'x' + a; }
  function fstat(k) { return P.facts[k] || (P.facts[k] = { box: 0, seen: 0, right: 0, wrong: 0, ms: 0 }); }
  function enabled() { return P.settings.tables.length ? P.settings.tables : ALL_TABLES; }
  function pickFact(tables, hard) {
    var dueI = -1;
    for (var i = 0; i < P.review.length; i++) if (P.review[i].due <= P.qCount) { dueI = i; break; }
    if (dueI >= 0) { var rv = P.review.splice(dueI, 1)[0]; return orient(rv.a, rv.b); }
    var en = enabled(), ts = (tables || []).filter(function (t) { return en.indexOf(t) >= 0; });
    if (!ts.length) ts = en;
    var pool = [];
    ts.forEach(function (t) { for (var n = 1; n <= 12; n++) pool.push([t, n]); });
    if (hard) HARD.forEach(function (p) { if (en.indexOf(p[0]) >= 0 || en.indexOf(p[1]) >= 0) { pool.push(p); pool.push(p); } });
    var wts = pool.map(function (p) {
      var k = fkey(p[0], p[1]), s = P.facts[k], w = s ? BOXW[s.box] : 3.2;
      if (p[1] === 1) w *= 0.25;
      if (recent.indexOf(k) >= 0) w *= 0.04;
      return w;
    });
    var sum = wts.reduce(function (a, b) { return a + b; }, 0), r = Math.random() * sum;
    for (var j = 0; j < pool.length; j++) { r -= wts[j]; if (r <= 0) return orient(pool[j][0], pool[j][1]); }
    return orient(pool[0][0], pool[0][1]);
  }
  function orient(a, b) { return Math.random() < 0.5 ? { a: a, b: b } : { a: b, b: a }; }
  function record(a, b, ok, ms) {
    var k = fkey(a, b), s = fstat(k);
    s.seen++; P.qCount++; P.stats.answered++;
    if (ok) {
      s.right++; P.stats.correct++;
      if (ms < FAST_MS) { s.box = Math.min(5, s.box + 1); P.stats.fast++; } else if (s.box < 2) s.box++;
      s.ms = s.ms ? Math.round(s.ms * 0.7 + ms * 0.3) : ms;
    } else {
      s.wrong++; s.box = 0;
      P.review.push({ a: a, b: b, due: P.qCount + 2 }, { a: a, b: b, due: P.qCount + 7 });
      if (P.review.length > 30) P.review.splice(0, P.review.length - 30);
    }
    recent.push(k); if (recent.length > 4) recent.shift();
  }
  function tableInfo(t) {
    var sum = 0, mastered = 0, seen = 0, all4 = true;
    for (var n = 1; n <= 12; n++) { var s = P.facts[fkey(t, n)]; var b = s ? s.box : 0; sum += b; if (b >= 4) mastered++; else all4 = false; if (s && s.seen) seen++; }
    var avg = sum / 12, star = all4 ? 3 : avg >= 3 ? 2 : avg >= 1.5 ? 1 : 0;
    return { star: star, mastered: mastered, seen: seen };
  }
  function goldTables() { return ALL_TABLES.filter(function (t) { return tableInfo(t).star === 3; }).length; }

  // ================= XP & levels =================
  function xpNeed(l) { return 80 + l * 40; }
  var combo = 0;
  function addXP(n, sx, sy) {
    P.xp += n;
    if (sx != null) floater('+' + n + ' XP', sx, sy + 26, null, 'xp');
    var leveled = false;
    while (P.xp >= xpNeed(P.level)) { P.xp -= xpNeed(P.level); P.level++; leveled = true; }
    if (leveled) {
      sfx.level(); confetti(70);
      var un = SHIRTS.filter(function (s) { return s.lv === P.level; }).length + HELMETS.filter(function (h) { return h.lv === P.level; }).length;
      toast('⭐ Level ' + P.level + '!' + (un ? ' New colours unlocked in My miner!' : ''));
      if (P.level % 2 === 0 && S.hearts < 5) { S.hearts = 5; renderHearts(); }
    }
    renderXP(); saveProfile();
  }

  // ================= quiz =================
  var quizState = null;
  function quiz(o) {
    return new Promise(function (resolve) {
      quizState = { o: o, i: 0, typed: '', fixing: false, mistakes: 0, fast: 0, resolve: resolve, t0: 0, timer: 0 };
      $('#qIcon').src = ICONURL[o.icon] || ''; $('#qIcon').hidden = !ICONURL[o.icon];
      $('#qTitle').textContent = o.title;
      $('#qCancel').hidden = !!o.noCancel;
      openModal('mQuiz', true);
      nextQ();
    });
  }
  function nextQ() {
    var q = quizState, o = q.o;
    q.fact = pickFact(o.tables, o.hard); q.typed = ''; q.fixing = false; q.t0 = performance.now();
    $('#qA').textContent = q.fact.a; $('#qB').textContent = q.fact.b;
    $('#qHint').innerHTML = o.hint || '';
    $('#qLine').className = 'qline';
    var prog = '';
    if (o.count > 1) for (var i = 0; i < o.count; i++) prog += '<i class="' + (i < q.i ? 'on' : '') + '"></i>';
    $('#qProg').innerHTML = prog;
    $('#qTimerWrap').hidden = !o.timeLimit;
    showTyped();
  }
  function showTyped() { var a = $('#qAns'); a.textContent = quizState.typed || '?'; a.classList.toggle('empty', !quizState.typed); }
  function quizKey(d) {
    var q = quizState; if (!q || q.busy) return;
    if (d === 'del') { q.typed = q.typed.slice(0, -1); sfx.key(); }
    else if (d === 'ok') { submitQ(); return; }
    else if (q.typed.length < 3) { q.typed += d; sfx.key(); }
    showTyped();
  }
  function submitQ() {
    var q = quizState; if (!q.typed) return;
    var ans = q.fact.a * q.fact.b, ms = performance.now() - q.t0, ok = parseInt(q.typed, 10) === ans;
    if (q.fixing) {
      if (ok) { $('#qLine').className = 'qline right'; sfx.right(); advance(false); }
      else { $('#qLine').className = 'qline'; void $('#qLine').offsetWidth; $('#qLine').className = 'qline wrong'; sfx.wrong(); q.typed = ''; showTyped(); }
      return;
    }
    record(q.fact.a, q.fact.b, ok, ms);
    if (ok) {
      combo++; P.stats.bestCombo = Math.max(P.stats.bestCombo, combo);
      var fast = ms < FAST_MS; if (fast) q.fast++;
      $('#qLine').className = 'qline right';
      $('#qHint').innerHTML = '<span class="good">' + praise(fast) + '</span>';
      sfx.right(); advance(true, fast);
    } else {
      combo = 0; q.mistakes++; q.fixing = true; renderCombo();
      $('#qLine').className = 'qline wrong'; sfx.wrong();
      var big = Math.max(q.fact.a, q.fact.b), small = Math.min(q.fact.a, q.fact.b), seq = [];
      for (var i = 1; i <= small; i++) seq.push(big * i);
      $('#qHint').innerHTML = 'Not quite! <b>' + q.fact.a + ' × ' + q.fact.b + ' = ' + ans + '</b><span class="skip">Count in ' + big + 's: ' + seq.join(', ') + '</span>Type <b>' + ans + '</b> to carry on.';
      q.typed = ''; setTimeout(showTyped, 300);
    }
  }
  var PRAISE = ['Brilliant!', 'Correct!', 'Nice one!', 'Awesome!', 'Spot on!', 'Yes!', 'Super!', 'Great mining!'];
  function praise(fast) { return (fast ? '⚡ ' : '') + PRAISE[Math.floor(Math.random() * PRAISE.length)]; }
  function advance(firstTry, fast) {
    var q = quizState; q.busy = true;
    if (firstTry) q.xp = (q.xp || 0) + 10 + (fast ? 5 : 0); else q.xp = (q.xp || 0) + 3;
    renderCombo();
    setTimeout(function () {
      q.busy = false; q.i++;
      if (q.i >= q.o.count) finishQuiz(true);
      else nextQ();
    }, firstTry ? 520 : 650);
  }
  function finishQuiz(done, extra) {
    var q = quizState; if (!q) return;
    quizState = null; clearTimeout(q.timer);
    closeModal('mQuiz');
    q.resolve(Object.assign({ done: done, mistakes: q.mistakes, fast: q.fast, xp: q.xp || 0 }, extra || {}));
  }
  function quizTick() {
    var q = quizState; if (!q || !q.o.timeLimit || q.busy) return;
    var left = 1 - (performance.now() - q.t0) / (q.o.timeLimit * 1000);
    $('#qTimer').style.transform = 'scaleX(' + Math.max(0, left) + ')';
    if (left <= 0 && !q.fixing) { sfx.wrong(); toast('Too slow, the slime got away!'); finishQuiz(false, { timeout: true }); }
  }

  // ================= actions: mine, place, craft =================
  function toolTier() { var t = 0; for (var i = 1; i <= 4; i++) if (S.inv['pick' + i] > 0) t = i; return t; }
  function inv(k) { return S.inv[k] || 0; }
  function give(k, n) { S.inv[k] = inv(k) + n; }
  function count(kind, k, n) { var m = S.counts[kind] || (S.counts[kind] = {}); m[k] = (m[k] || 0) + n; }
  function reach(tx, ty) { var cx = player.x + player.w / 2, cy = player.y + player.h / 2; return Math.hypot(tx + 0.5 - cx, ty + 0.5 - cy) <= 4.6; }
  var target = null, lucky = false;

  async function tryMine(tx, ty) {
    var t = tileAt(tx, ty), b = BLOCK[t];
    if (t === B.AIR) return;
    if (t === B.BEDROCK) { toast("Bedrock can't be mined. You've reached the bottom of the world!"); return; }
    if (!reach(tx, ty)) { toast('Too far away! Walk closer.'); return; }
    if (b.tier > toolTier()) { toast('You need ' + TOOLNAME[b.tier] + ' to mine ' + b.name.toLowerCase() + '.'); sfx.wrong(); return; }
    if (b.instant) { breakBlock(tx, ty, t, 0); return; }
    target = { x: tx, y: ty };
    player.face = tx + 0.5 > player.x + player.w / 2 ? 1 : -1;
    var res = await quiz({ title: 'Mine ' + b.name.toLowerCase(), icon: b.drop, tables: b.tables, hard: b.hard, count: 1 });
    target = null;
    if (!res.done || tileAt(tx, ty) !== t) return;
    breakBlock(tx, ty, t, res.xp + b.tier * 4);
  }
  function breakBlock(tx, ty, t, xp) {
    var b = BLOCK[t], sp = toScreen(tx + 0.5, ty + 0.5);
    T[idx(tx, ty)] = B.AIR;
    // anything resting on top that can't float falls off as an item (torches/ladders)
    computeLight();
    sfx.mine(); player.swing = 0.3;
    var col = TEX[t];
    for (var i = 0; i < 12; i++) particles.push({ x: tx + 0.5, y: ty + 0.5, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 6, life: 0.6, tex: col, s: 0.18 });
    var n = 1, extra = '';
    var isOre = t === B.COAL || t === B.IRON || t === B.GOLD || t === B.DIAMOND;
    if (isOre && toolTier() >= 4) { n = 2; extra = ' (diamond pick ×2)'; }
    if (lucky && !b.instant) { n *= 2; lucky = false; extra = ' LUCKY ×2!'; confetti(25); }
    if (b.drop) { give(b.drop, n); count('mined', b.drop, n); floater('+' + n, sp.x, sp.y, b.drop); }
    if (t === B.LEAVES && Math.random() < 0.18) { give('apple', 1); floater('+1', sp.x + 30, sp.y, 'apple'); }
    if (extra) toast('💎' + extra);
    if (xp) addXP(xp, sp.x, sp.y);
    setTimeout(sfx.pop, 120);
    afterChange();
  }
  function tryPlace(tx, ty) {
    var k = S.sel; if (!k || !ITEMS[k] || !ITEMS[k].block || inv(k) <= 0) return false;
    if (tileAt(tx, ty) !== B.AIR || ty < 0) return false;
    if (!reach(tx, ty)) { toast('Too far away to build there.'); return true; }
    var bl = ITEMS[k].block;
    if (BLOCK[bl].solid) {
      if (overlapsTile(player, tx, ty)) return true;
      for (var i = 0; i < slimes.length; i++) if (overlapsTile(slimes[i], tx, ty)) return true;
    }
    var touching = solidAt(tx - 1, ty) || solidAt(tx + 1, ty) || solidAt(tx, ty - 1) || solidAt(tx, ty + 1) || tileAt(tx, ty + 1) === B.LADDER || tileAt(tx, ty - 1) === B.LADDER || ty > SURF[tx];
    if (!touching) { toast('Blocks need something next to them to stick to.'); return true; }
    T[idx(tx, ty)] = bl; S.inv[k]--; count('placed', k, 1);
    sfx.place(); computeLight(); afterChange();
    return true;
  }
  function useItem(k) {
    if (k === 'apple') {
      if (S.hearts >= 5) { toast('Your hearts are already full!'); return; }
      S.inv.apple--; S.hearts = Math.min(5, S.hearts + 2); sfx.pop(); renderHearts(); toast('Yum! +2 hearts'); afterChange();
    } else if (k === 'bed') {
      if (!isNight()) { toast('You can only sleep at night.'); return; }
      sleep();
    }
  }
  function sleep() {
    var c = S.time % DAY; S.time += DAY - c + 5; slimes.length = 0; S.hearts = 5; renderHearts();
    toast('💤 Good morning! You slept through the night.'); sfx.quest(); saveWorld();
  }

  function canCraft(r) {
    if (r.bench && !inv('bench')) return false;
    for (var k in r.need) if (inv(k) < r.need[k]) return false;
    if (r.once && owned(r)) return false;
    return true;
  }
  function owned(r) { if (/^pick\d$/.test(r.out)) return toolTier() >= +r.out.charAt(4); return inv(r.out) > 0; }
  async function craft(r) {
    if (!canCraft(r)) return;
    closeModal('mCraft');
    var res = await quiz({ title: 'Craft ' + ITEMS[r.out].name.toLowerCase(), icon: r.out, tables: r.tables, hard: r.hard, count: r.q, hint: r.q > 1 ? 'Crafting challenge: ' + r.q + ' questions!' : '' });
    if (!res.done) return;
    if (!canCraft(r)) return;
    for (var k in r.need) S.inv[k] -= r.need[k];
    give(r.out, r.n); count('crafted', r.id, 1);
    sfx.craft(); confetti(r.q >= 3 ? 60 : 25);
    toast('You crafted ' + (r.n > 1 ? r.n + ' ' : '') + ITEMS[r.out].name + '!' + (/^pick/.test(r.out) ? ' ' + ITEMS[r.out].name.split(' ')[0] + ' power!' : ''));
    addXP(res.xp + r.q * 5);
    if (r.out === 'crown') { P.crowned = true; setTimeout(showWin, 900); }
    afterChange();
  }
  function showWin() {
    $('#winIco').src = ICONURL.crown;
    $('#winText').textContent = 'Amazing, ' + (P.name || 'miner') + '! You crafted the Golden Crown. You have answered ' + P.stats.answered + ' questions so far. Now try to get a gold star on every table in your book!';
    confetti(150); sfx.level(); openModal('mWin');
  }

  // ================= quests =================
  function c(kind, k) { return (S.counts[kind] || {})[k] || 0; }
  function has(k) { return k.indexOf('pick') === 0 ? (toolTier() >= +k.charAt(4) ? 1 : 0) : (inv(k) > 0 ? 1 : 0); }
  var QUESTS = [
    { t: 'Tap a tree trunk to chop 4 logs', g: function () { return [c('mined', 'log'), 4]; }, xp: 30, hint: 'Walk to a tree, then tap its trunk.' },
    { t: 'Craft some planks', g: function () { return [c('crafted', 'planks'), 1]; }, xp: 20, hint: 'Tap the crafting button (top right). You will need lots!' },
    { t: 'Craft a crafting bench', g: function () { return [has('bench'), 1]; }, xp: 30, hint: 'You need 4 planks.' },
    { t: 'Craft sticks and a wooden pickaxe', g: function () { return [has('pick1'), 1]; }, xp: 40, hint: '3 planks + 2 sticks.' },
    { t: 'Dig down and mine 5 stone', g: function () { return [c('mined', 'stone'), 5]; }, xp: 40, hint: 'Stone is under the dirt.' },
    { t: 'Craft a stone pickaxe', g: function () { return [has('pick2'), 1]; }, xp: 50, hint: '3 stone + 2 sticks.' },
    { t: 'Mine coal and craft torches', g: function () { return [c('crafted', 'torch'), 1]; }, xp: 40, hint: 'Coal ore has black spots.' },
    { t: 'Find 3 iron ore', g: function () { return [c('mined', 'iron'), 3]; }, xp: 60, hint: 'Iron (peach spots) is 15+ blocks down.' },
    { t: 'Craft an iron pickaxe', g: function () { return [has('pick3'), 1]; }, xp: 80, hint: '3 iron + 2 sticks.' },
    { t: 'Find 5 gold ore', g: function () { return [c('mined', 'gold'), 5]; }, xp: 80, hint: 'Gold hides 28+ blocks down.' },
    { t: 'Find 3 diamonds', g: function () { return [c('mined', 'diamond'), 3]; }, xp: 100, hint: 'Diamonds are near the very bottom!' },
    { t: 'Craft a diamond pickaxe', g: function () { return [has('pick4'), 1]; }, xp: 120, hint: '3 diamonds + 2 sticks.' },
    { t: 'Craft the Golden Crown', g: function () { return [has('crown'), 1]; }, xp: 200, hint: '5 gold + 2 diamonds.' },
    { t: 'Get a gold ★ on every times table', g: function () { return [goldTables(), 11]; }, xp: 500, hint: 'Check your progress in the × book.' }
  ];
  function checkQuests() {
    var guard = 0;
    while (S.questIdx < QUESTS.length && guard++ < 20) {
      var q = QUESTS[S.questIdx], g = q.g();
      if (g[0] < g[1]) break;
      S.questIdx++;
      sfx.quest(); toast('✅ Quest complete: ' + q.t + '! +' + q.xp + ' XP'); addXP(q.xp);
      var el = $('#quest'); el.classList.remove('done'); void el.offsetWidth; el.classList.add('done');
    }
    renderQuest();
  }

  // ================= UI rendering =================
  function renderHearts(hit) {
    var h = '';
    for (var i = 0; i < 5; i++) h += '<img src="' + (i < S.hearts ? ICONURL.heart : ICONURL.heartE) + '" alt="" class="' + (hit && i === S.hearts ? 'hit' : '') + '">';
    $('#hearts').innerHTML = h;
  }
  function renderXP() { $('#lvl').textContent = P.level; $('#xpfill').style.width = Math.round(P.xp / xpNeed(P.level) * 100) + '%'; }
  function renderQuest() {
    if (S.questIdx >= QUESTS.length) { $('#quest').innerHTML = '🏆 <b>All quests done!</b><small>Keep mining to master every table.</small>'; return; }
    var q = QUESTS[S.questIdx], g = q.g();
    $('#quest').innerHTML = '🎯 ' + q.t + (g[1] > 1 ? ' <b>(' + Math.min(g[0], g[1]) + '/' + g[1] + ')</b>' : '') + '<small>' + q.hint + '</small>';
  }
  function renderCombo() {
    var el = $('#combo');
    if (combo >= 3) { el.hidden = false; el.textContent = '🔥 Combo ' + combo; if (combo % 5 === 0 && !lucky) { lucky = true; toast('🍀 Combo ' + combo + '! Your next block drops double!'); } }
    else el.hidden = true;
  }
  var HOTBAR_ORDER = ['dirt', 'stone', 'planks', 'log', 'leaves', 'torch', 'ladder', 'apple', 'bed'];
  function renderHotbar() {
    var items = HOTBAR_ORDER.filter(function (k) { return inv(k) > 0; });
    if (S.sel && inv(S.sel) <= 0) S.sel = null;
    if (!S.sel) { var first = items.find(function (k) { return ITEMS[k].block; }); if (first) S.sel = first; }
    $('#hotbar').innerHTML = items.length ? items.map(function (k, i) {
      return '<button class="slot' + (S.sel === k ? ' sel' : '') + '" data-item="' + k + '" title="' + ITEMS[k].name + '"><span class="k">' + (i + 1) + '</span><img src="' + ICONURL[k] + '" alt="' + ITEMS[k].name + '"><b>' + inv(k) + '</b></button>';
    }).join('') : '<span class="empty-hint">Mine blocks to fill your hotbar</span>';
    $('#craftDot').hidden = !RECIPES.some(function (r) { return canCraft(r); });
  }
  function renderDepth() {
    var cx = clamp(Math.floor(player.x + 0.35), 0, W - 1), d = Math.floor(player.y + player.h - SURF[cx]);
    var layer = d < 1 ? 'Surface' : d < 5 ? 'Dirt' : d < 15 ? 'Stone & coal' : d < 28 ? 'Iron layer' : d < 42 ? 'Gold layer' : 'Diamond layer';
    var tod = isNight() ? '🌙' : '☀️';
    var txt = tod + ' ' + layer + (d >= 1 ? ' · ' + d + ' deep' : '');
    if ($('#depth').textContent !== txt) $('#depth').textContent = txt;
  }
  function afterChange() { renderHotbar(); checkQuests(); renderDepth(); scheduleSave(); }
  var saveT = 0;
  function scheduleSave() { clearTimeout(saveT); saveT = setTimeout(saveWorld, 1500); }

  var toastT = 0;
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function floater(text, x, y, icon, cls) {
    var d = document.createElement('div'); d.className = 'floater' + (cls ? ' ' + cls : '');
    d.style.left = x + 'px'; d.style.top = y + 'px';
    d.innerHTML = (icon && ICONURL[icon] ? '<img src="' + ICONURL[icon] + '" alt="">' : '') + text;
    $('#floaters').appendChild(d); setTimeout(function () { d.remove(); }, 1150);
  }
  function confetti(n) {
    var cols = ['#ffd23f', '#5bbf3a', '#5ef2e6', '#e03131', '#ffffff', '#8e4fd6'];
    for (var i = 0; i < n; i++) {
      var d = document.createElement('i'); d.className = 'confetti';
      d.style.left = Math.random() * 100 + 'vw'; d.style.background = cols[i % cols.length];
      d.style.animationDuration = (1.4 + Math.random() * 1.6) + 's'; d.style.animationDelay = Math.random() * 0.4 + 's';
      document.body.appendChild(d); setTimeout(function (el) { el.remove(); }.bind(null, d), 3600);
    }
  }

  // ================= modals =================
  var openModals = [];
  function openModal(id, keep) {
    if (!keep) openModals.forEach(function (m) { if (m !== 'mQuiz') $('#' + m).hidden = true; });
    openModals = openModals.filter(function (m) { return !$('#' + m).hidden; });
    $('#' + id).hidden = false; if (openModals.indexOf(id) < 0) openModals.push(id);
    keys.left = keys.right = keys.up = keys.down = false;
  }
  function closeModal(id) { $('#' + id).hidden = true; openModals = openModals.filter(function (m) { return m !== id; }); }
  function paused() { return !game.started || openModals.length > 0; }
  document.querySelectorAll('.modal').forEach(function (m) {
    m.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) closeModal(m.id);
      else if (e.target === m && m.id !== 'mQuiz' && m.id !== 'mFaint' && m.id !== 'mNew') closeModal(m.id);
    });
  });

  function openCraft() {
    var tier = toolTier();
    $('#craftList').innerHTML = RECIPES.map(function (r) {
      var got = r.once && owned(r), ok = canCraft(r), locked = r.bench && !inv('bench');
      var needs = Object.keys(r.need).map(function (k) {
        var have = inv(k), en = have >= r.need[k];
        return '<span class="need ' + (en ? 'ok' : 'no') + '"><img src="' + ICONURL[k] + '" alt="">' + Math.min(have, 99) + '/' + r.need[k] + ' ' + ITEMS[k].name.toLowerCase() + '</span>';
      }).join('') + (r.bench ? '<span class="need ' + (inv('bench') ? 'ok' : 'no') + '"><img src="' + ICONURL.bench + '" alt="">bench</span>' : '');
      var tabs = r.hard ? 'the trickiest facts' : r.tables.map(function (t) { return '×' + t; }).join(', ');
      return '<div class="recipe' + (got ? ' got' : ok ? ' ready' : locked ? ' locked' : '') + '"><div class="ico"><img src="' + ICONURL[r.out] + '" alt=""></div>' +
        '<div><h3>' + ITEMS[r.out].name + (r.n > 1 ? ' ×' + r.n : '') + ' <small>' + r.desc + '</small></h3><div class="needs">' + needs + '</div>' +
        '<div class="chal">Challenge: ' + r.q + ' question' + (r.q > 1 ? 's' : '') + ' (' + tabs + ')</div></div>' +
        (got ? '<span class="mc-btn" style="pointer-events:none">✓ Got it</span>' : '<button class="mc-btn ' + (ok ? 'green' : '') + '" data-craft="' + r.id + '"' + (ok ? '' : ' disabled') + '>Craft</button>') + '</div>';
    }).join('');
    void tier;
    openModal('mCraft');
  }
  $('#craftList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-craft]'); if (!b) return;
    var r = RECIPES.find(function (x) { return x.id === b.dataset.craft; }); craft(r);
  });

  var STAR = ['<span class="st-none">☆☆☆</span>', '<span class="st-b">★</span><span class="st-none">☆☆</span>', '<span class="st-s">★★</span><span class="st-none">☆</span>', '<span class="st-g">★★★</span>'];
  function openBook() {
    $('#bookGrid').innerHTML = ALL_TABLES.map(function (t) {
      var info = tableInfo(t);
      return '<button class="tcard' + (info.star === 3 ? ' gold' : '') + '" data-t="' + t + '"><div class="tn">×' + t + '</div><div class="stars">' + STAR[info.star] + '</div>' +
        '<div class="bar"><i style="width:' + Math.round(info.mastered / 12 * 100) + '%"></i></div><small>' + info.mastered + '/12 mastered</small></button>';
    }).join('');
    $('#bookDetail').hidden = true;
    openModal('mBook');
  }
  $('#bookGrid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-t]'); if (!b) return;
    var t = +b.dataset.t, d = $('#bookDetail'), h = '';
    for (var n = 1; n <= 12; n++) { var s = P.facts[fkey(t, n)]; h += '<div class="fact ' + (s && s.seen ? 'b' + s.box : 'new') + '">' + t + ' × ' + n + ' = ' + (s && s.right ? t * n : '?') + '</div>'; }
    d.innerHTML = '<h3>The ×' + t + ' table</h3><div class="legend"><span style="--c:#4b4466">not tried</span><span style="--c:#ff6b6b">tricky</span><span style="--c:#ffb03a">learning</span><span style="--c:#5bd13a">got it</span><span style="--c:#ffd23f">mastered</span></div>' +
      '<div class="facts">' + h + '</div><button class="mc-btn green wide" style="margin-top:12px" data-practice="' + t + '">Practise ×' + t + ' (10 questions)</button>';
    d.hidden = false; d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('#bookDetail').addEventListener('click', async function (e) {
    var b = e.target.closest('[data-practice]'); if (!b) return;
    var t = +b.dataset.practice; closeModal('mBook');
    var res = await quiz({ title: 'Practise ×' + t, icon: 'stone', tables: [t], count: 10, hint: 'Practice round: earn bonus XP!' });
    if (res.done) { addXP(res.xp + 20); sfx.quest(); toast('Practice done! ' + (10 - res.mistakes) + '/10 first time' + (res.mistakes === 0 ? '. Perfect!' : '')); if (res.mistakes === 0) confetti(60); checkQuests(); }
  });

  function swatches(el, list, cur, key) {
    el.innerHTML = list.map(function (s) {
      var lock = P.level < s.lv;
      return '<button class="swatch' + (s.c === cur ? ' sel' : '') + (lock ? ' locked' : '') + '" style="background:' + s.c + '" data-c="' + s.c + '" data-key="' + key + '" data-lv="Lv' + s.lv + '"' + (lock ? ' disabled' : '') + '></button>';
    }).join('');
  }
  function openChar() {
    $('#charName').value = P.name;
    swatches($('#charShirts'), SHIRTS, P.look.shirt, 'shirt'); swatches($('#charHelmets'), HELMETS, P.look.helmet, 'helmet');
    drawPreview(); openModal('mChar');
  }
  function drawPreview() {
    var cv = $('#charPreview'), g = cv.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, 60, 120); drawMiner(g, 5, 0, 5, 1, 0, 0);
  }
  ['#charShirts', '#charHelmets'].forEach(function (sel) {
    $(sel).addEventListener('click', function (e) {
      var b = e.target.closest('.swatch'); if (!b || b.disabled) return;
      P.look[b.dataset.key] = b.dataset.c; saveProfile(); sfx.key();
      openChar();
    });
  });
  $('#charName').addEventListener('change', function () { P.name = this.value.trim().slice(0, 12) || P.name; saveProfile(); });

  var gateAns = 0;
  function openParent() {
    var a = 13 + Math.floor(Math.random() * 7), b = 12 + Math.floor(Math.random() * 7); gateAns = a * b;
    $('#parentQ').textContent = 'What is ' + a + ' × ' + b + '?';
    $('#parentIn').value = ''; $('#parentGate').hidden = false; $('#parentBody').hidden = true;
    openModal('mParent');
  }
  $('#parentGo').addEventListener('click', function () {
    if (parseInt($('#parentIn').value, 10) === gateAns) { $('#parentGate').hidden = true; renderParent(); }
    else { $('#parentIn').value = ''; toast("That's not right. Try again!"); }
  });
  $('#parentIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#parentGo').click(); e.stopPropagation(); });
  function renderParent() {
    var st = P.stats, acc = st.answered ? Math.round(st.correct / st.answered * 100) : 0;
    var rows = ALL_TABLES.map(function (t) {
      var right = 0, tot = 0, info = tableInfo(t);
      for (var n = 1; n <= 12; n++) { var s = P.facts[fkey(t, n)]; if (s) { right += s.right; tot += s.right + s.wrong; } }
      var pct = tot ? Math.round(right / tot * 100) : 0;
      return '<div class="prow"><b>×' + t + '</b><div class="pbar"><i style="width:' + Math.round(info.mastered / 12 * 100) + '%"></i></div><span class="pv">' + info.mastered + '/12 mastered · ' + (tot ? pct + '% right' : 'not tried') + '</span></div>';
    }).join('');
    var tricky = Object.keys(P.facts).map(function (k) { var s = P.facts[k]; return { k: k, s: s, score: s.wrong * 2 - s.right * 0.5 + (5 - s.box) }; })
      .filter(function (o) { return o.s.wrong > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 12)
      .map(function (o) { var p = o.k.split('x'); return '<span>' + p[0] + ' × ' + p[1] + ' = ' + (p[0] * p[1]) + ' <small>(' + o.s.wrong + '✗)</small></span>'; }).join('') || '<span style="background:#1f4a1a">No tricky facts yet!</span>';
    var mins = Math.round(st.playMs / 60000);
    $('#parentBody').innerHTML = '<div class="parent">' +
      '<div class="pstat"><div><b>' + st.answered + '</b><span>questions answered</span></div><div><b>' + acc + '%</b><span>correct first time</span></div>' +
      '<div><b>' + st.fast + '</b><span>fast answers (under 6s)</span></div><div><b>' + goldTables() + '/11</b><span>tables mastered</span></div><div><b>' + mins + ' min</b><span>time played</span></div><div><b>Lv ' + P.level + '</b><span>level</span></div></div>' +
      '<h3>Each table</h3><div class="ptable">' + rows + '</div>' +
      '<h3>Trickiest facts (these come up more often)</h3><div class="tricky">' + tricky + '</div>' +
      '<h3>Tables in play</h3><p class="sub">Turn tables off to focus practice. Blocks will ask only the tables that are on.</p><div class="tchecks">' +
      ALL_TABLES.map(function (t) { return '<button class="tchk' + (P.settings.tables.indexOf(t) >= 0 ? ' on' : '') + '" data-tt="' + t + '">×' + t + '</button>'; }).join('') + '</div>' +
      '<div class="prow-toggle"><span>Timer when fighting slimes</span><button class="mc-btn" data-toggle="slimeTimer">' + (P.settings.slimeTimer ? 'On' : 'Off') + '</button></div>' +
      '<div class="prow-toggle"><span>Start a brand new world (keeps learning progress)</span><button class="mc-btn" data-act="newworld">New world</button></div>' +
      '<div class="prow-toggle"><span>Erase everything (all progress)</span><button class="mc-btn red" data-act="reset">Reset all</button></div></div>';
    $('#parentBody').hidden = false;
  }
  $('#parentBody').addEventListener('click', function (e) {
    var t = e.target.closest('[data-tt]');
    if (t) {
      var n = +t.dataset.tt, i = P.settings.tables.indexOf(n);
      if (i >= 0) { if (P.settings.tables.length > 1) P.settings.tables.splice(i, 1); else toast('Keep at least one table on.'); }
      else P.settings.tables.push(n);
      P.settings.tables.sort(function (a, b) { return a - b; }); saveProfile(); renderParent(); return;
    }
    var tg = e.target.closest('[data-toggle]');
    if (tg) { P.settings[tg.dataset.toggle] = !P.settings[tg.dataset.toggle]; saveProfile(); renderParent(); return; }
    var a = e.target.closest('[data-act]');
    if (a && a.dataset.act === 'newworld') confirmBox('Start a new world?', 'Your blocks and items in this world will be lost. Your stars and level stay.', function () { newWorld(); });
    if (a && a.dataset.act === 'reset') confirmBox('Erase everything?', 'This deletes all progress, stars and worlds on this device.', function () { localStorage.removeItem('mc.profile'); localStorage.removeItem('mc.world'); location.reload(); });
  });
  var confirmCb = null;
  function confirmBox(title, text, cb) { $('#confirmTitle').textContent = title; $('#confirmText').textContent = text; confirmCb = cb; openModal('mConfirm', true); }
  $('#confirmYes').addEventListener('click', function () { closeModal('mConfirm'); if (confirmCb) confirmCb(); });
  $('#confirmNo').addEventListener('click', function () { closeModal('mConfirm'); });

  // ================= rendering =================
  var cv = $('#world'), ctx = cv.getContext('2d'), DPR = 1, VW = 0, VH = 0, TS = 40;
  var cam = { x: 0, y: 0 };
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2); VW = window.innerWidth; VH = window.innerHeight;
    cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
    TS = Math.round(clamp(Math.min(VW / 17, VH / 11), 26, 56));
  }
  function toScreen(wx, wy) { return { x: (wx - cam.x) * TS, y: (wy - cam.y) * TS }; }
  var clouds = [];
  for (var ci = 0; ci < 9; ci++) clouds.push({ x: ci * 21 + Math.random() * 10, y: 2 + Math.random() * 8, w: 3 + Math.floor(Math.random() * 4) });
  function mixCol(a, b, t) { return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(lerp(a[i], b[i], t)); }).join(',') + ')'; }

  function render(time) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.imageSmoothingEnabled = false;
    var dl = daylight();
    // sky
    var top = mixCol([12, 16, 46], [94, 184, 255], dl), bot = mixCol([30, 40, 90], [196, 236, 255], dl);
    var g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    var horizon = (25 - cam.y) * TS;
    // stars & moon / sun
    if (dl < 0.8) {
      ctx.globalAlpha = 1 - dl;
      ctx.fillStyle = '#ffffff';
      for (var s = 0; s < 60; s++) ctx.fillRect((h2(s, 1, 3) * VW) | 0, (h2(s, 2, 3) * VH * 0.6) | 0, 2, 2);
      ctx.fillStyle = '#eef3ff'; ctx.fillRect(VW * 0.78, VH * 0.1, TS * 1.4, TS * 1.4);
      ctx.fillStyle = '#c9d3ea'; ctx.fillRect(VW * 0.78 + TS * 0.3, VH * 0.1 + TS * 0.4, TS * 0.3, TS * 0.3);
      ctx.globalAlpha = 1;
    }
    if (dl > 0.6) {
      ctx.globalAlpha = dl; ctx.fillStyle = '#fff3a0'; ctx.fillRect(VW * 0.15, VH * 0.08, TS * 1.6, TS * 1.6);
      ctx.fillStyle = '#ffe14a'; ctx.fillRect(VW * 0.15 + TS * 0.2, VH * 0.08 + TS * 0.2, TS * 1.2, TS * 1.2);
      // clouds
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      clouds.forEach(function (c2) {
        var cx = ((c2.x * TS - cam.x * TS * 0.35 + time * 0.006) % (VW + 400 + TS * 8) + (VW + 400 + TS * 8)) % (VW + 400 + TS * 8) - 300;
        var cy = (c2.y - cam.y * 0.35) * TS * 0.6;
        ctx.fillRect(cx, cy, c2.w * TS, TS * 0.6); ctx.fillRect(cx + TS * 0.6, cy - TS * 0.4, (c2.w - 1.2) * TS, TS * 0.5);
      });
      ctx.globalAlpha = 1;
    }
    // far hills
    ctx.fillStyle = mixCol([20, 40, 40], [120, 186, 120], dl);
    for (var hx = -1; hx < VW / TS + 2; hx++) {
      var wx = Math.floor(hx + cam.x * 0.5), hh = 4 + noise1(wx / 9, 77) * 6;
      ctx.fillRect(hx * TS - ((cam.x * 0.5) % 1) * TS, horizon - hh * TS * 0.6, TS + 1, VH);
    }
    // tiles
    var x0 = Math.max(0, Math.floor(cam.x)), x1 = Math.min(W - 1, Math.ceil(cam.x + VW / TS));
    var y0 = Math.max(0, Math.floor(cam.y)), y1 = Math.min(H - 1, Math.ceil(cam.y + VH / TS));
    var ox = -cam.x * TS, oy = -cam.y * TS;
    for (var y = y0; y <= y1; y++) {
      for (var x = x0; x <= x1; x++) {
        var t = T[y * W + x], sx = Math.floor(ox + x * TS), sy = Math.floor(oy + y * TS);
        var under = y > SURF[x];
        if (t === B.AIR || !BLOCK[t].solid) {
          if (under) ctx.drawImage(y <= SURF[x] + 4 ? TEX.bgDirt : TEX.bg, sx, sy, TS + 1, TS + 1);
          if (t !== B.AIR) ctx.drawImage(TEX[t], sx, sy, TS + 1, TS + 1);
        } else ctx.drawImage(TEX[t], sx, sy, TS + 1, TS + 1);
        // lighting
        var i = y * W + x, lv = Math.max(SKY[i] * dl, BLK[i]) / 15;
        if (!(t === B.AIR && !under && SKY[i] === 15)) {
          var a = (1 - lv) * 0.86;
          if (a > 0.03) { ctx.fillStyle = 'rgba(6,4,18,' + a.toFixed(2) + ')'; ctx.fillRect(sx, sy, TS + 1, TS + 1); }
        }
      }
    }
    // target highlight
    var hl = target || hover;
    if (hl && game.started) {
      var hp = toScreen(hl.x, hl.y);
      ctx.fillStyle = target ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.12)'; ctx.fillRect(hp.x, hp.y, TS, TS);
      ctx.fillStyle = '#fff';
      ctx.fillRect(hp.x, hp.y, TS, 2); ctx.fillRect(hp.x, hp.y + TS - 2, TS, 2); ctx.fillRect(hp.x, hp.y, 2, TS); ctx.fillRect(hp.x + TS - 2, hp.y, 2, TS);
      if (target) { ctx.fillStyle = 'rgba(0,0,0,.55)'; var k = TS / 16; [[3, 4], [4, 5], [5, 5], [6, 6], [10, 3], [10, 4], [11, 5], [8, 9], [8, 10], [9, 11], [5, 11], [4, 12], [12, 10]].forEach(function (p) { ctx.fillRect(hp.x + p[0] * k, hp.y + p[1] * k, k, k); }); }
    }
    // slimes
    slimes.forEach(function (sl) {
      var p = toScreen(sl.x, sl.y), w = sl.w * TS * (1 + sl.sq * 0.4), hgt = sl.h * TS * (1 - sl.sq * 0.4);
      var px = p.x + (sl.w * TS - w) / 2, py = p.y + sl.h * TS - hgt;
      ctx.fillStyle = '#2e8b2e'; ctx.fillRect(px, py, w, hgt);
      ctx.fillStyle = '#6ad46a'; ctx.fillRect(px + w * 0.08, py + hgt * 0.1, w * 0.84, hgt * 0.8);
      ctx.fillStyle = '#b8ffb8'; ctx.fillRect(px + w * 0.15, py + hgt * 0.18, w * 0.18, hgt * 0.14);
      var ex = player.x > sl.x ? w * 0.12 : 0;
      ctx.fillStyle = '#123'; ctx.fillRect(px + w * 0.22 + ex, py + hgt * 0.35, w * 0.16, hgt * 0.22); ctx.fillRect(px + w * 0.52 + ex, py + hgt * 0.35, w * 0.16, hgt * 0.22);
      ctx.fillRect(px + w * 0.36 + ex, py + hgt * 0.7, w * 0.2, hgt * 0.08);
    });
    // player
    if (game.started || true) {
      var pp = toScreen(player.x, player.y), u = player.w * TS / 10;
      if (!(player.hurtT > 0 && Math.floor(player.hurtT * 10) % 2)) drawMiner(ctx, pp.x, pp.y, u, player.face, player.walk, player.swing);
    }
    // particles
    particles.forEach(function (p2) {
      var q = toScreen(p2.x, p2.y), sz = p2.s * TS;
      if (p2.tex) ctx.drawImage(p2.tex, 4, 4, 4, 4, q.x - sz / 2, q.y - sz / 2, sz, sz);
      else { ctx.fillStyle = p2.c; ctx.fillRect(q.x - sz / 2, q.y - sz / 2, sz, sz); }
    });
  }

  function drawMiner(g, x, y, u, face, walk, swing) {
    function r(px, py, w, h, c) { g.fillStyle = c; g.fillRect(x + (face < 0 ? (10 - px - w) : px) * u, y + py * u, w * u + 0.5, h * u + 0.5); }
    var leg = Math.round(Math.sin(walk) * 1.5);
    var shirt = P.look.shirt, helm = P.look.helmet, skin = '#f0c08a', pants = '#3c4f8a', boot = '#3a2a1a';
    // legs
    r(2, 16 + Math.max(0, leg), 3, 6 - Math.max(0, leg), pants); r(5, 16 + Math.max(0, -leg), 3, 6 - Math.max(0, -leg), pants);
    r(2, 22, 3, 2, boot); r(5, 22, 3, 2, boot);
    // body & arms
    r(2, 9, 6, 7, shirt); r(2, 15, 6, 1, 'rgba(0,0,0,.25)');
    var arm = swing > 0 ? -2 : Math.round(-Math.sin(walk) * 1);
    r(0, 9 + Math.max(0, arm), 2, 5, shirt); r(0, 14 + Math.max(0, arm), 2, 1, skin);
    r(8, 9 + Math.max(0, -arm), 2, 5, shirt); r(8, 14 + Math.max(0, -arm), 2, 1, skin);
    // head
    r(2, 3, 6, 6, skin);
    r(6, 5, 1, 1, '#2b1d0e'); r(3, 5, 1, 1, '#2b1d0e');
    r(4, 7, 2, 1, '#b5704a');
    // helmet with lamp
    r(1, 0, 8, 3, helm); r(1, 2, 9, 1, 'rgba(0,0,0,.25)'); r(7, 0, 2, 2, '#fff8c0');
    // tool
    var tier = S ? toolTier() : 0;
    if (tier && ICON['pick' + tier]) {
      var hx = face < 0 ? x - 4 * u : x + 8 * u, hy = y + (swing > 0 ? 7 : 10) * u;
      g.save && g.save();
      g.drawImage(ICON['pick' + tier], hx, hy, 6 * u, 6 * u);
      g.restore && g.restore();
    }
  }

  // ================= input =================
  var hover = null;
  function tileFromEvent(e) { var r = cv.getBoundingClientRect(); return { x: Math.floor(cam.x + (e.clientX - r.left) / TS), y: Math.floor(cam.y + (e.clientY - r.top) / TS) }; }
  cv.addEventListener('pointerdown', function (e) {
    if (paused()) return;
    e.preventDefault();
    ac();
    var t = tileFromEvent(e), wx = cam.x + e.clientX / TS, wy = cam.y + e.clientY / TS;
    // slimes first
    for (var i = 0; i < slimes.length; i++) {
      var s = slimes[i];
      if (wx >= s.x - 0.3 && wx <= s.x + s.w + 0.3 && wy >= s.y - 0.4 && wy <= s.y + s.h + 0.3) { fightSlime(s); return; }
    }
    if (tileAt(t.x, t.y) === B.AIR) { if (!tryPlace(t.x, t.y)) { if (!S.sel) toast('Tap a block to mine it. Pick a block in your hotbar to build.'); } }
    else tryMine(t.x, t.y);
  });
  cv.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && !paused()) { var t = tileFromEvent(e); hover = reach(t.x, t.y) ? t : null; } });
  cv.addEventListener('pointerleave', function () { hover = null; });
  async function fightSlime(s) {
    if (!reach(Math.floor(s.x), Math.floor(s.y))) { toast('Get closer to the slime!'); return; }
    var res = await quiz({ title: 'Defeat the slime!', icon: 'slime', tables: enabled(), count: 1, timeLimit: P.settings.slimeTimer ? 10 : 0, hint: 'Quick! Answer to make it go poof!' });
    var i = slimes.indexOf(s);
    if (res.done && i >= 0) {
      slimes.splice(i, 1); poof(s, true); sfx.slime();
      var sp = toScreen(s.x + 0.5, s.y);
      give('slime', 1); floater('+1', sp.x, sp.y, 'slime'); addXP(res.xp + 8, sp.x, sp.y); afterChange();
    }
  }
  $('#hotbar').addEventListener('click', function (e) {
    var b = e.target.closest('[data-item]'); if (!b) return;
    var k = b.dataset.item;
    if (ITEMS[k].use) useItem(k); else { S.sel = k; sfx.key(); }
    renderHotbar();
  });
  var KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ' ': 'up', ArrowDown: 'down', s: 'down', S: 'down' };
  document.addEventListener('keydown', function (e) {
    if (quizState && openModals[openModals.length - 1] === 'mQuiz') {
      if (/^[0-9]$/.test(e.key)) quizKey(e.key);
      else if (e.key === 'Backspace') quizKey('del');
      else if (e.key === 'Enter') quizKey('ok');
      else if (e.key === 'Escape' && !quizState.o.noCancel) finishQuiz(false);
      e.preventDefault(); return;
    }
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape' && openModals.length) { var top = openModals[openModals.length - 1]; if (top !== 'mFaint' && top !== 'mNew') closeModal(top); return; }
    if (paused()) return;
    if (KEYMAP[e.key]) { keys[KEYMAP[e.key]] = true; e.preventDefault(); }
    else if (/^[1-9]$/.test(e.key)) { var slots = document.querySelectorAll('#hotbar .slot'); var sl = slots[+e.key - 1]; if (sl) sl.click(); }
    else if (e.key === 'e' || e.key === 'E' || e.key === 'c' || e.key === 'C') openCraft();
    else if (e.key === 'b' || e.key === 'B') openBook();
  });
  document.addEventListener('keyup', function (e) { if (KEYMAP[e.key]) keys[KEYMAP[e.key]] = false; });
  $('#qPad').addEventListener('click', function (e) { var b = e.target.closest('[data-d]'); if (b) quizKey(b.dataset.d); });
  $('#qCancel').addEventListener('click', function () { finishQuiz(false); });
  document.querySelectorAll('#touch [data-k]').forEach(function (b) {
    var k = b.dataset.k;
    function on(e) { e.preventDefault(); if (!paused()) { keys[k] = true; b.classList.add('on'); } }
    function off(e) { e.preventDefault(); keys[k] = false; b.classList.remove('on'); }
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
  });
  window.addEventListener('touchstart', function () { if (!document.body.classList.contains('has-touch')) { document.body.classList.add('has-touch'); $('#touch').hidden = false; } }, { passive: true });
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches) { document.body.classList.add('has-touch'); $('#touch').hidden = false; }
  window.addEventListener('blur', function () { keys.left = keys.right = keys.up = keys.down = false; });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveWorld(); });
  window.addEventListener('pagehide', saveWorld);

  $('#btnCraft').addEventListener('click', openCraft);
  $('#btnBook').addEventListener('click', openBook);
  $('#btnMenu').addEventListener('click', function () { $('#mSound').textContent = 'Sound: ' + (P.settings.sound ? 'on' : 'off'); openModal('mMenu'); });
  $('#mChar').addEventListener('click', openChar);
  $('#mSound').addEventListener('click', function () { P.settings.sound = !P.settings.sound; saveProfile(); this.textContent = 'Sound: ' + (P.settings.sound ? 'on' : 'off'); sfx.key(); });
  $('#mHow').addEventListener('click', function () { openModal('mHow'); });
  $('#mParent').addEventListener('click', openParent);
  $('#mTitle').addEventListener('click', function () { saveWorld(); closeModal('mMenu'); toTitle(); });
  $('#btnRespawn').addEventListener('click', function () { S.hearts = 5; spawnPlayer(false); slimes.length = 0; renderHearts(); closeModal('mFaint'); saveWorld(); });

  // ================= game flow =================
  var game = { started: false, last: 0 };
  function toTitle() {
    game.started = false;
    $('#hud').hidden = true; $('#title').hidden = false;
    $('#titleWelcome').textContent = P.name ? 'Welcome back, ' + P.name + '! Level ' + P.level : '';
    $('#btnPlay').textContent = P.name && S.saved ? '▶ Continue' : '▶ Play';
    $('#btnNewWorld').hidden = !(P.name && S.saved);
  }
  function startGame() {
    $('#title').hidden = true; $('#hud').hidden = false;
    spawnPlayer(true);
    game.started = true;
    renderHearts(); renderXP(); renderHotbar(); renderQuest(); renderDepth(); checkQuests();
    snapCam();
    if (!S.saved) { saveWorld(); setTimeout(function () { toast('Hi ' + P.name + '! Walk to the tree and tap its trunk to start.'); }, 600); }
  }
  function newWorld() {
    var seed = Math.floor(Math.random() * 1e9);
    genWorld(seed); S = newWorldState(seed); computeLight(); slimes.length = 0;
    spawnPlayer(false); S.saved = false; saveWorld();
    if (game.started) { renderHearts(); renderHotbar(); renderQuest(); toast('A brand new world! Good luck, ' + P.name + '.'); } else toTitle();
    closeModal('mParent');
  }
  $('#btnPlay').addEventListener('click', function () {
    ac();
    if (!P.name) { openNew(); return; }
    startGame();
  });
  $('#btnNewWorld').addEventListener('click', function () {
    confirmBox('Start a new world?', 'Your blocks and items in this world will be lost. Your stars and level stay.', function () { newWorld(); startGame(); });
  });
  $('#btnHow').addEventListener('click', function () { openModal('mHow'); });
  function openNew() {
    $('#inName').value = '';
    swatches($('#inShirt'), SHIRTS.filter(function (s) { return s.lv <= 1; }), P.look.shirt, 'shirt');
    openModal('mNew');
    setTimeout(function () { $('#inName').focus(); }, 100);
  }
  $('#inShirt').addEventListener('click', function (e) { var b = e.target.closest('.swatch'); if (!b) return; P.look.shirt = b.dataset.c; swatches($('#inShirt'), SHIRTS.filter(function (s) { return s.lv <= 1; }), P.look.shirt, 'shirt'); });
  $('#inName').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#btnStart').click(); e.stopPropagation(); });
  $('#btnStart').addEventListener('click', function () {
    var n = $('#inName').value.trim().slice(0, 12);
    if (!n) { toast('Type your name first!'); return; }
    P.name = n; saveProfile(); closeModal('mNew');
    startGame();
    setTimeout(function () { openModal('mHow'); }, 300);
  });

  function snapCam() { var tg = camTarget(); cam.x = tg.x; cam.y = tg.y; }
  function camTarget() {
    var cx = player.x + player.w / 2 - VW / TS / 2, cy = player.y + player.h / 2 - VH / TS / 2 - 0.5;
    return { x: clamp(cx, 0, Math.max(0, W - VW / TS)), y: clamp(cy, -6, H - VH / TS) };
  }
  function loop(now) {
    var dt = Math.min(0.05, (now - (game.last || now)) / 1000); game.last = now;
    if (game.started && !paused()) {
      S.time += dt; P.stats.playMs += dt * 1000;
      updatePlayer(dt); updateSlimes(dt);
      var tg = camTarget(); cam.x = lerp(cam.x, tg.x, Math.min(1, dt * 8)); cam.y = lerp(cam.y, tg.y, Math.min(1, dt * 8));
      if (Math.floor(now / 500) !== game.tick) { game.tick = Math.floor(now / 500); renderDepth(); if (!isNight() && S.hearts < 5 && Math.random() < 0.02) { S.hearts++; renderHearts(); } }
    } else if (!game.started) {
      cam.x = W / 2 - VW / TS / 2 + Math.sin(now / 9000) * 18; cam.y = SURF[W / 2] - VH / TS * 0.55;
    }
    quizTick();
    for (var i = particles.length - 1; i >= 0; i--) { var p = particles[i]; p.vy += 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.life <= 0) particles.splice(i, 1); }
    render(now);
    requestAnimationFrame(loop);
  }

  // ================= boot =================
  buildTextures();
  $('#craftIco').src = ICONURL.bench;
  resize();
  loadOrCreateWorld();
  spawnPlayer(true);
  toTitle();
  setInterval(function () { if (game.started) saveWorld(); }, 15000);
  requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });

  // test hooks
  window.MC = { S: function () { return S; }, P: P, T: T, SURF: SURF, B: B, player: player, keys: keys, tryMine: tryMine, craft: craft, RECIPES: RECIPES, give: give, quizKey: quizKey, quizState: function () { return quizState; }, pickFact: pickFact, tableInfo: tableInfo, computeLight: computeLight, render: render, cam: cam, setTime: function (t) { S.time = t; }, slimes: slimes, toolTier: toolTier, openCraft: openCraft, openBook: openBook, TS: function () { return TS; } };
})();
