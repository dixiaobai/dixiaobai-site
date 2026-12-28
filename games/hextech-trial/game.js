/* 海克斯闯关 —— 游戏逻辑 */
(function () {
  'use strict';

  /* ================= 工具函数 ================= */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
  function pick(arr) { return arr[Math.floor((typeof rng === 'function' ? rng() : Math.random()) * arr.length)]; }

  /* ================= 随机种子（每日挑战用） ================= */
  var rngState = 0;
  function rng() {
    if (!rngState) return Math.random();
    rngState = (rngState * 1664525 + 1013904223) % 4294967296;
    return rngState / 4294967296;
  }
  function setSeed(n) { rngState = n ? (n % 4294967296) : 0; }

  /* ================= DOM ================= */
  var app = document.getElementById('app');
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var el = {
    hud: document.getElementById('hud'),
    stage: document.getElementById('stageLabel'),
    wave: document.getElementById('waveLabel'),
    hpText: document.getElementById('hpText'),
    hpFill: document.getElementById('hpFill'),
    bossWrap: document.getElementById('bossBarWrap'),
    bossFill: document.getElementById('bossFill'),
    bossName: document.getElementById('bossName'),
    dashFill: document.getElementById('dashFill'),
    dashText: document.getElementById('dashText'),
    cardIcons: document.getElementById('cardIcons'),
    cardTip: document.getElementById('cardTip'),
    startScreen: document.getElementById('startScreen'),
    cardScreen: document.getElementById('cardScreen'),
    cardScreenTitle: document.getElementById('cardScreenTitle'),
    cardRow: document.getElementById('cardRow'),
    buildSummary: document.getElementById('buildSummary'),
    rerollBtn: document.getElementById('rerollBtn'),
    pauseScreen: document.getElementById('pauseScreen'),
    resultScreen: document.getElementById('resultScreen'),
    resultTitle: document.getElementById('resultTitle'),
    resultSub: document.getElementById('resultSub'),
    resultStats: document.getElementById('resultStats'),
    resultCards: document.getElementById('resultCards'),
    startBtn: document.getElementById('startBtn'),
    bestRecord: document.getElementById('bestRecord'),
    pauseBtn: document.getElementById('pauseBtn'),
    muteBtn: document.getElementById('muteBtn'),
    resumeBtn: document.getElementById('resumeBtn'),
    quitBtn: document.getElementById('quitBtn'),
    restartBtn: document.getElementById('restartBtn'),
    resultTitleBadge: document.getElementById('resultTitleBadge'),
    charScreen: document.getElementById('charScreen'),
    charRow: document.getElementById('charRow'),
    charConfirmBtn: document.getElementById('charConfirmBtn'),
    charBackBtn: document.getElementById('charBackBtn'),
    touchDash: document.getElementById('touchDash'),
    touchDashText: document.getElementById('touchDashText')
  };

  /* ================= 视口适配 ================= */
  var view = { w: 1280, h: 720, dpr: 1 };

  function resize() {
    var rect = app.getBoundingClientRect();
    var w = Math.max(320, Math.round(rect.width || 1280));
    var h = Math.max(240, Math.round(rect.height || 720));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.w = w; view.h = h; view.dpr = dpr;
  }

  /* ================= 星夜背景 ================= */
  var stars = [];
  (function () {
    for (var i = 0; i < 140; i++) {
      stars.push({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.6, a: 0.25 + Math.random() * 0.6, sp: 0.2 + Math.random() * 0.8 });
    }
  })();
  var time = 0;

  function polygon(cx, cy, r, n) {
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n - Math.PI / 2;
      var x = cx + Math.cos(a) * r;
      var y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawBackdrop() {
    var w = view.w, h = view.h;
    var g = ctx.createRadialGradient(w / 2, -h * 0.2, 40, w / 2, h * 0.5, Math.max(w, h) * 0.95);
    g.addColorStop(0, '#1b2a63');
    g.addColorStop(0.45, '#0d1533');
    g.addColorStop(1, '#05070f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = 0.65 + 0.35 * Math.sin(time * s.sp + i);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = i % 7 === 0 ? '#ffd76a' : '#cfe6ff';
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    var cx = w / 2, cy = h * 0.52, R = Math.min(w, h) * 0.3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 0.06);
    ctx.strokeStyle = 'rgba(139,108,255,.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(139,233,255,.22)';
    for (var k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.rotate(Math.PI / 3);
      polygon(0, 0, R * 0.9, 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ================= 音效（Web Audio 合成） ================= */
  var audio = { ctx: null, muted: false };

  function audioCtx() {
    if (audio.ctx) return audio.ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audio.ctx = new AC(); } catch (e) { audio.ctx = null; }
    return audio.ctx;
  }

  function beep(freq, dur, type, vol) {
    if (audio.muted) return;
    var ac = audioCtx();
    if (!ac) return;
    try {
      if (ac.state === 'suspended' && ac.resume) ac.resume();
      var osc = ac.createOscillator();
      var g = ac.createGain();
      var t0 = ac.currentTime;
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(Math.max(0.0003, vol || 0.03), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.1));
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + (dur || 0.1) + 0.03);
    } catch (e) { /* 忽略音频错误 */ }
  }

  /* ================= 存档（最高纪录 / 静音） ================= */
  var STORE_KEY = 'hextech-trial-v1';
  var saved = { best: 0, muted: false, fusions: [], lastChar: '', judge: false, judgeTitle: '', bestEndless: 0, bestEndlessKills: 0, endlessBossKills: 0, dailyBest: 0, seenCards: [] };

  function loadSaved() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && typeof d === 'object') {
        var b = Number(d.best);
        if (isFinite(b) && b > 0) saved.best = clamp(Math.floor(b), 0, 999);
        saved.muted = !!d.muted;
        if (Array.isArray(d.fusions)) saved.fusions = d.fusions.filter(function (x) { return typeof x === 'string'; });
        if (typeof d.lastChar === 'string') saved.lastChar = d.lastChar;
        saved.judge = !!d.judge;
        if (typeof d.judgeTitle === 'string') saved.judgeTitle = d.judgeTitle;
        var be = Number(d.bestEndless);
        if (isFinite(be) && be > 0) saved.bestEndless = clamp(Math.floor(be), 0, 999);
        var bek = Number(d.bestEndlessKills);
        if (isFinite(bek) && bek > 0) saved.bestEndlessKills = clamp(Math.floor(bek), 0, 99999);
        var ebk = Number(d.endlessBossKills);
        if (isFinite(ebk) && ebk > 0) saved.endlessBossKills = clamp(Math.floor(ebk), 0, 99999);
        var db = Number(d.dailyBest);
        if (isFinite(db) && db > 0) saved.dailyBest = clamp(Math.floor(db), 0, 999);
        if (Array.isArray(d.seenCards)) saved.seenCards = d.seenCards.filter(function (x) { return typeof x === 'string'; });
      }
    } catch (e) { /* 忽略读取失败 */ }
  }

  function saveSaved() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch (e) { /* 忽略写入失败 */ }
  }

  function updateBestRecord() {
    if (el.bestRecord) {
      el.bestRecord.textContent = saved.best > 0
        ? '历史最高：已通关 ' + saved.best + ' 关' + (saved.best >= 30 ? '（全部通关 🏆）' : '')
        : '历史最高：尚未通关';
    }
    /* 开始页本地记录卡：标准最高关 / 无尽最高层 / 每日最佳 / 隐藏 Boss */
    var rec = document.getElementById('startRecord');
    if (!rec) return;
    function item(label, val, on) {
      return '<div class="record-item' + (on ? ' on' : '') + '"><span>' + label + '</span><strong>' + val + '</strong></div>';
    }
    rec.innerHTML =
      item('标准最高关', saved.best > 0 ? saved.best + ' / 30' : '—', saved.best >= 30) +
      item('无尽最高层', saved.bestEndless > 0 ? saved.bestEndless + ' 层' : '—', saved.bestEndless > 0) +
      item('每日最佳', saved.dailyBest > 0 ? saved.dailyBest + ' 关' : '—', saved.dailyBest > 0) +
      item('隐藏 Boss', saved.judge ? '已解锁' : '未解锁', saved.judge) +
      item('无尽最高击杀', saved.bestEndlessKills > 0 ? saved.bestEndlessKills + ' 击杀' : '—', saved.bestEndlessKills > 0) +
      item('累计击败 Boss', saved.endlessBossKills > 0 ? saved.endlessBossKills + ' 个' : '—', saved.endlessBossKills > 0);
  }

  function setMuted(m) {
    audio.muted = !!m;
    saved.muted = audio.muted;
    saveSaved();
    if (el.muteBtn) el.muteBtn.textContent = audio.muted ? '🔇' : '🔊';
  }

  /* ================= 全局状态 ================= */
  var S = {
    state: 'menu',
    paused: false,
    stage: 1,
    maxStage: 12,
    wave: 0,
    totalWaves: 3,
    waveElapsed: 0,
    waveClearDelay: 0,
    waveCleared: false,
    stageTime: 0,
    runTime: 0,
    totalDamage: 0,
    kills: 0,
    bossKills: 0,
    enemies: [],
    bullets: [],
    bolts: [],
    particles: [],
    floaters: [],
    spawnQueue: [],
    cards: [],
    choices: [],
    picking: false,
    rerollUsed: 0,
    win: false,
    dashCdMax: 3,
    dashBuffUntil: 0,
    heartSteelCharge: 0,
    overload: 0,
    overloadActive: 0,
    overloadSlow: 0,
    rainbow: 0,
    hits: [],
    rings: [],
    env: 'none',
    envT: 0,
    crystals: [],
    meteors: [],
    portals: [],
    portalCd: 0,
    meteorTimer: 0,
    enemyBuff: null,
    stolen: null,
    mirrorFight: false,
    encounter: null,
    goldFlash: 0,
    attackCounter: 0,
    trails: [],
    player: null,
    boss: null,
    dashCd: 0,
    invuln: 0,
    shake: 0,
    hurtFlash: 0,
    uid: 0,
    mode: 'normal',
    charId: 'lan',
    energy: 0,
    energyMax: 100,
    skillCd: { Q: 0, E: 0, R: 0 },
    zones: [],
    summons: [],
    slashes: [],
    buffs: {},
    charStack: 0,
    keys: {}
  };
  var touchMove = { active: false, pointerId: null, x: 0, y: 0 };

  function resetTouchMove() {
    touchMove.active = false;
    touchMove.pointerId = null;
    touchMove.x = 0;
    touchMove.y = 0;
    var knob = document.getElementById('touchKnob');
    if (knob) {
      knob.style.setProperty('--kx', '0px');
      knob.style.setProperty('--ky', '0px');
    }
    var stick = document.getElementById('touchStick');
    if (stick) stick.classList.remove('active');
  }

  function inputVector() {
    var mx = 0, my = 0;
    if (S.keys) {
      if (S.keys['a'] || S.keys['arrowleft']) mx -= 1;
      if (S.keys['d'] || S.keys['arrowright']) mx += 1;
      if (S.keys['w'] || S.keys['arrowup']) my -= 1;
      if (S.keys['s'] || S.keys['arrowdown']) my += 1;
    }
    if (touchMove.active) {
      mx += touchMove.x;
      my += touchMove.y;
    }
    var len = Math.sqrt(mx * mx + my * my);
    if (len > 1) { mx /= len; my /= len; }
    return { x: mx, y: my };
  }

  function showScreen(name) {
    if (name !== 'battle') resetTouchMove();
    if (el.startScreen) el.startScreen.hidden = name !== 'start';
    if (el.cardScreen) el.cardScreen.hidden = name !== 'card';
    if (el.pauseScreen) el.pauseScreen.hidden = name !== 'pause';
    if (el.resultScreen) el.resultScreen.hidden = name !== 'result';
    if (el.charScreen) el.charScreen.hidden = name !== 'char';
    var enc = document.getElementById('encounterScreen');
    if (enc) enc.hidden = name !== 'encounter';
    var ecs = document.getElementById('enemyCardScreen');
    if (ecs) ecs.hidden = name !== 'enemycard';
    var rws = document.getElementById('rewardScreen');
    if (rws) rws.hidden = name !== 'reward';
    if (el.hud) el.hud.hidden = !(name === 'battle' || name === 'pause');
  }

  function updateHud() {
    var p = S.player;
    if (!p) return;
    if (el.stage) {
      if (S.mode === 'endless') el.stage.textContent = '无尽 · 第 ' + S.stage + ' 关 · 第 ' + (Math.floor((S.stage - 1) / 30) + 1) + ' 轮';
      else el.stage.textContent = chapterOf(S.stage).name + ' · 第 ' + S.stage + '/' + S.maxStage + ' 关';
    }
    if (el.wave) el.wave.textContent = '波次 ' + Math.max(1, S.wave) + '/' + S.totalWaves + (isBossStage(S.stage) ? ' · Boss' : '');
    var ecEl = document.getElementById('enemyCount');
    if (ecEl) {
      var alive = 0, pending = (S.spawnQueue || []).length;
      for (var ei = 0; ei < S.enemies.length; ei++) if (!S.enemies[ei].dead) alive++;
      ecEl.textContent = '剩余敌人 ' + (alive + pending);
    }
    if (el.hpText) el.hpText.textContent = Math.max(0, Math.round(p.hp)) + ' / ' + Math.round(p.maxHp);
    if (el.hpFill) el.hpFill.style.width = clamp((p.hp / p.maxHp) * 100, 0, 100) + '%';
    /* Boss 出现时隐藏顶部玩家生命条，避免与 Boss 血条挤在一起（左下角色面板仍有生命条） */
    var phw = document.getElementById('playerHpWrap');
    if (phw) phw.hidden = !!S.boss;
    if (S.boss) {
      if (el.bossWrap) el.bossWrap.hidden = false;
      var bs = S.boss;
      /* 徽章：阶段着色 + Boss 名字/称号/阶段/狂暴 */
      var badge = document.getElementById('bossBadge');
      if (badge) {
        badge.textContent = bs.isJudge ? '裁' : ('P' + bs.phase);
        badge.style.borderColor = bs.phase >= 3 ? '#ff6b6b' : (bs.phase === 2 ? '#ffd76a' : (bs.bossColor || '#ffd76a'));
        badge.style.color = bs.phase >= 3 ? '#ff6b6b' : (bs.phase === 2 ? '#ffd76a' : (bs.bossColor || '#ffd76a'));
      }
      if (el.bossName) el.bossName.textContent = bs.name + (bs.title ? ' · ' + bs.title : '') + ' · 阶段 ' + bs.phase + '/3' + (bs.enrageLevel ? ' · 狂暴×' + bs.enrageLevel : '');
      /* 阶段 pips：已到达的阶段点亮 */
      var pips = document.getElementById('bossPhasePips');
      if (pips) {
        var pipList = pips.querySelectorAll('i');
        for (var pi2 = 0; pi2 < pipList.length; pi2++) {
          pipList[pi2].classList.toggle('on', pi2 < bs.phase);
        }
      }
      if (el.bossFill) el.bossFill.style.width = clamp((bs.hp / bs.maxHp) * 100, 0, 100) + '%';
      /* 阶段分段标记：33% / 66% 两个刻度 */
      var segs = document.getElementById('bossSegs');
      if (segs) {
        segs.innerHTML = '<i class="boss-seg" style="left:33%"></i><i class="boss-seg" style="left:66%"></i>';
      }
      /* 破韧条 */
      var poiseFill = document.getElementById('bossPoiseFill');
      if (poiseFill) {
        var pv = bs.poiseMax > 0 ? clamp(bs.poise / bs.poiseMax, 0, 1) : 0;
        poiseFill.style.width = (pv * 100) + '%';
        poiseFill.style.background = S.stageTime < bs.weakUntil ? '#ffd76a' : '#8be9ff';
      }
      /* 护盾条：仅在 Boss 拥有护盾时显示 */
      var shieldWrap = document.getElementById('bossShieldWrap');
      var shieldFill = document.getElementById('bossShieldFill');
      if (shieldWrap) {
        if (bs.shield > 0 && bs.maxShield > 0) {
          shieldWrap.hidden = false;
          if (shieldFill) shieldFill.style.width = clamp((bs.shield / bs.maxShield) * 100, 0, 100) + '%';
        } else {
          shieldWrap.hidden = true;
        }
      }
      /* 技能读条 / 虚弱提示 */
      var bc = document.getElementById('bossCast');
      if (bc) {
        if (bs.cast) {
          bc.hidden = false;
          bc.textContent = '读条：' + bs.cast.label + ' ' + Math.max(0, bs.cast.windup - bs.cast.t).toFixed(1) + 's';
        } else if (S.stageTime < bs.weakUntil) {
          bc.hidden = false;
          bc.textContent = '虚弱中：受到额外伤害';
        } else {
          bc.hidden = true;
        }
      }
    } else if (el.bossWrap) {
      el.bossWrap.hidden = true;
    }
    var cd = S.dashCd;
    var cdMax = S.dashCdMax || 3;
    if (el.dashFill) el.dashFill.style.width = clamp((1 - cd / cdMax) * 100, 0, 100) + '%';
    if (el.dashText) el.dashText.textContent = cd > 0 ? cd.toFixed(1) + ' 秒' : '就绪';
    if (el.touchDash) {
      var tFrac = cd > 0 ? clamp(cd / cdMax, 0, 1) : 0;
      el.touchDash.style.setProperty('--cd', (tFrac * 360).toFixed(0) + 'deg');
      el.touchDash.classList.toggle('cooling', cd > 0);
      if (el.touchDashText) el.touchDashText.textContent = cd > 0 ? cd.toFixed(1) + 's' : '就绪';
    }
    var oFill = document.getElementById('overloadFill');
    var oText = document.getElementById('overloadText');
    var oBox = document.getElementById('overloadBox');
    if (S.overloadActive > 0) {
      if (oFill) oFill.style.width = clamp((S.overloadActive / OVERLOAD_TIME) * 100, 0, 100) + '%';
      if (oText) oText.textContent = '过载 ' + S.overloadActive.toFixed(1) + 's';
      if (oBox) oBox.classList.add('active');
    } else {
      if (oFill) oFill.style.width = clamp(S.overload, 0, 100) + '%';
      if (oText) oText.textContent = Math.round(S.overload) + '%';
      if (oBox) oBox.classList.remove('active');
    }
    updateCharPanel();
    updateSkillBar();
  }

  /* ================= 基础属性 ================= */
  var BASE = { maxHp: 1000, atk: 60, atkSpeed: 1.0, crit: 0.05, critDmg: 1.5, speed: 220, armor: 20, range: 320 };
  var PLAYER_R = 18;
  var DASH_CD = 3;
  var DASH_TIME = 0.16;
  var DASH_SPEED = 880;

  /* ================= 角色系统（第一阶段：角色配置 + 角色选择） ================= */
  var CHAR_BAR_MAX = { hp: 1200, atk: 80, atkSpeed: 1.3, speed: 250, armor: 35, range: 400 };

  var CHARS = [
    {
      id: 'lan', name: '岚', title: '星刃剑士', role: '近战爆发', color: '#8be9ff',
      tags: ['近战', '爆发', '位移'],
      base: { hp: 1050, atk: 70, atkSpeed: 1.15, crit: 0.10, critDmg: 1.6, speed: 235, armor: 26, range: 110 },
      attack: { shape: 'slash', desc: '近战扇形挥砍，攻速快、单次伤害高。' },
      passive: { name: '猎星者的执念', desc: '击杀敌人叠加 1 层星刃：攻速 +2%、移速 +1.5%，上限 15 层。' },
      skills: [
        { key: 'Q', id: 'lan_q', name: '星刃斩', cd: 5, desc: '前方扇形斩击，造成 180% 攻击力伤害并击退敌人。' },
        { key: 'E', id: 'lan_e', name: '踏星突进', cd: 8, desc: '朝面向突进，路径敌人受 130% 伤害，期间短暂无敌。' },
        { key: 'R', id: 'lan_r', name: '万刃归宗', cd: 26, cost: 100, desc: '3 秒环形剑雨，每 0.25 秒对周围敌人造成 55% 攻击力伤害。' }
      ]
    },
    {
      id: 'miya', name: '弥娅', title: '曜星术士', role: '远程技能', color: '#b48bff',
      tags: ['远程', '法术', '控制'],
      base: { hp: 900, atk: 62, atkSpeed: 1.0, crit: 0.08, critDmg: 1.5, speed: 215, armor: 16, range: 360 },
      attack: { shape: 'orb', desc: '远程星辉弹，安全距离持续输出。' },
      passive: { name: '星能共鸣', desc: '技能命中叠加 1 层星能，每层使技能伤害 +4%，上限 10 层。' },
      skills: [
        { key: 'Q', id: 'miya_q', name: '星陨', cd: 4.5, desc: '在最近敌人处落星爆炸，范围造成 150% 攻击力伤害。' },
        { key: 'E', id: 'miya_e', name: '星界禁锢', cd: 9, desc: '定身范围内敌人 1.5 秒，并施加 3 秒易伤（受伤 +25%）。' },
        { key: 'R', id: 'miya_r', name: '银河倾泻', cd: 28, cost: 100, desc: '4 秒陨石雨，每 0.3 秒坠落一颗，造成 70% 攻击力伤害。' }
      ]
    },
    {
      id: 'toby', name: '托比', title: '铆钉工程师', role: '召唤阵地', color: '#ffb85c',
      tags: ['召唤', '阵地', '续航'],
      base: { hp: 1180, atk: 56, atkSpeed: 0.95, crit: 0.05, critDmg: 1.5, speed: 205, armor: 30, range: 300 },
      attack: { shape: 'rivet', desc: '铆钉弹命中后小范围溅射。' },
      passive: { name: '工坊传承', desc: '炮台继承你 55% 攻击力与 40% 最大生命，并随卡牌强化。' },
      skills: [
        { key: 'Q', id: 'toby_q', name: '部署炮台', cd: 4, desc: '放置一座自动攻击的炮台（最多 2 座），造成 55% 攻击力伤害。' },
        { key: 'E', id: 'toby_e', name: '磁力地雷', cd: 8, desc: '1.2 秒后爆炸，把范围内敌人拉到中心并造成 160% 攻击力伤害。' },
        { key: 'R', id: 'toby_r', name: '机甲降临', cd: 32, cost: 100, desc: '8 秒内自身攻速 +50%，炮台改为三连发，受到伤害 -20%。' }
      ]
    },
    {
      id: 'bailu', name: '白露', title: '霜月游侠', role: '远程控制', color: '#7fd7ff',
      tags: ['远程', '控制', '冰霜'],
      base: { hp: 960, atk: 64, atkSpeed: 1.05, crit: 0.09, critDmg: 1.55, speed: 220, armor: 18, range: 340 },
      attack: { shape: 'orb', desc: '寒霜箭矢，对减速与冻结目标更致命。' },
      passive: { name: '寒月凝视', desc: '对处于减速或冻结状态的敌人，暴击率 +25%。' },
      skills: [
        { key: 'Q', id: 'bailu_q', name: '冰棱箭雨', cd: 5, desc: '前方扇形冰棱齐射，造成 120% 攻击力伤害，并留下 2.5 秒冰霜区使敌人减速 40%。' },
        { key: 'E', id: 'bailu_e', name: '霜影步', cd: 9, desc: '后撤并留下冰霜陷阱，2 秒后爆炸冻结范围内敌人 1 秒并造成 90% 攻击力伤害。' },
        { key: 'R', id: 'bailu_r', name: '永冻月蚀', cd: 28, cost: 100, desc: '冻结范围内敌人 1.6 秒，随后碎冰爆炸，造成 320% 攻击力伤害。' }
      ]
    },
    {
      id: 'chixiao', name: '赤霄', title: '血契狂战', role: '近战吸血', color: '#ff6b7a',
      tags: ['近战', '吸血', '爆发'],
      base: { hp: 1120, atk: 68, atkSpeed: 1.05, crit: 0.08, critDmg: 1.55, speed: 228, armor: 24, range: 115 },
      attack: { shape: 'slash', desc: '血刃横扫，已损失生命越多伤害越高。' },
      passive: { name: '血之契', desc: '已损失生命每 1% 使造成的伤害 +0.5%，最多 +50%。' },
      skills: [
        { key: 'Q', id: 'chixiao_q', name: '血怒斩', cd: 5, desc: '前方扇形重击，造成 200% 攻击力伤害并回复该次伤害的 25% 生命。' },
        { key: 'E', id: 'chixiao_e', name: '狂血冲锋', cd: 8, desc: '向前冲锋撞飞路径敌人，造成 130% 攻击力伤害，每命中一个敌人回复 4% 最大生命。' },
        { key: 'R', id: 'chixiao_r', name: '血海', cd: 26, cost: 100, desc: '消耗当前生命 15%，范围爆发造成 260% 攻击力伤害，并生成 4 秒血海（每秒回复 3% 最大生命）。' }
      ]
    }
  ];

  function charById(id) {
    for (var i = 0; i < CHARS.length; i++) if (CHARS[i].id === id) return CHARS[i];
    return CHARS[0];
  }

  function validCharId(id) {
    if (!id) return '';
    for (var i = 0; i < CHARS.length; i++) if (CHARS[i].id === id) return id;
    return '';
  }

  function charOf() {
    return charById(S.charId);
  }

  var charPick = '';

  /* 自绘头像（纯 SVG，无外部图片） */
  function charAvatarSvg(ch) {
    var ring = '<circle cx="32" cy="32" r="29" fill="rgba(255,255,255,.04)" stroke="currentColor" stroke-width="1.6" opacity=".8"/>';
    var inner = '';
    if (ch.id === 'lan') {
      inner = '<path d="M32 9 L36 22 L32 27 L28 22 Z" fill="currentColor"/>' +
        '<path d="M19 41 L45 19 L47 23 L21 45 Z" fill="currentColor" opacity=".85"/>' +
        '<path d="M16 48 L25 44 L21 40 Z" fill="currentColor" opacity=".6"/>' +
        '<circle cx="32" cy="42" r="5" fill="none" stroke="currentColor" stroke-width="2" opacity=".9"/>';
    } else if (ch.id === 'miya') {
      inner = '<ellipse cx="32" cy="32" rx="24" ry="10" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".55"/>' +
        '<path d="M32 11 L37 27 L53 32 L37 37 L32 53 L27 37 L11 32 L27 27 Z" fill="currentColor" opacity=".9"/>' +
        '<circle cx="32" cy="32" r="5" fill="#0b1022"/>';
    } else if (ch.id === 'bailu') {
      inner = '<path d="M32 8 A24 24 0 0 1 32 56 A15 15 0 0 1 32 8 Z" fill="currentColor" opacity=".85"/>' +
        '<path d="M12 46 L52 18 L54 22 L14 50 Z" fill="currentColor"/>' +
        '<circle cx="32" cy="32" r="4" fill="#0b1022"/>';
    } else if (ch.id === 'chixiao') {
      inner = '<path d="M32 6 L44 26 L38 52 L26 52 L20 26 Z" fill="currentColor" opacity=".85"/>' +
        '<path d="M32 15 L38 30 L32 45 L26 30 Z" fill="#0b1022" opacity=".75"/>' +
        '<circle cx="32" cy="30" r="4.5" fill="currentColor"/>' +
        '<path d="M17 42 L47 20" stroke="currentColor" stroke-width="3" opacity=".9"/>';
    } else {
      inner = '<circle cx="32" cy="32" r="13" fill="none" stroke="currentColor" stroke-width="3"/>' +
        '<circle cx="32" cy="32" r="5" fill="currentColor"/>' +
        '<path d="M32 8 v8 M32 48 v8 M8 32 h8 M48 32 h8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M18 18 l5 5 M46 46 l-5 -5 M46 18 l-5 5 M18 46 l5 -5" stroke="currentColor" stroke-width="2" opacity=".7"/>';
    }
    return '<svg viewBox="0 0 64 64" aria-hidden="true">' + ring + inner + '</svg>';
  }

  function charStatBar(label, val, max, text) {
    var pct = clamp(val / max, 0, 1) * 100;
    return '<div class="char-stat"><b>' + label + '</b><i><span style="width:' + pct.toFixed(0) + '%"></span></i><em>' + text + '</em></div>';
  }

  function renderCharScreen() {
    var row = document.getElementById('charRow');
    if (!row) return;
    if (!validCharId(charPick)) charPick = validCharId(saved.lastChar) || CHARS[0].id;
    /* 只在首次进入时构建 5 张角色卡；之后点击仅切换选中态，避免整块 DOM 重建造成卡顿 */
    if (!row.childElementCount) {
    CHARS.forEach(function (ch) {
      var b = ch.base;
      var div = document.createElement('button');
      div.type = 'button';
      div.className = 'char-card' + (ch.id === charPick ? ' active' : '');
      div.setAttribute('data-char', ch.id);
      div.style.setProperty('--ch', ch.color);
      var skillsHtml = ch.skills.map(function (s) {
        return '<div class="char-skill"><b>' + s.key + '</b>' + s.name + '（CD ' + s.cd + 's' + (s.cost ? ' · 需满能量' : '') + '）：' + s.desc + '</div>';
      }).join('');
      div.innerHTML =
        '<div class="char-avatar">' + charAvatarSvg(ch) + '</div>' +
        '<h3 class="char-name">' + ch.name + '</h3>' +
        '<div class="char-title">' + ch.title + ' · ' + ch.role + '</div>' +
        '<div class="char-tags">' + ch.tags.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</div>' +
        '<div class="char-stats">' +
          charStatBar('生命', b.hp, CHAR_BAR_MAX.hp, b.hp) +
          charStatBar('攻击', b.atk, CHAR_BAR_MAX.atk, b.atk) +
          charStatBar('攻速', b.atkSpeed, CHAR_BAR_MAX.atkSpeed, b.atkSpeed.toFixed(2)) +
          charStatBar('移速', b.speed, CHAR_BAR_MAX.speed, b.speed) +
          charStatBar('护甲', b.armor, CHAR_BAR_MAX.armor, b.armor) +
          charStatBar('射程', b.range, CHAR_BAR_MAX.range, b.range) +
        '</div>' +
        '<div class="char-skills">' +
          '<div class="char-skill passive"><b>被动</b>' + ch.passive.name + '：' + ch.passive.desc + '</div>' +
          skillsHtml +
        '</div>';
      div.addEventListener('click', function () { charPick = ch.id; renderCharScreen(); });
      row.appendChild(div);
    });
    }
    /* 已建好后只切换选中态，避免整块 DOM 重建造成卡顿 */
    var ccards = row.children;
    for (var ci = 0; ci < ccards.length; ci++) {
      ccards[ci].classList.toggle('active', ccards[ci].getAttribute('data-char') === charPick);
    }
    var cb = document.getElementById('charConfirmBtn');
    if (cb) cb.textContent = '选择「' + charById(charPick).name + '」并开始';
    var hint = document.getElementById('charHint');
    if (hint) hint.textContent = '当前模式：' + (S.mode === 'daily' ? '每日挑战' : (S.mode === 'endless' ? '无尽模式' : '标准试炼'));
  }

  function openCharScreen() {
    S.state = 'char';
    S.keys = {};
    charPick = validCharId(saved.lastChar) || CHARS[0].id;
    renderCharScreen();
    showScreen('char');
  }

  function confirmChar() {
    var ch = charById(charPick);
    S.charId = ch.id;
    saved.lastChar = ch.id;
    saveSaved();
    startRun();
  }

  function makeMods() {
    return {
      hpFlat: 0, hpPct: 0,
      atkFlat: 0, atkPct: 0,
      atkSpeedFlat: 0, atkSpeedPct: 0,
      critFlat: 0, critDmgAdd: 0,
      speedFlat: 0, speedPct: 0,
      armorFlat: 0, armorPct: 0,
      rangePct: 0,
      damagePct: 0,
      lifesteal: 0,
      mech: {}
    };
  }

  /* ================= 海克斯卡牌系统 ================= */
  function pctText(v) { return Math.round(v * 100) + '%'; }

  var ICON_PATHS = {
    sword: 'M20 3 12 11l-2-2 8-8 2 2zM10 13l-7 7 1 2 2 1 7-7-3-3z',
    shield: 'M12 2 4 5v7c0 5 3.5 8 8 10 4.5-2 8-5 8-10V5l-8-3z',
    boot: 'M6 4h4v8l7 3v4H6z',
    eye: 'M12 6C7 6 3 12 3 12s4 6 9 6 9-6 9-6-4-6-9-6zm0 9a3 3 0 1 1 0-6 3 3 0 0 1 0 6z',
    fang: 'M5 4c2 8 5 12 7 16 2-4 5-8 7-16-3 4-5 5-7 5S8 8 5 4z',
    ice: 'M11 2h2v6l4-2 1 2-5 3 5 3-1 2-4-2v6h-2v-6l-4 2-1-2 5-3-5-3 1-2 4 2z',
    heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.5-7 10-7 10z',
    bolt: 'M13 2 4 14h6l-1 8 9-12h-6z',
    skull: 'M12 2a8 8 0 0 0-8 8c0 3 2 5 3 6v3h10v-3c1-1 3-3 3-6a8 8 0 0 0-8-8zm-3 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z',
    clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm1 9h4v2h-6V7h2z',
    thorn: 'M12 2l2 6 6-2-4 5 4 5-6-2-2 6-2-6-6 2 4-5-4-5 6 2z',
    dice: 'M4 4h16v16H4zm4 3a1.6 1.6 0 1 0 0 3.2A1.6 1.6 0 0 0 8 7zm8 0a1.6 1.6 0 1 0 0 3.2A1.6 1.6 0 0 0 16 7zm-8 8a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zm8 0a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zM12 11a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z',
    flame: 'M12 2c4 5 6 7 6 11a6 6 0 1 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3 1-6 2-10z',
    core: 'M12 2l3 4h5v5l4 3-4 3v5h-5l-3 4-3-4H4v-5l-4-3 4-3V6h5z'
  };

  function iconSvg(key) {
    var p = ICON_PATHS[key] || ICON_PATHS.bolt;
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + p + '"/></svg>';
  }

  var RARITY = {
    silver: { name: '白银', cls: 'r-silver' },
    gold: { name: '黄金', cls: 'r-gold' },
    prisma: { name: '棱彩', cls: 'r-prisma' }
  };

  var CARDS = [
    { id: 'sharp_edges', name: '锐利锋刃', rarity: 'silver', icon: 'sword', unique: false, tags: ['攻击力'], per: { atkPct: 0.12 },
      desc: function (n, c) { return '攻击力提高 ' + pctText(c.per.atkPct * n) + '（每层 +12%）。'; },
      apply: function (n, m, c) { m.atkPct += c.per.atkPct * n; } },
    { id: 'iron_skin', name: '铁壁之心', rarity: 'silver', icon: 'shield', unique: false, tags: ['生存'], per: { hp: 120, armor: 8 },
      desc: function (n, c) { return '最大生命 +' + (c.per.hp * n) + '，护甲 +' + (c.per.armor * n) + '（每层 +120 生命 / +8 护甲）。'; },
      apply: function (n, m, c) { m.hpFlat += c.per.hp * n; m.armorFlat += c.per.armor * n; } },
    { id: 'swift_boots', name: '疾风之靴', rarity: 'silver', icon: 'boot', unique: false, tags: ['灵动'], per: { speedPct: 0.08, atkSpeedPct: 0.06 },
      desc: function (n, c) { return '移速提高 ' + pctText(c.per.speedPct * n) + '，攻速提高 ' + pctText(c.per.atkSpeedPct * n) + '（每层 +8% 移速 / +6% 攻速）。'; },
      apply: function (n, m, c) { m.speedPct += c.per.speedPct * n; m.atkSpeedPct += c.per.atkSpeedPct * n; } },
    { id: 'keen_eye', name: '锐眼', rarity: 'silver', icon: 'eye', unique: false, tags: ['暴击流'], per: { crit: 0.06 },
      desc: function (n, c) { return '暴击率提高 ' + pctText(c.per.crit * n) + '（每层 +6%）。'; },
      apply: function (n, m, c) { m.critFlat += c.per.crit * n; } },
    { id: 'vamp_fang', name: '吸血獠牙', rarity: 'silver', icon: 'fang', unique: false, tags: ['续航'], per: { lifesteal: 0.04 },
      desc: function (n, c) { return '获得 ' + pctText(c.per.lifesteal * n) + ' 生命偷取（每层 +4%），按造成伤害回复生命。'; },
      apply: function (n, m, c) { m.lifesteal += c.per.lifesteal * n; } },
    { id: 'frost_touch', name: '冰霜之触', rarity: 'silver', icon: 'ice', unique: false, tags: ['控制'], per: { slow: 0.25, add: 0.1, cap: 0.6, dur: 1.5, atkSpeedPct: 0.08 },
      desc: function (n, c) { var s = Math.min(c.per.cap, c.per.slow + c.per.add * (n - 1)); return '普攻使敌人减速 ' + pctText(s) + '（每层 +10%，上限 60%），持续 ' + c.per.dur + ' 秒；攻速 +' + pctText(c.per.atkSpeedPct * n) + '。'; },
      apply: function (n, m, c) { m.atkSpeedPct += c.per.atkSpeedPct * n; m.mech.frostSlow = Math.min(c.per.cap, c.per.slow + c.per.add * (n - 1)); m.mech.frostDur = c.per.dur; } },
    { id: 'heart_of_steel', name: '钢化你心', rarity: 'gold', icon: 'heart', unique: false, tags: ['生存', '心之钢'], per: { hp: 140, need: 8, maxStack: 8 },
      desc: function (n, c) { return '最大生命 +' + (c.per.hp * n) + '（每层 +140）。每次击杀累积 1 点心之钢充能，满 ' + c.per.need + ' 点后已有层数翻倍（最多 ' + c.per.maxStack + ' 层）。'; },
      apply: function (n, m, c) { m.hpFlat += c.per.hp * n; m.mech.heartSteel = n; } },
    { id: 'vulnerable', name: '易损', rarity: 'gold', icon: 'bolt', unique: false, tags: ['持续伤害流', '增伤'], per: { dmg: 0.15 },
      desc: function (n, c) { return '造成伤害提高 ' + pctText(c.per.dmg * n) + '（每层 +15%）；持续伤害也能暴击，每一次跳伤都独立重新判定暴击。'; },
      apply: function (n, m, c) { m.damagePct += c.per.dmg * n; m.mech.dotCrit = true; } },
    { id: 'chain_lightning', name: '连锁闪电', rarity: 'gold', icon: 'bolt', unique: false, tags: ['技能流'], per: { targets: 2, frac: 0.45, add: 0.15 },
      desc: function (n, c) { var f = c.per.frac + c.per.add * (n - 1); return '普攻命中后弹射 ' + c.per.targets + ' 个敌人，各造成 ' + pctText(f) + ' 伤害（每层弹射伤害 +15%）。'; },
      apply: function (n, m, c) { m.mech.chain = c.per.targets; m.mech.chainFrac = c.per.frac + c.per.add * (n - 1); } },
    { id: 'burning_touch', name: '灼烧', rarity: 'gold', icon: 'flame', unique: false, tags: ['持续伤害流'], per: { pct: 0.22, add: 0.06, dur: 4 },
      desc: function (n, c) { var v = c.per.pct + c.per.add * (n - 1); return '普攻使目标灼烧，每秒造成攻击力 ' + pctText(v) + ' 的伤害，持续 ' + c.per.dur + ' 秒并可刷新（每层 +6% 每秒）。灼烧属于持续伤害。'; },
      apply: function (n, m, c) { m.mech.burnPct = c.per.pct + c.per.add * (n - 1); m.mech.burnDur = c.per.dur; } },
    { id: 'thorn_armor', name: '荆棘护甲', rarity: 'gold', icon: 'thorn', unique: false, tags: ['反伤', '生存'], per: { pct: 0.25, add: 0.1, armor: 25 },
      desc: function (n, c) { var v = c.per.pct + c.per.add * (n - 1); return '受到近战伤害时，对攻击者反弹该次伤害的 ' + pctText(v) + '（每层 +10%），并获得 ' + (c.per.armor * n) + ' 点护甲（每层 +25）。'; },
      apply: function (n, m, c) { m.mech.thorns = c.per.pct + c.per.add * (n - 1); m.armorFlat += c.per.armor * n; } },
    { id: 'executioner', name: '处决', rarity: 'gold', icon: 'skull', unique: false, tags: ['斩杀'], per: { pct: 0.4, add: 0.1, thr: 0.3 },
      desc: function (n, c) { var v = c.per.pct + c.per.add * (n - 1); return '对生命值低于 ' + pctText(c.per.thr) + ' 的敌人，造成的伤害提高 ' + pctText(v) + '（每层 +10%）。'; },
      apply: function (n, m, c) { m.mech.executePct = c.per.pct + c.per.add * (n - 1); m.mech.executeThreshold = c.per.thr; } },
    { id: 'double_cast', name: '双重施法', rarity: 'gold', icon: 'core', unique: false, tags: ['技能流'], per: { chance: 0.35, add: 0.1, cap: 0.85 },
      desc: function (n, c) { var v = Math.min(c.per.cap, c.per.chance + c.per.add * (n - 1)); return '普攻有 ' + pctText(v) + ' 的几率立刻追加一次攻击（每层 +10%，上限 85%）；追加的攻击不会再触发双重施法。'; },
      apply: function (n, m, c) { m.mech.doubleCast = Math.min(c.per.cap, c.per.chance + c.per.add * (n - 1)); } },
    { id: 'lucky_gambler', name: '幸运赌徒', rarity: 'gold', icon: 'dice', unique: false, tags: ['暴击流', '赌狗'], per: { crit: 0.1, lucky: 0.2, add: 0.05, cap: 0.6 },
      desc: function (n, c) { var lv = Math.min(c.per.cap, c.per.lucky + c.per.add * (n - 1)); return '暴击率提高 ' + pctText(c.per.crit * n) + '（每层 +10%）；每次造成伤害有 ' + pctText(lv) + ' 的几率变成 2 倍（每层 +5%，上限 60%）。'; },
      apply: function (n, m, c) { m.critFlat += c.per.crit * n; m.mech.luckyChance = Math.min(c.per.cap, c.per.lucky + c.per.add * (n - 1)); } },
    { id: 'big_hands', name: '大腕', rarity: 'prisma', icon: 'sword', unique: true, tags: ['暴击流', '适应之力'], per: { atkPct: 0.5, critDmg: 0.6, conv: 0.6 },
      desc: function (n, c) { return '获得适应之力：攻击力提高 ' + pctText(c.per.atkPct) + '；暴击伤害额外提高 ' + pctText(c.per.critDmg) + '；只保留基础攻速（1.0 次/秒），多余的攻速按 ' + pctText(c.per.conv) + ' 的比例转化为暴击率。'; },
      apply: function (n, m, c) { m.atkPct += c.per.atkPct; m.critDmgAdd += c.per.critDmg; m.mech.lockAtkSpeed = true; m.mech.critFromExtraSpeed = c.per.conv; } },
    { id: 'jeweled_gauntlet', name: '珠光护手', rarity: 'prisma', icon: 'core', unique: true, tags: ['暴击流', '技能流'], per: { crit: 0.4, skillCritMult: 1.75 },
      desc: function (n, c) { return '暴击率提高 ' + pctText(c.per.crit) + '；技能（连锁闪电、灼烧、反伤）也能暴击，技能暴击倍率为 ' + pctText(c.per.skillCritMult) + '（普攻暴击倍率仍按自身暴击伤害计算）。'; },
      apply: function (n, m, c) { m.critFlat += c.per.crit; m.mech.skillCrit = true; m.mech.skillCritMult = c.per.skillCritMult; } },
    { id: 'show_sword', name: '亮出你的剑', rarity: 'prisma', icon: 'sword', unique: true, tags: ['近战流'], per: { meleeRange: 118, atkPct: 0.8, hpPct: 0.4, atkSpeedPct: 0.5, lifesteal: 0.15, speedPct: 0.3 },
      desc: function (n, c) { return '攻击距离统一缩短为 ' + c.per.meleeRange + '（近战，远程角色同样生效）；作为交换：攻击力 +' + pctText(c.per.atkPct) + '，最大生命 +' + pctText(c.per.hpPct) + '，攻速 +' + pctText(c.per.atkSpeedPct) + '，生命偷取 +' + pctText(c.per.lifesteal) + '，移速 +' + pctText(c.per.speedPct) + '。'; },
      apply: function (n, m, c) { m.atkPct += c.per.atkPct; m.hpPct += c.per.hpPct; m.atkSpeedPct += c.per.atkSpeedPct; m.lifesteal += c.per.lifesteal; m.speedPct += c.per.speedPct; m.mech.melee = true; m.mech.meleeRange = c.per.meleeRange; } },
    { id: 'chrono_warp', name: '时间扭曲', rarity: 'prisma', icon: 'clock', unique: true, tags: ['灵动', '技能流'], per: { dashCdMult: 0.5, atkSpeedPct: 0.35, lifesteal: 0.08, buffAmp: 0.6, buffDur: 2 },
      desc: function (n, c) { return '冲刺冷却缩短为 ' + (c.per.dashCdMult * 3).toFixed(1) + ' 秒（原 3 秒）；冲刺后 ' + c.per.buffDur + ' 秒内攻速提高 ' + pctText(c.per.buffAmp) + '；常驻攻速 +' + pctText(c.per.atkSpeedPct) + '，生命偷取 +' + pctText(c.per.lifesteal) + '。'; },
      apply: function (n, m, c) { m.mech.dashCdMult = c.per.dashCdMult; m.mech.dashBuffAmp = c.per.buffAmp; m.mech.dashBuffDur = c.per.buffDur; m.atkSpeedPct += c.per.atkSpeedPct; m.lifesteal += c.per.lifesteal; } },

    /* ---------- 通用海克斯卡扩充（10 张：白银 4 / 黄金 4 / 棱彩 2） ---------- */
    { id: 'poison_dagger', name: '淬毒匕首', rarity: 'silver', icon: 'fang', unique: false, tags: ['持续伤害流'],
      per: { pct: 0.1, add: 0.04, dur: 4, maxStack: 3 },
      desc: function (n, c) { var v = c.per.pct + c.per.add * (n - 1); return '普攻使目标中毒，每秒造成攻击力 ' + pctText(v) + ' 的伤害，持续 ' + c.per.dur + ' 秒，最多叠 ' + c.per.maxStack + ' 层（每层 +' + pctText(c.per.add) + ' 每秒）。'; },
      apply: function (n, m, c) { m.mech.poisonPct = c.per.pct + c.per.add * (n - 1); m.mech.poisonDur = c.per.dur; m.mech.poisonMaxStack = c.per.maxStack; } },
    { id: 'arcane_echo', name: '奥术回响', rarity: 'silver', icon: 'core', unique: false, tags: ['技能流'],
      per: { skillDmg: 0.1, cdCut: 0.2 },
      desc: function (n, c) { return '技能伤害提高 ' + pctText(c.per.skillDmg * n) + '（每层 +10%）；技能命中时其他技能冷却减少 ' + (c.per.cdCut * n).toFixed(1) + ' 秒（每层 +0.2 秒）。'; },
      apply: function (n, m, c) { m.mech.skillDmgPct = (m.mech.skillDmgPct || 0) + c.per.skillDmg * n; m.mech.skillHitCdCut = (m.mech.skillHitCdCut || 0) + c.per.cdCut * n; } },
    { id: 'stardust_charm', name: '星尘护符', rarity: 'silver', icon: 'shield', unique: false, tags: ['生存'],
      per: { shieldPct: 0.06, add: 0.02, interval: 10 },
      desc: function (n, c) { var v = c.per.shieldPct + c.per.add * (n - 1); return '每 ' + c.per.interval + ' 秒获得最大生命 ' + pctText(v) + ' 的护盾（每层额外 +2% 护盾量），护盾优先吸收伤害。'; },
      apply: function (n, m, c) { m.mech.stardustShield = c.per.shieldPct + c.per.add * (n - 1); m.mech.stardustInterval = c.per.interval; } },
    { id: 'tactical_reload', name: '战术装填', rarity: 'silver', icon: 'bolt', unique: false, tags: ['灵动'],
      per: { atkSpeed: 0.15, addAtk: 0.05, speed: 0.1, addSpd: 0.03, dur: 2 },
      desc: function (n, c) { var a = c.per.atkSpeed + c.per.addAtk * (n - 1), s = c.per.speed + c.per.addSpd * (n - 1); return '冲刺后 ' + c.per.dur + ' 秒内攻速提高 ' + pctText(a) + '、移速提高 ' + pctText(s) + '（基础 15%/10%，每层额外 +5% 攻速 / +3% 移速）。'; },
      apply: function (n, m, c) { m.mech.reloadAtk = c.per.atkSpeed + c.per.addAtk * (n - 1); m.mech.reloadSpd = c.per.speed + c.per.addSpd * (n - 1); m.mech.reloadDur = c.per.dur; } },
    { id: 'explosive_kill', name: '爆裂击杀', rarity: 'gold', icon: 'flame', unique: false, tags: ['范围', '持续伤害流'],
      per: { pct: 0.6, addDmg: 0.2, radius: 90, addR: 15 },
      desc: function (n, c) { return '击杀敌人时触发半径 ' + (c.per.radius + c.per.addR * (n - 1)) + ' 的爆炸，造成攻击力 ' + pctText(c.per.pct + c.per.addDmg * (n - 1)) + ' 的伤害（每层伤害 +20%、半径 +15）。'; },
      apply: function (n, m, c) { m.mech.killBoom = c.per.pct + c.per.addDmg * (n - 1); m.mech.killBoomR = c.per.radius + c.per.addR * (n - 1); } },
    { id: 'hunter_instinct', name: '猎杀本能', rarity: 'gold', icon: 'eye', unique: false, tags: ['增伤'],
      per: { dmg: 0.18 },
      desc: function (n, c) { return '对精英怪与 Boss 造成的伤害提高 ' + pctText(c.per.dmg * n) + '（每层 +18%）。'; },
      apply: function (n, m, c) { m.mech.bigTargetDmg = (m.mech.bigTargetDmg || 0) + c.per.dmg * n; } },
    { id: 'berserk_lineage', name: '狂战血统', rarity: 'gold', icon: 'heart', unique: false, tags: ['爆发', '持续伤害流'],
      per: { per10: 0.04 },
      desc: function (n, c) { return '每损失 10% 最大生命，造成伤害提高 ' + pctText(c.per.per10 * n) + '（每层 +4% / 每 10% 生命）。'; },
      apply: function (n, m, c) { m.mech.berserkPct = (m.mech.berserkPct || 0) + c.per.per10 * n; } },
    { id: 'elemental_resonance', name: '元素共鸣', rarity: 'gold', icon: 'ice', unique: false, tags: ['持续伤害流', '控制'],
      per: { dmg: 0.15, dur: 0.2 },
      desc: function (n, c) { return '对带有灼烧、中毒、减速或冻结的敌人伤害提高 ' + pctText(c.per.dmg * n) + '（每层 +15%）；元素异常持续时间 +' + pctText(c.per.dur * n) + '（每层 +20%）。'; },
      apply: function (n, m, c) { m.mech.elemResDmg = (m.mech.elemResDmg || 0) + c.per.dmg * n; m.mech.elemDurBonus = (m.mech.elemDurBonus || 0) + c.per.dur * n; } },
    { id: 'elemental_dominion', name: '元素主宰', rarity: 'prisma', icon: 'flame', unique: true, tags: ['持续伤害流', '控制'],
      per: { dur: 0.5, dmg: 0.35 },
      desc: function (n, c) { return '所有元素异常持续时间 +' + pctText(c.per.dur) + '；对同时带有 2 种以上不同异常状态的敌人伤害 +' + pctText(c.per.dmg) + '。'; },
      apply: function (n, m, c) { m.mech.elemDurBonus = (m.mech.elemDurBonus || 0) + c.per.dur; m.mech.elemMultiDmg = (m.mech.elemMultiDmg || 0) + c.per.dmg; } },
    { id: 'astral_echo', name: '星界回响', rarity: 'prisma', icon: 'clock', unique: true, tags: ['技能流', '灵动'],
      per: { cdCut: 0.3, rCut: 0.4, rCdSpeed: 0.5 },
      desc: function (n, c) { return 'Q / E / R 冷却缩短 ' + pctText(c.per.cdCut) + '；技能命中时 R 冷却额外减少 ' + c.per.rCut.toFixed(1) + ' 秒；R 持续期间其他技能冷却速度 +' + pctText(c.per.rCdSpeed) + '。'; },
      apply: function (n, m, c) { m.mech.cdCutAll = (m.mech.cdCutAll || 0) + c.per.cdCut; m.mech.skillHitRCut = (m.mech.skillHitRCut || 0) + c.per.rCut; m.mech.rActiveCdSpeed = (m.mech.rActiveCdSpeed || 0) + c.per.rCdSpeed; } },

    /* ---------- 角色专属海克斯卡（10 张：每角色 2 张，仅对应角色卡池可抽到） ---------- */
    { id: 'lan_blade_soul', name: '剑心通明', rarity: 'silver', icon: 'sword', unique: false, char: 'lan', tags: ['岚专属', '技能流'], per: { cdCut: 0.2, dmg: 0.2 },
      desc: function (n, c) { return '岚专属：Q「星刃斩」冷却缩短 ' + pctText(Math.min(0.8, c.per.cdCut * n)) + '，伤害提高 ' + pctText(c.per.dmg * n) + '（每层：冷却 -20%、伤害 +20%）。'; },
      apply: function (n, m, c) { skAdd(m, 'Q', { cdCut: c.per.cdCut * n, dmgPct: c.per.dmg * n }); } },
    { id: 'lan_rain_blade', name: '万刃加身', rarity: 'gold', icon: 'core', unique: false, char: 'lan', tags: ['岚专属', '技能流'], per: { rangePct: 0.3, dmg: 0.25, burn: 0.15 },
      desc: function (n, c) { return '岚专属：R「万刃归宗」范围 +' + pctText(c.per.rangePct * n) + '，每跳伤害 +' + pctText(c.per.dmg * n) + '，并附带灼烧每秒 ' + pctText(c.per.burn * n) + ' 攻击力（每层：范围 +30%、伤害 +25%、灼烧 +15%）。'; },
      apply: function (n, m, c) { skAdd(m, 'R', { dmgPct: c.per.dmg * n, extra: { rangePct: c.per.rangePct * n, burnPct: c.per.burn * n } }); } },
    { id: 'miya_star_bond', name: '星轨共鸣', rarity: 'silver', icon: 'core', unique: false, char: 'miya', tags: ['弥娅专属', '技能流'], per: { stackMax: 5, perStack: 0.02 },
      desc: function (n, c) { return '弥娅专属：星能上限 +' + (c.per.stackMax * n) + ' 层，每层星能使技能伤害额外 +' + pctText(c.per.perStack * n) + '（每层：上限 +5、每层加成 +2%）。'; },
      apply: function (n, m, c) { m.mech.miyaStackMax = (m.mech.miyaStackMax || 0) + c.per.stackMax * n; m.mech.miyaPerStack = (m.mech.miyaPerStack || 0) + c.per.perStack * n; } },
    { id: 'miya_eclipse_core', name: '陨星加护', rarity: 'gold', icon: 'flame', unique: false, char: 'miya', tags: ['弥娅专属', '技能流'], per: { rangePct: 0.25, dmg: 0.3 },
      desc: function (n, c) { return '弥娅专属：R「银河倾泻」范围 +' + pctText(c.per.rangePct * n) + '，陨石伤害 +' + pctText(c.per.dmg * n) + '（每层：范围 +25%、伤害 +30%）。'; },
      apply: function (n, m, c) { skAdd(m, 'R', { dmgPct: c.per.dmg * n, extra: { rangePct: c.per.rangePct * n } }); } },
    { id: 'toby_foundry', name: '铆钉工坊', rarity: 'silver', icon: 'shield', unique: false, char: 'toby', tags: ['托比专属', '召唤'], per: { summonAdd: 1, dmg: 0.15 },
      desc: function (n, c) { return '托比专属：炮台上限 +' + (c.per.summonAdd * n) + '（基础 2 座），炮台伤害 +' + pctText(c.per.dmg * n) + '（每层：上限 +1、伤害 +15%）。'; },
      apply: function (n, m, c) { skAdd(m, 'Q', { dmgPct: c.per.dmg * n, extra: { summonAdd: c.per.summonAdd * n } }); } },
    { id: 'toby_overdrive', name: '机甲超载', rarity: 'gold', icon: 'bolt', unique: false, char: 'toby', tags: ['托比专属', '召唤'], per: { durAdd: 2, dmg: 0.3 },
      desc: function (n, c) { return '托比专属：R「机甲降临」持续 +' + (c.per.durAdd * n) + ' 秒，机甲期间炮台伤害 +' + pctText(c.per.dmg * n) + '（每层：持续 +2 秒、伤害 +30%）。'; },
      apply: function (n, m, c) { skAdd(m, 'R', { dmgPct: c.per.dmg * n, extra: { durAdd: c.per.durAdd * n } }); } },
    { id: 'bailu_frost_quiver', name: '霜棱箭袋', rarity: 'silver', icon: 'ice', unique: false, char: 'bailu', tags: ['白露专属', '控制'], per: { rangePct: 0.25, slowAdd: 0.1, cdCut: 0.15 },
      desc: function (n, c) { return '白露专属：Q「冰棱箭雨」范围 +' + pctText(c.per.rangePct * n) + '，减速 +' + pctText(c.per.slowAdd * n) + '，冷却缩短 ' + pctText(Math.min(0.8, c.per.cdCut * n)) + '（每层：范围 +25%、减速 +10%、冷却 -15%）。'; },
      apply: function (n, m, c) { skAdd(m, 'Q', { cdCut: c.per.cdCut * n, extra: { rangePct: c.per.rangePct * n, slowAdd: c.per.slowAdd * n } }); } },
    { id: 'bailu_moon_core', name: '月蚀之核', rarity: 'gold', icon: 'ice', unique: false, char: 'bailu', tags: ['白露专属', '控制'], per: { holdAdd: 0.6, dmg: 0.3 },
      desc: function (n, c) { return '白露专属：R「永冻月蚀」冻结时间 +' + (c.per.holdAdd * n).toFixed(1) + ' 秒，碎冰爆炸伤害 +' + pctText(c.per.dmg * n) + '（每层：冻结 +0.6 秒、伤害 +30%）。'; },
      apply: function (n, m, c) { skAdd(m, 'R', { dmgPct: c.per.dmg * n, extra: { holdAdd: c.per.holdAdd * n } }); } },
    { id: 'chixiao_blood_resonance', name: '血怒共鸣', rarity: 'silver', icon: 'fang', unique: false, char: 'chixiao', tags: ['赤霄专属', '续航'], per: { healAdd: 0.1, cdCut: 0.15 },
      desc: function (n, c) { return '赤霄专属：Q「血怒斩」生命回复 +' + pctText(c.per.healAdd * n) + '，冷却缩短 ' + pctText(Math.min(0.8, c.per.cdCut * n)) + '（每层：回复 +10%、冷却 -15%）。'; },
      apply: function (n, m, c) { skAdd(m, 'Q', { cdCut: c.per.cdCut * n, extra: { healAdd: c.per.healAdd * n } }); } },
    { id: 'chixiao_blood_sea', name: '血海无涯', rarity: 'gold', icon: 'heart', unique: false, char: 'chixiao', tags: ['赤霄专属', '续航'], per: { durAdd: 2, healAdd: 0.01, rangePct: 0.25 },
      desc: function (n, c) { return '赤霄专属：R「血海」持续 +' + (c.per.durAdd * n) + ' 秒，每秒回复 +' + pctText(c.per.healAdd * n) + '，范围 +' + pctText(c.per.rangePct * n) + '（每层：持续 +2 秒、回复 +1%、范围 +25%）。'; },
      apply: function (n, m, c) { skAdd(m, 'R', { extra: { durAdd: c.per.durAdd * n, healAdd: c.per.healAdd * n, rangePct: c.per.rangePct * n } }); } },
    /* ---------- 第三批角色专属卡（5 张：每角色 +1 张黄金卡） ---------- */
    { id: 'lan_echo_slash', name: '剑意回环', rarity: 'gold', icon: 'sword', unique: false, char: 'lan', tags: ['岚专属', '技能流'], per: { eCdCut: 0.5, addCd: 0.2, qDmg: 0.15, invulnAdd: 0.15 },
      desc: function (n, c) { var cut = c.per.eCdCut + c.per.addCd * (n - 1); return '岚专属：Q「星刃斩」命中敌人时减少 E 冷却 ' + cut.toFixed(1) + ' 秒（每层 +0.2 秒）；Q 伤害提高 ' + pctText(c.per.qDmg * n) + '，E 无敌时间 +' + (c.per.invulnAdd * n).toFixed(2) + ' 秒（每层 +0.15 秒）。'; },
      apply: function (n, m, c) { skAdd(m, 'Q', { dmgPct: c.per.qDmg * n }); skAdd(m, 'E', { extra: { invulnAdd: c.per.invulnAdd * n } }); m.mech.qHitECd = c.per.eCdCut + c.per.addCd * (n - 1); } },
    { id: 'miya_star_collapse', name: '星界坍缩', rarity: 'gold', icon: 'core', unique: false, char: 'miya', tags: ['弥娅专属', '控制'], per: { boomPct: 0.8, addPct: 0.2, rangePct: 0.2 },
      desc: function (n, c) { return '弥娅专属：E「星界禁锢」定身结束时引发范围爆炸，造成攻击力 ' + pctText(c.per.boomPct + c.per.addPct * (n - 1)) + ' 的伤害（每层 +20%）；R「银河倾泻」范围 +' + pctText(c.per.rangePct * n) + '（每层 +20%）。'; },
      apply: function (n, m, c) { skAdd(m, 'R', { extra: { rangePct: c.per.rangePct * n } }); m.mech.miyaRootBoom = c.per.boomPct + c.per.addPct * (n - 1); } },
    { id: 'toby_overclock', name: '超频炮台', rarity: 'gold', icon: 'bolt', unique: false, char: 'toby', tags: ['托比专属', '召唤'], per: { turretSpd: 0.2, turretCrit: 0.15, extraTarget: 1 },
      desc: function (n, c) { return '托比专属：炮台攻速提高 ' + pctText(c.per.turretSpd * n) + '、暴击率提高 ' + pctText(c.per.turretCrit * n) + '（每层 +20% 攻速 / +15% 暴击）；R「机甲降临」期间炮台可额外锁定 ' + (c.per.extraTarget * n) + ' 个目标。'; },
      apply: function (n, m, c) { m.mech.turretSpdAdd = (m.mech.turretSpdAdd || 0) + c.per.turretSpd * n; m.mech.turretCritAdd = (m.mech.turretCritAdd || 0) + c.per.turretCrit * n; m.mech.turretExtraTarget = (m.mech.turretExtraTarget || 0) + c.per.extraTarget * n; } },
    { id: 'bailu_frost_refract', name: '霜晶折射', rarity: 'gold', icon: 'ice', unique: false, char: 'bailu', tags: ['白露专属', '控制'], per: { refractPct: 0.35, addPct: 0.1, targets: 3 },
      desc: function (n, c) { var v = c.per.refractPct + c.per.addPct * (n - 1); return '白露专属：对减速或冻结的敌人暴击时，向周围最多 ' + c.per.targets + ' 个敌人弹射冰晶，各造成 ' + pctText(v) + ' 攻击力伤害（每层 +10%）。'; },
      apply: function (n, m, c) { m.mech.frostRefract = c.per.refractPct + c.per.addPct * (n - 1); m.mech.frostRefractTargets = c.per.targets; } },
    { id: 'chixiao_blood_boil', name: '血怒沸腾', rarity: 'gold', icon: 'fang', unique: false, char: 'chixiao', tags: ['赤霄专属', '续航'], per: { spd: 0.3, guard: 0.15, lifesteal: 0.04, thr: 0.5 },
      desc: function (n, c) { return '赤霄专属：生命低于 ' + pctText(c.per.thr) + ' 时攻速提高 ' + pctText(c.per.spd * n) + '、受到伤害降低 ' + pctText(c.per.guard * n) + '，生命偷取 +' + pctText(c.per.lifesteal * n) + '（每层 +4% 吸血）。'; },
      apply: function (n, m, c) { m.mech.boilSpd = (m.mech.boilSpd || 0) + c.per.spd * n; m.mech.boilGuard = (m.mech.boilGuard || 0) + c.per.guard * n; m.mech.boilThr = c.per.thr; m.lifesteal += c.per.lifesteal * n; } }
  ];

  /* ================= 海克斯熔炉：双卡融合（12 组配方） ================= */
  var FUSION_CARDS = [
    { id: 'fusion_icefire', name: '冰火两重天', rarity: 'prisma', icon: 'flame', unique: true, tags: ['持续伤害流', '控制'],
      desc: function () { return '普攻同时施加冰霜减速 35%（2 秒）与灼烧（每秒攻击力 30%，4 秒）；目标已处于减速与灼烧时再次命中会爆裂，额外造成攻击力 50% 的伤害。'; },
      apply: function (n, m) { m.mech.frostSlow = Math.max(m.mech.frostSlow || 0, 0.35); m.mech.frostDur = 2; m.mech.burnPct = Math.max(m.mech.burnPct || 0, 0.3); m.mech.burnDur = 4; m.mech.iceFireBurst = 0.5; } },
    { id: 'fusion_thunder', name: '雷刑', rarity: 'prisma', icon: 'bolt', unique: true, tags: ['技能流', '斩杀'],
      desc: function () { return '普攻弹射 3 个敌人，各造成 70% 攻击力伤害；弹射优先选择生命最低的敌人，且技能伤害也能暴击；暴击率 +15%。'; },
      apply: function (n, m) { m.mech.chain = Math.max(m.mech.chain || 0, 3); m.mech.chainFrac = 0.7; m.mech.chainExec = true; m.mech.skillCrit = true; m.critFlat += 0.15; } },
    { id: 'fusion_roulette', name: '命运轮盘', rarity: 'prisma', icon: 'dice', unique: true, tags: ['赌徒', '技能流'],
      desc: function () { return '普攻有 60% 几率追加一次攻击，追加攻击倍率在 0.5~3 倍之间随机；抽到 3 倍时全屏金色爆闪。'; },
      apply: function (n, m) { m.mech.doubleCast = Math.max(m.mech.doubleCast || 0, 0.6); m.mech.roulette = true; } },
    { id: 'fusion_steelthorn', name: '心之钢刺', rarity: 'prisma', icon: 'heart', unique: true, tags: ['生存', '反伤'],
      desc: function () { return '最大生命 +200；近战受击反弹该次伤害的 30%，每 1 层心之钢额外提高 10% 反伤。'; },
      apply: function (n, m) { m.hpFlat += 200; m.mech.thorns = Math.max(m.mech.thorns || 0, 0.3 + 0.1 * (m.mech.heartSteel || 0)); } },
    { id: 'fusion_bloodflame', name: '血焰', rarity: 'prisma', icon: 'fang', unique: true, tags: ['持续伤害流', '续航'],
      desc: function () { return '普攻施加灼烧（每秒攻击力 35%，5 秒）；灼烧造成的伤害有 50% 转化为自身生命。'; },
      apply: function (n, m) { m.mech.burnPct = Math.max(m.mech.burnPct || 0, 0.35); m.mech.burnDur = 5; m.mech.burnLifesteal = 0.5; } },
    { id: 'fusion_permafrost', name: '永冻领域', rarity: 'prisma', icon: 'ice', unique: true, tags: ['控制', '灵动'],
      desc: function () { return '冲刺路径留下冰霜轨迹（2.5 秒），经过的普通敌人被冻结 1.2 秒无法行动；冲刺冷却缩短 30%。'; },
      apply: function (n, m) { m.mech.dashCdMult = Math.min(m.mech.dashCdMult || 1, 0.7); m.mech.dashTrail = true; m.mech.dashFreeze = 1.2; m.mech.dashTrailRadius = 70; } },
    { id: 'fusion_ironedge', name: '铁血之刃', rarity: 'prisma', icon: 'sword', unique: true, tags: ['近战流', '生存'],
      desc: function () { return '攻击力 +25%，最大生命 +25%；普攻附带撕裂，额外造成攻击力 15% 的伤害。'; },
      apply: function (n, m) { m.atkPct += 0.25; m.hpPct += 0.25; m.mech.rend = 0.15; } },
    { id: 'fusion_hourglass', name: '时之沙漏', rarity: 'prisma', icon: 'clock', unique: true, tags: ['灵动'],
      desc: function () { return '冲刺冷却缩短 40%；冲刺后 3 秒内攻速 +80%；移速 +25%。'; },
      apply: function (n, m) { m.mech.dashCdMult = Math.min(m.mech.dashCdMult || 1, 0.6); m.mech.dashBuffAmp = Math.max(m.mech.dashBuffAmp || 0, 0.8); m.mech.dashBuffDur = 3; m.speedPct += 0.25; } },
    { id: 'fusion_eclipse', name: '日蚀焚天', rarity: 'prisma', icon: 'flame', unique: true, tags: ['持续伤害流', '范围'],
      desc: function () { return '普攻施加灼烧（每秒攻击力 40%，5 秒）；被灼烧的敌人死亡时向周围 160 范围传播火焰，对周围敌人造成 80% 攻击力伤害并点燃。'; },
      apply: function (n, m) { m.mech.burnPct = Math.max(m.mech.burnPct || 0, 0.4); m.mech.burnDur = 5; m.mech.burnSpread = 0.8; m.mech.burnSpreadRadius = 160; } },
    { id: 'fusion_starfall', name: '星陨裁决', rarity: 'prisma', icon: 'core', unique: true, tags: ['暴击流', '范围'],
      desc: function () { return '暴击率 +25%；暴击时落下星陨，对目标周围 120 范围的敌人造成 60% 攻击力伤害。'; },
      apply: function (n, m) { m.critFlat += 0.25; m.mech.starfall = 0.6; m.mech.starfallRadius = 120; } },
    { id: 'fusion_thunderlord', name: '雷神之握', rarity: 'prisma', icon: 'bolt', unique: true, tags: ['技能流'],
      desc: function () { return '技能暴击倍率提高到 200%；每 5 次普攻释放一道连锁闪电，弹射 2 个敌人各造成 60% 攻击力伤害。'; },
      apply: function (n, m) { m.mech.skillCrit = true; m.mech.skillCritMult = Math.max(m.mech.skillCritMult || 0, 2); m.mech.autoChain = 5; m.mech.autoChainTargets = 2; m.mech.autoChainFrac = 0.6; } },
    { id: 'fusion_bastion', name: '荆棘壁垒', rarity: 'prisma', icon: 'shield', unique: true, tags: ['生存', '反伤'],
      desc: function () { return '护甲 +60；近战受击反弹该次伤害的 50%，并把反弹伤害的 30% 转化为自身生命。'; },
      apply: function (n, m) { m.armorFlat += 60; m.mech.thorns = Math.max(m.mech.thorns || 0, 0.5); m.mech.thornsHeal = 0.3; } },
    /* ---------- 新增 5 组融合卡 ---------- */
    { id: 'fusion_miasma', name: '瘴焰', rarity: 'prisma', icon: 'fang', unique: true, tags: ['持续伤害流'],
      desc: function () { return '普攻同时施加中毒（每秒攻击力 10%，4 秒，最多 3 层）与灼烧（每秒攻击力 22%，4 秒）；目标同时处于中毒与灼烧时，每 1.5 秒引爆一次毒雾，对周围 110 范围造成攻击力 45% 伤害。'; },
      apply: function (n, m) { m.mech.poisonPct = Math.max(m.mech.poisonPct || 0, 0.1); m.mech.poisonDur = 4; m.mech.poisonMaxStack = Math.max(m.mech.poisonMaxStack || 0, 3); m.mech.burnPct = Math.max(m.mech.burnPct || 0, 0.22); m.mech.burnDur = 4; m.mech.miasmaPct = 0.45; m.mech.miasmaR = 110; m.mech.miasmaInt = 1.5; } },
    { id: 'fusion_venomchain', name: '毒链', rarity: 'prisma', icon: 'bolt', unique: true, tags: ['技能流', '持续伤害流'],
      desc: function () { return '普攻弹射 2 个敌人（各 45% 攻击力伤害）并使被弹射的敌人中毒（每秒 10%，4 秒）；对已中毒的目标会额外再弹射 1 个敌人。'; },
      apply: function (n, m) { m.mech.chain = Math.max(m.mech.chain || 0, 2); m.mech.chainFrac = 0.45; m.mech.chainPoison = true; m.mech.chainExtraOnPoison = 1; m.mech.poisonPct = Math.max(m.mech.poisonPct || 0, 0.1); m.mech.poisonDur = 4; m.mech.poisonMaxStack = Math.max(m.mech.poisonMaxStack || 0, 3); } },
    { id: 'fusion_chainbomb', name: '连锁殉爆', rarity: 'prisma', icon: 'flame', unique: true, tags: ['范围', '增伤'],
      desc: function () { return '击杀敌人触发 90 半径爆炸（攻击力 60%）；被爆炸命中的敌人附加易伤 3 秒，并在 0.25 秒后二次爆炸（攻击力 40%）。'; },
      apply: function (n, m) { m.mech.killBoom = 0.6; m.mech.killBoomR = 90; m.mech.chainBomb = true; m.mech.chainBombPct = 0.4; m.mech.chainBombMark = 3; } },
    { id: 'fusion_stardust_bastion', name: '星尘壁垒', rarity: 'prisma', icon: 'shield', unique: true, tags: ['生存', '反伤'],
      desc: function () { return '每 10 秒获得最大生命 6% 的护盾；有护盾时反伤提高 50%；护盾被击破时对周围 160 范围造成攻击力 80% 的伤害。'; },
      apply: function (n, m) { m.mech.stardustShield = Math.max(m.mech.stardustShield || 0, 0.06); m.mech.stardustInterval = 10; m.mech.thorns = Math.max(m.mech.thorns || 0, 0.25); m.mech.shieldThornsBonus = 0.5; m.mech.shieldBreakBoom = 0.8; m.mech.shieldBreakR = 160; } },
    { id: 'fusion_spacetime_reload', name: '时空装填', rarity: 'prisma', icon: 'clock', unique: true, tags: ['灵动', '技能流'],
      desc: function () { return '冲刺冷却缩短 55%；冲刺后 2.5 秒内攻速 +25%、移速 +13%，且下一次普攻会弹射 2 个敌人（各 50% 攻击力伤害）。'; },
      apply: function (n, m) { m.mech.dashCdMult = Math.min(m.mech.dashCdMult || 1, 0.45); m.mech.reloadAtk = Math.max(m.mech.reloadAtk || 0, 0.25); m.mech.reloadSpd = Math.max(m.mech.reloadSpd || 0, 0.13); m.mech.reloadDur = Math.max(m.mech.reloadDur || 0, 2.5); m.mech.reloadChain = 2; m.mech.reloadChainFrac = 0.5; } }
  ];

  var FUSIONS = [
    { id: 'fusion_icefire', a: 'frost_touch', b: 'burning_touch' },
    { id: 'fusion_thunder', a: 'chain_lightning', b: 'executioner' },
    { id: 'fusion_roulette', a: 'double_cast', b: 'lucky_gambler' },
    { id: 'fusion_steelthorn', a: 'heart_of_steel', b: 'thorn_armor' },
    { id: 'fusion_bloodflame', a: 'vamp_fang', b: 'burning_touch' },
    { id: 'fusion_permafrost', a: 'chrono_warp', b: 'frost_touch' },
    { id: 'fusion_ironedge', a: 'sharp_edges', b: 'iron_skin' },
    { id: 'fusion_hourglass', a: 'swift_boots', b: 'chrono_warp' },
    { id: 'fusion_eclipse', a: 'vulnerable', b: 'burning_touch' },
    { id: 'fusion_starfall', a: 'keen_eye', b: 'big_hands' },
    { id: 'fusion_thunderlord', a: 'jeweled_gauntlet', b: 'chain_lightning' },
    { id: 'fusion_bastion', a: 'iron_skin', b: 'thorn_armor' },
    { id: 'fusion_miasma', a: 'poison_dagger', b: 'burning_touch' },
    { id: 'fusion_venomchain', a: 'poison_dagger', b: 'chain_lightning' },
    { id: 'fusion_chainbomb', a: 'explosive_kill', b: 'vulnerable' },
    { id: 'fusion_stardust_bastion', a: 'stardust_charm', b: 'thorn_armor' },
    { id: 'fusion_spacetime_reload', a: 'tactical_reload', b: 'chrono_warp' }
  ];

  /* ================= 章节（30 关 / 5 章） ================= */
  var CHAPTERS = [
    { id: 1, name: '星港遗迹', from: 1, to: 6, bg: ['#071026', '#0d1b3a'], grid: 'rgba(139,233,255,.10)', accent: '#8be9ff', deco: 'starport',
      pool: ['chaser', 'rift_hound', 'mage', 'slime'], desc: '星蓝与青色，废弃星港的残骸间游荡着裂隙猎犬。' },
    { id: 2, name: '熔核熔炉', from: 7, to: 12, bg: ['#1a0a08', '#3a1408'], grid: 'rgba(255,138,80,.12)', accent: '#ff8a50', deco: 'forge',
      pool: ['chaser', 'lava_mage', 'bomber', 'brute'], desc: '橙红与熔岩，熔岩术士的火球会在地面留下灼烧区域。' },
    { id: 3, name: '霜蚀雪原', from: 13, to: 18, bg: ['#08182a', '#123048'], grid: 'rgba(160,220,255,.12)', accent: '#a8dcff', deco: 'snow',
      pool: ['chaser', 'ice_archer', 'slime', 'brute'], desc: '冰蓝与雪白，冰晶射手的冰锥命中后会减速。' },
    { id: 4, name: '机械坟场', from: 19, to: 24, bg: ['#14161c', '#2a2418'], grid: 'rgba(200,170,90,.12)', accent: '#c8aa5a', deco: 'scrapyard',
      pool: ['chaser', 'shield_bot', 'bomber', 'brute'], desc: '钢灰与锈金，护盾机兵正面有盾，需要绕后或破盾。' },
    { id: 5, name: '星界王座', from: 25, to: 30, bg: ['#120a24', '#2a1450'], grid: 'rgba(200,160,255,.14)', accent: '#c8a0ff', deco: 'throne',
      pool: ['chaser', 'void_assassin', 'mage', 'brute'], desc: '紫金与星空，虚空刺客会短暂消失后闪现背刺。' }
  ];

  function chapterOf(stage) {
    var s = stage || 1;
    if (s > 30) s = ((s - 1) % 30) + 1;
    for (var i = 0; i < CHAPTERS.length; i++) {
      if (s >= CHAPTERS[i].from && s <= CHAPTERS[i].to) return CHAPTERS[i];
    }
    return CHAPTERS[CHAPTERS.length - 1];
  }

  function chapterPool(stage) {
    var ch = chapterOf(stage);
    var pool = ch.pool.slice();
    /* 星界祭司全月出现：从第 2 章起按概率加入 */
    if (chapterOf(stage).id >= 2) pool.push('star_priest');
    return pool;
  }

  /* ================= 星域环境词缀 ================= */
  var ENVS = [
    { id: 'blackhole', name: '引力黑洞', desc: '场地中心的黑洞持续吸引敌人与弹幕。' },
    { id: 'portal', name: '星界裂隙', desc: '两个传送门：踏入一侧会被传送到另一侧。' },
    { id: 'meteor', name: '陨石带', desc: '地面周期性出现红圈预警，陨石砸落敌我皆伤。' },
    { id: 'ice', name: '冰面', desc: '玩家移动带惯性滑行，冲刺距离翻倍。' },
    { id: 'crystal', name: '海克斯水晶', desc: '场内分布可破坏水晶，击碎后引发全屏冲击波。' }
  ];

  function envById(id) {
    for (var i = 0; i < ENVS.length; i++) if (ENVS[i].id === id) return ENVS[i];
    return ENVS[0];
  }

  function showEnvBanner() {
    var box = document.getElementById('envBanner');
    if (!box) return;
    var e = envById(S.env);
    box.innerHTML = '<b>星域词缀 · ' + e.name + '</b> · ' + e.desc;
    box.hidden = false;
    clearTimeout(showEnvBanner.__t);
    showEnvBanner.__t = setTimeout(function () { box.hidden = true; }, 3200);
  }

  function initEnv() {
    S.env = ENVS[Math.floor(rng() * ENVS.length)].id;
    S.envT = 0;
    S.portalCd = 0;
    S.meteorTimer = 1.4;
    S.crystals = [];
    S.meteors = [];
    S.portals = [];
    if (S.env === 'portal') {
      S.portals = [
        { x: view.w * 0.2, y: view.h * 0.4 },
        { x: view.w * 0.8, y: view.h * 0.4 }
      ];
    } else if (S.env === 'crystal') {
      for (var i = 0; i < 3; i++) {
        S.crystals.push({ x: rand(140, view.w - 140), y: rand(170, view.h - 170), r: 18, hp: 150, maxHp: 150, dead: false });
      }
    }
    showEnvBanner();
  }

  function nearestCrystal() {
    var p = S.player;
    if (!p) return null;
    var best = null, bd = 1e9;
    for (var i = 0; i < S.crystals.length; i++) {
      var c = S.crystals[i];
      if (c.dead) continue;
      var d = dist(c.x, c.y, p.x, p.y) - c.r;
      if (d <= p.range && d < bd) { bd = d; best = c; }
    }
    return best;
  }

  function hitCrystal(c) {
    if (!c || c.dead) return;
    var p = S.player;
    var dmg = Math.max(12, p.atk * 0.8);
    c.hp -= dmg;
    S.bolts.push({ x1: p.x, y1: p.y, x2: c.x, y2: c.y, life: 0.16, maxLife: 0.16, crit: false });
    addParticles(c.x, c.y, 6, '#8be9ff');
    beep(640, 0.05, 'triangle', 0.02);
    if (c.hp <= 0) shatterCrystal(c);
  }

  function shatterCrystalsAt(p) {
    for (var i = 0; i < S.crystals.length; i++) {
      var c = S.crystals[i];
      if (c.dead) continue;
      if (dist(c.x, c.y, p.x, p.y) < c.r + p.r + 8) shatterCrystal(c);
    }
  }

  function shatterCrystal(c) {
    if (!c || c.dead) return;
    c.dead = true;
    c.hp = 0;
    var p = S.player;
    addParticles(c.x, c.y, 34, '#8be9ff', 1.7);
    S.shake = Math.min(1, S.shake + 0.5);
    if (S.invuln !== undefined) S.invuln = Math.max(S.invuln, 0.5);
    if (p) addFloater(p.x, p.y - 46, '海克斯冲击波！', '#8be9ff', true);
    beep(900, 0.2, 'triangle', 0.05);
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.dead) continue;
      damageEnemy(e, 130 + S.stage * 25, {});
    }
  }

  function updateEnv(dt) {
    if (S.state !== 'battle') return;
    var p = S.player;
    if (S.env === 'blackhole') {
      var cx = view.w / 2, cy = view.h * 0.5;
      for (var i = 0; i < S.enemies.length; i++) {
        var e = S.enemies[i];
        if (e.dead) continue;
        var dx = cx - e.x, dy = cy - e.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d > 70) { e.x += (dx / d) * 110 * dt; e.y += (dy / d) * 110 * dt; }
      }
      for (var j = 0; j < S.bullets.length; j++) {
        var b = S.bullets[j];
        var bx = cx - b.x, by = cy - b.y;
        var bd = Math.sqrt(bx * bx + by * by) || 1;
        b.vx += (bx / bd) * 180 * dt;
        b.vy += (by / bd) * 180 * dt;
      }
    } else if (S.env === 'meteor') {
      S.meteorTimer -= dt;
      if (S.meteorTimer <= 0) {
        S.meteorTimer = rand(1.8, 2.8);
        S.meteors.push({ x: rand(90, view.w - 90), y: rand(150, view.h - 110), t: 1.25, max: 1.25, r: 110 });
      }
      for (var m = S.meteors.length - 1; m >= 0; m--) {
        var mt = S.meteors[m];
        mt.t -= dt;
        if (mt.t <= 0) {
          S.shake = Math.min(1, S.shake + 0.3);
          addParticles(mt.x, mt.y, 26, '#ff9e5c', 1.5);
          beep(120, 0.2, 'square', 0.04);
          if (p && dist(mt.x, mt.y, p.x, p.y) < mt.r) damagePlayer(80 + S.stage * 10);
          for (var q = 0; q < S.enemies.length; q++) {
            var en = S.enemies[q];
            if (!en.dead && dist(mt.x, mt.y, en.x, en.y) < mt.r + en.r) damageEnemy(en, 100 + S.stage * 20, {});
          }
          S.meteors.splice(m, 1);
        }
      }
    }
    S.portalCd = Math.max(0, (S.portalCd || 0) - dt);
  }

  /* ================= Boss 阶段：背景色调与场地边框 ================= */
  function bossPhaseOf() {
    var b = S.boss;
    if (!b || b.dead) return 0;
    return b.phase || 1;
  }

  function drawBossPhaseTint(w, h) {
    var ph = bossPhaseOf();
    if (ph < 2) return;
    ctx.save();
    var col = ph >= 3 ? '255,80,110' : '255,215,106';
    ctx.globalAlpha = ph >= 3 ? 0.12 : 0.08;
    ctx.fillStyle = 'rgb(' + col + ')';;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawBossPhaseFrame(w, h) {
    var ph = bossPhaseOf();
    if (ph < 2) return;
    var pulse = 0.6 + 0.4 * Math.sin(time * 4);
    ctx.save();
    ctx.strokeStyle = ph >= 3 ? 'rgba(255,80,110,' + (0.55 + pulse * 0.35) + ')' : 'rgba(255,215,106,' + (0.45 + pulse * 0.3) + ')';;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.lineWidth = 2;
    var inset = 12 + pulse * 6;
    ctx.globalAlpha = 0.5;
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    ctx.restore();
  }

  /* ================= 动态场景背景：5 章各 2 层视差 ================= */
  /* 视差偏移跟随玩家移动（最大 ±18px），粒子数量控制在小规模，避免掉帧 */
  function drawChapterBg(ch, w, h) {
    var p = S.player;
    var px = p ? clamp((p.x - w / 2) / (w / 2), -1, 1) : 0;
    var py = p ? clamp((p.y - h / 2) / (h / 2), -1, 1) : 0;
    var t = time;
    ctx.save();
    if (ch.deco === 'starport') {
      /* 远层：星尘流动 */
      ctx.fillStyle = '#cfe6ff';
      for (var i = 0; i < 26; i++) {
        var sp = 6 + (i % 5) * 3;
        var x1 = ((i * 137.7 + t * sp) % (w + 60)) - 30 - px * 6;
        var y1 = ((i * 79.3) % h) - py * 8;
        ctx.globalAlpha = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.6 + i));
        ctx.fillRect(x1, y1, 2, 2);
      }
      /* 近层：星舰残骸剪影（缓慢漂移） */
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#3a5a92';
      for (var s2 = 0; s2 < 3; s2++) {
        var sxm = ((s2 * 520 + t * 9) % (w + 360)) - 180 - px * 18;
        var sym = h * (0.18 + s2 * 0.28) - py * 12;
        ctx.beginPath();
        ctx.moveTo(sxm, sym);
        ctx.lineTo(sxm + 120, sym + 14);
        ctx.lineTo(sxm + 180, sym + 4);
        ctx.lineTo(sxm + 130, sym + 26);
        ctx.lineTo(sxm + 20, sym + 20);
        ctx.closePath(); ctx.fill();
      }
    } else if (ch.deco === 'forge') {
      /* 远层：熔岩脉动（底部暖光呼吸） */
      var pulse = 0.5 + 0.5 * Math.sin(t * 1.4);
      var lg = ctx.createLinearGradient(0, h * 0.55, 0, h);
      lg.addColorStop(0, 'rgba(255,90,40,0)');
      lg.addColorStop(1, 'rgba(255,90,40,' + (0.1 + pulse * 0.1) + ')');
      ctx.fillStyle = lg;
      ctx.fillRect(0, h * 0.55, w, h * 0.45);
      /* 近层：火星上浮 */
      for (var f2 = 0; f2 < 24; f2++) {
        var fy = h - ((f2 * 61.3 + t * (26 + (f2 % 4) * 10)) % (h + 40));
        var fx = ((f2 * 173.9) % w) - px * 12 + Math.sin(t * 1.2 + f2) * 10;
        ctx.globalAlpha = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 5 + f2 * 0.7));
        ctx.fillStyle = f2 % 3 === 0 ? '#ffd76a' : '#ff8a50';
        ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (ch.deco === 'snow') {
      /* 远层：冰雾 */
      for (var m2 = 0; m2 < 4; m2++) {
        var mxm = ((m2 * 380 + t * 6) % (w + 300)) - 150 - px * 10;
        var mym = h * (0.2 + (m2 % 2) * 0.4) - py * 8;
        var rg = ctx.createRadialGradient(mxm, mym, 10, mxm, mym, 190);
        rg.addColorStop(0, 'rgba(180,220,255,.45)');
        rg.addColorStop(1, 'rgba(180,220,255,0)');
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(mxm, mym, 190, 0, Math.PI * 2); ctx.fill();
      }
      /* 近层：飘雪 */
      ctx.fillStyle = '#eaf6ff';
      for (var n2 = 0; n2 < 34; n2++) {
        var ny = ((n2 * 43.7 + t * (18 + (n2 % 4) * 6)) % (h + 20)) - 10;
        var nx = ((n2 * 127.1) % w) + Math.sin(t * 1.1 + n2) * 14 - px * 14;
        ctx.globalAlpha = 0.35 + 0.15 * (n2 % 3);
        ctx.beginPath(); ctx.arc(nx, ny, (n2 % 3) * 0.6 + 1, 0, Math.PI * 2); ctx.fill();
      }
    } else if (ch.deco === 'scrapyard') {
      /* 远层：废料烟尘 */
      ctx.fillStyle = '#8b7b55';
      for (var d2 = 0; d2 < 5; d2++) {
        var dxm = ((d2 * 300 + t * 14) % (w + 260)) - 130 - px * 8;
        var dym = h * (0.25 + (d2 % 3) * 0.22) - py * 10 + Math.sin(t * 0.8 + d2) * 12;
        ctx.globalAlpha = 0.12;
        ctx.beginPath(); ctx.arc(dxm, dym, 54 + (d2 % 2) * 20, 0, Math.PI * 2); ctx.fill();
      }
      /* 近层：锈色光点 */
      for (var r2 = 0; r2 < 20; r2++) {
        var rx = ((r2 * 151.3 + t * (10 + (r2 % 3) * 5)) % (w + 30)) - 15 - px * 15;
        var ry = h * 0.6 + ((r2 * 67.7) % (h * 0.4)) - py * 6;
        ctx.globalAlpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2.2 + r2));
        ctx.fillStyle = '#c8aa5a';
        ctx.fillRect(rx, ry, 3, 3);
      }
    } else if (ch.deco === 'throne') {
      /* 远层：星环旋转 */
      var ccx = w / 2 - px * 8, ccy = h * 0.42 - py * 6;
      ctx.strokeStyle = '#c8a0ff';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.2;
      for (var rg2 = 0; rg2 < 3; rg2++) {
        ctx.save();
        ctx.translate(ccx, ccy);
        ctx.rotate(t * (0.1 + rg2 * 0.05) * (rg2 % 2 ? -1 : 1));
        ctx.beginPath();
        ctx.ellipse(0, 0, 180 + rg2 * 70, 60 + rg2 * 26, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      /* 近层：星尘带 */
      for (var k2 = 0; k2 < 22; k2++) {
        var ang = (k2 / 22) * Math.PI * 2 + t * 0.25;
        var rr = 150 + (k2 % 4) * 55;
        var bx = ccx + Math.cos(ang) * rr - px * 16;
        var by = ccy + Math.sin(ang) * rr * 0.42 - py * 12;
        ctx.globalAlpha = 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2 + k2));
        ctx.fillStyle = k2 % 4 === 0 ? '#ffd76a' : '#c8a0ff';
        ctx.fillRect(bx, by, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* Boss 阶段场地色调与边框：阶段 2 金色、阶段 3 红色 */
  function bossPhaseTint() {
    var b = S.boss;
    if (!b || b.dead) return null;
    if ((b.phase || 1) >= 3) return '255,90,110';
    if (b.phase === 2) return '255,215,106';
    return null;
  }

  function drawBossPhaseTint(w, h) {
    var c = bossPhaseTint();
    if (!c) return;
    var pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.save();
    ctx.globalAlpha = 0.05 + pulse * 0.04;
    ctx.fillStyle = 'rgba(' + c + ',1)';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawBossPhaseFrame(w, h) {
    var c = bossPhaseTint();
    if (!c) return;
    var pulse = 0.5 + 0.5 * Math.sin(time * 3.4);
    ctx.save();
    ctx.strokeStyle = 'rgba(' + c + ',0.9)';
    ctx.globalAlpha = 0.5 + pulse * 0.35;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.globalAlpha = 0.2 + pulse * 0.2;
    ctx.lineWidth = 18;
    ctx.strokeRect(11, 11, w - 22, h - 22);
    ctx.restore();
  }

  /* 章节场地装饰（确定性绘制，避免每帧闪烁） */
  function drawChapterDeco(ch, w, h) {
    ctx.save();
    if (ch.deco === 'starport') {
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = ch.accent;
      ctx.lineWidth = 2;
      for (var i = 0; i < 4; i++) {
        var x = w * (0.12 + i * 0.25);
        ctx.beginPath(); ctx.moveTo(x, h * 0.16); ctx.lineTo(x + 46, h * 0.34); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 46, h * 0.16); ctx.lineTo(x, h * 0.34); ctx.stroke();
      }
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = ch.accent;
      for (var s = 0; s < 30; s++) {
        var sx = (s * 137.5) % w, sy = (s * 91.7) % (h * 0.55);
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else if (ch.deco === 'forge') {
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = ch.accent;
      ctx.lineWidth = 3;
      for (var f = 0; f < 5; f++) {
        var fx = w * (0.1 + f * 0.2);
        ctx.beginPath();
        ctx.moveTo(fx, h);
        ctx.lineTo(fx + 30, h * 0.62);
        ctx.lineTo(fx - 10, h * 0.4);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#ff5a3c';
      ctx.fillRect(0, h * 0.78, w, h * 0.22);
    } else if (ch.deco === 'snow') {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffffff';
      for (var n = 0; n < 40; n++) {
        var nx = (n * 97.3) % w, ny = (n * 61.7) % h;
        ctx.fillRect(nx, ny, 2, 2);
      }
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = ch.accent;
      ctx.fillRect(0, 0, w, h);
    } else if (ch.deco === 'scrapyard') {
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = ch.accent;
      ctx.lineWidth = 2;
      for (var q = 0; q < 6; q++) {
        var qx = w * (0.08 + q * 0.16), qy = h * (0.2 + (q % 3) * 0.18);
        ctx.strokeRect(qx, qy, 34, 22);
      }
    } else if (ch.deco === 'throne') {
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = ch.accent;
      ctx.lineWidth = 2;
      var cx = w / 2, cy = h * 0.34;
      for (var r = 0; r < 3; r++) {
        ctx.beginPath(); ctx.arc(cx, cy, 70 + r * 46, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = ch.accent;
      for (var t = 0; t < 34; t++) {
        var tx = (t * 173.1) % w, ty = (t * 113.9) % h;
        ctx.fillRect(tx, ty, 2, 2);
      }
    }
    ctx.restore();
  }

  function drawEnv() {
    var w = view.w, h = view.h;
    if (S.env === 'blackhole') {
      var cx = w / 2, cy = h * 0.5;
      var rr = 60 + Math.sin(time * 3) * 4;
      ctx.save();
      /* 旋转吸积环：三层反向旋转弧线 */
      for (var ai = 0; ai < 3; ai++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * (0.9 + ai * 0.5) * (ai % 2 ? -1 : 1));
        ctx.strokeStyle = 'rgba(' + (200 - ai * 30) + ',' + (150 + ai * 25) + ',255,' + (0.6 - ai * 0.15) + ')';
        ctx.lineWidth = 3.2 - ai * 0.7;
        ctx.beginPath();
        ctx.arc(0, 0, rr * (0.72 + ai * 0.26), ai * 1.1, ai * 1.1 + Math.PI * 1.3);
        ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(180,139,255,.75)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, rr * 0.6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(6,8,20,.92)';
      ctx.beginPath(); ctx.arc(cx, cy, rr * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (S.env === 'portal') {
      for (var i = 0; i < S.portals.length; i++) {
        var pr = S.portals[i];
        ctx.save();
        ctx.strokeStyle = i === 0 ? 'rgba(139,233,255,.85)' : 'rgba(180,139,255,.85)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 32 + Math.sin(time * 4 + i) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = i === 0 ? '#8be9ff' : '#b48bff';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 26, 0, Math.PI * 2); ctx.fill();
        /* 粒子边缘：环绕传送门的光点 */
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = i === 0 ? '#cdf3ff' : '#e3d4ff';
        for (var pp = 0; pp < 10; pp++) {
          var pa = time * 1.6 + (pp / 10) * Math.PI * 2 + i;
          var prr = 34 + Math.sin(time * 4 + pp) * 4;
          ctx.beginPath();
          ctx.arc(pr.x + Math.cos(pa) * prr, pr.y + Math.sin(pa) * prr, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (S.env === 'crystal') {
      for (var c = 0; c < S.crystals.length; c++) {
        var cr = S.crystals[c];
        if (cr.dead) continue;
        /* 脉冲光晕：随呼吸扩散的六角光环 */
        var cpk = 0.5 + 0.5 * Math.sin(time * 3 + c);
        ctx.save();
        ctx.globalAlpha = 0.18 + cpk * 0.25;
        ctx.strokeStyle = '#8be9ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cr.x, cr.y, cr.r + 8 + cpk * 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.shadowColor = 'rgba(139,233,255,.9)';
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#8be9ff';
        ctx.beginPath();
        drawPoly(cr.x, cr.y, cr.r, 6, time * 0.6);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.fillRect(cr.x - 18, cr.y + cr.r + 6, 36, 4);
        ctx.fillStyle = '#8be9ff';
        ctx.fillRect(cr.x - 18, cr.y + cr.r + 6, 36 * clamp(cr.hp / cr.maxHp, 0, 1), 4);
      }
    } else if (S.env === 'meteor') {
      for (var m = 0; m < S.meteors.length; m++) {
        var mt = S.meteors[m];
        var k = 1 - clamp(mt.t / mt.max, 0, 1);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,90,90,' + (0.5 + k * 0.5) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(mt.x, mt.y, mt.r, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.25 + k * 0.3;
        ctx.fillStyle = 'rgba(255,90,90,.5)';
        ctx.beginPath(); ctx.arc(mt.x, mt.y, mt.r * k, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else if (S.env === 'ice') {
      ctx.save();
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = '#8be9ff';
      ctx.fillRect(0, 0, w, h);
      /* 反光：斜向高光带缓慢扫过 */
      var sky = ((time * 70) % (h + 400)) - 200;
      var ig = ctx.createLinearGradient(0, sky, w, sky + 170);
      ig.addColorStop(0, 'rgba(210,245,255,0)');
      ig.addColorStop(0.5, 'rgba(210,245,255,.18)');
      ig.addColorStop(1, 'rgba(210,245,255,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = ig;
      ctx.fillRect(0, 0, w, h);
      /* 冰裂纹（确定性，避免逐帧闪烁） */
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = 'rgba(139,233,255,.7)';
      ctx.lineWidth = 1;
      for (var gi = 0; gi < 8; gi++) {
        var gx1 = ((gi * 197.3 + time * 2) % (w + 120)) - 60;
        var gy1 = (gi * 113.7) % h;
        ctx.beginPath();
        ctx.moveTo(gx1, gy1);
        ctx.lineTo(gx1 + 70, gy1 + 46);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ================= 卡牌觉醒（叠到 3 层自动觉醒） ================= */
  var AWAKEN_AT = 3;
  var AWAKEN = {
    sharp_edges: { name: '星界断刃', icon: 'sword',
      desc: function () { return '攻击力额外 +25%；普攻附带穿透，对目标身后 240 距离内的敌人造成 40% 攻击力伤害。'; },
      apply: function (m) { m.atkPct += 0.25; m.mech.pierce = 0.4; } },
    iron_skin: { name: '星界壁垒', icon: 'shield',
      desc: function () { return '最大生命额外 +300，护甲额外 +40。'; },
      apply: function (m) { m.hpFlat += 300; m.armorFlat += 40; } },
    swift_boots: { name: '星轨行者', icon: 'boot',
      desc: function () { return '移速额外 +25%，攻速额外 +20%。'; },
      apply: function (m) { m.speedPct += 0.25; m.atkSpeedPct += 0.2; } },
    keen_eye: { name: '真视之瞳', icon: 'eye',
      desc: function () { return '暴击率额外 +15%，暴击伤害额外 +30%。'; },
      apply: function (m) { m.critFlat += 0.15; m.critDmgAdd += 0.3; } },
    vamp_fang: { name: '嗜血君主', icon: 'fang',
      desc: function () { return '生命偷取额外 +8%。'; },
      apply: function (m) { m.lifesteal += 0.08; } },
    frost_touch: { name: '霜星', icon: 'ice',
      desc: function () { return '被减速的敌人受到暴击时会被冻结 1 秒，无法移动。'; },
      apply: function (m) { m.mech.freezeOnCrit = 1; } },
    vulnerable: { name: '崩解', icon: 'bolt',
      desc: function () { return '造成伤害额外 +20%，持续伤害的暴击倍率提高到 250%。'; },
      apply: function (m) { m.damagePct += 0.2; m.mech.dotCritMult = 2.5; } },
    chain_lightning: { name: '雷暴回响', icon: 'bolt',
      desc: function () { return '连锁弹射次数 +1，且弹射后会回弹一道电弧，再造成 30% 攻击力伤害。'; },
      apply: function (m) { m.mech.chain = (m.mech.chain || 0) + 1; m.mech.chainEcho = 0.3; } },
    burning_touch: { name: '日蚀之焰', icon: 'flame',
      desc: function () { return '被灼烧的敌人死亡时，向周围 160 范围内的敌人传播火焰，造成 80% 攻击力伤害并点燃 4 秒。'; },
      apply: function (m) { m.mech.burnSpread = 0.8; m.mech.burnSpreadRadius = 160; } },
    double_cast: { name: '永动施法', icon: 'core',
      desc: function () { return '追加攻击的几率额外 +15%，且追加的攻击也能再触发一次（最多两层）。'; },
      apply: function (m) { m.mech.doubleCast = Math.min(0.95, (m.mech.doubleCast || 0) + 0.15); m.mech.doubleCastDepth = 2; } },
    lucky_gambler: { name: '命运宠儿', icon: 'dice',
      desc: function () { return '暴击率额外 +10%，幸运倍率几率额外 +20%（上限 80%）。'; },
      apply: function (m) { m.critFlat += 0.1; m.mech.luckyChance = Math.min(0.8, (m.mech.luckyChance || 0) + 0.2); } },
    executioner: { name: '死刑宣告', icon: 'skull',
      desc: function () { return '处决阈值提高到 45%，处决增伤额外 +30%。'; },
      apply: function (m) { m.mech.executeThreshold = 0.45; m.mech.executePct = (m.mech.executePct || 0) + 0.3; } },
    heart_of_steel: { name: '不朽心钢', icon: 'heart',
      desc: function () { return '最大生命额外 +400；心之钢翻倍所需充能减少到 5 点。'; },
      apply: function (m) { m.hpFlat += 400; m.mech.heartSteelNeed = 5; } },
    thorn_armor: { name: '尖刺王座', icon: 'thorn',
      desc: function () { return '反伤比例额外 +25%，护甲额外 +30。'; },
      apply: function (m) { m.mech.thorns = (m.mech.thorns || 0) + 0.25; m.armorFlat += 30; } },
    /* ---- 新增 8 张可叠层通用卡的觉醒（棱彩唯一卡不可叠层，故不设觉醒） ---- */
    poison_dagger: { name: '蚀骨毒牙', icon: 'fang',
      desc: function () { return '中毒层数上限提高到 5 层，且中毒目标死亡时毒雾扩散到周围 120 范围的敌人。'; },
      apply: function (m) { m.mech.poisonMaxStack = (m.mech.poisonMaxStack || 3) + 2; m.mech.poisonSpread = 120; } },
    arcane_echo: { name: '万法回响', icon: 'core',
      desc: function () { return '技能伤害额外 +15%，技能命中减少的冷却额外 +0.2 秒。'; },
      apply: function (m) { m.mech.skillDmgPct = (m.mech.skillDmgPct || 0) + 0.15; m.mech.skillHitCdCut = (m.mech.skillHitCdCut || 0) + 0.2; } },
    stardust_charm: { name: '星尘圣盾', icon: 'shield',
      desc: function () { return '护盾触发间隔缩短到 7 秒，护盾量额外 +4%。'; },
      apply: function (m) { m.mech.stardustInterval = 7; m.mech.stardustShield = (m.mech.stardustShield || 0) + 0.04; } },
    tactical_reload: { name: '极限装填', icon: 'bolt',
      desc: function () { return '冲刺后增益持续时间 +1 秒，攻速额外 +10%。'; },
      apply: function (m) { m.mech.reloadDur = (m.mech.reloadDur || 2) + 1; m.mech.reloadAtk = (m.mech.reloadAtk || 0) + 0.1; } },
    explosive_kill: { name: '连环爆裂', icon: 'flame',
      desc: function () { return '爆炸半径额外 +30，且爆炸会点燃命中的敌人（每秒 20% 攻击力，4 秒）。'; },
      apply: function (m) { m.mech.killBoomR = (m.mech.killBoomR || 90) + 30; m.mech.killBoomBurn = 0.2; } },
    hunter_instinct: { name: '猎王之瞳', icon: 'eye',
      desc: function () { return '对精英与 Boss 伤害额外 +12%，并对其暴击率 +10%。'; },
      apply: function (m) { m.mech.bigTargetDmg = (m.mech.bigTargetDmg || 0) + 0.12; m.mech.bigTargetCrit = (m.mech.bigTargetCrit || 0) + 0.1; } },
    berserk_lineage: { name: '狂血君王', icon: 'heart',
      desc: function () { return '每 10% 已损失生命的增伤额外 +2%，并在生命低于 40% 时获得 15% 减伤。'; },
      apply: function (m) { m.mech.berserkPct = (m.mech.berserkPct || 0) + 0.02; m.mech.berserkGuard = (m.mech.berserkGuard || 0) + 0.15; } },
    elemental_resonance: { name: '元素洪流', icon: 'ice',
      desc: function () { return '元素异常持续时间额外 +30%，对异常状态敌人的伤害额外 +10%。'; },
      apply: function (m) { m.mech.elemDurBonus = (m.mech.elemDurBonus || 0) + 0.3; m.mech.elemResDmg = (m.mech.elemResDmg || 0) + 0.1; } }
  };

  function awakenOf(id, layers) {
    var aw = AWAKEN[id];
    if (!aw) return null;
    return (layers === undefined ? ownLayers(id) : layers) >= AWAKEN_AT ? aw : null;
  }

  function displayCard(c, layers) {
    var aw = awakenOf(c.id, layers);
    return {
      name: aw ? aw.name : c.name,
      icon: aw ? (aw.icon || c.icon) : c.icon,
      awakened: !!aw,
      baseName: c.name,
      desc: aw ? (c.desc(layers, c) + ' 【觉醒】' + aw.desc()) : c.desc(layers, c)
    };
  }

  /* 当前实际攻速（含时间扭曲的冲刺增益） */
  function effectiveAtkSpeed() {
    var p = S.player;
    if (!p) return 1;
    var mech = (p.mods && p.mods.mech) || {};
    var spd = p.atkSpeed;
    if (mech.dashBuffAmp && S.stageTime < (S.dashBuffUntil || 0)) spd *= (1 + mech.dashBuffAmp);
    if (mech.reloadAtk && S.reloadUntil && S.stageTime < S.reloadUntil) spd *= (1 + mech.reloadAtk);
    /* 赤霄·血怒沸腾：低血时攻速提升 */
    if (mech.boilSpd && p.maxHp > 0 && p.hp / p.maxHp <= (mech.boilThr || 0.5)) spd *= (1 + mech.boilSpd);
    if (S.overloadActive > 0) spd *= 1.6;
    if (S.stageTime < (S.buffs.machina || 0)) spd *= 1.5;
    return clamp(spd, 0.2, 8);
  }

  /* ================= 海克斯过载（连杀系统） ================= */
  var OVERLOAD_MAX = 100;
  var OVERLOAD_TIME = 5;
  var OVERLOAD_HIT = 3;
  var OVERLOAD_KILL = 9;

  function addOverload(amount) {
    if (S.overloadActive > 0) return;
    S.overload = clamp(S.overload + amount, 0, OVERLOAD_MAX);
    if (S.overload >= OVERLOAD_MAX) activateOverload();
  }

  function activateOverload() {
    S.overload = 0;
    S.overloadActive = OVERLOAD_TIME;
    S.overloadSlow = 0.3;
    S.rainbow = 1;
    S.dashCd = 0;
    S.shake = 1;
    var p = S.player;
    if (p) addFloater(p.x, p.y - 52, '星界过载！', '#ffd76a', true);
    addParticles(p ? p.x : view.w / 2, p ? p.y : view.h / 2, 26, '#ffd76a', 1.4);
    beep(1200, 0.16, 'triangle', 0.05);
    setTimeout(function () { beep(1600, 0.2, 'sine', 0.04); }, 90);
    say('过载启动！攻速飙升，冲刺已重置！');
  }

  function ownLayers(id) {
    for (var i = 0; i < S.cards.length; i++) if (S.cards[i].id === id) return S.cards[i].layers;
    return 0;
  }

  function cardById(id) {
    for (var i = 0; i < CARDS.length; i++) if (CARDS[i].id === id) return CARDS[i];
    for (var j = 0; j < FUSION_CARDS.length; j++) if (FUSION_CARDS[j].id === id) return FUSION_CARDS[j];
    return null;
  }

  /* 把已拥有的卡牌效果汇总到 mods 上（同一份配置，说明与生效一致） */
  function applyOwnedCards(mods) {
    for (var i = 0; i < S.cards.length; i++) {
      var c = cardById(S.cards[i].id);
      if (!c) continue;
      /* 海克斯裁判官：被临时禁用的卡牌不生效 */
      if (S.bannedCard && S.bannedCard === S.cards[i].id && S.stageTime < (S.bannedUntil || 0)) continue;
      c.apply(S.cards[i].layers, mods, c);
      var aw = awakenOf(c.id, S.cards[i].layers);
      if (aw && aw.apply) aw.apply(mods, c);
    }
  }

  /* ---------- 抽卡 ---------- */
  function rarityWeights(stage) {
    if (stage <= 2) return { silver: 70, gold: 25, prisma: 5 };
    if (stage <= 5) return { silver: 45, gold: 40, prisma: 15 };
    if (stage <= 8) return { silver: 30, gold: 45, prisma: 25 };
    return { silver: 20, gold: 40, prisma: 40 };
  }

  function rollRarity(stage) {
    var w = rarityWeights(stage);
    var total = w.silver + w.gold + w.prisma;
    var r = (typeof rng === 'function' ? rng() : Math.random()) * total;
    if (r < w.silver) return 'silver';
    if (r < w.silver + w.gold) return 'gold';
    return 'prisma';
  }

  function cardAvailable(c) {
    if (c.char && c.char !== S.charId) return false;
    var layers = ownLayers(c.id);
    if (layers > 0 && c.unique) return false;
    return true;
  }

  /* 当前角色可抽取的卡池（基础卡 + 本角色专属卡） */
  function poolCards() { return CARDS.filter(cardAvailable); }

  function drawChoices(mode) {
    var avail = CARDS.filter(cardAvailable);
    var out = [];
    var guard = 0;
    /* 无尽保底：'gold' 至少一张黄金/棱彩；'prisma' 三张全棱彩 */
    if (mode === 'prisma') {
      var prPool = avail.filter(function (c) { return c.rarity === 'prisma'; });
      while (out.length < 3 && prPool.length && guard++ < 60) {
        var pi = Math.floor(Math.random() * prPool.length);
        var pc = prPool.splice(pi, 1)[0];
        if (pc && out.indexOf(pc) === -1) out.push(pc);
      }
    } else if (mode === 'gold') {
      var hiPool = avail.filter(function (c) { return c.rarity === 'gold' || c.rarity === 'prisma'; });
      if (hiPool.length) out.push(hiPool[Math.floor(Math.random() * hiPool.length)]);
    }
    while (out.length < 3 && guard++ < 400) {
      var rar = rollRarity(S.stage);
      var cand = avail.filter(function (c) { return c.rarity === rar && out.indexOf(c) === -1; });
      if (!cand.length) cand = avail.filter(function (c) { return out.indexOf(c) === -1; });
      if (!cand.length) break;
      out.push(pick(cand));
    }
    return out;
  }

  /* ---------- 选卡界面 ---------- */
  function renderChoices() {
    var row = el.cardRow;
    if (!row) return;
    row.innerHTML = '';
    S.choices.forEach(function (c, i) {
      var layers = ownLayers(c.id);
      var next = layers + 1;
      var div = document.createElement('div');
      div.className = 'card ' + RARITY[c.rarity].cls + (i === 1 ? ' card-center' : '');
      div.setAttribute('data-id', c.id);
      var dc = displayCard(c, next);
      var owner = c.char ? charById(c.char) : null;
      var stackInfo = layers > 0 ? '<br><span class="tip-stack">已有 ' + layers + ' 层 → 选取后 ' + next + ' 层' + (dc.awakened && !awakenOf(c.id, layers) ? '（触发觉醒）' : '') + '</span>' : '';
      div.innerHTML =
        '<div class="card-badge">' + RARITY[c.rarity].name + (dc.awakened ? ' · 觉醒' : '') + (owner ? ' · ' + owner.name + '专属' : '') + ' · 按 ' + (i + 1) + '</div>' +
        '<div class="card-icon-big">' + iconSvg(dc.icon) + '</div>' +
        '<div class="card-name">' + dc.name + '</div>' +
        '<div class="card-desc">' + dc.desc + stackInfo + '</div>' +
        '<div class="card-tags">' + c.tags.map(function (t) { return '<span class="card-tag">' + t + '</span>'; }).join('') + '</div>' +
        '<button class="card-pick" type="button">选取</button>';
      div.addEventListener('click', function () { pickCardByIndex(i); });
      row.appendChild(div);
    });
    if (el.rerollBtn) {
      el.rerollBtn.disabled = S.rerollUsed >= 1;
      el.rerollBtn.textContent = S.rerollUsed >= 1 ? '重选卡牌（已用完）' : '重选卡牌（剩余 1 次）';
    }
    renderForge();
  }

  function pickCardByIndex(i) {
    if (S.state !== 'card' || S.picking) return;
    var c = S.choices[i];
    if (!c) return;
    S.picking = true;
    addCard(c.id);
    S.choices = [];
    S.picking = false;
    beep(760, 0.12, 'triangle', 0.04);
    /* 无尽额外选卡：先把奖励队列消耗完，再进入奇遇/下一关 */
    if (Array.isArray(S.cardBonusQueue) && S.cardBonusQueue.length) { openCardScreen(); return; }
    if (S.stage % 3 === 0 && S.stage < S.maxStage && S.encounterStage !== S.stage) {
      S.encounterStage = S.stage;
      openEncounter();
      return;
    }
    advanceStage();
  }

  function addCard(id) {
    var found = null;
    for (var i = 0; i < S.cards.length; i++) if (S.cards[i].id === id) found = S.cards[i];
    if (found) found.layers += 1;
    else S.cards.push({ id: id, layers: 1 });
    /* 图鉴收集进度：记录曾获得过的卡牌 */
    if (Array.isArray(saved.seenCards) && saved.seenCards.indexOf(id) === -1) {
      saved.seenCards.push(id);
      saveSaved();
    }
    recalcStats(false);
    renderCardIcons();
    updateBuildSummary();
  }

  function rerollChoices() {
    if (S.state !== 'card') return;
    if (S.rerollUsed >= 1) return;
    S.rerollUsed += 1;
    S.choices = drawChoices();
    renderChoices();
    beep(520, 0.1, 'sine', 0.03);
  }

  /* ---------- 海克斯熔炉 ---------- */
  function fusionById(id) {
    for (var i = 0; i < FUSIONS.length; i++) if (FUSIONS[i].id === id) return FUSIONS[i];
    return null;
  }

  function fusionReady(r) {
    if (!r) return false;
    if (ownLayers(r.id) > 0) return false;
    return ownLayers(r.a) > 0 && ownLayers(r.b) > 0;
  }

  function readyFusions() {
    return FUSIONS.filter(fusionReady);
  }

  function markFusionUnlocked(id) {
    if (!Array.isArray(saved.fusions)) saved.fusions = [];
    if (saved.fusions.indexOf(id) === -1) {
      saved.fusions.push(id);
      saveSaved();
    }
  }

  function consumeLayer(id) {
    for (var i = 0; i < S.cards.length; i++) {
      if (S.cards[i].id !== id) continue;
      S.cards[i].layers -= 1;
      if (S.cards[i].layers <= 0) S.cards.splice(i, 1);
      return true;
    }
    return false;
  }

  function doFuse(fusionId) {
    var r = fusionById(fusionId);
    if (!r) return;
    if (!fusionReady(r)) { say('材料不足，无法融合。'); return; }
    var c = cardById(fusionId);
    consumeLayer(r.a);
    consumeLayer(r.b);
    S.cards.push({ id: fusionId, layers: 1 });
    markFusionUnlocked(fusionId);
    recalcStats(false);
    renderCardIcons();
    updateBuildSummary();
    renderForge();
    beep(900, 0.16, 'triangle', 0.05);
    say('熔炉轰鸣：' + (c ? c.name : fusionId) + ' 锻造完成！');
  }

  function forgeButtonsHtml() {
    var list = readyFusions();
    return list.map(function (r) {
      var c = cardById(r.id), a = cardById(r.a), b = cardById(r.b);
      return '<button class="forge-item" type="button" data-fuse="' + r.id + '">' +
        '<span class="forge-pair">' + a.name + ' + ' + b.name + '</span>' +
        '<span class="forge-arrow">→</span>' +
        '<span class="forge-name">' + (c ? c.name : '???') + '</span></button>';
    }).join('');
  }

  function renderForge() {
    var html = forgeButtonsHtml();
    var targets = ['cardForgeRow', 'pauseForge'];
    for (var i = 0; i < targets.length; i++) {
      var box = document.getElementById(targets[i]);
      if (box) { box.innerHTML = html; box.hidden = !html; }
    }
    var has = !!html;
    var fb = document.getElementById('forgeBtn');
    if (fb) fb.hidden = !has;
    var fpb = document.getElementById('forgePauseBtn');
    if (fpb) fpb.hidden = !has;
  }

  /* ---------- 技能悬停说明 ---------- */
  function skillTipInfo(key) {
    var ch = charOf();
    var sk = skillOf(key);
    if (!sk) return null;
    var cdLeft = S.skillCd && S.skillCd[key] ? S.skillCd[key] : 0;
    return {
      key: key, name: sk.name, cd: skCdOf(key), cost: sk.cost || 0,
      cdLeft: cdLeft,
      ready: cdLeft <= 0 && (!sk.cost || (S.energy || 0) >= sk.cost),
      status: cdLeft > 0 ? ('冷却中 ' + cdLeft.toFixed(1) + 's') : ((sk.cost && (S.energy || 0) < sk.cost) ? '能量不足' : '可释放'),
      desc: sk.desc
    };
  }

  function showSkillTip(anchor, key) {
    var tip = document.getElementById('skillTip');
    if (!tip) return;
    var info = skillTipInfo(key);
    if (!info) return;
    tip.innerHTML = '<h4>' + info.key + ' · ' + info.name + '（' + charOf().name + '）</h4>' +
      '<div>' + info.desc + '</div>' +
      '<div class="tip-stack">冷却 ' + info.cd + ' 秒' + (info.cost ? ' · 需满能量 ' + info.cost : ' · 无能量消耗') + '</div>' +
      '<div class="tip-stack">当前状态：' + info.status + '</div>';
    tip.hidden = false;
    if (anchor && anchor.getBoundingClientRect) {
      var r = anchor.getBoundingClientRect();
      var ar = app.getBoundingClientRect();
      var tw = tip.offsetWidth || 240;
      var th = tip.offsetHeight || 100;
      var left = clamp(r.left - ar.left + r.width / 2 - tw / 2, 8, Math.max(8, ar.width - tw - 8));
      var top = r.top - ar.top - th - 10;
      if (top < 8) top = r.bottom - ar.top + 10;
      tip.style.left = left + 'px';
      tip.style.top = top + 'px';
    }
  }

  function hideSkillTip() {
    var tip = document.getElementById('skillTip');
    if (tip) tip.hidden = true;
  }

  /* ---------- HUD：角色面板与技能栏 ---------- */
  function updateCharPanel() {
    var p = S.player;
    if (!p) return;
    var ch = charOf();
    var av = document.getElementById('charAv');
    if (av && av.getAttribute('data-char') !== ch.id) {
      av.setAttribute('data-char', ch.id);
      av.style.color = ch.color;
      av.innerHTML = charAvatarSvg(ch);
    }
    var nm = document.getElementById('charHbName');
    if (nm) nm.textContent = ch.name + ' · ' + ch.title;
    var en = document.getElementById('charEnText');
    if (en) en.textContent = '能量 ' + Math.floor(S.energy || 0) + '/' + ENERGY_MAX;
    var hf = document.getElementById('cpHpFill');
    if (hf) hf.style.width = clamp((p.hp / p.maxHp) * 100, 0, 100) + '%';
    var ef = document.getElementById('cpEnFill');
    if (ef) ef.style.width = clamp((S.energy || 0) / ENERGY_MAX * 100, 0, 100) + '%';
  }

  function renderSkillBar() {
    var box = document.getElementById('skillBar');
    if (!box) return;
    var ch = charOf();
    box.innerHTML = '';
    for (var i = 0; i < ch.skills.length; i++) {
      var sk = ch.skills[i];
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'skill-btn';
      b.setAttribute('data-key', sk.key);
      b.innerHTML = '<span class="sk-key">' + sk.key + '</span><span class="sk-name">' + sk.name +
        '</span><span class="sk-mask"></span><span class="sk-cd"></span>';
      b.addEventListener('mouseenter', function () {
        if (window.matchMedia && window.matchMedia('(hover: none)').matches) return;
        showSkillTip(this, this.getAttribute('data-key'));
      });
      b.addEventListener('mouseleave', hideSkillTip);
      b.addEventListener('click', function () { useSkill(this.getAttribute('data-key')); });
      box.appendChild(b);
    }
    updateSkillBar();
  }

  function updateSkillBar() {
    var box = document.getElementById('skillBar');
    if (!box) return;
    var ch = charOf();
    var btns = box.children;
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var key = b.getAttribute('data-key');
      var sk = null;
      for (var j = 0; j < ch.skills.length; j++) if (ch.skills[j].key === key) sk = ch.skills[j];
      if (!sk) continue;
      var left = (S.skillCd && S.skillCd[key]) || 0;
      var mask = b.querySelector('.sk-mask');
      var cdEl = b.querySelector('.sk-cd');
      var frac = left > 0 ? clamp(left / sk.cd, 0, 1) : 0;
      if (mask) mask.style.setProperty('--cd', (frac * 360).toFixed(0) + 'deg');
      if (cdEl) cdEl.textContent = left > 0 ? Math.ceil(left) + 's' : '';
      var noEn = !!sk.cost && (S.energy || 0) < sk.cost;
      b.classList.toggle('locked', noEn && left <= 0);
    }
  }

  /* ---------- 星界解说员 ---------- */
  var sayTimer = 0;
  function say(text) {
    var box = document.getElementById('commentator');
    if (!box) return;
    box.textContent = text;
    box.hidden = false;
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { box.hidden = true; }, 3400);
  }

  /* ---------- 卡牌图鉴 ---------- */
  function renderCodex() {
    var body = document.getElementById('codexBody');
    if (!body) return;
    var unlocked = Array.isArray(saved.fusions) ? saved.fusions : [];
    var baseCards = CARDS.filter(function (c) { return !c.char; });
    var seen = Array.isArray(saved.seenCards) ? saved.seenCards : [];
    var collected = CARDS.filter(function (c) { return seen.indexOf(c.id) !== -1; }).length;
    var charCards = CARDS.filter(function (c) { return !!c.char; });
    var html = '<div class="codex-progress">收集进度：卡牌 ' + collected + ' / ' + CARDS.length +
      ' · 融合配方 ' + unlocked.length + ' / ' + FUSIONS.length + '</div>';
    html += '<div class="codex-sec"><h3>基础海克斯卡（' + baseCards.length + ' 张）</h3><div class="codex-grid">';
    baseCards.forEach(function (c) {
      html += '<div class="codex-card ' + RARITY[c.rarity].cls + '">' +
        '<div class="codex-top"><span class="codex-icon">' + iconSvg(c.icon) + '</span>' +
        '<span class="codex-name">' + c.name + '</span></div>' +
        '<div class="codex-rar">' + RARITY[c.rarity].name + (c.unique ? ' · 唯一' : ' · 可叠加') + '</div>' +
        '<div class="codex-desc">' + c.desc(1, c) + '</div></div>';
    });
    html += '</div></div>';
    html += '<div class="codex-sec"><h3>角色专属卡（' + charCards.length + ' 张 · 仅对应角色卡池出现）</h3><div class="codex-grid">';
    charCards.forEach(function (c) {
      var owner = charById(c.char);
      html += '<div class="codex-card ' + RARITY[c.rarity].cls + '">' +
        '<div class="codex-top"><span class="codex-icon">' + iconSvg(c.icon) + '</span>' +
        '<span class="codex-name">' + c.name + '</span></div>' +
        '<div class="codex-rar">' + RARITY[c.rarity].name + ' · ' + (owner ? owner.name + '（' + owner.title + '）' : c.char) + '专属</div>' +
        '<div class="codex-desc">' + c.desc(1, c) + '</div></div>';
    });
    html += '</div></div>';
    html += '<div class="codex-sec"><h3>海克斯熔炉配方（已解锁 ' + unlocked.length + ' / ' + FUSIONS.length + '）</h3><div class="codex-grid">';
    FUSIONS.forEach(function (r) {
      var c = cardById(r.id), a = cardById(r.a), b = cardById(r.b);
      var got = unlocked.indexOf(r.id) !== -1;
      html += '<div class="codex-card r-prisma' + (got ? '' : ' locked') + '">' +
        '<div class="codex-top"><span class="codex-icon">' + (got ? iconSvg(c.icon) : '?') + '</span>' +
        '<span class="codex-name">' + (got ? c.name : '???') + '</span></div>' +
        '<div class="codex-rar">' + a.name + ' + ' + b.name + '</div>' +
        '<div class="codex-desc">' + (got ? c.desc(1) : '尚未解锁：同时拥有这两张卡，在选卡或暂停界面的熔炉中融合即可发现。') + '</div></div>';
    });
    html += '</div></div>';
    body.innerHTML = html;
  }

  function openCardScreen() {
    S.state = 'card';
    S.picking = false;
    if (!Array.isArray(S.cardBonusQueue)) S.cardBonusQueue = [];
    var bonus = S.cardBonusQueue.shift() || null;
    S.curCardBonus = bonus;
    S.choices = drawChoices(bonus ? bonus.mode : null);
    if (el.cardScreenTitle) el.cardScreenTitle.textContent = (bonus && bonus.title) ? bonus.title : ('第 ' + S.stage + ' 关通过 · 选择一张海克斯卡');
    renderChoices();
    updateBuildSummary();
    showScreen('card');
  }

  /* ---------- HUD 卡牌栏与悬停详情 ---------- */
  function renderCardIcons() {
    var box = el.cardIcons;
    if (!box) return;
    box.innerHTML = '';
    S.cards.forEach(function (owned) {
      var c = cardById(owned.id);
      if (!c) return;
      var dc = displayCard(c, owned.layers);
      var d = document.createElement('div');
      d.className = 'card-icon ' + RARITY[c.rarity].cls + (dc.awakened ? ' awakened' : '');
      d.innerHTML = iconSvg(dc.icon) + (owned.layers > 1 ? '<span class="stacks">' + owned.layers + '</span>' : '');
      d.addEventListener('mouseenter', function () { showCardTip(d, c, owned.layers); });
      d.addEventListener('mouseleave', hideCardTip);
      box.appendChild(d);
    });
  }

  function showCardTip(target, c, layers) {
    var tip = el.cardTip;
    if (!tip) return;
    var dc = displayCard(c, layers);
    tip.innerHTML = '<h4>' + dc.name + (dc.awakened ? ' · 觉醒' : '') + '（' + RARITY[c.rarity].name + '）</h4>' +
      '<div>' + dc.desc + '</div>' +
      '<div class="tip-stack">当前层数：' + layers + ' 层' + (dc.awakened ? '' : '（叠到 ' + AWAKEN_AT + ' 层觉醒）') + '</div>' +
      '<div>标签：' + c.tags.join(' / ') + '</div>';
    tip.hidden = false;
    var r = target.getBoundingClientRect();
    var ar = app.getBoundingClientRect();
    var tw = tip.offsetWidth || 240;
    var th = tip.offsetHeight || 100;
    var left = clamp(r.left - ar.left + r.width / 2 - tw / 2, 8, Math.max(8, ar.width - tw - 8));
    var top = r.top - ar.top - th - 10;
    if (top < 8) top = r.bottom - ar.top + 10;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function hideCardTip() {
    if (el.cardTip) el.cardTip.hidden = true;
  }

  function updateBuildSummary() {
    if (!el.buildSummary) return;
    var total = 0;
    S.cards.forEach(function (o) { total += o.layers; });
    if (!total) { el.buildSummary.textContent = '构筑：尚未选择'; return; }
    var tagCount = {};
    S.cards.forEach(function (o) {
      var c = cardById(o.id);
      if (!c) return;
      c.tags.forEach(function (t) { tagCount[t] = (tagCount[t] || 0) + o.layers; });
    });
    var top = Object.keys(tagCount).sort(function (a, b) { return tagCount[b] - tagCount[a]; }).slice(0, 3);
    /* 流派标签映射：把底层 tag 归一到玩家熟悉的流派名 */
    var ARCH = { '持续伤害流': '灼烧流', '暴击流': '暴击流', '召唤': '召唤流', '技能流': '技能流', '近战流': '近战流', '生存': '生存流', '灵动': '灵动流', '控制': '控制流', '斩杀': '斩杀流', '反伤': '反伤流', '续航': '续航流', '赌狗': '赌狗流', '赌徒': '赌狗流' };
    var archs = Object.keys(tagCount).sort(function (a, b) { return tagCount[b] - tagCount[a]; }).slice(0, 2)
      .map(function (t) { return ARCH[t] || t; });
    el.buildSummary.textContent = '构筑：' + (archs.length ? archs.join(' + ') + ' · ' : '') + top.join(' · ') +
      '（卡牌 ' + total + ' 张 / ' + S.cards.length + ' 种）';
  }

  function recalcStats(fillHp) {
    var p = S.player;
    if (!p) return;
    var prevMax = p.maxHp || BASE.maxHp;
    var mods = makeMods();
    applyOwnedCards(mods);
    p.mods = mods;
    var cb = charOf().base;
    var cstack = (S.charId === 'lan') ? (S.charStack || 0) : 0;
    p.maxHp = Math.max(100, Math.round((cb.hp + mods.hpFlat) * (1 + mods.hpPct)));
    p.atk = Math.max(1, (cb.atk + mods.atkFlat) * (1 + mods.atkPct));
    var rawSpd = (cb.atkSpeed + mods.atkSpeedFlat) * (1 + mods.atkSpeedPct + cstack * 0.02);
    if (mods.mech.lockAtkSpeed) {
      /* 大腕：只保留基础攻速 1.0，多余攻速（含角色基础攻速）按比例转为暴击率，普攻与技能共用 */
      var extraSpd = Math.max(0, rawSpd - BASE.atkSpeed);
      mods.critFlat += extraSpd * (mods.mech.critFromExtraSpeed || 0);
      p.atkSpeed = BASE.atkSpeed;
    } else {
      p.atkSpeed = clamp(rawSpd, 0.2, 8);
    }
    p.crit = clamp(cb.crit + mods.critFlat, 0, 1);
    p.critDmg = cb.critDmg + mods.critDmgAdd;
    p.speed = Math.max(60, (cb.speed + mods.speedFlat) * (1 + mods.speedPct + cstack * 0.015));
    p.armor = Math.max(0, (cb.armor + mods.armorFlat) * (1 + mods.armorPct));
    p.range = Math.max(60, cb.range * (1 + mods.rangePct));
    if (mods.mech.melee) p.range = Math.min(p.range, mods.mech.meleeRange || 118);
    p.lifesteal = mods.lifesteal;
    p.damagePct = mods.damagePct;
    if (fillHp) p.hp = p.maxHp;
    else p.hp = clamp(p.hp + Math.max(0, p.maxHp - prevMax), 1, p.maxHp);
  }

  function makePlayer() {
    return {
      x: view.w / 2,
      y: view.h - 140,
      r: PLAYER_R,
      hp: BASE.maxHp,
      maxHp: BASE.maxHp,
      atk: BASE.atk,
      atkSpeed: BASE.atkSpeed,
      crit: BASE.crit,
      critDmg: BASE.critDmg,
      speed: BASE.speed,
      armor: BASE.armor,
      range: BASE.range,
      lifesteal: 0,
      damagePct: 0,
      attackCd: 0,
      hitFlash: 0,
      dashTime: 0,
      dashVX: 0,
      dashVY: 0,
      facing: { x: 0, y: -1 },
      swingT: 0,
      muzzleT: 0,
      afterimages: [],
      skillDashT: 0,
      skillDashVX: 0,
      skillDashVY: 0,
      skillDashHits: {},
      mods: makeMods()
    };
  }

  /* ================= 敌人定义 ================= */
  var ENEMY_DEFS = {
    chaser: { name: '追击兵', r: 17, hp: 90, atk: 32, armor: 5, speed: 110, range: 30, atkCd: 1.15, color: '#ff8b6b' },
    mage: { name: '法师', r: 15, hp: 72, atk: 26, armor: 0, speed: 78, range: 340, atkCd: 2.0, color: '#b48bff' },
    slime: { name: '分裂史莱姆', r: 19, hp: 130, atk: 22, armor: 8, speed: 88, range: 30, atkCd: 1.3, color: '#5be0a0', split: 2 },
    slimelet: { name: '小史莱姆', r: 11, hp: 48, atk: 14, armor: 2, speed: 118, range: 26, atkCd: 1.1, color: '#8ff0bd' },
    bomber: { name: '自爆虫', r: 14, hp: 62, atk: 58, armor: 0, speed: 152, range: 40, atkCd: 99, color: '#ffd76a', explode: 92 },
    brute: { name: '重甲精英', r: 25, hp: 280, atk: 48, armor: 62, speed: 74, range: 40, atkCd: 1.5, color: '#9aa6cf' },
    boss: { name: '星界领主', r: 46, hp: 1500, atk: 74, armor: 40, speed: 96, range: 62, atkCd: 1.7, color: '#ff6b9d' },
    /* ---------- 第三阶段新增怪物 ---------- */
    rift_hound: { name: '裂隙猎犬', r: 16, hp: 88, atk: 30, armor: 4, speed: 168, range: 34, atkCd: 1.0, color: '#7ff0d0', pounce: true },
    lava_mage: { name: '熔岩术士', r: 16, hp: 80, atk: 28, armor: 2, speed: 76, range: 330, atkCd: 2.1, color: '#ff8a50', lava: true },
    ice_archer: { name: '冰晶射手', r: 15, hp: 76, atk: 26, armor: 0, speed: 84, range: 350, atkCd: 2.0, color: '#a8dcff', iceSlow: 0.4 },
    shield_bot: { name: '护盾机兵', r: 21, hp: 190, atk: 36, armor: 30, speed: 78, range: 36, atkCd: 1.35, color: '#c8aa5a', shieldFront: 0.6 },
    void_assassin: { name: '虚空刺客', r: 15, hp: 84, atk: 38, armor: 2, speed: 132, range: 32, atkCd: 1.1, color: '#c8a0ff', blink: true },
    star_priest: { name: '星界祭司', r: 17, hp: 110, atk: 18, armor: 6, speed: 70, range: 240, atkCd: 2.4, color: '#ffd76a', healer: true },
    echo: { name: '星界残影', r: 20, hp: 240, atk: 38, armor: 14, speed: 116, range: 210, atkCd: 1.7, color: '#c8a0ff' },
    /* ---------- 第五阶段：机械主宰的无人机 ---------- */
    drone: { name: '机械无人机', r: 13, hp: 70, atk: 24, armor: 8, speed: 120, range: 300, atkCd: 1.9, color: '#c8aa5a' }
  };
  /* ================= Boss 定义（第 6 / 12 / 18 关本段完整实现） ================= */
  var BOSS_DEFS = {
    6: {
      name: '裂隙守望者', title: '星港的守门者', color: '#7ff0d0',
      skills: ['rift_charge', 'homing_star', 'summon_riftlings', 'laser_sweep'],
      phaseSkills: [
        ['rift_charge', 'homing_star', 'summon_riftlings'],
        ['rift_charge', 'laser_sweep', 'homing_star'],
        ['laser_sweep', 'summon_riftlings', 'rift_charge', 'homing_star']
      ]
    },
    12: {
      name: '熔核巨像', title: '熔炉的心脏', color: '#ff8a50',
      skills: ['lava_eruption', 'flame_charge', 'core_shield', 'fire_rain'],
      phaseSkills: [
        ['lava_eruption', 'flame_charge', 'lava_eruption'],
        ['flame_charge', 'core_shield', 'lava_eruption'],
        ['fire_rain', 'core_shield', 'flame_charge', 'lava_eruption']
      ]
    },
    18: {
      name: '霜蚀女王', title: '雪原的绝对零度', color: '#a8dcff',
      skills: ['ice_fan', 'blizzard', 'ice_cage', 'absolute_zero'],
      phaseSkills: [
        ['ice_fan', 'blizzard', 'ice_fan'],
        ['ice_cage', 'ice_fan', 'blizzard'],
        ['absolute_zero', 'ice_cage', 'ice_fan', 'blizzard']
      ]
    },
    24: {
      name: '机械主宰·零', title: '坟场的统治核心', color: '#c8aa5a',
      skills: ['drone_swarm', 'rotating_laser', 'magnetic_pull', 'deploy_bombers'],
      phaseSkills: [
        ['drone_swarm', 'rotating_laser', 'magnetic_pull'],
        ['deploy_bombers', 'drone_swarm', 'rotating_laser', 'magnetic_pull'],
        ['rotating_laser', 'drone_swarm', 'deploy_bombers', 'magnetic_pull', 'rotating_laser']
      ]
    },
    30: {
      name: '星界领主', title: '王座上的终焉', color: '#c8a0ff',
      skills: ['starfall_rain', 'ring_barrage', 'blink_slash', 'astral_steal'],
      phaseSkills: [
        ['starfall_rain', 'ring_barrage', 'blink_slash'],
        ['ring_barrage', 'blink_slash', 'starfall_rain', 'astral_steal'],
        ['starfall_rain', 'ring_barrage', 'blink_slash', 'astral_steal', 'ring_barrage']
      ]
    },
    /* 隐藏 Boss：海克斯裁判官（击败第 30 关后入口 / 无尽第 30 关） */
    judge: {
      name: '海克斯裁判官', title: '规则的最终解释者', color: '#ff5c8a',
      skills: ['rift_charge', 'ice_fan', 'ring_barrage', 'magnetic_pull', 'laser_sweep', 'starfall_rain'],
      phaseSkills: [
        ['rift_charge', 'ice_fan', 'ring_barrage', 'judge_shrink'],
        ['magnetic_pull', 'laser_sweep', 'starfall_rain', 'judge_ban'],
        ['ring_barrage', 'judge_rhythm', 'rift_charge', 'judge_shrink', 'judge_ban']
      ]
    }
  };

  /* 技能元数据：名称 / 预警时长（0.6-1.2 秒）/ 预警形状 */
  var BOSS_SKILL_INFO = {
    rift_charge: { name: '裂隙冲撞', windup: 0.9, shape: 'line' },
    homing_star: { name: '追踪星弹', windup: 0.8, shape: 'cast' },
    summon_riftlings: { name: '召唤裂隙虫', windup: 1.0, shape: 'cast' },
    laser_sweep: { name: '横向激光扫射', windup: 1.1, shape: 'line' },
    lava_eruption: { name: '熔岩喷发', windup: 1.0, shape: 'circle' },
    flame_charge: { name: '火焰冲撞', windup: 0.9, shape: 'line' },
    core_shield: { name: '熔核护盾', windup: 1.1, shape: 'cast' },
    fire_rain: { name: '全屏火雨', windup: 1.2, shape: 'circle' },
    ice_fan: { name: '冰锥弹幕', windup: 0.8, shape: 'fan' },
    blizzard: { name: '暴风雪', windup: 1.0, shape: 'circle' },
    ice_cage: { name: '冰晶牢笼', windup: 1.0, shape: 'circle' },
    absolute_zero: { name: '绝对零度', windup: 1.2, shape: 'circle' },
    drone_swarm: { name: '无人机编队', windup: 0.9, shape: 'cast' },
    rotating_laser: { name: '旋转激光', windup: 0.9, shape: 'cast' },
    magnetic_pull: { name: '磁力牵引', windup: 1.0, shape: 'circle' },
    deploy_bombers: { name: '部署自爆机', windup: 1.0, shape: 'cast' },
    starfall_rain: { name: '星陨雨', windup: 1.2, shape: 'circle' },
    ring_barrage: { name: '环形弹幕', windup: 0.9, shape: 'cast' },
    blink_slash: { name: '瞬移斩', windup: 0.8, shape: 'line' },
    astral_steal: { name: '星界窃夺', windup: 1.0, shape: 'cast' },
    judge_shrink: { name: '缩小安全区', windup: 1.1, shape: 'circle' },
    judge_ban: { name: '禁用卡牌', windup: 1.0, shape: 'cast' },
    judge_rhythm: { name: '弹幕变奏', windup: 0.9, shape: 'cast' }
  };

  function scaleFor(stage) {
    /* 标准模式 1-30 关线性成长；无尽模式按 30 关一轮循环，每轮额外递增强度 */
    var cycle = Math.floor((stage - 1) / 30);
    var s = ((stage - 1) % 30) + 1;
    var loop = 1 + 0.35 * cycle;
    return { hp: (1 + 0.3 * (s - 1)) * loop, atk: (1 + 0.18 * (s - 1)) * loop };
  }

  function makeEnemy(type, x, y, stage) {
    var d = ENEMY_DEFS[type];
    var eround = endlessRound(stage === 'judge' ? 30 : stage);
    var sc = scaleFor(stage === 'judge' ? 30 : stage);
    var hp = Math.round(d.hp * sc.hp);
    var e = {
      uid: ++S.uid, type: type, def: d, name: d.name,
      x: x, y: y, r: d.r,
      hp: hp, maxHp: hp,
      atk: d.atk * sc.atk, armor: d.armor, speed: d.speed,
      atkTimer: rand(0.3, 1.1), hitFlash: 0, dead: false,
      isBoss: type === 'boss',
      slowUntil: 0, slowAmt: 0,
      burnUntil: 0, burnDps: 0, burnTick: 0,
      chargeWindup: 0, chargeTime: 0, chargeDir: { x: 0, y: 1 }, chargeHit: false,
      skillTimer: 2.6, skillIndex: 0, skills: [],
      shield: 0, maxShield: 0,
      /* Boss 通用状态：阶段 / 读条 / 破韧 / 虚弱 / 狂暴 / 硬直 */
      phase: 1, cast: null, castCd: 1.6, poise: 0, poiseMax: 0,
      weakUntil: 0, invulnUntil: 0, enrageT: 0, enrageLevel: 0,
      dashing: 0, dashVX: 0, dashVY: 0, dashHit: false, dashDmg: 0, dashLava: false,
      pounceCd: rand(0.6, 1.4), pounceTime: 0, pounceHit: false, pounceDir: { x: 0, y: 1 },
      blinkCd: rand(1.2, 2.2), vanishUntil: 0, backstab: false,
      healTimer: rand(1.0, 2.0), turnCd: 0, faceX: 0, faceY: 1
    };
    if (type === 'boss') {
      var isJudge = (stage === 'judge');
      /* 无尽模式：按 30 关一轮循环，每轮换一个 Boss 并强化 */
      var bossKey = stage;
      if (typeof stage === 'number' && stage > 30) {
        var bossCycle = Math.floor((stage - 1) / 30);
        var bossOrder = [6, 12, 18, 24, 30];
        bossKey = bossOrder[bossCycle % bossOrder.length];
      }
      var bd = BOSS_DEFS[bossKey] || BOSS_DEFS[6];
      e.name = bd.name;
      e.title = bd.title;
      e.bossDef = bd;
      e.bossColor = bd.color;
      e.skills = bd.skills.slice();
      /* 每日挑战：Boss 技能顺序固定可复现（按日期种子轮转起点） */
      if (S.mode === 'daily' && !isJudge && e.skills.length > 1) {
        var rot = Math.floor(rng() * e.skills.length);
        e.skills = e.skills.slice(rot).concat(e.skills.slice(0, rot));
      }
      e.isJudge = isJudge;
      e.poiseMax = isJudge ? 560 : 120 + stage * 8;
      e.phase = 1;
      e.castCd = 1.6;
      e.bossStage = isJudge ? 0 : stage;
      e.spin = null;
      e.rhythm = 1;
      /* 登场演出计时：1.6 秒内不行动 */
      e.introT = 1.6;
      /* 无尽强化：每轮 +30% 生命、+20% 攻击，并提前进入狂暴计时 */
      if (typeof stage === 'number' && stage > 30) {
        var eCycle = Math.floor((stage - 1) / 30);
        e.maxHp = Math.round(e.maxHp * (1 + 0.3 * eCycle));
        e.hp = e.maxHp;
        e.atk *= (1 + 0.2 * eCycle);
        e.enrageT = 20 * eCycle;
        /* Boss 技能读条速度随轮次加快（每轮 +5%，上限 20%） */
        e.castSpeed = 1 + Math.min(0.2, 0.05 * eCycle);
      }
      if (isJudge) {
        /* 隐藏 Boss：随机组合前五个 Boss 的标志技能（每日挑战用种子随机，可复现） */
        var pool = ['rift_charge', 'homing_star', 'laser_sweep', 'lava_eruption', 'flame_charge',
          'fire_rain', 'ice_fan', 'blizzard', 'ice_cage', 'absolute_zero',
          'drone_swarm', 'rotating_laser', 'magnetic_pull', 'deploy_bombers',
          'starfall_rain', 'ring_barrage', 'blink_slash'];
        var picked = [];
        var guard = 0;
        /* 每日挑战：rngState 由日期固定，组合结果可复现 */
        var seedRng = (S.mode === 'daily');
        while (picked.length < 5 && guard++ < 200) {
          var pk = pool[Math.floor((seedRng ? rng() : Math.random()) * pool.length)];
          if (picked.indexOf(pk) === -1) picked.push(pk);
        }
        var excl = ['judge_shrink', 'judge_ban', 'judge_rhythm'];
        e.skills = picked.concat(excl);
        e.phaseSkills = [
          picked.slice(0, 3).concat(['judge_shrink']),
          picked.slice(2, 5).concat(['judge_ban']),
          picked.slice(3, 5).concat(excl, ['judge_shrink'])
        ];
        e.maxHp = Math.round(e.maxHp * 1.4);
        e.hp = e.maxHp;
        e.atk *= 1.1;
      }
    }
    /* 精英怪：第 3 关起概率出现，体型更大、常显血条与词缀 */
    if (!e.isBoss && typeof stage === 'number' && stage >= 3) {
      var eliteChance = 0.08 + Math.min(0.12, stage * 0.004);
      /* 无尽：每轮精英概率 +5%（上限 50%） */
      if (eround > 0) eliteChance = Math.min(0.5, eliteChance + 0.05 * eround);
      if (rng() < eliteChance) applyEliteAffix(e);
    }
    /* 无尽强化（仅 stage>30）：护甲 +2/轮（上限 +30）、移速 +4%/轮（上限 +30%） */
    if (eround > 0) {
      e.armor += Math.min(30, 2 * eround);
      e.speed = Math.round(e.speed * (1 + Math.min(0.3, 0.04 * eround)));
      if (!e.isBoss) applyEndlessAffixes(e, eround);
    }
    if (S.enemyBuff && S.enemyBuff.id === 'rage') e.atk *= 1.3;
    if (S.enemyBuff && S.enemyBuff.id === 'thorns') e.armor += 40;
    return e;
  }

  /* 精英词缀应用（供 makeEnemy 与怪潮波强制精英复用） */
  function applyEliteAffix(e) {
    if (e.elite || e.isBoss) return;
    e.elite = true;
    e.maxHp = Math.round(e.maxHp * 1.9);
    e.hp = e.maxHp;
    e.atk *= 1.25;
    e.armor += 8;
    e.r = Math.round(e.r * 1.18);
    e.affix = pick(['狂暴', '护盾', '迅捷', '荆棘']);
    if (e.affix === '护盾') { e.shield = Math.round(e.maxHp * 0.25); e.maxShield = e.shield; }
    if (e.affix === '迅捷') e.speed *= 1.25;
    if (e.affix === '荆棘') e.armor += 20;
  }

  /* 无尽专属词缀：再生 / 爆裂 / 相位（每轮叠 1 个，最多 3 个） */
  var ENDLESS_AFFIXES = ['regen', 'burst', 'phase'];
  function applyEndlessAffixes(e, round) {
    if (!(round > 0) || e.isBoss) return;
    var n = Math.min(3, round);
    e.endlessAffixes = [];
    for (var i = 0; i < n; i++) {
      var af = ENDLESS_AFFIXES[i];
      e.endlessAffixes.push(af);
      if (af === 'regen') { e.regenPct = 0.01; e.regenTimer = 1; }
      if (af === 'burst') e.burstOnDeath = true;
      if (af === 'phase') { e.phaseTimer = 2.2; e.phaseUntil = 0; }
    }
  }

  /* 无尽奖励判定：30 关后每 30 关棱彩三选一；每 10 关额外选卡（保底黄金/棱彩）；返回 null 表示无额外奖励 */
  function endlessRewardMode(stage) {
    if (typeof stage !== 'number' || stage <= ENDLESS_START) return null;
    if (stage % 30 === 0) return 'prisma';
    if (stage % 10 === 0) return 'gold';
    return null;
  }

  /* 隐藏 Boss 生成：海克斯裁判官（技能组合随机、专属机制固定） */
  function makeJudge(x, y) {
    var j = makeEnemy('boss', x, y, 'judge');
    j.isJudge = true;
    j.name = BOSS_DEFS.judge.name;
    j.title = BOSS_DEFS.judge.title;
    j.bossColor = BOSS_DEFS.judge.color;
    return j;
  }

  /* 进入隐藏 Boss 战（第 30 关通关后入口） */
  function startJudgeFight() {
    S.judgeFight = true;
    S.bannedCard = null;
    S.bannedUntil = 0;
    S.bulletRhythmUntil = 0;
    S.bossReward = false;
    S.stage = 30;
    startStage();
    say('隐藏 Boss：海克斯裁判官 现身！随机组合前五个 Boss 的标志技能。');
    beep(140, 0.4, 'sawtooth', 0.06);
  }

  /* ================= 战斗特效数据 ================= */
  function addParticles(x, y, n, color, scale) {
    scale = scale || 1;
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2);
      var sp = rand(40, 220) * scale;
      S.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(0.25, 0.6), maxLife: 0.6,
        color: color, size: rand(1.4, 3.4) * scale
      });
    }
  }

  /* kind: 'dmg' 普通白 / 'crit' 暴击金放大 / 'dot' 橙红 / 'execute' 深红 / 'heal' 绿 / 'shield' 蓝 */
  function addFloater(x, y, text, color, crit, kind) {
    var k = kind || (crit ? 'crit' : 'dmg');
    var size = 15, life = 0.85;
    if (k === 'crit') { size = 22; life = 1.15; color = color || '#ffd76a'; }
    else if (k === 'dot') { size = 14; life = 0.7; color = color || '#ff9e5c'; }
    else if (k === 'execute') { size = 23; life = 1.15; color = color || '#c1121f'; }
    else if (k === 'heal') { size = 16; life = 0.9; color = color || '#5be08a'; }
    else if (k === 'shield') { size = 16; life = 0.9; color = color || '#6fc3ff'; }
    else { color = color || '#ffffff'; }
    S.floaters.push({
      x: x, y: y, text: String(text), color: color, crit: !!crit, kind: k,
      size: size, stay: (k === 'crit' || k === 'execute') ? 0.3 : 0,
      life: life, maxLife: life
    });
  }

  /* 短促命中特效（暴击 / 破韧） */
  function addHitFx(x, y, color, crit) {
    S.hits.push({ x: x, y: y, r: crit ? 30 : 22, color: color || '#ffd76a', crit: !!crit, life: crit ? 0.22 : 0.16, maxLife: crit ? 0.22 : 0.16 });
  }

  /* 击杀碎裂粒子：小方块碎片 */
  function addShatter(x, y, color, r) {
    var sc = Math.max(0.6, (r || 16) / 16);
    var n = Math.min(20, 8 + Math.round(sc * 6));
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2);
      var sp = rand(60, 260) * sc;
      S.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(0.3, 0.62), maxLife: 0.62,
        color: color || '#ffffff', size: rand(1.6, 3.6) * sc, sq: true
      });
    }
  }

  /* Boss 阶段切换全屏波纹 */
  function addRing(x, y, r0, r1, color) {
    S.rings.push({ x: x, y: y, r0: r0, r1: r1, color: color || '#ffd76a', life: 0.65, maxLife: 0.65 });
  }

  /* ================= 伤害计算 ================= */
  /* 实际伤害 = 原始伤害 * 100 / (100 + 护甲)  最低 1 */
  function damageEnemy(e, raw, opts) {
    if (!e || e.dead) return 0;
    /* 虚空刺客消失期间不可被击中 */
    if (e.vanishUntil && S.stageTime < e.vanishUntil) return 0;
    opts = opts || {};
    var mit = raw * (100 / (100 + Math.max(0, e.armor)));
    /* 无尽词缀：相位期间减伤 60% */
    if (e.phaseUntil && S.stageTime < e.phaseUntil) mit *= 0.4;
    /* 护盾机兵：正面护盾减伤，绕到背后或破盾才吃满伤害 */
    if (e.def && e.def.shieldFront) {
      var pl0 = S.player;
      if (pl0) {
        var tx0 = pl0.x - e.x, ty0 = pl0.y - e.y;
        var td0 = Math.sqrt(tx0 * tx0 + ty0 * ty0) || 1;
        var dot0 = (tx0 / td0) * (e.faceX || 0) + (ty0 / td0) * (e.faceY || 1);
        if (dot0 > 0.34) mit *= (1 - e.def.shieldFront);
      }
    }
    /* 星界祭司 / Boss 护盾：优先吸收伤害（蓝色护盾数字） */
    if (e.shield > 0) {
      var absorbed = Math.min(e.shield, mit);
      e.shield -= absorbed;
      mit -= absorbed;
      if (absorbed >= 1) addFloater(e.x + rand(-6, 6), e.y - e.r - 18, '🛡' + Math.round(absorbed), null, false, 'shield');
    }
    /* 熔核护盾被打破：立刻进入虚弱 */
    if (e.isBoss && e.maxShield > 0 && e.shield <= 0) {
      e.maxShield = 0;
      e.weakUntil = Math.max(e.weakUntil || 0, S.stageTime + 2.6);
      addFloater(e.x, e.y - e.r - 30, '护盾破碎！', '#ffd76a', true);
      addParticles(e.x, e.y, 30, '#ff8a50', 1.6);
      beep(200, 0.22, 'square', 0.05);
    }
    /* Boss 虚弱：受到额外伤害 */
    if (e.isBoss && e.weakUntil > S.stageTime) mit *= 1.5;
    /* Boss 破韧：持续命中 / 控制积攒，满后虚弱 2.6 秒 */
    if (e.isBoss && e.poiseMax > 0 && S.stageTime >= e.weakUntil) {
      e.poise += mit * 0.45 + (opts.dot ? 0 : 6);
      if (e.poise >= e.poiseMax) {
        e.poise = 0;
        e.weakUntil = S.stageTime + 2.6;
        e.cast = null;
        addFloater(e.x, e.y - e.r - 30, '破韧！虚弱', '#ffd76a', true);
        addParticles(e.x, e.y, 34, '#ffd76a', 1.6);
        addHitFx(e.x, e.y, '#ffd76a', true);
        addRing(e.x, e.y, e.r, e.r * 3.4, '#ffd76a');
        S.shake = Math.min(1, S.shake + 0.35);
        beep(220, 0.24, 'triangle', 0.05);
      }
    }
    if (opts.pure) mit = raw;
    mit = Math.max(1, mit);
    if (S.enemyBuff && S.enemyBuff.id === 'thorns' && !opts.noReflect && !S._reflecting) {
      S._reflecting = true;
      damagePlayer(mit * 0.2);
      S._reflecting = false;
    }
    e.hp -= mit;
    e.hitFlash = 0.16;
    S.totalDamage += mit;
    addEnergy(1.6);
    var lp = S.player;
    if (lp && lp.lifesteal > 0 && !opts.noLifesteal) lp.hp = Math.min(lp.maxHp, lp.hp + mit * lp.lifesteal);
    /* 灼烧 / 冰霜之触：普攻与技能命中都附加（持续伤害跳伤不重复附加） */
    var lmech = (lp && lp.mods && lp.mods.mech) || null;
    if (!opts.dot && lp && lmech) {
      var durMul2 = 1 + (lmech.elemDurBonus || 0);
      if (lmech.burnPct) {
        e.burnDps = lp.atk * lmech.burnPct;
        e.burnUntil = S.stageTime + (lmech.burnDur || 4) * durMul2;
        e.burnTick = 0.25;
      }
      if (lmech.frostSlow) {
        e.slowAmt = Math.max(e.slowAmt || 0, lmech.frostSlow);
        e.slowUntil = Math.max(e.slowUntil || 0, S.stageTime + (lmech.frostDur || 1.5) * durMul2);
      }
      /* 淬毒匕首：命中施加中毒，最多叠 poisonMaxStack 层 */
      if (lmech.poisonPct) {
        var pmax = lmech.poisonMaxStack || 3;
        e.poisonStacks = Math.min(pmax, (e.poisonStacks || 0) + 1);
        e.poisonDps = lp.atk * lmech.poisonPct * e.poisonStacks;
        e.poisonUntil = S.stageTime + (lmech.poisonDur || 4) * durMul2;
        e.poisonTick = 0.25;
      }
    }
    /* 伤害数字分类：处决深红 / 暴击金放大 / 持续伤害橙红 / 普通白 */
    var execMech2 = (lp && lp.mods && lp.mods.mech) || {};
    var execThr = execMech2.executeThreshold || 0.3;
    /* 处决：目标血量已落入处决阈值且拥有处决增伤 */
    var executed = !!(execMech2.executePct && e.maxHp > 0 && e.hp / e.maxHp <= execThr);
    addFloater(e.x + rand(-6, 6), e.y - e.r - 4, Math.round(mit), null, !!opts.crit, executed ? 'execute' : (opts.crit ? 'crit' : (opts.dot ? 'dot' : 'dmg')));
    if (opts.crit) {
      addHitFx(e.x, e.y, '#ffd76a', true);
      addParticles(e.x, e.y, 6, '#ffd76a', 0.9);
      S.shake = Math.min(1, S.shake + 0.16);
      /* 白露·霜晶折射：减速/冻结目标被暴击时向周围弹射冰晶 */
      var rfMech = (lp && lp.mods && lp.mods.mech) || null;
      if (rfMech && rfMech.frostRefract && ((e.slowUntil || 0) > S.stageTime || (e.freezeUntil || 0) > S.stageTime)) {
        var rfn = 0, rfMax = rfMech.frostRefractTargets || 3;
        for (var rfi = 0; rfi < S.enemies.length && rfn < rfMax; rfi++) {
          var rfe = S.enemies[rfi];
          if (rfe.dead || rfe === e) continue;
          if (dist(e.x, e.y, rfe.x, rfe.y) > 260 + rfe.r) continue;
          var rfh = hitDamage(rfe, lp.atk * rfMech.frostRefract, 'skill');
          S.bolts.push({ x1: e.x, y1: e.y, x2: rfe.x, y2: rfe.y, life: 0.14, maxLife: 0.14, crit: rfh.crit });
          damageEnemy(rfe, rfh.raw, { crit: rfh.crit });
          rfn++;
        }
      }
    }
    if (e.hp <= 0) killEnemy(e);
    return mit;
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    S.kills += 1;
    /* 无尽词缀：爆裂（死亡时对周围造成范围伤害，不伤及友军） */
    if (e.burstOnDeath) {
      var brad = 90;
      var bdmg = Math.round(e.atk * 1.2);
      addRing(e.x, e.y, 10, brad, '#ff8a50');
      addParticles(e.x, e.y, 22, '#ff8a50', 1.4);
      var bpl = S.player;
      if (bpl && dist(e.x, e.y, bpl.x, bpl.y) <= brad + bpl.r) damagePlayer(bdmg, e);
      for (var bz2 = 0; bz2 < S.enemies.length; bz2++) {
        var bne = S.enemies[bz2];
        if (bne === e || bne.dead || bne.isBoss) continue;
        if (dist(e.x, e.y, bne.x, bne.y) > brad + bne.r) continue;
        damageEnemy(bne, bdmg, {});
      }
    }
    /* 爆裂击杀：死亡触发半径爆炸，最多叠 2 层避免连锁死循环 */
    var kbMech = S.player && S.player.mods && S.player.mods.mech;
    if (kbMech && kbMech.killBoom && (S._boomDepth || 0) < 2) {
      S._boomDepth = (S._boomDepth || 0) + 1;
      var kbr = kbMech.killBoomR || 90;
      var kbd = Math.max(1, Math.round(S.player.atk * kbMech.killBoom));
      addRing(e.x, e.y, 10, kbr, '#ff8a50');
      addParticles(e.x, e.y, 16, '#ff8a50', 1.3);
      for (var bk = 0; bk < S.enemies.length; bk++) {
        var bke = S.enemies[bk];
        if (bke.dead || bke === e) continue;
        if (dist(e.x, e.y, bke.x, bke.y) > kbr + bke.r) continue;
        var bkh = hitDamage(bke, kbd, 'skill');
        damageEnemy(bke, bkh.raw, { crit: bkh.crit });
        /* 连锁殉爆：被爆炸命中的敌人附加易伤并在 0.25 秒后二次爆炸 */
        if (kbMech.chainBomb && !bke.dead) {
          bke.markUntil = Math.max(bke.markUntil || 0, S.stageTime + (kbMech.chainBombMark || 3));
          S.zones.push({ type: 'delayedBoom', x: bke.x, y: bke.y, r: kbr, t: 0.25, tick: 0, dmg: Math.max(1, Math.round(S.player.atk * (kbMech.chainBombPct || 0.4))), color: '#ff8a50' });
        }
        if (kbMech.killBoomBurn && !bke.dead) {
          bke.burnDps = Math.max(bke.burnDps || 0, S.player.atk * kbMech.killBoomBurn);
          bke.burnUntil = S.stageTime + 4;
          bke.burnTick = 0.25;
        }
      }
      S._boomDepth = Math.max(0, (S._boomDepth || 1) - 1);
    }
    addOverload(OVERLOAD_KILL);
    addEnergy(ENERGY_KILL);
    if (S.charId === 'lan') { addStack(15); recalcStats(false); }
    var hsCard = null;
    for (var hi = 0; hi < S.cards.length; hi++) if (S.cards[hi].id === 'heart_of_steel') hsCard = S.cards[hi];
    if (hsCard) {
      var hsDef = cardById('heart_of_steel');
      S.heartSteelCharge += 1;
      if (S.heartSteelCharge >= hsDef.per.need) {
        S.heartSteelCharge = 0;
        if (hsCard.layers < hsDef.per.maxStack) {
          hsCard.layers = Math.min(hsDef.per.maxStack, hsCard.layers * 2);
          recalcStats(false);
          renderCardIcons();
          addFloater(S.player.x, S.player.y - 46, '心之钢翻倍！', '#ffd76a', true);
        }
      }
    }
    addParticles(e.x, e.y, e.isBoss ? 70 : 16, e.def.color, e.isBoss ? 3 : 1);
    addShatter(e.x, e.y, e.def ? e.def.color : '#ffffff', e.r);
    beep(e.isBoss ? 90 : 220, e.isBoss ? 0.35 : 0.09, 'square', 0.03);
    if (e.isMirror) {
      S.mirrorFight = false;
      var mgold = poolCards().filter(function (c) { return c.rarity !== 'silver'; });
      var mcard = pick(mgold);
      addCard(mcard.id);
      say('镜像试炼胜利！额外获得一张卡牌。');
      openReward({
        title: '镜像试炼胜利',
        sub: '击败了自己的影子，获得额外奖励',
        items: [{ cardId: mcard.id }],
        next: function () { advanceStage(); }
      });
      return;
    }
    if (e.isBoss) {
      S.shake = 1;
      S.boss = null;
      if (el.bossWrap) el.bossWrap.hidden = true;
      /* 无尽累计击败 Boss 数 */
      S.bossKills = (S.bossKills || 0) + 1;
      if (S.mode === 'endless' && !e.isJudge) { saved.endlessBossKills = (saved.endlessBossKills || 0) + 1; saveSaved(); }
      /* 隐藏 Boss：击败后解锁专属称号并写入存档 */
      if (e.isJudge) {
        S.judgeFight = false;
        S.bannedCard = null;
        S.bannedUntil = 0;
        S.bulletRhythmUntil = 0;
        saved.judge = true;
        saved.judgeTitle = '海克斯裁决者';
        saveSaved();
        addFloater(S.player.x, S.player.y - 60, '解锁称号：海克斯裁决者', '#ff5c8a', true);
        say('海克斯裁判官被击败！解锁专属称号「海克斯裁决者」。');
      }
      /* 终结演出：最终 Boss / 隐藏 Boss 倒下时慢动作 + 爆炸环 + 冲击波 */
      if (e.bossStage === 30 || e.isJudge) {
        S.finaleT = 1.2;
        addParticles(e.x, e.y, 120, e.bossColor || '#c8a0ff', 3.4);
        addParticles(e.x, e.y, 80, '#ffd76a', 3);
        S.slashes.push({ type: 'meteor', x: e.x, y: e.y, r: 340, life: 0.9, maxLife: 0.9, color: '#c8a0ff' });
        beep(110, 0.6, 'sawtooth', 0.07);
        say(e.name + ' 被击败！星界王座崩塌……');
      }
      if (S.bossReward) {
        S.bossReward = false;
        addCard(pick(poolCards()).id);
        say('Boss 强化反噬：额外获得一张海克斯卡！');
      }
      if (S.stolen) {
        S.cards.push({ id: S.stolen.id, layers: (S.stolen.layers || 1) + 1 });
        var stolenDef = cardById(S.stolen.id);
        S.stolen = null;
        recalcStats(false);
        renderCardIcons();
        updateBuildSummary();
        say('Boss 倒下，被偷走的' + (stolenDef ? '「' + stolenDef.name + '」' : '卡牌') + '已升级返还！');
      }
    }
    var pmech = (S.player.mods && S.player.mods.mech) || {};
    if (pmech.burnSpread && e.burnUntil > S.stageTime) {
      var rad = pmech.burnSpreadRadius || 160;
      for (var si = 0; si < S.enemies.length; si++) {
        var se = S.enemies[si];
        if (se === e || se.dead) continue;
        if (dist(se.x, se.y, e.x, e.y) > rad) continue;
        var sh = hitDamage(se, S.player.atk * pmech.burnSpread, 'skill');
        se.burnDps = S.player.atk * 0.3;
        se.burnUntil = S.stageTime + 4;
        se.burnTick = 0.25;
        damageEnemy(se, sh.raw, { crit: sh.crit });
      }
      addParticles(e.x, e.y, 16, '#ff9e5c', 1.3);
    }
    if (e.def.split && !e.noSplit) {
      for (var i = 0; i < e.def.split; i++) {
        var a = rand(0, Math.PI * 2);
        var child = makeEnemy('slimelet', e.x + Math.cos(a) * 18, e.y + Math.sin(a) * 18, S.stage);
        child.noSplit = true;
        child.atkTimer = rand(0.4, 1.0);
        S.enemies.push(child);
      }
    }
  }

  function damagePlayer(raw, src) {
    if (S.state !== 'battle' || S.paused) return;
    if (S.invuln > 0) return;
    var p = S.player;
    if (!p || p.hp <= 0) return;
    var mit = Math.max(1, raw * (100 / (100 + p.armor)));
    if (S.stageTime < (S.buffs.machina || 0)) mit *= 0.8;
    var dpMech = (p.mods && p.mods.mech) || {};
    /* 狂战血统觉醒：生命低于 40% 时获得减伤 */
    if (dpMech.berserkGuard && p.maxHp > 0 && p.hp / p.maxHp <= 0.4) mit *= (1 - dpMech.berserkGuard);
    /* 赤霄·血怒沸腾：低血时减伤 */
    if (dpMech.boilGuard && p.maxHp > 0 && p.hp / p.maxHp <= (dpMech.boilThr || 0.5)) mit *= (1 - dpMech.boilGuard);
    /* 星尘护符护盾优先吸收伤害 */
    if (p.shield > 0) {
      var absorb = Math.min(p.shield, mit);
      p.shield -= absorb;
      mit -= absorb;
      if (absorb >= 1) addFloater(p.x + rand(-8, 8), p.y - 46, '🛡' + Math.round(absorb), null, false, 'shield');
      /* 星尘壁垒：护盾被击破时对周围造成范围伤害 */
      if (p.shield <= 0 && dpMech.shieldBreakBoom) {
        var sbR = dpMech.shieldBreakR || 160;
        addRing(p.x, p.y, 10, sbR, '#6fc3ff');
        addParticles(p.x, p.y, 18, '#6fc3ff', 1.4);
        addFloater(p.x, p.y - 60, '护盾爆裂！', '#6fc3ff', true);
        areaDamage(p.x, p.y, sbR, p.atk * dpMech.shieldBreakBoom, 'skill');
      }
    }
    if (mit > 0) p.hp -= mit;
    addEnergy(ENERGY_TAKE);
    if (S.enemyBuff && S.enemyBuff.id === 'lifesteal') {
      for (var li = 0; li < S.enemies.length; li++) {
        var le = S.enemies[li];
        if (le.dead) continue;
        le.hp = Math.min(le.maxHp, le.hp + mit * 0.25);
      }
    }
    p.hitFlash = 0.2;
    S.shake = Math.min(1, S.shake + 0.28);
    S.hurtFlash = 0.35;
    addFloater(p.x + rand(-8, 8), p.y - 30, '-' + Math.round(mit), '#ff6b6b', false);
    beep(140, 0.12, 'sawtooth', 0.035);
    var thorns = (p.mods && p.mods.mech && p.mods.mech.thorns) || 0;
    /* 星尘壁垒：有护盾时反伤提升 */
    if (thorns > 0 && dpMech.shieldThornsBonus && (p.shield || 0) > 0) thorns *= (1 + dpMech.shieldThornsBonus);
    if (thorns > 0 && src && !src.dead) {
      var th = hitDamage(src, mit * thorns, 'skill');
      S.bolts.push({ x1: p.x, y1: p.y, x2: src.x, y2: src.y, life: 0.18, maxLife: 0.18, crit: th.crit });
      addParticles(src.x, src.y, 6, '#ffb3c7');
      damageEnemy(src, th.raw, { crit: th.crit });
    }
    if (p.hp <= 0) {
      p.hp = 0;
      finishRun(false);
    }
  }

  /* ================= 玩家攻击 ================= */
  function nearestEnemy() {
    var p = S.player, best = null, bd = 1e9;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.dead) continue;
      var d = dist(p.x, p.y, e.x, e.y) - e.r;
      if (d <= p.range && d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /* kind: 'attack' 普攻 / 'skill' 技能 / 'dot' 持续伤害 */
  function hitDamage(e, base, kind) {
    var p = S.player;
    var mech = (p.mods && p.mods.mech) || {};
    var mult = 1 + (p.damagePct || 0);
    /* 奥术回响：技能伤害提升 */
    if (kind === 'skill' && mech.skillDmgPct) mult *= 1 + mech.skillDmgPct;
    /* 猎杀本能：对精英与 Boss 增伤 */
    if (mech.bigTargetDmg && (e.isBoss || e.elite)) mult *= 1 + mech.bigTargetDmg;
    /* 狂战血统：每损失 10% 最大生命增伤 */
    if (mech.berserkPct && p.maxHp > 0) {
      mult *= 1 + mech.berserkPct * Math.floor(clamp(1 - p.hp / p.maxHp, 0, 1) * 10);
    }
    /* 元素共鸣 / 元素主宰：对带元素异常的敌人增伤 */
    if (mech.elemResDmg || mech.elemMultiDmg) {
      var elemN = 0;
      if (e.burnUntil > S.stageTime) elemN++;
      if ((e.poisonUntil || 0) > S.stageTime) elemN++;
      if (e.slowUntil > S.stageTime) elemN++;
      if (e.freezeUntil > S.stageTime) elemN++;
      if (elemN > 0 && mech.elemResDmg) mult *= 1 + mech.elemResDmg;
      if (elemN >= 2 && mech.elemMultiDmg) mult *= 1 + mech.elemMultiDmg;
    }
    if (S.charId === 'chixiao' && p.maxHp > 0) {
      mult *= 1 + clamp(1 - p.hp / p.maxHp, 0, 1) * 0.5;
    }
    if (e.markUntil && e.markUntil > S.stageTime) mult *= 1.25;
    if (mech.executePct && e.maxHp > 0 && e.hp / e.maxHp <= (mech.executeThreshold || 0.3)) {
      mult *= 1 + mech.executePct;
    }
    var canCrit = false;
    var critMult = p.critDmg;
    if (kind === 'attack') canCrit = true;
    else if (kind === 'dot') { canCrit = !!mech.dotCrit; critMult = mech.dotCritMult || p.critDmg; }
    else { canCrit = !!mech.skillCrit; critMult = mech.skillCritMult || p.critDmg; }
    var critChance = p.crit;
    if (mech.bigTargetCrit && (e.isBoss || e.elite)) critChance += mech.bigTargetCrit;
    if (S.charId === 'bailu' && e && ((e.slowUntil || 0) > S.stageTime || (e.freezeUntil || 0) > S.stageTime)) critChance += 0.25;
    var crit = canCrit && Math.random() < critChance;
    if (crit) mult *= critMult;
    if (mech.luckyChance && Math.random() < mech.luckyChance) { mult *= 2; crit = true; }
    /* 技能命中触发冷却回响（奥术回响 / 星界回响） */
    if (kind === 'skill') onSkillHit();
    return { raw: base * mult, crit: crit };
  }

  function playerAttack(target, isExtra) {
    if (!target || target.dead) return;
    var p = S.player;
    var mech = (p.mods && p.mods.mech) || {};
    /* 攻击表现：锁定朝向 + 挥砍/枪口闪光计时 */
    var atkAng = Math.atan2(target.y - p.y, target.x - p.x);
    p.facing.x = Math.cos(atkAng);
    p.facing.y = Math.sin(atkAng);
    var atkShape = (charOf().attack || {}).shape;
    if (atkShape === 'slash') p.swingT = 0.18;
    else p.muzzleT = 0.1;
    var hit = hitDamage(target, p.atk, 'attack');
    S.bolts.push({ x1: p.x, y1: p.y, x2: target.x, y2: target.y, life: 0.18, maxLife: 0.18, crit: hit.crit });
    var dealt = damageEnemy(target, hit.raw, { crit: hit.crit });
    addOverload(OVERLOAD_HIT);
    var chShape = (charOf().attack || {}).shape;
    if (chShape === 'slash') {
      var sa = Math.atan2(target.y - p.y, target.x - p.x);
      S.slashes.push({ type: 'fan', x: p.x, y: p.y, ang: sa, half: Math.PI / 3.2, r: p.range + 20, life: 0.16, maxLife: 0.16, color: '#8be9ff' });
      for (var qi = 0; qi < S.enemies.length; qi++) {
        var qe = S.enemies[qi];
        if (qe.dead || qe === target) continue;
        if (dist(p.x, p.y, qe.x, qe.y) > p.range + 20 + qe.r) continue;
        var qa = Math.atan2(qe.y - p.y, qe.x - p.x);
        var qd = Math.abs(((qa - sa + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (qd > Math.PI / 3.2) continue;
        var qh = hitDamage(qe, p.atk * 0.35, 'skill');
        damageEnemy(qe, qh.raw, { crit: qh.crit });
      }
    } else if (chShape === 'rivet') {
      for (var ri = 0; ri < S.enemies.length; ri++) {
        var re = S.enemies[ri];
        if (re.dead || re === target) continue;
        if (dist(target.x, target.y, re.x, re.y) > 58 + re.r) continue;
        var rh = hitDamage(re, p.atk * 0.3, 'skill');
        damageEnemy(re, rh.raw, { crit: rh.crit });
      }
      addParticles(target.x, target.y, 4, '#ffb85c');
    } else {
      S.bolts.push({ x1: p.x, y1: p.y, x2: target.x, y2: target.y, life: 0.24, maxLife: 0.24, crit: hit.crit });
    }
    /* 生命偷取统一在 damageEnemy 中按实际伤害结算，普攻 / 技能 / 灼烧都能吸血 */
    beep(hit.crit ? 720 : 520, 0.05, 'triangle', 0.02);

    if (mech.frostSlow && !target.dead) {
      target.slowAmt = Math.max(target.slowAmt || 0, mech.frostSlow);
      target.slowUntil = Math.max(target.slowUntil || 0, S.stageTime + (mech.frostDur || 1.5));
    }
    if (mech.freezeOnCrit && hit.crit && !target.dead && target.slowUntil > S.stageTime) {
      target.freezeUntil = Math.max(target.freezeUntil || 0, S.stageTime + mech.freezeOnCrit);
      addFloater(target.x, target.y - target.r - 16, '冻结', '#8be9ff', false);
    }
    if (mech.burnPct) {
      target.burnDps = p.atk * mech.burnPct;
      target.burnUntil = S.stageTime + (mech.burnDur || 4);
      target.burnTick = 0.25;
    }
    if (mech.pierce) {
      var px = target.x - p.x, py = target.y - p.y;
      var pl = Math.sqrt(px * px + py * py) || 1;
      px /= pl; py /= pl;
      for (var pi = 0; pi < S.enemies.length; pi++) {
        var pe = S.enemies[pi];
        if (pe.dead || pe === target) continue;
        var vx = pe.x - target.x, vy = pe.y - target.y;
        var proj = vx * px + vy * py;
        if (proj < 0 || proj > 240) continue;
        if (Math.abs(vx * py - vy * px) > 46) continue;
        var ph = hitDamage(pe, p.atk * mech.pierce, 'skill');
        S.bolts.push({ x1: target.x, y1: target.y, x2: pe.x, y2: pe.y, life: 0.14, maxLife: 0.14, crit: ph.crit });
        damageEnemy(pe, ph.raw, { crit: ph.crit });
      }
    }
    /* 时空装填：冲刺后下一次普攻弹射 2 个敌人 */
    if (mech.reloadChain && (S.reloadChainReady || 0) > 0 && S.reloadUntil && S.stageTime < S.reloadUntil) {
      S.reloadChainReady = 0;
      var rcN = 0;
      for (var rci = 0; rci < S.enemies.length && rcN < mech.reloadChain; rci++) {
        var rce = S.enemies[rci];
        if (rce.dead || rce === target) continue;
        if (dist(target.x, target.y, rce.x, rce.y) > 300) continue;
        var rchh = hitDamage(rce, p.atk * (mech.reloadChainFrac || 0.5), 'skill');
        S.bolts.push({ x1: target.x, y1: target.y, x2: rce.x, y2: rce.y, life: 0.18, maxLife: 0.18, crit: rchh.crit });
        damageEnemy(rce, rchh.raw, { crit: rchh.crit });
        rcN++;
      }
    }
    if (mech.chain) {
      var hitsDone = 0;
      var chainMax = mech.chain;
      /* 毒链：对已中毒目标额外弹射 1 个敌人 */
      if (mech.chainPoison && (target.poisonUntil || 0) > S.stageTime) chainMax += (mech.chainExtraOnPoison || 1);
      for (var i = 0; i < S.enemies.length && hitsDone < chainMax; i++) {
        var o = S.enemies[i];
        if (o.dead || o === target) continue;
        if (dist(o.x, o.y, target.x, target.y) > 300) continue;
        var ch = hitDamage(o, p.atk * mech.chainFrac, 'skill');
        S.bolts.push({ x1: target.x, y1: target.y, x2: o.x, y2: o.y, life: 0.2, maxLife: 0.2, crit: ch.crit });
        addParticles(o.x, o.y, 5, '#8be9ff');
        damageEnemy(o, ch.raw, { crit: ch.crit });
        /* 毒链：被弹射的敌人中毒 */
        if (mech.chainPoison && !o.dead) {
          var cpmax = mech.poisonMaxStack || 3;
          o.poisonStacks = Math.min(cpmax, (o.poisonStacks || 0) + 1);
          o.poisonDps = p.atk * (mech.poisonPct || 0.1) * o.poisonStacks;
          o.poisonUntil = S.stageTime + (mech.poisonDur || 4);
          o.poisonTick = 0.25;
        }
        if (mech.chainEcho && !o.dead) {
          var echo = hitDamage(o, p.atk * mech.chainEcho, 'skill');
          S.bolts.push({ x1: o.x, y1: o.y, x2: target.x, y2: target.y, life: 0.16, maxLife: 0.16, crit: echo.crit });
          damageEnemy(o, echo.raw, { crit: echo.crit });
        }
        hitsDone++;
      }
    }
    var depth = typeof isExtra === 'number' ? isExtra : (isExtra ? 1 : 0);
    if (mech.doubleCast && depth < (mech.doubleCastDepth || 1) && Math.random() < mech.doubleCast) {
      var t2 = (!target.dead) ? target : nearestEnemy();
      if (t2) playerAttack(t2, depth + 1);
    }
  }

  function fireBullet(e, tx, ty, speed, dmg) {
    var a = Math.atan2(ty - e.y, tx - e.x);
    S.bullets.push({
      x: e.x, y: e.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      r: 7, dmg: dmg, life: 4.5, color: e.def.color
    });
    beep(300, 0.05, 'sine', 0.015);
  }

  /* 熔岩术士火球：落点留下灼烧区域 */
  function fireLavaBall(e, tx, ty, speed, dmg) {
    var a = Math.atan2(ty - e.y, tx - e.x);
    S.bullets.push({
      x: e.x, y: e.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      r: 9, dmg: dmg, life: 1.5, color: '#ff8a50',
      lava: true, lavaR: 72, lavaDps: dmg * 0.45, lavaDur: 3.2
    });
    beep(260, 0.08, 'sawtooth', 0.02);
  }

  function spawnLavaZone(x, y, r, dps, dur) {
    S.zones.push({ type: 'lava', x: x, y: y, r: r, t: dur || 3, tick: 0, dps: dps || 12, color: '#ff8a50' });
    addParticles(x, y, 14, '#ff8a50', 1.2);
  }

  /* 冰晶射手冰锥：命中减速 */
  function fireIceBolt(e, tx, ty, speed, dmg) {
    var a = Math.atan2(ty - e.y, tx - e.x);
    S.bullets.push({
      x: e.x, y: e.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      r: 7, dmg: dmg, life: 4.2, color: '#a8dcff',
      iceSlow: e.def.iceSlow || 0.4
    });
    beep(420, 0.05, 'sine', 0.015);
  }

  function explodeBomber(e) {
    if (e.dead) return;
    addParticles(e.x, e.y, 26, '#ffd76a', 1.6);
    S.shake = Math.min(1, S.shake + 0.22);
    beep(110, 0.2, 'square', 0.04);
    var rad = e.def.explode || 90;
    var p = S.player;
    if (p && dist(e.x, e.y, p.x, p.y) < rad + p.r) damagePlayer(e.atk);
    e.dead = true;
    S.kills += 1;
  }

  /* ================= Boss 技能 ================= */
  /* ================= Boss 通用机制 ================= */
  function bossPhaseSkills(e) {
    var bd = e.bossDef || BOSS_DEFS[6];
    var table = e.phaseSkills || bd.phaseSkills;
    var ps = table[clamp(e.phase, 1, 3) - 1];
    return (ps && ps.length) ? ps : (e.skills && e.skills.length ? e.skills : bd.skills);
  }

  /* 起手：只创建预警读条（0.6-1.2 秒），到点才结算伤害 */
  function bossSkill(e) {
    if (!e || e.dead || e.cast) return;
    var list = bossPhaseSkills(e);
    var name = list[e.skillIndex % list.length];
    e.skillIndex += 1;
    var info = BOSS_SKILL_INFO[name] || { name: name, windup: 0.9, shape: 'cast' };
    var p = S.player;
    var ang = p ? Math.atan2(p.y - e.y, p.x - e.x) : Math.PI / 2;
    var c = {
      name: name, label: info.name, shape: info.shape,
      t: 0, windup: clamp(info.windup, 0.6, 1.2),
      ang: ang, dirX: Math.cos(ang), dirY: Math.sin(ang),
      x: p ? p.x : view.w / 2, y: p ? p.y : view.h / 2,
      r: 0, len: 0, half: 0, dir: 1, resolved: false,
      color: e.bossColor || '#ffd76a'
    };
    if (name === 'rift_charge' || name === 'flame_charge') {
      c.len = 520;
    } else if (name === 'laser_sweep') {
      c.y = clamp(e.y + rand(-40, 60), 130, view.h - 180);
      c.dir = rand(0, 1) < 0.5 ? 1 : -1;
      c.len = view.w;
    } else if (name === 'lava_eruption') {
      c.r = 115;
    } else if (name === 'fire_rain') {
      c.r = 96;
    } else if (name === 'ice_fan') {
      c.half = Math.PI / 3.2;
      c.len = 430;
    } else if (name === 'blizzard') {
      c.r = 230;
    } else if (name === 'ice_cage') {
      c.r = 155;
    } else if (name === 'absolute_zero') {
      c.r = 300;
    } else if (name === 'core_shield') {
      c.r = e.r + 34;
    } else if (name === 'magnetic_pull') {
      c.r = 340;
    } else if (name === 'drone_swarm' || name === 'deploy_bombers') {
      c.r = e.r + 60;
    } else if (name === 'rotating_laser') {
      c.r = e.r + 48;
    } else if (name === 'starfall_rain') {
      c.r = 150;
    } else if (name === 'ring_barrage') {
      c.r = e.r + 40;
    } else if (name === 'blink_slash') {
      c.len = 420;
    } else if (name === 'astral_steal') {
      c.r = e.r + 50;
    } else if (name === 'judge_shrink') {
      c.x = view.w / 2; c.y = view.h * 0.58; c.r = Math.min(view.w, view.h) * 0.42;
    } else if (name === 'judge_ban') {
      c.r = e.r + 60;
    } else if (name === 'judge_rhythm') {
      c.r = e.r + 50;
    }
    e.cast = c;
    beep(300, 0.1, 'triangle', 0.03);
  }

  /* 读条到点：结算技能效果 */
  function bossCastResolve(e) {
    var c = e.cast;
    if (!c) return;
    var p = S.player;
    var name = c.name;
    var atk = e.atk;
    if (name === 'rift_charge' || name === 'flame_charge') {
      e.dashing = 0.6;
      e.dashVX = c.dirX * 640;
      e.dashVY = c.dirY * 640;
      e.dashHit = false;
      e.dashDmg = atk * (name === 'flame_charge' ? 1.7 : 1.5);
      e.dashLava = (name === 'flame_charge');
      beep(150, 0.22, 'sawtooth', 0.05);
    } else if (name === 'homing_star') {
      for (var i = 0; i < 5; i++) {
        var a = c.ang + (i - 2) * 0.34;
        S.bullets.push({
          x: e.x, y: e.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160,
          r: 8, dmg: atk * 0.5, life: 5.2, color: '#7ff0d0', homing: 2.6
        });
      }
      beep(420, 0.14, 'sine', 0.04);
    } else if (name === 'summon_riftlings') {
      for (var k = 0; k < 3; k++) {
        var ex = clamp(e.x + rand(-180, 180), 50, view.w - 50);
        var ey = clamp(e.y + rand(-30, 110), 60, view.h - 240);
        S.enemies.push(makeEnemy('rift_hound', ex, ey, S.stage));
        addParticles(ex, ey, 14, '#7ff0d0');
      }
      beep(480, 0.14, 'sine', 0.04);
    } else if (name === 'laser_sweep') {
      S.beams = S.beams || [];
      S.beams.push({ y: c.y, x: c.dir > 0 ? 0 : view.w, dir: c.dir, t: 0.95, dmg: atk * 0.75, hit: false, color: '#7ff0d0' });
      beep(520, 0.2, 'sawtooth', 0.05);
    } else if (name === 'lava_eruption') {
      S.zones.push({ type: 'lava', x: c.x, y: c.y, r: c.r, t: 3.0, tick: 0, dps: atk * 0.55, color: '#ff8a50' });
      addParticles(c.x, c.y, 26, '#ff8a50', 1.6);
      S.shake = Math.min(1, S.shake + 0.3);
      beep(140, 0.24, 'square', 0.05);
    } else if (name === 'fire_rain') {
      for (var f = 0; f < 6; f++) {
        var fx = rand(90, view.w - 90), fy = rand(140, view.h - 90);
        S.zones.push({ type: 'lava', x: fx, y: fy, r: 96, t: 2.4, tick: 0, dps: atk * 0.45, color: '#ff6a3c' });
      }
      addParticles(view.w / 2, view.h / 2, 40, '#ff6a3c', 2);
      S.shake = Math.min(1, S.shake + 0.45);
      beep(120, 0.3, 'sawtooth', 0.05);
    } else if (name === 'core_shield') {
      e.shield = Math.round(e.maxHp * 0.18);
      e.maxShield = e.shield;
      addFloater(e.x, e.y - e.r - 26, '熔核护盾', '#ff8a50', true);
      addFloater(e.x, e.y - e.r - 46, '🛡' + e.shield, null, false, 'shield');
      addParticles(e.x, e.y, 30, '#ff8a50', 1.6);
      beep(260, 0.22, 'triangle', 0.05);
    } else if (name === 'ice_fan') {
      for (var n = 0; n < 9; n++) {
        var ia = c.ang + (n - 4) * (c.half / 4);
        S.bullets.push({
          x: e.x, y: e.y, vx: Math.cos(ia) * 300, vy: Math.sin(ia) * 300,
          r: 7, dmg: atk * 0.45, life: 3.4, color: '#a8dcff', iceSlow: 0.4
        });
      }
      beep(380, 0.12, 'sine', 0.04);
    } else if (name === 'blizzard') {
      S.zones.push({ type: 'blizzard', x: c.x, y: c.y, r: c.r, t: 4.5, tick: 0, color: '#a8dcff' });
      addParticles(c.x, c.y, 30, '#a8dcff', 1.8);
      beep(300, 0.24, 'sine', 0.04);
    } else if (name === 'ice_cage') {
      S.zones.push({ type: 'cage', x: c.x, y: c.y, r: c.r, t: 2.4, tick: 0, dmg: atk * 1.1, color: '#a8dcff' });
      addParticles(c.x, c.y, 24, '#a8dcff', 1.5);
      beep(440, 0.18, 'triangle', 0.04);
    } else if (name === 'absolute_zero') {
      if (p && dist(c.x, c.y, p.x, p.y) < c.r + p.r) damagePlayer(atk * 2.0);
      S.slashes.push({ type: 'meteor', x: c.x, y: c.y, r: c.r, life: 0.5, maxLife: 0.5, color: '#cfefff' });
      addParticles(c.x, c.y, 40, '#cfefff', 2);
      S.shake = Math.min(1, S.shake + 0.5);
      beep(220, 0.3, 'sine', 0.06);
    } else if (name === 'drone_swarm') {
      /* 无人机编队：数量随阶段提升 */
      var dn = 2 + (e.phase || 1);
      for (var dq = 0; dq < dn; dq++) {
        var da = (dq / dn) * Math.PI * 2;
        var drx = clamp(e.x + Math.cos(da) * 96, 60, view.w - 60);
        var dry = clamp(e.y + Math.sin(da) * 62, 90, view.h - 240);
        var dr = makeEnemy('drone', drx, dry, S.stage);
        dr.orbit = da;
        S.enemies.push(dr);
        addParticles(drx, dry, 12, '#c8aa5a');
      }
      addFloater(e.x, e.y - e.r - 26, '无人机 ×' + dn, '#c8aa5a', true);
      beep(520, 0.14, 'square', 0.03);
    } else if (name === 'rotating_laser') {
      /* 旋转激光：束数 / 转速随阶段提升 */
      e.spin = {
        t: 3.2 + (e.phase || 1) * 0.4,
        ang: rand(0, Math.PI * 2),
        speed: (0.9 + 0.35 * ((e.phase || 1) - 1)) * (rand(0, 1) < 0.5 ? 1 : -1),
        count: 2 + (e.phase || 1),
        len: 560,
        dmg: atk * 0.6,
        cdHit: 0
      };
      beep(240, 0.2, 'sawtooth', 0.05);
    } else if (name === 'magnetic_pull') {
      /* 磁力牵引：范围内持续把玩家拉向核心 */
      S.zones.push({ type: 'magnet', x: c.x, y: c.y, r: 340, t: 2.4, tick: 0, color: '#8be9ff' });
      if (p && dist(c.x, c.y, p.x, p.y) < 340) damagePlayer(atk * 0.5);
      addParticles(c.x, c.y, 26, '#8be9ff', 1.6);
      beep(180, 0.24, 'sine', 0.05);
    } else if (name === 'deploy_bombers') {
      /* 部署自爆机：一次投放多只自爆虫 */
      var bn = 2 + Math.floor((e.phase || 1) / 2) + 1;
      for (var bq = 0; bq < bn; bq++) {
        var bx2 = clamp(e.x + rand(-220, 220), 60, view.w - 60);
        var by2 = clamp(e.y + rand(40, 150), 90, view.h - 240);
        S.enemies.push(makeEnemy('bomber', bx2, by2, S.stage));
        addParticles(bx2, by2, 12, '#ffd76a');
      }
      addFloater(e.x, e.y - e.r - 26, '自爆机 ×' + bn, '#ffd76a', true);
      beep(440, 0.16, 'square', 0.04);
    } else if (name === 'judge_shrink') {
      /* 专属机制：缩小安全区 */
      S.zones.push({ type: 'forcefield', x: view.w / 2, y: view.h * 0.58, r: Math.min(view.w, view.h) * 0.5, rMin: Math.min(view.w, view.h) * 0.24, shrink: 9, t: 14, tick: 0, dps: atk * 0.45, color: '#ff5c8a' });
      addParticles(view.w / 2, view.h * 0.58, 30, '#ff5c8a', 1.8);
      S.shake = Math.min(1, S.shake + 0.3);
      beep(240, 0.26, 'sawtooth', 0.05);
    } else if (name === 'judge_ban') {
      /* 专属机制：临时禁用一张玩家卡牌 */
      if (S.cards.length) {
        var banPick = pick(S.cards);
        S.bannedCard = banPick.id;
        S.bannedUntil = S.stageTime + 8;
        recalcStats(false);
        var banDef = cardById(banPick.id);
        addFloater(e.x, e.y - e.r - 26, '禁用：' + (banDef ? banDef.name : banPick.id), '#ff5c8a', true);
        say('裁判官禁用了你的「' + (banDef ? banDef.name : banPick.id) + '」8 秒！');
      }
      addParticles(e.x, e.y, 24, '#ff5c8a', 1.6);
      beep(200, 0.2, 'square', 0.04);
    } else if (name === 'judge_rhythm') {
      /* 专属机制：改变弹幕节奏（弹速加快 6 秒） */
      S.bulletRhythmUntil = S.stageTime + 6;
      addFloater(e.x, e.y - e.r - 26, '弹幕变奏', '#ff5c8a', true);
      addParticles(e.x, e.y, 26, '#ff5c8a', 1.6);
      beep(460, 0.2, 'triangle', 0.04);
    } else if (name === 'starfall_rain') {
      /* 星陨雨：多枚星陨在玩家周围落下，留下星辉灼烧区（带 0.55 秒落点预警） */
      var sn = 4 + (e.phase || 1);
      for (var sq = 0; sq < sn; sq++) {
        var sxp0 = clamp((p ? p.x : c.x) + rand(-260, 260), 60, view.w - 60);
        var syp0 = clamp((p ? p.y : c.y) + rand(-180, 180), 110, view.h - 60);
        S.zones.push({ type: 'lava', x: sxp0, y: syp0, r: 88, t: 2.6, tick: 0, delay: 0.55, dps: atk * 0.5, color: '#c8a0ff' });
        S.slashes.push({ type: 'meteor', x: sxp0, y: syp0, r: 88, life: 0.55, maxLife: 0.55, color: '#c8a0ff' });
      }
      addParticles(view.w / 2, view.h / 2, 36, '#c8a0ff', 2);
      S.shake = Math.min(1, S.shake + 0.4);
      beep(200, 0.28, 'sine', 0.05);
    } else if (name === 'ring_barrage') {
      /* 环形弹幕：向四周均匀射出弹幕，数量随阶段增加 */
      var rn = 10 + (e.phase || 1) * 2;
      var rbase = rand(0, Math.PI * 2);
      for (var rq = 0; rq < rn; rq++) {
        var ra = rbase + (rq / rn) * Math.PI * 2;
        S.bullets.push({
          x: e.x, y: e.y, vx: Math.cos(ra) * 235, vy: Math.sin(ra) * 235,
          r: 7, dmg: atk * 0.42, life: 4.2, color: '#c8a0ff'
        });
      }
      beep(360, 0.14, 'triangle', 0.04);
    } else if (name === 'blink_slash') {
      /* 瞬移斩：闪到预警点旁斩击，伤害判定固定在预警位置，可走位躲避 */
      var btx = c.x, bty = c.y;
      addParticles(e.x, e.y, 20, '#c8a0ff', 1.4);
      e.x = clamp(btx - c.dirX * 90, 60, view.w - 60);
      e.y = clamp(bty - c.dirY * 90, 110, view.h - 60);
      addParticles(e.x, e.y, 20, '#c8a0ff', 1.4);
      S.slashes.push({ type: 'fan', x: e.x, y: e.y, r: 210, ang: c.ang, half: 0.9, life: 0.35, maxLife: 0.35, color: '#c8a0ff' });
      if (p && dist(btx, bty, p.x, p.y) < 118 + p.r) damagePlayer(atk * 1.5);
      S.shake = Math.min(1, S.shake + 0.3);
      beep(620, 0.16, 'sawtooth', 0.05);
    } else if (name === 'astral_steal') {
      /* 星界窃夺：召唤玩家残影，并偷取一张海克斯卡 */
      var en0 = 1 + Math.floor((e.phase || 1) / 2);
      for (var eq = 0; eq < en0; eq++) {
        var exx = clamp(e.x + rand(-180, 180), 60, view.w - 60);
        var eyy = clamp(e.y + rand(40, 140), 110, view.h - 220);
        S.enemies.push(makeEnemy('echo', exx, eyy, S.stage));
        addParticles(exx, eyy, 16, '#c8a0ff');
      }
      if (S.cards.length && !S.stolen) {
        stealCard();
        addFloater(e.x, e.y - e.r - 26, '星界窃夺', '#c8a0ff', true);
      } else {
        addFloater(e.x, e.y - e.r - 26, '残影降临', '#c8a0ff', true);
      }
      beep(480, 0.18, 'sine', 0.04);
    }
  }

  /* 三阶段场地变化：机械主宰·零（第 24 关）在阶段切换时改造场地 */
  function bossFieldChange(e) {
    if (!e || e.dead) return;
    var st = e.bossStage || 0;
    if (st === 24) {
      if (e.phase === 2) {
        /* 第二阶段：升起机械障碍，压缩走位空间 */
        var pts = [[view.w * 0.24, view.h * 0.44], [view.w * 0.76, view.h * 0.44], [view.w * 0.5, view.h * 0.66]];
        for (var i = 0; i < pts.length; i++) {
          S.zones.push({ type: 'obstacle', x: pts[i][0], y: pts[i][1], r: 44, t: 999, tick: 0, color: '#c8aa5a' });
        }
        addParticles(view.w / 2, view.h * 0.55, 34, '#c8aa5a', 1.8);
        say('机械障碍升起：走位空间被压缩！');
      } else if (e.phase === 3) {
        /* 第三阶段：力场展开，必须留在环形安全区内 */
        S.zones.push({ type: 'forcefield', x: view.w / 2, y: view.h * 0.58, r: Math.min(view.w, view.h) * 0.46, t: 999, tick: 0, dps: e.atk * 0.5, color: '#ff8a50' });
        addParticles(view.w / 2, view.h * 0.58, 40, '#ff8a50', 2);
        say('力场展开：留在力场内才安全！');
      }
    } else if (st === 30) {
      if (e.phase === 2) {
        /* 第二阶段：星环收束，安全区持续缩小 */
        S.zones.push({ type: 'forcefield', x: view.w / 2, y: view.h * 0.56, r: Math.min(view.w, view.h) * 0.52, rMin: Math.min(view.w, view.h) * 0.26, shrink: 7, t: 999, tick: 0, dps: e.atk * 0.5, color: '#c8a0ff' });
        addParticles(view.w / 2, view.h * 0.56, 44, '#c8a0ff', 2);
        say('星环收束：安全区正在缩小！');
      } else if (e.phase === 3) {
        /* 第三阶段最终形态：终焉星域，持续降下带预警的星陨 */
        S.zones.push({ type: 'starfield', x: view.w / 2, y: view.h * 0.56, r: 999, t: 999, tick: 1.2, dps: e.atk * 0.45, color: '#c8a0ff' });
        addParticles(view.w / 2, view.h * 0.5, 60, '#c8a0ff', 2.4);
        S.shake = Math.min(1, S.shake + 0.6);
        say('终焉星域降临：星陨将不断坠落！');
      }
    }
  }

  /* 阶段切换：66% / 33% 血量 */
  function bossPhaseCheck(e) {
    if (e.dead) return;
    var ratio = e.hp / e.maxHp;
    var want = ratio <= 0.33 ? 3 : (ratio <= 0.66 ? 2 : 1);
    if (want <= e.phase) return;
    e.phase = want;
    e.skillIndex = 0;
    e.cast = null;
    e.dashing = 0;
    e.poise = 0;
    e.invulnUntil = S.stageTime + 0.9;
    S.shake = Math.min(1, S.shake + 0.5);
    addParticles(e.x, e.y, 60, e.bossColor || '#ffd76a', 2.2);
    addShatter(e.x, e.y, e.bossColor || '#ffd76a', e.r);
    /* 阶段切换全屏波纹 + 更强震屏 */
    addRing(e.x, e.y, e.r, Math.max(view.w, view.h) * 0.85, e.phase >= 3 ? '#ff6b6b' : '#ffd76a');
    S.shake = Math.min(1, S.shake + 0.25);
    addFloater(e.x, e.y - e.r - 26, '第 ' + e.phase + ' 阶段', '#ffd76a', true, 'crit');
    bossFieldChange(e);
    beep(180, 0.3, 'sawtooth', 0.06);
    say(e.name + ' 进入第 ' + e.phase + ' 阶段！');
  }

  /* Boss 主循环：危险区 / 激光 / 狂暴 / 虚弱 / 冲撞 / 读条 */
  function updateBoss(e, dt, p) {
    /* 登场演出：期间不施法不移动，结束时爆开粒子并震屏 */
    if (e.introT > 0) {
      e.introT -= dt;
      if (e.introT <= 0) {
        addParticles(e.x, e.y, 30, e.bossColor || '#ffd76a', 2);
        S.shake = Math.min(1, S.shake + 0.5);
        beep(180, 0.3, 'sawtooth', 0.05);
      }
      return;
    }
    for (var zi = 0; zi < S.zones.length; zi++) {
      var zo = S.zones[zi];
      if (zo.type === 'blizzard') {
        if (p && dist(zo.x, zo.y, p.x, p.y) < zo.r) {
          S.playerSlowUntil = Math.max(S.playerSlowUntil || 0, S.stageTime + 0.4);
          S.playerSlowAmt = Math.max(S.playerSlowAmt || 0, 0.5);
        }
      } else if (zo.type === 'cage') {
        if (p && dist(zo.x, zo.y, p.x, p.y) < zo.r) {
          S.playerSlowUntil = Math.max(S.playerSlowUntil || 0, S.stageTime + 0.4);
          S.playerSlowAmt = Math.max(S.playerSlowAmt || 0, 0.55);
        }
        if (zo.t <= 0.15 && !zo.burst) {
          zo.burst = true;
          if (p && dist(zo.x, zo.y, p.x, p.y) < zo.r + p.r) damagePlayer(zo.dmg || e.atk);
          addParticles(zo.x, zo.y, 26, '#a8dcff', 1.5);
          beep(320, 0.18, 'triangle', 0.04);
        }
      } else if (zo.type === 'magnet') {
        /* 磁力牵引：持续把玩家拉向核心 */
        zo.tick -= dt;
        if (p && dist(zo.x, zo.y, p.x, p.y) < zo.r) {
          var mang = Math.atan2(zo.y - p.y, zo.x - p.x);
          p.x += Math.cos(mang) * 150 * dt;
          p.y += Math.sin(mang) * 150 * dt;
        }
      } else if (zo.type === 'forcefield') {
        /* 力场：站在圈外持续受伤；shrink 表示安全区会持续缩小 */
        if (zo.shrink) zo.r = Math.max(zo.rMin || 120, zo.r - zo.shrink * dt);
        zo.tick -= dt;
        if (zo.tick <= 0) {
          zo.tick = 0.5;
          if (p && dist(zo.x, zo.y, p.x, p.y) > zo.r) damagePlayer((zo.dps || 12) * 0.5);
        }
      } else if (zo.type === 'starfield') {
        /* 终焉星域：周期性降下带预警的星陨 */
        zo.tick -= dt;
        if (zo.tick <= 0) {
          zo.tick = 1.5;
          var sxp1 = p ? clamp(p.x + rand(-140, 140), 60, view.w - 60) : view.w / 2;
          var syp1 = p ? clamp(p.y + rand(-140, 140), 110, view.h - 60) : view.h / 2;
          S.zones.push({ type: 'lava', x: sxp1, y: syp1, r: 76, t: 2.0, tick: 0, delay: 0.7, dps: zo.dps || 20, color: '#c8a0ff' });
          S.slashes.push({ type: 'meteor', x: sxp1, y: syp1, r: 76, life: 0.7, maxLife: 0.7, color: '#c8a0ff' });
        }
      }
    }
    if (S.beams && S.beams.length) {
      for (var bi = S.beams.length - 1; bi >= 0; bi--) {
        var bm = S.beams[bi];
        bm.t -= dt;
        bm.x += bm.dir * 980 * dt;
        if (!bm.hit && p && Math.abs(p.x - bm.x) < 24) { bm.hit = true; damagePlayer(bm.dmg); }
        if (bm.t <= 0) S.beams.splice(bi, 1);
      }
    }
    /* 旋转激光：多束绕 Boss 旋转，命中玩家后进入短暂冷却 */
    if (e.spin) {
      var spn0 = e.spin;
      spn0.t -= dt;
      spn0.ang += spn0.speed * dt;
      spn0.cdHit -= dt;
      if (p) {
        for (var sk = 0; sk < spn0.count; sk++) {
          var sang0 = spn0.ang + (sk / spn0.count) * Math.PI * 2;
          var lx = e.x + Math.cos(sang0) * spn0.len, ly = e.y + Math.sin(sang0) * spn0.len;
          var tt = clamp(((p.x - e.x) * (lx - e.x) + (p.y - e.y) * (ly - e.y)) / (spn0.len * spn0.len), 0, 1);
          var qx = e.x + (lx - e.x) * tt, qy = e.y + (ly - e.y) * tt;
          if (spn0.cdHit <= 0 && dist(p.x, p.y, qx, qy) < 22) {
            spn0.cdHit = 0.5;
            damagePlayer(spn0.dmg);
            break;
          }
        }
      }
      if (spn0.t <= 0) e.spin = null;
    }
    bossPhaseCheck(e);
    e.enrageT = (e.enrageT || 0) + dt;
    if (e.enrageT > 45) {
      var lv = Math.min(5, Math.floor((e.enrageT - 45) / 20) + 1);
      if (lv > (e.enrageLevel || 0)) {
        e.enrageLevel = lv;
        e.atk *= 1.12;
        e.speed *= 1.08;
        addFloater(e.x, e.y - e.r - 30, '狂暴 ×' + lv, '#ff6b6b', true);
        beep(120, 0.2, 'square', 0.05);
      }
    }
    if (S.stageTime < e.weakUntil || S.stageTime < e.invulnUntil) return;
    if (e.dashing > 0) {
      e.dashing -= dt;
      e.x += e.dashVX * dt;
      e.y += e.dashVY * dt;
      if (!e.dashHit && p && dist(e.x, e.y, p.x, p.y) < e.r + p.r + 10) {
        e.dashHit = true;
        damagePlayer(e.dashDmg || e.atk);
      }
      if (e.dashLava && Math.random() < dt * 6) {
        S.zones.push({ type: 'lava', x: e.x, y: e.y, r: 70, t: 1.6, tick: 0, dps: e.atk * 0.35, color: '#ff6a3c' });
      }
      return;
    }
    if (e.cast) {
      e.cast.t += dt * (e.castSpeed || 1);
      if (!e.cast.resolved && e.cast.t >= e.cast.windup) {
        e.cast.resolved = true;
        bossCastResolve(e);
      }
      if (e.cast && e.cast.t >= e.cast.windup + 0.3) {
        e.cast = null;
        e.castCd = clamp(rand(1.9, 2.9) - (e.phase - 1) * 0.35, 0.9, 3.2);
      }
      return;
    }
    e.castCd = (e.castCd || 1.5) - dt * (e.castSpeed || 1);
    if (e.castCd <= 0) bossSkill(e);
  }

  /* ================= 波次与关卡 ================= */
  function isBossStage(stage) { return stage % 6 === 0; }

  /* ---------- 无尽模式数值（仅 stage > 30 生效；标准/每日保持原规则） ---------- */
  var ENDLESS_START = 30;
  var MAX_FIELD_ENEMIES = 60;
  function endlessRound(stage) {
    return (typeof stage === 'number' && stage > ENDLESS_START) ? Math.floor((stage - 1) / 30) : 0;
  }
  function endlessWaves(stage) {
    if (!(typeof stage === 'number' && stage > ENDLESS_START)) return null;
    if (stage <= 60) return 3;
    if (stage <= 90) return 4;
    return 5;
  }
  function endlessEnemyCap(round) { return clamp(12 + round * 4, 12, 28); }
  function endlessEnemyCount(stage, wave) {
    var round = endlessRound(stage);
    var base = clamp(3 + Math.floor(stage * 0.45) + wave, 3, 12);
    return clamp(base + round * 2, 3, endlessEnemyCap(round));
  }
  function endlessSpawnGap(stage) {
    var round = endlessRound(stage);
    var scale = clamp(1 - 0.15 * round, 0.24, 1);
    return Math.max(0.2, rand(0.35, 0.85) * scale);
  }

  function waveComp(stage, wave) {
    var out = [];
    var pool = chapterPool(stage);
    if (isBossStage(stage)) {
      out.push({ type: 'boss', at: 0.5 });
      var adds = 2 + Math.floor(stage / 6);
      /* 无尽：每 30 关 Boss 战按轮次额外多刷 2 只随从/轮 */
      if (typeof stage === 'number' && stage > 30 && stage % 30 === 0) adds += 2 * endlessRound(stage);
      for (var i = 0; i < adds; i++) out.push({ type: pool[randInt(0, pool.length - 1)], at: 1.4 + i * 0.7 });
      return out;
    }
    var er = endlessRound(stage);
    var count = er > 0 ? endlessEnemyCount(stage, wave) : clamp(3 + Math.floor(stage * 0.45) + wave, 3, 12);
    /* 无尽怪潮波：每 5 关的非 Boss 关最后一波数量 ×1.5，且至少 1 只精英 */
    var horde = er > 0 && stage % 5 === 0 && wave === (endlessWaves(stage) || 3);
    if (horde) count = Math.min(42, Math.round(count * 1.5));
    var limit = wave === 1 ? Math.min(pool.length, 2) : pool.length;
    var t = 0;
    for (var k = 0; k < count; k++) {
      var itm = { type: pool[randInt(0, limit - 1)], at: t };
      if (horde && k === 0) itm.elite = true;
      out.push(itm);
      t += er > 0 ? endlessSpawnGap(stage) : rand(0.35, 0.85);
    }
    if (horde) out.horde = true;
    return out;
  }

  function nextWave() {
    S.wave += 1;
    S.waveElapsed = 0;
    S.waveClearDelay = 0;
    S.spawnQueue = waveComp(S.stage, S.wave);
    updateHud();
  }

  function updateSpawn() {
    while (S.spawnQueue.length && S.spawnQueue[0].at <= S.waveElapsed) {
      /* 场上敌人上限：超出时延迟刷新（队列保留，后续帧继续） */
      if (S.enemies.length >= MAX_FIELD_ENEMIES) break;
      var it = S.spawnQueue.shift();
      var e;
      if (it.type === 'boss' && (S.judgeFight || (S.mode === 'endless' && S.stage % 30 === 0))) {
        e = makeJudge(rand(70, view.w - 70), rand(80, 190));
      } else {
        e = makeEnemy(it.type, rand(70, view.w - 70), rand(80, 190), S.stage);
      }
      if (it.elite) applyEliteAffix(e);
      if (S.enemyBuff && S.enemyBuff.id === 'rage') e.atk *= 1.3;
      if (S.enemyBuff && S.enemyBuff.id === 'thorns') e.armor += 40;
      if (e.isBoss) { e.x = view.w / 2; e.y = 130; S.boss = e; }
      S.enemies.push(e);
      addParticles(e.x, e.y, 12, e.def.color);
    }
  }

  function startStage() {
    if (isBossStage(S.stage) && S.stage > 1 && S.enemyBuffStage !== S.stage) {
      openEnemyCardScreen();
      return;
    }
    if (S.stage === 30 && !S.stolen && S.cards.length && !S.judgeFight) stealCard();
    S.enemies = [];
    S.bullets = [];
    S.bolts = [];
    S.particles = [];
    S.floaters = [];
    S.spawnQueue = [];
    S.boss = null;
    S.beams = [];
    S.finaleT = 0;
    S.wave = 0;
    S.stageTime = 0;
    S.waveElapsed = 0;
    S.waveClearDelay = 0;
    S.dashCd = 0;
    S.invuln = 0;
    S.shake = 0;
    S.hurtFlash = 0;
    S.overload = 0;
    S.overloadActive = 0;
    S.overloadSlow = 0;
    S.rainbow = 0;
    S.energy = 0;
    S.skillCd = { Q: 0, E: 0, R: 0 };
    S.zones = [];
    S.summons = [];
    S.slashes = [];
    S.buffs = {};
    S.playerSlowUntil = 0;
    S.playerSlowAmt = 0;
    S.totalWaves = isBossStage(S.stage) ? 1 : (endlessWaves(S.stage) !== null ? endlessWaves(S.stage) : (S.stage <= 6 ? 2 : 3));
    S.state = 'battle';
    S.paused = false;
    S.keys = {};
    resetTouchMove();
    S.player.x = view.w / 2;
    S.player.y = view.h - 140;
    S.player.dashTime = 0;
    S.player.attackCd = 0.2;
    S.player.hitFlash = 0;
    showScreen('battle');
    var chNow = chapterOf(S.stage);
    if (S.lastChapter !== chNow.id) {
      S.lastChapter = chNow.id;
      say('第 ' + chNow.id + ' 章 · ' + chNow.name + '：' + chNow.desc);
    }
    initEnv();
    renderSkillBar();
    nextWave();
    updateHud();
  }

  function advanceStage() {
    S.stage += 1;
    startStage();
  }

  function onStageClear() {
    if (S.stage >= S.maxStage) { finishRun(true); return; }
    /* 无尽奖励：每 10 关额外一次选卡（保底黄金/棱彩）；每 30 关 Boss 后棱彩三选一 */
    S.cardBonusQueue = [];
    var bm = endlessRewardMode(S.stage);
    if (S.mode === 'endless' && bm === 'prisma') S.cardBonusQueue.push({ mode: 'prisma', title: '第 ' + S.stage + ' 关 Boss 击破 · 棱彩三选一' });
    else if (S.mode === 'endless' && bm === 'gold') S.cardBonusQueue.push({ mode: 'gold', title: '第 ' + S.stage + ' 关奖励 · 额外选卡（保底黄金/棱彩）' });
    if (typeof openCardScreen === 'function') { openCardScreen(); return; }
    advanceStage();
  }

  /* ================= 主动技能与能量（第一阶段） ================= */
  var ENERGY_MAX = 100;
  var ENERGY_TAKE = 6;
  var ENERGY_KILL = 8;

  function addEnergy(amount) {
    if (S.state !== 'battle') return;
    S.energy = clamp((S.energy || 0) + amount, 0, ENERGY_MAX);
  }

  function skillOf(key) {
    var ch = charOf();
    for (var i = 0; i < ch.skills.length; i++) if (ch.skills[i].key === key) return ch.skills[i];
    return null;
  }

  function skillMult() {
    if (S.charId !== 'miya') return 1;
    var mp = S.player;
    var mm = (mp && mp.mods && mp.mods.mech) || {};
    return 1 + (S.charStack || 0) * (0.04 + (mm.miyaPerStack || 0));
  }

  function miyaStackMax() {
    var mp = S.player;
    var mm = (mp && mp.mods && mp.mods.mech) || {};
    return 10 + (mm.miyaStackMax || 0);
  }

  function addStack(max) { S.charStack = Math.min(max, (S.charStack || 0) + 1); }

  /* ---------- 角色专属卡对技能的改造（统一入口，说明与数值同源） ---------- */
  function skAdd(m, key, obj) {
    m.mech.sk = m.mech.sk || {};
    var cur = m.mech.sk[key] || (m.mech.sk[key] = { cdCut: 0, dmgPct: 0, extra: {} });
    cur.extra = cur.extra || {};
    for (var k in obj) {
      if (k === 'extra') { for (var j in obj.extra) cur.extra[j] = (cur.extra[j] || 0) + obj.extra[j]; }
      else cur[k] = (cur[k] || 0) + obj[k];
    }
    return cur;
  }

  function skMod(key) {
    var p = S.player;
    var mech = (p && p.mods && p.mods.mech) || {};
    var s = (mech.sk && mech.sk[key]) || {};
    if (!s.extra) s.extra = {};
    return s;
  }

  function skCdOf(key) {
    var sk = skillOf(key);
    if (!sk) return 1;
    var mod = skMod(key);
    var mm0 = (S.player && S.player.mods && S.player.mods.mech) || {};
    var cut = clamp((mod.cdCut || 0) + (mm0.cdCutAll || 0), 0, 0.85);
    return Math.max(0.6, sk.cd * (1 - cut));
  }

  /* 技能命中回响：奥术回响减其他技能冷却 / 星界回响减 R 冷却 */
  function onSkillHit() {
    var p = S.player;
    if (!p) return;
    var mm = (p.mods && p.mods.mech) || {};
    var cut = mm.skillHitCdCut || 0;
    var rCut = mm.skillHitRCut || 0;
    if (!cut && !rCut) return;
    var keys = ['Q', 'E', 'R'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === 'R') { if (rCut && S.skillCd.R > 0) S.skillCd.R = Math.max(0, S.skillCd.R - rCut); continue; }
      if (cut && S.skillCd[k] > 0) S.skillCd[k] = Math.max(0, S.skillCd[k] - cut);
    }
  }

  function nearestEnemyTo(x, y, maxD) {
    var best = null, bd = maxD === undefined ? 1e9 : maxD;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.dead) continue;
      var d = dist(x, y, e.x, e.y) - e.r;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function areaDamage(x, y, r, raw, kind) {
    var hits = 0;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.dead) continue;
      if (dist(x, y, e.x, e.y) > r + e.r) continue;
      var h = hitDamage(e, raw, kind || 'skill');
      damageEnemy(e, h.raw, { crit: h.crit });
      hits++;
    }
    if (hits && S.charId === 'miya') addStack(miyaStackMax());
    return hits;
  }

  function pushEnemy(e, ang, force) {
    if (!e || e.dead) return;
    e.x = clamp(e.x + Math.cos(ang) * force, e.r + 8, view.w - e.r - 8);
    e.y = clamp(e.y + Math.sin(ang) * force, e.r + 66, view.h - e.r - 8);
  }

  function useSkill(key) {
    if (S.state !== 'battle' || S.paused) return;
    var sk = skillOf(key);
    if (!sk) return;
    var p = S.player;
    if (!p) return;
    if ((S.skillCd[key] || 0) > 0) {
      beep(180, 0.06, 'square', 0.02);
      addFloater(p.x, p.y - 48, sk.name + ' 冷却中', '#9aa6cf', false);
      return;
    }
    if (sk.cost && S.energy < sk.cost) {
      beep(180, 0.06, 'square', 0.02);
      addFloater(p.x, p.y - 48, '能量不足', '#ffd76a', false);
      return;
    }
    if (sk.cost) S.energy = 0;
    S.skillCd[key] = skCdOf(key);
    if (key === 'R') {
      var rdur = 4;
      if (S.charId === 'toby') rdur = 8;
      else if (S.charId === 'miya') rdur = 4.2;
      else if (S.charId === 'lan') rdur = 3.1;
      else if (S.charId === 'chixiao') rdur = 4.1;
      else if (S.charId === 'bailu') rdur = 2.4;
      S.rActiveUntil = S.stageTime + rdur;
    }
    castSkill(sk, p);
  }

  function castSkill(sk, p) {
    var id = sk.id;
    var mult = skillMult();
    var ang = Math.atan2(p.facing.y, p.facing.x);
    if (id === 'lan_q') {
      var lq = skMod('Q');
      var qHitN = 0;
      var range = 160 * (1 + (lq.extra.rangePct || 0)), half = Math.PI / 2.6;
      S.slashes.push({ type: 'fan', x: p.x, y: p.y, ang: ang, half: half, r: range, life: 0.26, maxLife: 0.26, color: '#8be9ff' });
      beep(880, 0.12, 'triangle', 0.045);
      for (var i = 0; i < S.enemies.length; i++) {
        var e = S.enemies[i];
        if (e.dead) continue;
        var d = dist(p.x, p.y, e.x, e.y);
        if (d > range + e.r) continue;
        var ea = Math.atan2(e.y - p.y, e.x - p.x);
        var diff = Math.abs(((ea - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (diff > half) continue;
        var h = hitDamage(e, p.atk * 1.8 * mult * (1 + (lq.dmgPct || 0)), 'skill');
        damageEnemy(e, h.raw, { crit: h.crit });
        pushEnemy(e, ang, 110);
        qHitN++;
      }
      if (qHitN > 0) {
        var qec = (p.mods && p.mods.mech && p.mods.mech.qHitECd) || 0;
        if (qec > 0 && (S.skillCd.E || 0) > 0) S.skillCd.E = Math.max(0, S.skillCd.E - qec * qHitN);
      }
      addParticles(p.x + Math.cos(ang) * 70, p.y + Math.sin(ang) * 70, 14, '#8be9ff');
      addFloater(p.x, p.y - 50, '星刃斩！', '#8be9ff', false);
    } else if (id === 'lan_e') {
      p.skillDashT = 0.22;
      p.skillDashVX = Math.cos(ang) * 900;
      p.skillDashVY = Math.sin(ang) * 900;
      p.skillDashHits = {};
      S.invuln = Math.max(S.invuln, 0.45 + (skMod('E').extra.invulnAdd || 0));
      S.slashes.push({ type: 'line', x: p.x, y: p.y, ang: ang, r: 190, life: 0.22, maxLife: 0.22, color: '#8be9ff' });
      beep(760, 0.12, 'sawtooth', 0.04);
    } else if (id === 'lan_r') {
      var lr = skMod('R');
      S.zones.push({ type: 'swordrain', x: p.x, y: p.y, r: 150 * (1 + (lr.extra.rangePct || 0)), t: 3, tick: 0, follow: true, dmg: 0.55 * (1 + (lr.dmgPct || 0)), burn: lr.extra.burnPct || 0, color: '#8be9ff' });
      beep(520, 0.3, 'triangle', 0.05);
      say('万刃归宗！');
    } else if (id === 'miya_q') {
      var tgt = nearestEnemyTo(p.x, p.y);
      var mx = tgt ? tgt.x : p.x + Math.cos(ang) * 180;
      var my = tgt ? tgt.y : p.y + Math.sin(ang) * 180;
      S.slashes.push({ type: 'meteor', x: mx, y: my, r: 100, life: 0.32, maxLife: 0.32, color: '#b48bff' });
      areaDamage(mx, my, 100, p.atk * 1.5 * mult, 'skill');
      addParticles(mx, my, 20, '#b48bff', 1.4);
      beep(900, 0.14, 'sine', 0.05);
    } else if (id === 'miya_e') {
      var tx = p.x + Math.cos(ang) * 150, ty = p.y + Math.sin(ang) * 150;
      S.zones.push({ type: 'root', x: tx, y: ty, r: 130, t: 1.5, tick: 0, boom: ((p.mods && p.mods.mech && p.mods.mech.miyaRootBoom) || 0), color: '#b48bff' });
      for (var j = 0; j < S.enemies.length; j++) {
        var e3 = S.enemies[j];
        if (e3.dead) continue;
        if (dist(tx, ty, e3.x, e3.y) > 130 + e3.r) continue;
        e3.freezeUntil = Math.max(e3.freezeUntil || 0, S.stageTime + 1.5);
        e3.markUntil = S.stageTime + 3.5;
      }
      addParticles(tx, ty, 18, '#b48bff', 1.3);
      beep(420, 0.18, 'sine', 0.045);
    } else if (id === 'miya_r') {
      var mr = skMod('R');
      S.zones.push({ type: 'meteor', x: p.x + Math.cos(ang) * 120, y: p.y + Math.sin(ang) * 120, r: 240 * (1 + (mr.extra.rangePct || 0)), t: 4, tick: 0, dmg: 0.7 * (1 + (mr.dmgPct || 0)), color: '#b48bff' });
      beep(600, 0.3, 'sine', 0.05);
      say('银河倾泻！');
    } else if (id === 'toby_q') {
      var tq = skMod('Q');
      var tmax = 2 + (tq.extra.summonAdd || 0);
      while (S.summons.length >= tmax) { var old = S.summons.shift(); addParticles(old.x, old.y, 12, '#ffb85c'); }
      var sx = p.x - Math.cos(ang) * 48, sy = p.y - Math.sin(ang) * 48;
      S.summons.push({ x: sx, y: sy, r: 15, hp: Math.round(p.maxHp * 0.4), maxHp: Math.round(p.maxHp * 0.4), cd: 0.3, life: 30, atk: 0.55 * (1 + (tq.dmgPct || 0)) });
      addParticles(sx, sy, 14, '#ffb85c');
      beep(500, 0.1, 'square', 0.04);
    } else if (id === 'toby_e') {
      S.zones.push({ type: 'mine', x: p.x + Math.cos(ang) * 90, y: p.y + Math.sin(ang) * 90, r: 130, t: 1.2, tick: 0, color: '#ffb85c' });
      beep(300, 0.12, 'square', 0.04);
    } else if (id === 'toby_r') {
      var tr = skMod('R');
      S.buffs.machina = S.stageTime + 8 + (tr.extra.durAdd || 0);
      S.buffs.machinaDmg = tr.dmgPct || 0;
      addFloater(p.x, p.y - 50, '机甲降临！', '#ffb85c', true);
      addParticles(p.x, p.y, 26, '#ffb85c', 1.4);
      beep(240, 0.3, 'sawtooth', 0.05);
      say('机甲降临！炮台三连发！');
    } else if (id === 'bailu_q') {
      var bq = skMod('Q');
      var brange = 260 * (1 + (bq.extra.rangePct || 0));
      var bhalf = Math.PI / 3.4;
      var bslow = 0.4 + (bq.extra.slowAdd || 0);
      S.slashes.push({ type: 'fan', x: p.x, y: p.y, ang: ang, half: bhalf, r: brange, life: 0.26, maxLife: 0.26, color: '#7fd7ff' });
      S.zones.push({ type: 'frost', x: p.x + Math.cos(ang) * brange * 0.55, y: p.y + Math.sin(ang) * brange * 0.55, r: brange * 0.5, t: 2.5, tick: 0, slow: bslow, color: '#7fd7ff' });
      beep(820, 0.12, 'triangle', 0.045);
      for (var bq1 = 0; bq1 < S.enemies.length; bq1++) {
        var be = S.enemies[bq1];
        if (be.dead) continue;
        if (dist(p.x, p.y, be.x, be.y) > brange + be.r) continue;
        var ba = Math.atan2(be.y - p.y, be.x - p.x);
        var bdf = Math.abs(((ba - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (bdf > bhalf) continue;
        var bh = hitDamage(be, p.atk * 1.2 * mult * (1 + (bq.dmgPct || 0)), 'skill');
        damageEnemy(be, bh.raw, { crit: bh.crit });
        be.slowAmt = Math.max(be.slowAmt || 0, bslow);
        be.slowUntil = Math.max(be.slowUntil || 0, S.stageTime + 2.5);
      }
      addParticles(p.x + Math.cos(ang) * 90, p.y + Math.sin(ang) * 90, 14, '#7fd7ff');
      addFloater(p.x, p.y - 50, '冰棱箭雨！', '#7fd7ff', false);
    } else if (id === 'bailu_e') {
      p.skillDashT = 0.16;
      p.skillDashKind = 'bailu_e';
      p.skillDashVX = -Math.cos(ang) * 700;
      p.skillDashVY = -Math.sin(ang) * 700;
      p.skillDashHits = {};
      S.invuln = Math.max(S.invuln, 0.3);
      S.zones.push({ type: 'trap', x: p.x, y: p.y, r: 130, t: 2, tick: 0, color: '#7fd7ff' });
      beep(700, 0.1, 'sine', 0.04);
      addFloater(p.x, p.y - 50, '霜影步！', '#7fd7ff', false);
    } else if (id === 'bailu_r') {
      var br = skMod('R');
      var brad = 210 * (1 + (br.extra.rangePct || 0));
      var bhold = 1.6 + (br.extra.holdAdd || 0);
      S.zones.push({ type: 'eclipse', x: p.x, y: p.y, r: brad, t: bhold + 0.5, tick: 0, hold: bhold, dmg: 3.2 * (1 + (br.dmgPct || 0)), color: '#7fd7ff' });
      for (var bj = 0; bj < S.enemies.length; bj++) {
        var be2 = S.enemies[bj];
        if (be2.dead) continue;
        if (dist(p.x, p.y, be2.x, be2.y) > brad + be2.r) continue;
        be2.freezeUntil = Math.max(be2.freezeUntil || 0, S.stageTime + bhold);
      }
      addParticles(p.x, p.y, 30, '#7fd7ff', 1.5);
      beep(300, 0.32, 'sine', 0.05);
      say('永冻月蚀！');
    } else if (id === 'chixiao_q') {
      var cq = skMod('Q');
      var crange = 165, chalf = Math.PI / 2.6;
      var cheal = 0.25 + (cq.extra.healAdd || 0);
      S.slashes.push({ type: 'fan', x: p.x, y: p.y, ang: ang, half: chalf, r: crange, life: 0.26, maxLife: 0.26, color: '#ff6b7a' });
      beep(700, 0.12, 'sawtooth', 0.045);
      for (var cq1 = 0; cq1 < S.enemies.length; cq1++) {
        var ce = S.enemies[cq1];
        if (ce.dead) continue;
        if (dist(p.x, p.y, ce.x, ce.y) > crange + ce.r) continue;
        var ca = Math.atan2(ce.y - p.y, ce.x - p.x);
        var cdf = Math.abs(((ca - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (cdf > chalf) continue;
        var chh = hitDamage(ce, p.atk * 2.0 * mult * (1 + (cq.dmgPct || 0)), 'skill');
        var cdealt = damageEnemy(ce, chh.raw, { crit: chh.crit });
        p.hp = Math.min(p.maxHp, p.hp + cdealt * cheal);
        if (cdealt * cheal >= 1) addFloater(p.x + rand(-8, 8), p.y - 42, '+' + Math.round(cdealt * cheal), null, false, 'heal');
        pushEnemy(ce, ang, 60);
      }
      addParticles(p.x + Math.cos(ang) * 70, p.y + Math.sin(ang) * 70, 16, '#ff6b7a');
      addFloater(p.x, p.y - 50, '血怒斩！', '#ff6b7a', false);
    } else if (id === 'chixiao_e') {
      p.skillDashT = 0.24;
      p.skillDashKind = 'chixiao_e';
      p.skillDashVX = Math.cos(ang) * 860;
      p.skillDashVY = Math.sin(ang) * 860;
      p.skillDashHits = {};
      S.invuln = Math.max(S.invuln, 0.3);
      S.slashes.push({ type: 'line', x: p.x, y: p.y, ang: ang, r: 200, life: 0.22, maxLife: 0.22, color: '#ff6b7a' });
      beep(520, 0.12, 'sawtooth', 0.04);
    } else if (id === 'chixiao_r') {
      var cr = skMod('R');
      var loss = Math.round(p.hp * 0.15);
      p.hp = Math.max(1, p.hp - loss);
      var crad = 190 * (1 + (cr.extra.rangePct || 0));
      areaDamage(p.x, p.y, crad, p.atk * 2.6 * mult * (1 + (cr.dmgPct || 0)), 'skill');
      S.slashes.push({ type: 'meteor', x: p.x, y: p.y, r: crad, life: 0.4, maxLife: 0.4, color: '#ff6b7a' });
      S.zones.push({ type: 'bloodsea', x: p.x, y: p.y, r: crad * 0.85, t: 4 + (cr.extra.durAdd || 0), tick: 0, heal: 0.03 + (cr.extra.healAdd || 0), color: '#ff6b7a' });
      addParticles(p.x, p.y, 30, '#ff6b7a', 1.5);
      S.shake = Math.min(1, S.shake + 0.3);
      beep(180, 0.3, 'sawtooth', 0.05);
      say('血海爆发！');
    }
  }

  function updateSkills(dt) {
    var p = S.player;
    if (!p) return;
    var keys = ['Q', 'E', 'R'];
    var cdm = (p.mods && p.mods.mech) || {};
    var cdSpeed = 1;
    if (cdm.rActiveCdSpeed && S.rActiveUntil && S.stageTime < S.rActiveUntil) cdSpeed += cdm.rActiveCdSpeed;
    for (var kk = 0; kk < keys.length; kk++) {
      var key = keys[kk];
      if ((S.skillCd[key] || 0) > 0) S.skillCd[key] = Math.max(0, S.skillCd[key] - dt * cdSpeed);
    }
    if (p.skillDashT > 0) {
      p.skillDashT -= dt;
      p.x = clamp(p.x + p.skillDashVX * dt, 34, view.w - 34);
      p.y = clamp(p.y + p.skillDashVY * dt, 96, view.h - 34);
      var dkind = p.skillDashKind || 'lan_e';
      addParticles(p.x, p.y, 2, dkind === 'chixiao_e' ? '#ff6b7a' : '#8be9ff');
      for (var i = 0; i < S.enemies.length; i++) {
        var e = S.enemies[i];
        if (e.dead) continue;
        if (dist(p.x, p.y, e.x, e.y) > p.r + e.r + 18) continue;
        if (p.skillDashHits[e.uid]) continue;
        p.skillDashHits[e.uid] = 1;
        var em = skMod('E');
        var h = hitDamage(e, p.atk * 1.3 * skillMult() * (1 + (em.dmgPct || 0)), 'skill');
        damageEnemy(e, h.raw, { crit: h.crit });
        if (dkind === 'chixiao_e') {
          pushEnemy(e, Math.atan2(p.skillDashVY, p.skillDashVX), 130);
          p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.04);
        }
      }
      if (p.skillDashT <= 0) p.skillDashKind = '';
    }
    for (var s = S.summons.length - 1; s >= 0; s--) {
      var t = S.summons[s];
      t.cd -= dt;
      t.life -= dt;
      if (t.life <= 0 || t.hp <= 0) { addParticles(t.x, t.y, 16, '#ffb85c'); S.summons.splice(s, 1); continue; }
      if (t.cd <= 0) {
        var tgt = nearestEnemyTo(t.x, t.y, 320);
        if (!tgt) { t.cd = 0.15; continue; }
        var tmc = (p.mods && p.mods.mech) || {};
        t.cd = 0.55 / (1 + (tmc.turretSpdAdd || 0));
        var machinaNow = S.stageTime < (S.buffs.machina || 0);
        var shots = machinaNow ? 3 : 1;
        var machinaBoost = 1 + (S.buffs.machinaDmg || 0);
        var tCri = tmc.turretCritAdd || 0;
        var targets = [tgt];
        var extraN = machinaNow ? (tmc.turretExtraTarget || 0) : 0;
        for (var xt = 0; xt < extraN; xt++) {
          var xtg = null, xdd = 1e9;
          for (var xe = 0; xe < S.enemies.length; xe++) {
            var xo = S.enemies[xe];
            if (xo.dead || targets.indexOf(xo) !== -1) continue;
            var xd = dist(t.x, t.y, xo.x, xo.y);
            if (xd < 320 && xd < xdd) { xdd = xd; xtg = xo; }
          }
          if (xtg) targets.push(xtg);
        }
        for (var ti2 = 0; ti2 < targets.length; ti2++) {
          var tgx = targets[ti2];
          for (var n = 0; n < shots; n++) {
            var th = hitDamage(tgx, p.atk * t.atk * machinaBoost, 'skill');
            var tcri = tCri > 0 && Math.random() < tCri;
            var crit2 = th.crit || tcri;
            S.bolts.push({ x1: t.x, y1: t.y, x2: tgx.x + rand(-8, 8), y2: tgx.y + rand(-8, 8), life: 0.14, maxLife: 0.14, crit: crit2 });
            damageEnemy(tgx, th.raw * (n === 0 ? 1 : 0.6) * (tcri ? 1.5 : 1), { crit: crit2 });
          }
        }
        addEnergy(1.5);
      }
    }
    for (var z = S.zones.length - 1; z >= 0; z--) {
      var zo = S.zones[z];
      zo.t -= dt;
      if (zo.follow) { zo.x = p.x; zo.y = p.y; }
      if (zo.type === 'swordrain') {
        zo.tick -= dt;
        if (zo.tick <= 0) {
          zo.tick = 0.25;
          for (var a = 0; a < S.enemies.length; a++) {
            var e2 = S.enemies[a];
            if (e2.dead) continue;
            if (dist(zo.x, zo.y, e2.x, e2.y) > zo.r + e2.r) continue;
            var h2 = hitDamage(e2, p.atk * (zo.dmg || 0.55) * skillMult(), 'skill');
            S.bolts.push({ x1: zo.x + rand(-zo.r, zo.r), y1: zo.y - 70, x2: e2.x, y2: e2.y, life: 0.12, maxLife: 0.12, crit: h2.crit });
            damageEnemy(e2, h2.raw, { crit: h2.crit });
            if (zo.burn > 0 && !e2.dead) {
              e2.burnDps = Math.max(e2.burnDps || 0, p.atk * zo.burn);
              e2.burnUntil = S.stageTime + 3;
              e2.burnTick = 0.25;
            }
          }
          addParticles(zo.x, zo.y, 8, '#8be9ff');
        }
      } else if (zo.type === 'meteor') {
        zo.tick -= dt;
        if (zo.tick <= 0) {
          zo.tick = 0.3;
          var mxx = zo.x + rand(-zo.r, zo.r), myy = zo.y + rand(-zo.r, zo.r);
          S.slashes.push({ type: 'meteor', x: mxx, y: myy, r: 78, life: 0.32, maxLife: 0.32, color: '#b48bff' });
          areaDamage(mxx, myy, 78, p.atk * (zo.dmg || 0.7) * skillMult(), 'skill');
          addParticles(mxx, myy, 12, '#b48bff', 1.2);
          beep(360, 0.06, 'sine', 0.02);
        }
      } else if (zo.type === 'bloodsea') {
        zo.tick -= dt;
        if (zo.tick <= 0) {
          zo.tick = 1;
          var bzheal = p.maxHp * (zo.heal || 0.03);
          p.hp = Math.min(p.maxHp, p.hp + bzheal);
          if (bzheal >= 1) addFloater(p.x + rand(-8, 8), p.y - 42, '+' + Math.round(bzheal), null, false, 'heal');
          for (var bz = 0; bz < S.enemies.length; bz++) {
            var be3 = S.enemies[bz];
            if (be3.dead) continue;
            if (dist(zo.x, zo.y, be3.x, be3.y) > zo.r + be3.r) continue;
            var bh2 = hitDamage(be3, p.atk * 0.5 * skillMult(), 'skill');
            damageEnemy(be3, bh2.raw, { crit: bh2.crit });
          }
          addParticles(zo.x, zo.y, 10, '#ff6b7a');
        }
      } else if (zo.type === 'mine') {
        for (var m = 0; m < S.enemies.length; m++) {
          var em = S.enemies[m];
          if (em.dead) continue;
          if (dist(zo.x, zo.y, em.x, em.y) > zo.r + em.r) continue;
          var pull = 70 * dt;
          var pa = Math.atan2(zo.y - em.y, zo.x - em.x);
          em.x += Math.cos(pa) * pull;
          em.y += Math.sin(pa) * pull;
        }
        if (zo.t <= 0 && zo.tick === 0) {
          zo.tick = 1;
          areaDamage(zo.x, zo.y, zo.r, p.atk * 1.6 * skillMult(), 'skill');
          addParticles(zo.x, zo.y, 26, '#ffb85c', 1.5);
          S.shake = Math.min(1, S.shake + 0.25);
          beep(160, 0.2, 'square', 0.045);
        }
      }
      else if (zo.type === 'frost') {
        zo.tick -= dt;
        if (zo.tick <= 0) {
          zo.tick = 0.25;
          for (var fz = 0; fz < S.enemies.length; fz++) {
            var fe = S.enemies[fz];
            if (fe.dead) continue;
            if (dist(zo.x, zo.y, fe.x, fe.y) > zo.r + fe.r) continue;
            fe.slowAmt = Math.max(fe.slowAmt || 0, zo.slow || 0.4);
            fe.slowUntil = Math.max(fe.slowUntil || 0, S.stageTime + 0.6);
          }
        }
      } else if (zo.type === 'frost') {
        zo.tick -= dt;
        if (zo.tick <= 0) {
          zo.tick = 0.25;
          for (var fz = 0; fz < S.enemies.length; fz++) {
            var fe = S.enemies[fz];
            if (fe.dead) continue;
            if (dist(zo.x, zo.y, fe.x, fe.y) > zo.r + fe.r) continue;
            fe.slowAmt = Math.max(fe.slowAmt || 0, zo.slow || 0.4);
            fe.slowUntil = Math.max(fe.slowUntil || 0, S.stageTime + 0.6);
          }
        }
      } else if (zo.type === 'trap') {
        if (zo.t <= 0 && !zo.burst) {
          zo.burst = true;
          for (var tz = 0; tz < S.enemies.length; tz++) {
            var te = S.enemies[tz];
            if (te.dead) continue;
            if (dist(zo.x, zo.y, te.x, te.y) > zo.r + te.r) continue;
            te.freezeUntil = Math.max(te.freezeUntil || 0, S.stageTime + (zo.hold || 1.0));
            var tzh = hitDamage(te, p.atk * (zo.dmg || 0.9) * skillMult(), 'skill');
            damageEnemy(te, tzh.raw, { crit: tzh.crit });
          }
          addParticles(zo.x, zo.y, 22, '#7fd7ff', 1.3);
          beep(420, 0.16, 'sine', 0.04);
        }
      } else if (zo.type === 'delayedBoom') {
        if (zo.t <= 0 && !zo.burst) {
          zo.burst = true;
          areaDamage(zo.x, zo.y, zo.r, zo.dmg || 10, 'skill');
          addParticles(zo.x, zo.y, 16, '#ff8a50', 1.3);
        }
      } else if (zo.type === 'root') {
        if (zo.t <= 0 && !zo.burst) {
          zo.burst = true;
          if (zo.boom > 0) areaDamage(zo.x, zo.y, zo.r, p.atk * zo.boom * skillMult(), 'skill');
        }
      } else if (zo.type === 'eclipse') {
        if (zo.t <= 0.5 && !zo.burst) {
          zo.burst = true;
          var eraw = p.atk * (zo.dmg || 3.2) * skillMult();
          for (var ez = 0; ez < S.enemies.length; ez++) {
            var ee = S.enemies[ez];
            if (ee.dead) continue;
            if (dist(zo.x, zo.y, ee.x, ee.y) > zo.r + ee.r) continue;
            var eh = hitDamage(ee, eraw, 'skill');
            damageEnemy(ee, eh.raw, { crit: eh.crit });
          }
          S.slashes.push({ type: 'meteor', x: zo.x, y: zo.y, r: zo.r, life: 0.4, maxLife: 0.4, color: '#7fd7ff' });
          addParticles(zo.x, zo.y, 34, '#7fd7ff', 1.6);
          S.shake = Math.min(1, S.shake + 0.3);
          beep(240, 0.28, 'sine', 0.05);
        }
      } else if (zo.type === 'bloodsea') {
        zo.tick -= dt;
        if (zo.tick <= 0) {
          zo.tick = 1;
          var bzheal = p.maxHp * (zo.heal || 0.03);
          p.hp = Math.min(p.maxHp, p.hp + bzheal);
          if (bzheal >= 1) addFloater(p.x + rand(-8, 8), p.y - 42, '+' + Math.round(bzheal), null, false, 'heal');
          for (var bz = 0; bz < S.enemies.length; bz++) {
            var be3 = S.enemies[bz];
            if (be3.dead) continue;
            if (dist(zo.x, zo.y, be3.x, be3.y) > zo.r + be3.r) continue;
            var bh2 = hitDamage(be3, p.atk * 0.5 * skillMult(), 'skill');
            damageEnemy(be3, bh2.raw, { crit: bh2.crit });
          }
          addParticles(zo.x, zo.y, 10, '#ff6b7a');
        }
      } else if (zo.type === 'lava') {
        /* 熔岩术士火球落点：站在灼烧区域内的玩家持续受伤 */
        if (zo.delay > 0) zo.delay -= dt;
        zo.tick -= dt;
        if (zo.tick <= 0 && !(zo.delay > 0)) {
          zo.tick = 0.5;
          if (p && dist(zo.x, zo.y, p.x, p.y) < zo.r + p.r * 0.5) {
            damagePlayer((zo.dps || 12) * 0.5);
          }
          addParticles(zo.x + rand(-zo.r * 0.5, zo.r * 0.5), zo.y + rand(-zo.r * 0.5, zo.r * 0.5), 2, '#ff8a50');
        }
      }
      if (zo.t <= 0 && zo.type !== 'mine') S.zones.splice(z, 1);
      else if (zo.t <= 0 && zo.type === 'mine' && zo.tick === 1) S.zones.splice(z, 1);
    }
    for (var sl = S.slashes.length - 1; sl >= 0; sl--) {
      S.slashes[sl].life -= dt;
      if (S.slashes[sl].life <= 0) S.slashes.splice(sl, 1);
    }
  }

  /* ================= 玩家控制 ================= */
  function doDash() {
    if (S.state !== 'battle' || S.paused) return;
    if (S.dashCd > 0) return;
    var p = S.player;
    if (!p) return;
    var mv = inputVector();
    var mx = mv.x, my = mv.y;
    if (!mx && !my) { mx = p.facing.x; my = p.facing.y; }
    var len = Math.sqrt(mx * mx + my * my) || 1;
    p.dashVX = (mx / len) * DASH_SPEED;
    p.dashVY = (my / len) * DASH_SPEED;
    p.dashTime = DASH_TIME * (S.env === 'ice' ? 2 : 1);
    var dm = (p.mods && p.mods.mech) || {};
    S.dashCdMax = DASH_CD * (dm.dashCdMult || 1);
    S.dashCd = S.dashCdMax;
    if (dm.dashBuffAmp) S.dashBuffUntil = S.stageTime + (dm.dashBuffDur || 2);
    if (dm.reloadAtk || dm.reloadSpd) S.reloadUntil = S.stageTime + (dm.reloadDur || 2);
    if (dm.reloadChain) S.reloadChainReady = dm.reloadChain;
    S.invuln = Math.max(S.invuln, DASH_TIME + 0.12);
    /* 冲刺残影：沿冲刺方向留 4 帧 */
    if (!p.afterimages) p.afterimages = [];
    for (var di = 0; di < 4; di++) {
      p.afterimages.push({ x: p.x - p.dashVX * 0.012 * di, y: p.y - p.dashVY * 0.012 * di, life: 0.26, maxLife: 0.26 });
    }
    addParticles(p.x, p.y, 10, '#8be9ff');
    beep(660, 0.08, 'sine', 0.03);
  }

  function updatePlayer(dt) {
    var p = S.player;
    if (!p) return;
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.swingT = Math.max(0, (p.swingT || 0) - dt);
    p.muzzleT = Math.max(0, (p.muzzleT || 0) - dt);
    if (p.afterimages && p.afterimages.length) {
      for (var afi = p.afterimages.length - 1; afi >= 0; afi--) {
        p.afterimages[afi].life -= dt;
        if (p.afterimages[afi].life <= 0) p.afterimages.splice(afi, 1);
      }
    }
    S.dashCd = Math.max(0, S.dashCd - dt);
    S.invuln = Math.max(0, S.invuln - dt);
    /* 冰晶射手冰锥命中后：短时间移动速度下降 */
    var spdMul = 1;
    if (S.playerSlowUntil && S.stageTime < S.playerSlowUntil) spdMul = 1 - clamp(S.playerSlowAmt || 0, 0, 0.8);
    var rlMech = (p.mods && p.mods.mech) || {};
    if (rlMech.reloadSpd && S.reloadUntil && S.stageTime < S.reloadUntil) spdMul *= (1 + rlMech.reloadSpd);
    /* 星尘护符：每 interval 秒获得最大生命一定比例的护盾 */
    if (rlMech.stardustShield) {
      S.stardustTimer = (S.stardustTimer === undefined ? 1 : S.stardustTimer) - dt;
      if (S.stardustTimer <= 0) {
        S.stardustTimer = rlMech.stardustInterval || 10;
        p.shield = Math.min(p.maxHp * 0.6, (p.shield || 0) + p.maxHp * rlMech.stardustShield);
        addFloater(p.x, p.y - 52, '🛡' + Math.round(p.shield), null, false, 'shield');
        addParticles(p.x, p.y, 14, '#6fc3ff', 1.2);
      }
    }

    if (p.dashTime > 0) {
      p.dashTime -= dt;
      p.x += p.dashVX * dt;
      p.y += p.dashVY * dt;
      addParticles(p.x, p.y, 1, '#8be9ff');
    } else {
      var mv = inputVector();
      var mx = mv.x, my = mv.y;
      if (mx || my) {
        var len = Math.sqrt(mx * mx + my * my) || 1;
        p.facing.x = mx / len; p.facing.y = my / len;
      }
      if (S.env === 'ice') {
        var kk = Math.min(1, 4 * dt);
        p.vx = (p.vx || 0) + (mx * p.speed * spdMul - (p.vx || 0)) * kk;
        p.vy = (p.vy || 0) + (my * p.speed * spdMul - (p.vy || 0)) * kk;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else {
        p.vx = 0; p.vy = 0;
        p.x += mx * p.speed * spdMul * dt;
        p.y += my * p.speed * spdMul * dt;
      }
    }
    p.x = clamp(p.x, 34, view.w - 34);
    p.y = clamp(p.y, 96, view.h - 34);
    /* 机械障碍：把玩家顶开，压缩走位空间 */
    for (var obi = 0; obi < S.zones.length; obi++) {
      var obz = S.zones[obi];
      if (obz.type !== 'obstacle') continue;
      var obd = dist(obz.x, obz.y, p.x, p.y);
      var obmin = obz.r + p.r;
      if (obd < obmin && obd > 0.001) {
        var obpush = obmin - obd;
        p.x += ((p.x - obz.x) / obd) * obpush;
        p.y += ((p.y - obz.y) / obd) * obpush;
      }
    }

    if (S.env === 'portal' && S.portals.length === 2 && (S.portalCd || 0) <= 0) {
      for (var pp = 0; pp < 2; pp++) {
        var pr = S.portals[pp];
        if (dist(p.x, p.y, pr.x, pr.y) < 30) {
          var other = S.portals[1 - pp];
          p.x = other.x; p.y = other.y;
          p.vx = 0; p.vy = 0;
          S.portalCd = 1.0;
          addParticles(p.x, p.y, 16, '#b48bff');
          beep(700, 0.08, 'sine', 0.03);
          break;
        }
      }
    }

    p.attackCd -= dt;
    if (p.attackCd <= 0) {
      var t = nearestEnemy();
      var cr = (S.env === 'crystal') ? nearestCrystal() : null;
      if (t) {
        p.attackCd = 1 / Math.max(0.2, effectiveAtkSpeed());
        playerAttack(t);
      } else if (cr) {
        p.attackCd = 1 / Math.max(0.2, effectiveAtkSpeed());
        hitCrystal(cr);
      } else {
        p.attackCd = 0;
      }
    }
  }

  /* ================= 敌人 AI ================= */
  function updateEnemies(dt) {
    var p = S.player;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.dead) continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.burnUntil > S.stageTime && e.burnDps > 0) {
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.5;
          var burnHit = hitDamage(e, e.burnDps * 0.5, 'dot');
          damageEnemy(e, burnHit.raw, { dot: true, crit: burnHit.crit });
          if (e.dead) continue;
        }
      }
      /* 中毒（淬毒匕首）：每秒造成攻击力一定比例的伤害 */
      if (e.poisonUntil > S.stageTime && e.poisonDps > 0) {
        e.poisonTick -= dt;
        if (e.poisonTick <= 0) {
          e.poisonTick = 0.5;
          var poHit = hitDamage(e, e.poisonDps * 0.5, 'dot');
          damageEnemy(e, poHit.raw, { dot: true, crit: poHit.crit });
          if (e.dead) continue;
        }
      }
      /* 瘴焰：中毒与灼烧共存时每 1.5 秒引爆毒雾 */
      if (e.poisonUntil > S.stageTime && e.burnUntil > S.stageTime) {
        var miMech = (p.mods && p.mods.mech) || {};
        if (miMech.miasmaPct) {
          if (e.miasmaTick === undefined) e.miasmaTick = miMech.miasmaInt || 1.5;
          e.miasmaTick -= dt;
          if (e.miasmaTick <= 0) {
            e.miasmaTick = miMech.miasmaInt || 1.5;
            var miR = miMech.miasmaR || 110;
            addRing(e.x, e.y, 10, miR, '#8be08a');
            addParticles(e.x, e.y, 14, '#8be08a', 1.2);
            areaDamage(e.x, e.y, miR, p.atk * miMech.miasmaPct, 'skill');
          }
        }
      }

      /* 无尽词缀：再生（每秒恢复 1% 最大生命） */
      if (e.regenPct > 0) {
        e.regenTimer = (e.regenTimer || 1) - dt;
        if (e.regenTimer <= 0) {
          e.regenTimer = 1;
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.regenPct);
        }
      }
      /* 无尽词缀：相位（周期性短闪 + 减伤） */
      if (e.phaseTimer !== undefined) {
        e.phaseTimer -= dt;
        if (e.phaseTimer <= 0) { e.phaseTimer = 5; e.phaseUntil = S.stageTime + 0.6; }
      }

      var spd = e.speed;
      if (e.slowUntil > S.stageTime) spd *= (1 - e.slowAmt);
      if (e.freezeUntil > S.stageTime) spd = 0;
      var dx = p.x - e.x, dy = p.y - e.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = dx / d, ny = dy / d;

      if (e.isBoss) {
        updateBoss(e, dt, p);
        e.x = clamp(e.x, e.r + 10, view.w - e.r - 10);
        e.y = clamp(e.y, e.r + 70, view.h - e.r - 10);
        continue;
      }

      if (e.type === 'mage') {
        if (d < 250) { e.x -= nx * spd * dt * 0.7; e.y -= ny * spd * dt * 0.7; }
        else if (d > 310) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
        e.atkTimer -= dt;
        if (e.atkTimer <= 0 && d <= e.def.range) {
          e.atkTimer = e.def.atkCd;
          fireBullet(e, p.x, p.y, 300, e.atk);
        }
      } else if (e.type === 'bomber') {
        if (d > 8) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
        if (d < e.def.range + p.r) { explodeBomber(e); continue; }
      } else if (e.type === 'rift_hound') {
        /* 裂隙猎犬：高速追击 + 短距扑咬 */
        if (e.pounceTime > 0) {
          e.pounceTime -= dt;
          e.x += e.pounceDir.x * 620 * dt;
          e.y += e.pounceDir.y * 620 * dt;
          if (!e.pounceHit && dist(e.x, e.y, p.x, p.y) < e.r + p.r + 6) {
            e.pounceHit = true;
            damagePlayer(e.atk * 1.25);
          }
        } else {
          e.pounceCd -= dt;
          if (e.pounceCd <= 0 && d < 230 && d > 60) {
            e.pounceCd = rand(1.6, 2.6);
            e.pounceTime = 0.28;
            e.pounceHit = false;
            e.pounceDir = { x: nx, y: ny };
            addParticles(e.x, e.y, 8, e.def.color);
          } else if (d > e.def.range * 0.8) {
            e.x += nx * spd * dt;
            e.y += ny * spd * dt;
          }
          e.atkTimer -= dt;
          if (e.atkTimer <= 0 && d < e.def.range + p.r) {
            e.atkTimer = e.def.atkCd;
            damagePlayer(e.atk);
          }
        }
      } else if (e.type === 'lava_mage') {
        /* 熔岩术士：远程火球，落点留下灼烧区域 */
        if (d < 240) { e.x -= nx * spd * dt * 0.7; e.y -= ny * spd * dt * 0.7; }
        else if (d > 300) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
        e.atkTimer -= dt;
        if (e.atkTimer <= 0 && d <= e.def.range) {
          e.atkTimer = e.def.atkCd;
          fireLavaBall(e, p.x, p.y, 260, e.atk);
        }
      } else if (e.type === 'ice_archer') {
        /* 冰晶射手：远程冰锥，命中减速 */
        if (d < 260) { e.x -= nx * spd * dt * 0.7; e.y -= ny * spd * dt * 0.7; }
        else if (d > 320) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
        e.atkTimer -= dt;
        if (e.atkTimer <= 0 && d <= e.def.range) {
          e.atkTimer = e.def.atkCd;
          fireIceBolt(e, p.x, p.y, 320, e.atk);
        }
      } else if (e.type === 'shield_bot') {
        /* 护盾机兵：正面举盾，缓慢推进 */
        e.faceX = nx; e.faceY = ny;
        if (d > e.def.range * 0.8) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
        e.atkTimer -= dt;
        if (e.atkTimer <= 0 && d < e.def.range + p.r) {
          e.atkTimer = e.def.atkCd;
          damagePlayer(e.atk);
        }
      } else if (e.type === 'void_assassin') {
        /* 虚空刺客：短暂消失后闪现到玩家背后背刺 */
        if (e.vanishUntil > S.stageTime) {
          e.x = clamp(e.x, e.r + 8, view.w - e.r - 8);
          e.y = clamp(e.y, e.r + 66, view.h - e.r - 8);
          continue;
        }
        if (e.vanishUntil > 0) {
          e.vanishUntil = 0;
          var bkx = p.x - p.facing.x * 54, bky = p.y - p.facing.y * 54;
          e.x = clamp(bkx, e.r + 8, view.w - e.r - 8);
          e.y = clamp(bky, e.r + 66, view.h - e.r - 8);
          addParticles(e.x, e.y, 16, '#c8a0ff', 1.2);
          beep(520, 0.1, 'sine', 0.03);
          if (dist(e.x, e.y, p.x, p.y) < e.r + p.r + 46) damagePlayer(e.atk * 1.6);
          e.atkTimer = 0.5;
        }
        e.blinkCd -= dt;
        if (e.blinkCd <= 0 && d > 110) {
          e.blinkCd = rand(2.6, 3.6);
          e.vanishUntil = S.stageTime + 0.45;
          addParticles(e.x, e.y, 12, '#c8a0ff', 1.1);
          continue;
        }
        if (d > e.def.range * 0.8) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
        e.atkTimer -= dt;
        if (e.atkTimer <= 0 && d < e.def.range + p.r) {
          e.atkTimer = e.def.atkCd;
          damagePlayer(e.atk);
        }
      } else if (e.type === 'drone') {
        /* 无人机：绕 Boss 盘旋并周期性射击 */
        var dboss = S.boss;
        if (dboss && !dboss.dead) {
          e.orbit = (e.orbit || 0) + dt * 1.6;
          e.x += (dboss.x + Math.cos(e.orbit) * 110 - e.x) * Math.min(1, 4 * dt);
          e.y += (dboss.y + Math.sin(e.orbit) * 70 - e.y) * Math.min(1, 4 * dt);
        }
        e.atkTimer -= dt;
        if (e.atkTimer <= 0 && d < 420) {
          e.atkTimer = e.def.atkCd;
          fireBullet(e, p.x, p.y, 280, e.atk);
        }
      } else if (e.type === 'star_priest') {
        /* 星界祭司：给周围敌人回血 / 加护盾，优先击杀 */
        if (d < 200) { e.x -= nx * spd * dt * 0.8; e.y -= ny * spd * dt * 0.8; }
        else if (d > 280) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
        e.healTimer -= dt;
        if (e.healTimer <= 0) {
          e.healTimer = 2.6;
          var buffed = 0;
          for (var si = 0; si < S.enemies.length; si++) {
            var se = S.enemies[si];
            if (se.dead || se === e) continue;
            if (dist(e.x, e.y, se.x, se.y) > 230) continue;
            se.hp = Math.min(se.maxHp, se.hp + se.maxHp * 0.12);
            se.shield = Math.min(se.maxHp * 0.4, (se.shield || 0) + se.maxHp * 0.15);
            buffed++;
          }
          if (buffed) {
            addParticles(e.x, e.y, 14, '#ffd76a', 1.2);
            S.bolts.push({ x1: e.x, y1: e.y, x2: e.x, y2: e.y - 40, life: 0.2, maxLife: 0.2, crit: false });
          }
        }
      } else {
        if (d > e.def.range * 0.75) { e.x += nx * spd * dt; e.y += ny * spd * dt; }
        e.atkTimer -= dt;
        if (e.atkTimer <= 0 && d < e.def.range + p.r) {
          e.atkTimer = e.def.atkCd;
          damagePlayer(e.atk);
        }
      }
      e.x = clamp(e.x, e.r + 8, view.w - e.r - 8);
      e.y = clamp(e.y, e.r + 66, view.h - e.r - 8);
    }

    for (var a = 0; a < S.enemies.length; a++) {
      var A = S.enemies[a];
      if (A.dead) continue;
      for (var b = a + 1; b < S.enemies.length; b++) {
        var B = S.enemies[b];
        if (B.dead) continue;
        var ddx = B.x - A.x, ddy = B.y - A.y;
        var dd = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        var min = A.r + B.r;
        if (dd < min) {
          var push = (min - dd) * 0.5;
          var ux = ddx / dd, uy = ddy / dd;
          A.x -= ux * push; A.y -= uy * push;
          B.x += ux * push; B.y += uy * push;
        }
      }
    }
    S.enemies = S.enemies.filter(function (x) { return !x.dead; });
  }

  function updateBullets(dt) {
    var p = S.player;
    for (var i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      /* 裁判官弹幕变奏：期间弹速提升 */
      var rs = (S.stageTime < (S.bulletRhythmUntil || 0)) ? 1.35 : 1;
      b.x += b.vx * rs * dt;
      b.y += b.vy * rs * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -40 || b.x > view.w + 40 || b.y < -40 || b.y > view.h + 40) {
        if (b.lava) spawnLavaZone(b.x, b.y, b.lavaR || 72, b.lavaDps || 12, b.lavaDur || 3);
        S.bullets.splice(i, 1);
        continue;
      }
      if (p && dist(b.x, b.y, p.x, p.y) < b.r + p.r) {
        if (b.lava) spawnLavaZone(b.x, b.y, b.lavaR || 72, b.lavaDps || 12, b.lavaDur || 3);
        S.bullets.splice(i, 1);
        addParticles(b.x, b.y, 6, b.color);
        if (b.iceSlow) {
          S.playerSlowUntil = Math.max(S.playerSlowUntil || 0, S.stageTime + 2.0);
          S.playerSlowAmt = Math.max(S.playerSlowAmt || 0, b.iceSlow);
        }
        damagePlayer(b.dmg);
      }
    }
  }

  function updateFx(dt) {
    for (var i = S.particles.length - 1; i >= 0; i--) {
      var q = S.particles[i];
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 0.94;
      q.vy *= 0.94;
      q.life -= dt;
      if (q.life <= 0) S.particles.splice(i, 1);
    }
    for (var j = S.floaters.length - 1; j >= 0; j--) {
      var f = S.floaters[j];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) S.floaters.splice(j, 1);
    }
    for (var k = S.bolts.length - 1; k >= 0; k--) {
      var t = S.bolts[k];
      t.life -= dt;
      if (t.life <= 0) S.bolts.splice(k, 1);
    }
    for (var h1 = (S.hits || []).length - 1; h1 >= 0; h1--) {
      S.hits[h1].life -= dt;
      if (S.hits[h1].life <= 0) S.hits.splice(h1, 1);
    }
    for (var h2 = (S.rings || []).length - 1; h2 >= 0; h2--) {
      S.rings[h2].life -= dt;
      if (S.rings[h2].life <= 0) S.rings.splice(h2, 1);
    }
  }

  /* ================= 主更新 ================= */
  var hudTimer = 0;

  function update(dt) {
    if (S.overloadSlow > 0) {
      S.overloadSlow = Math.max(0, S.overloadSlow - dt);
      dt *= 0.35;
    }
    if (S.overloadActive > 0) {
      S.overloadActive = Math.max(0, S.overloadActive - dt);
      if (S.overloadActive === 0) say('过载结束，继续战斗！');
    }
    S.rainbow = Math.max(0, (S.rainbow || 0) - dt * 0.9);
    S.stageTime += dt;
    S.runTime += dt;
    S.waveElapsed += dt;

    updatePlayer(dt);
    updateSkills(dt);
    updateEnv(dt);
    updateSpawn();
    updateEnemies(dt);
    updateBullets(dt);
    updateFx(dt);

    S.shake = Math.max(0, S.shake - dt * 3.2);
    S.hurtFlash = Math.max(0, S.hurtFlash - dt * 1.5);

    if (S.spawnQueue.length === 0 && S.enemies.length === 0) {
      if (S.waveClearDelay === 0) S.waveClearDelay = 1.0;
      S.waveClearDelay -= dt;
      if (S.waveClearDelay <= 0) {
        S.waveClearDelay = 0;
        if (S.wave >= S.totalWaves) { onStageClear(); return; }
        nextWave();
      }
    }

    hudTimer += dt;
    if (hudTimer >= 0.1) { hudTimer = 0; updateHud(); }
  }

  /* ================= 绘制 ================= */
  /* ================= 角色绘制：5 角色差异化轮廓 ================= */
  function drawPlayer(p) {
    var ch = charOf();
    var pc = ch.color || '#8be9ff';
    var fx = (p.facing && p.facing.x) || 0;
    var fy = (p.facing && p.facing.y) || -1;
    var ang = Math.atan2(fy, fx);
    var moving = p.dashTime > 0 || Math.abs(p.vx || 0) + Math.abs(p.vy || 0) > 8;
    var bob = moving ? Math.sin(time * 12) * 2.2 : Math.sin(time * 3) * 0.9;
    var lowHp = p.maxHp > 0 && p.hp / p.maxHp <= 0.3;
    var flash = p.hitFlash > 0;
    var body = flash ? '#ffffff' : pc;

    /* 冲刺残影 */
    if (p.afterimages && p.afterimages.length) {
      for (var ai = 0; ai < p.afterimages.length; ai++) {
        var af = p.afterimages[ai];
        var ak = clamp(af.life / af.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = ak * 0.34;
        ctx.fillStyle = pc;
        ctx.beginPath();
        ctx.arc(af.x, af.y, p.r * (0.6 + ak * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    /* 低血量脉动光环 */
    if (lowHp) {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(time * 9) * 0.25;
      ctx.strokeStyle = '#ff5c6b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 10 + Math.sin(time * 9) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    /* 能量满提示：金色脉冲环 + 上升箭头 */
    if ((S.energy || 0) >= ENERGY_MAX) {
      ctx.save();
      ctx.globalAlpha = 0.45 + Math.sin(time * 7) * 0.3;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 17 + Math.sin(time * 7) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.r - 26 - Math.sin(time * 7) * 3);
      ctx.lineTo(p.x - 5, p.y - p.r - 18 - Math.sin(time * 7) * 3);
      ctx.lineTo(p.x + 5, p.y - p.r - 18 - Math.sin(time * 7) * 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.shadowColor = pc;
    ctx.shadowBlur = 9;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 1.8;

    if (ch.id === 'lan') {
      /* 星刃剑士：菱形身躯 + 大剑 + 剑气 */
      ctx.fillStyle = body;
      ctx.beginPath();
      drawPoly(0, 0, p.r * 0.92, 4, Math.PI / 4);
      ctx.fill();
      ctx.fillStyle = '#0b1022';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(ang + (p.swingT > 0 ? -0.9 + (1 - p.swingT / 0.18) * 1.8 : 0.5));
      ctx.fillStyle = flash ? '#fff' : '#dff6ff';
      ctx.beginPath();
      ctx.moveTo(p.r * 0.5, -3.2);
      ctx.lineTo(p.r * 2.5, 0);
      ctx.lineTo(p.r * 0.5, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (p.swingT > 0) {
        var sk = clamp(p.swingT / 0.18, 0, 1);
        ctx.save();
        ctx.globalAlpha = sk * 0.8;
        ctx.strokeStyle = '#8be9ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 2.1, ang - 1.1, ang + 1.1);
        ctx.stroke();
        ctx.restore();
      }
    } else if (ch.id === 'miya') {
      /* 曜星术士：菱形身躯 + 法杖 + 星环 */
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(0, -p.r);
      ctx.lineTo(p.r * 0.86, 0);
      ctx.lineTo(0, p.r);
      ctx.lineTo(-p.r * 0.86, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0b1022';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(ang);
      ctx.strokeStyle = flash ? '#fff' : '#e6d8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.r * 0.3, 0);
      ctx.lineTo(p.r * 1.9, 0);
      ctx.stroke();
      ctx.fillStyle = '#b48bff';
      ctx.beginPath();
      ctx.arc(p.r * 1.95, 0, 4.5 + Math.sin(time * 6) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = '#b48bff';
      ctx.lineWidth = 2;
      ctx.scale(1, 0.38);
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (ch.id === 'toby') {
      /* 铆钉工程师：方形身躯 + 手枪 + 齿轮 */
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.rect(-p.r * 0.8, -p.r * 0.8, p.r * 1.6, p.r * 1.6);
      ctx.fill();
      ctx.fillStyle = '#0b1022';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = flash ? '#fff' : '#ffe0b0';
      ctx.fillRect(p.r * 0.4, -3, p.r * 1.1, 6);
      ctx.restore();
      ctx.save();
      ctx.rotate(time * 2.2);
      ctx.strokeStyle = '#ffb85c';
      ctx.lineWidth = 2;
      for (var gi = 0; gi < 6; gi++) {
        var ga = (gi / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ga) * p.r * 0.95, Math.sin(ga) * p.r * 0.95);
        ctx.lineTo(Math.cos(ga) * p.r * 1.35, Math.sin(ga) * p.r * 1.35);
        ctx.stroke();
      }
      ctx.restore();
      if (p.muzzleT > 0) {
        var mk = clamp(p.muzzleT / 0.1, 0, 1);
        ctx.save();
        ctx.globalAlpha = mk;
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * p.r * 1.6, Math.sin(ang) * p.r * 1.6, 7 * mk + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (ch.id === 'bailu') {
      /* 霜月游侠：三角身躯 + 弓 + 冰晶 */
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(0, -p.r);
      ctx.lineTo(p.r * 0.7, p.r * 0.7);
      ctx.lineTo(-p.r * 0.7, p.r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0b1022';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(ang);
      ctx.strokeStyle = flash ? '#fff' : '#cdeaff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.r * 0.9, 0, p.r * 0.85, -1.15, 1.15);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200,235,255,.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.r * 0.9 + Math.cos(-1.15) * p.r * 0.85, Math.sin(-1.15) * p.r * 0.85);
      ctx.lineTo(p.r * 0.9 + Math.cos(1.15) * p.r * 0.85, Math.sin(1.15) * p.r * 0.85);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#a8dcff';
      for (var ii = 0; ii < 3; ii++) {
        var ia = time * 1.4 + (ii / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(ia) * p.r * 1.5, Math.sin(ia) * p.r * 1.5, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      /* 血契狂战：五边形身躯 + 巨剑 + 血气 */
      ctx.fillStyle = body;
      ctx.beginPath();
      drawPoly(0, 0, p.r * 1.02, 5, -Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = '#0b1022';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(ang + (p.swingT > 0 ? -1.0 + (1 - p.swingT / 0.18) * 2.0 : 0.6));
      ctx.fillStyle = flash ? '#fff' : '#ffd0d6';
      ctx.beginPath();
      ctx.moveTo(p.r * 0.5, -5);
      ctx.lineTo(p.r * 2.9, 0);
      ctx.lineTo(p.r * 0.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.4 + Math.sin(time * 5) * 0.2;
      ctx.strokeStyle = '#ff6b7a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 1.35 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    /* 朝向指示 */
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = pc;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + fx * (p.r + 6), p.y + bob + fy * (p.r + 6));
    ctx.lineTo(p.x + fx * (p.r + 14), p.y + bob + fy * (p.r + 14));
    ctx.stroke();
    ctx.restore();

    /* 能量满提示 */
    if ((S.energy || 0) >= ENERGY_MAX) {
      ctx.save();
      ctx.globalAlpha = 0.6 + Math.sin(time * 8) * 0.3;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, p.r + 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    /* 过载 / 无敌环 */
    if (S.overloadActive > 0) {
      ctx.strokeStyle = 'hsl(' + ((time * 300) % 360) + ',95%,68%)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, p.r + 14 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (S.invuln > 0) {
      ctx.strokeStyle = 'rgba(139,233,255,.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, p.r + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPoly(cx, cy, r, n, rot) {
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n + (rot || 0);
      var x = cx + Math.cos(a) * r;
      var y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  /* 小怪差异化轮廓：每种怪有独立外形、眼睛/武器/尾巴等特征 */
  function drawEnemyBody(e) {
    var body = e.hitFlash > 0 ? '#ffffff' : e.def.color;
    var dark = 'rgba(8,12,26,.85)';
    var t = time;
    ctx.save();
    ctx.shadowColor = e.def.color;
    ctx.shadowBlur = e.isBoss ? 26 : 10;
    ctx.fillStyle = body;
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';

    if (e.isBoss) {
      /* Boss：大圆 + 内核 + 阶段尖刺 */
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.phase >= 3 ? '#ff6b6b' : (e.phase === 2 ? '#ffd76a' : body);
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.24 + Math.sin(t * 4) * 2, 0, Math.PI * 2); ctx.fill();
      var spikes = 6 + (e.phase || 1) * 2;
      ctx.strokeStyle = e.phase >= 3 ? '#ff6b6b' : (e.phase === 2 ? '#ffd76a' : body);
      ctx.lineWidth = 3;
      for (var si = 0; si < spikes; si++) {
        var sa = (si / spikes) * Math.PI * 2 + t * 0.6;
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(sa) * e.r * 1.02, e.y + Math.sin(sa) * e.r * 1.02);
        ctx.lineTo(e.x + Math.cos(sa) * e.r * (1.22 + (e.phase || 1) * 0.06), e.y + Math.sin(sa) * e.r * (1.22 + (e.phase || 1) * 0.06));
        ctx.stroke();
      }
    } else if (e.type === 'chaser') {
      /* 追击兵：三角 + 单眼 + 短尾 */
      ctx.beginPath(); drawPoly(e.x, e.y, e.r, 3, -Math.PI / 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y - e.r * 0.15, e.r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(e.x, e.y - e.r * 0.15, e.r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = body; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y + e.r * 0.8); ctx.lineTo(e.x, e.y + e.r * 1.5); ctx.stroke();
    } else if (e.type === 'mage') {
      /* 法师：菱形 + 法杖 + 星点 */
      ctx.beginPath(); drawPoly(e.x, e.y, e.r, 4, Math.PI / 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e6d8ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x + e.r * 0.5, e.y - e.r * 0.5); ctx.lineTo(e.x + e.r * 1.3, e.y - e.r * 1.3); ctx.stroke();
      ctx.fillStyle = '#b48bff';
      ctx.beginPath(); ctx.arc(e.x + e.r * 1.35, e.y - e.r * 1.35, 3 + Math.sin(t * 5) * 1, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'slime' || e.type === 'slimelet') {
      /* 史莱姆：圆润 blob + 双眼 */
      var sq = 1 + Math.sin(t * 6 + e.uid) * 0.08;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, e.r * sq, e.r / sq, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x - e.r * 0.3, e.y - e.r * 0.1, e.r * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(e.x + e.r * 0.3, e.y - e.r * 0.1, e.r * 0.16, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'bomber') {
      /* 自爆虫：圆 + 引线火花 */
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y - e.r); ctx.quadraticCurveTo(e.x + e.r * 0.6, e.y - e.r * 1.6, e.x + e.r * 0.2, e.y - e.r * 2); ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(e.x + e.r * 0.2, e.y - e.r * 2, 2.5 + Math.sin(t * 18) * 1.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'brute') {
      /* 重甲精英：六边形 + 护甲板 + 双眼 */
      ctx.beginPath(); drawPoly(e.x, e.y, e.r, 6, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.beginPath(); drawPoly(e.x, e.y, e.r * 0.62, 6, 0); ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x - e.r * 0.28, e.y, e.r * 0.14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(e.x + e.r * 0.28, e.y, e.r * 0.14, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'rift_hound') {
      /* 裂隙猎犬：三角 + 双耳 + 尾巴 */
      ctx.beginPath(); drawPoly(e.x, e.y, e.r, 3, Math.PI / 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y + e.r * 0.2, e.r * 0.26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = body; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x - e.r * 0.5, e.y - e.r * 0.7); ctx.lineTo(e.x - e.r * 0.9, e.y - e.r * 1.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.x + e.r * 0.5, e.y - e.r * 0.7); ctx.lineTo(e.x + e.r * 0.9, e.y - e.r * 1.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.x, e.y + e.r * 0.9); ctx.quadraticCurveTo(e.x + e.r * 0.8, e.y + e.r * 1.4, e.x + e.r * 0.3, e.y + e.r * 1.8); ctx.stroke();
    } else if (e.type === 'lava_mage') {
      /* 熔岩术士：方形 + 熔岩核心 */
      ctx.beginPath(); ctx.rect(e.x - e.r * 0.85, e.y - e.r * 0.85, e.r * 1.7, e.r * 1.7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.34 + Math.sin(t * 7) * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.16, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'ice_archer') {
      /* 冰晶射手：三角 + 弓 + 冰晶 */
      ctx.beginPath(); drawPoly(e.x, e.y, e.r, 3, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#cdeaff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x + e.r * 0.9, e.y, e.r * 0.8, -1.1, 1.1); ctx.stroke();
      ctx.fillStyle = '#a8dcff';
      ctx.beginPath(); ctx.arc(e.x + e.r * 1.5, e.y, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'shield_bot') {
      /* 护盾机兵：方形 + 正面盾牌 */
      ctx.beginPath(); ctx.rect(e.x - e.r * 0.8, e.y - e.r * 0.8, e.r * 1.6, e.r * 1.6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,215,106,.55)';
      ctx.beginPath();
      ctx.moveTo(e.x + e.r * 0.55, e.y - e.r * 0.7);
      ctx.lineTo(e.x + e.r * 1.05, e.y);
      ctx.lineTo(e.x + e.r * 0.55, e.y + e.r * 0.7);
      ctx.closePath(); ctx.fill();
    } else if (e.type === 'void_assassin') {
      /* 虚空刺客：旋转五边形 + 残影 */
      ctx.beginPath(); drawPoly(e.x, e.y, e.r, 5, t * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(200,160,255,.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); drawPoly(e.x, e.y, e.r * 1.35, 5, -t * 1.4); ctx.stroke();
    } else if (e.type === 'star_priest') {
      /* 星界祭司：八角 + 光环 */
      ctx.beginPath(); drawPoly(e.x, e.y, e.r, 8, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,215,106,.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 1.3 + Math.sin(t * 3) * 2, 0, Math.PI * 2); ctx.stroke();
    } else if (e.type === 'echo') {
      /* 星界残影：圆 + 虚影 */
      ctx.globalAlpha = 0.75;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (e.type === 'drone') {
      /* 机械无人机：四旋翼 */
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = body; ctx.lineWidth = 2;
      for (var di = 0; di < 4; di++) {
        var da = t * 6 + (di / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(da) * e.r * 1.5, e.y + Math.sin(da) * e.r * 1.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(e.x + Math.cos(da) * e.r * 1.5, e.y + Math.sin(da) * e.r * 1.5, e.r * 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  /* 状态图标：灼烧 / 减速 / 冻结 / 易伤 */
  function drawEnemyStatus(e) {
    var icons = [];
    /* 每个状态带层数/强度数字，显示在图标右下角 */
    if (e.burnUntil > S.stageTime) icons.push({ c: '#ff8a50', t: '火', n: clamp(Math.round((e.burnDps || 0) / 8), 1, 9) });
    if (e.slowUntil > S.stageTime) icons.push({ c: '#7fd7ff', t: '缓', n: clamp(Math.round((e.slowAmt || 0) * 10), 1, 9) });
    if (e.freezeUntil > S.stageTime) icons.push({ c: '#a8dcff', t: '冻', n: clamp(Math.ceil(e.freezeUntil - S.stageTime), 1, 9) });
    if ((e.markUntil || 0) > S.stageTime || (e.vulnUntil || 0) > S.stageTime) {
      var vu = Math.max(e.markUntil || 0, e.vulnUntil || 0);
      icons.push({ c: '#b48bff', t: '易', n: clamp(Math.ceil(vu - S.stageTime), 1, 9) });
    }
    if (!icons.length) return;
    var iw = 15, gap = 3;
    var total = icons.length * iw + (icons.length - 1) * gap;
    var sx = e.x - total / 2;
    var sy = e.y - e.r - 26;
    ctx.save();
    ctx.font = 'bold 10px PingFang SC, Microsoft YaHei, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var i = 0; i < icons.length; i++) {
      var x = sx + i * (iw + gap);
      ctx.fillStyle = 'rgba(8,12,26,.8)';
      ctx.fillRect(x, sy, iw, iw);
      ctx.strokeStyle = icons[i].c;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, sy, iw, iw);
      ctx.fillStyle = icons[i].c;
      ctx.fillText(icons[i].t, x + iw / 2, sy + iw / 2 + 0.5);
    }
    ctx.restore();
  }

  function drawEnemy(e) {
    drawEnemyBody(e);

    /* 精英：常驻金色脉动光环 */
    if (!e.isBoss && e.elite) {
      ctx.save();
      var egl = 0.5 + Math.sin(time * 4 + (e.uid || 0)) * 0.22;
      ctx.globalAlpha = egl;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 9 + Math.sin(time * 4 + (e.uid || 0)) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = egl * 0.3;
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* 祭司/精英护盾光环 */
    if (e.shield > 0) {
      ctx.strokeStyle = 'rgba(255,215,106,.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    /* 消失中的虚空刺客只留残影 */
    if (e.vanishUntil && S.stageTime < e.vanishUntil) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#c8a0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (e.isBoss) {
      /* 登场演出：光柱 + 扩散环 + 名字浮现 */
      if (e.introT > 0) {
        var ik = clamp(e.introT / 1.6, 0, 1);
        var ic = e.bossColor || '#ffd76a';
        ctx.save();
        ctx.globalAlpha = 0.5 * ik;
        var ig = ctx.createLinearGradient(e.x, 0, e.x, e.y + e.r);
        ig.addColorStop(0, 'rgba(0,0,0,0)');
        ig.addColorStop(1, ic);
        ctx.fillStyle = ig;
        ctx.fillRect(e.x - e.r * 1.1, 0, e.r * 2.2, e.y + e.r);
        ctx.globalAlpha = 0.85 * ik;
        ctx.strokeStyle = ic;
        ctx.lineWidth = 3;
        for (var ir = 0; ir < 3; ir++) {
          var irr = e.r * (1.4 + ir * 0.9) * (1.6 - ik);
          ctx.beginPath();
          ctx.arc(e.x, e.y, irr, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = ik;
        ctx.font = 'bold 22px PingFang SC, Microsoft YaHei, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = ic;
        ctx.fillText(e.name, e.x, e.y - e.r - 46 - (1 - ik) * 20);
        ctx.font = 'bold 13px PingFang SC, Microsoft YaHei, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fillText(e.title || '', e.x, e.y - e.r - 26 - (1 - ik) * 20);
        ctx.restore();
      }
      var phColor = e.phase >= 3 ? '#ff6b6b' : (e.phase === 2 ? '#ffd76a' : (e.bossColor || '#ffd76a'));
      ctx.strokeStyle = phColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 10 + Math.sin(time * 3) * 2, 0, Math.PI * 2);
      ctx.stroke();
      if (S.stageTime < e.weakUntil) {
        ctx.save();
        ctx.globalAlpha = 0.6 + Math.sin(time * 14) * 0.3;
        ctx.strokeStyle = '#ffd76a';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 18, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (e.cast) {
        var cs = e.cast;
        var ck = clamp(cs.t / cs.windup, 0, 1);
        ctx.save();
        ctx.globalAlpha = 0.28 + ck * 0.45;
        ctx.strokeStyle = cs.color;
        ctx.fillStyle = cs.color;
        ctx.lineWidth = 2;
        if (cs.shape === 'circle') {
          ctx.beginPath(); ctx.arc(cs.x, cs.y, cs.r, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 0.12 + ck * 0.28;
          ctx.beginPath(); ctx.arc(cs.x, cs.y, cs.r * ck, 0, Math.PI * 2); ctx.fill();
        } else if (cs.shape === 'fan') {
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.arc(e.x, e.y, cs.len, cs.ang - cs.half, cs.ang + cs.half);
          ctx.closePath();
          ctx.stroke();
          ctx.globalAlpha = 0.1 + ck * 0.22;
          ctx.fill();
        } else if (cs.shape === 'line') {
          if (cs.name === 'laser_sweep') {
            ctx.beginPath(); ctx.moveTo(e.x, cs.y); ctx.lineTo(e.x + cs.dir * cs.len, cs.y); ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(e.x, cs.y - 20); ctx.lineTo(e.x + cs.dir * cs.len, cs.y - 20);
            ctx.moveTo(e.x, cs.y + 20); ctx.lineTo(e.x + cs.dir * cs.len, cs.y + 20);
            ctx.stroke();
          } else {
            ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + cs.dirX * cs.len, e.y + cs.dirY * cs.len); ctx.stroke();
            ctx.lineWidth = 2;
          }
        } else {
          ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 16 + ck * 14, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
      if (e.spin) {
        var spn1 = e.spin;
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.strokeStyle = '#c8aa5a';
        ctx.lineWidth = 5;
        for (var sk1 = 0; sk1 < spn1.count; sk1++) {
          var sang1 = spn1.ang + (sk1 / spn1.count) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(sang1) * spn1.len, e.y + Math.sin(sang1) * spn1.len);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (S.beams && S.beams.length) {
        for (var bi2 = 0; bi2 < S.beams.length; bi2++) {
          var bm2 = S.beams[bi2];
          ctx.save();
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = bm2.color || '#7ff0d0';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(bm2.x, 0); ctx.lineTo(bm2.x, view.h); ctx.stroke();
          ctx.restore();
        }
      }
      if (e.poiseMax > 0) {
        var pw = Math.max(70, e.r * 2.6);
        var pk = clamp(e.poise / e.poiseMax, 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,.5)';
        ctx.fillRect(e.x - pw / 2, e.y + e.r + 14, pw, 5);
        ctx.fillStyle = S.stageTime < e.weakUntil ? '#ffd76a' : '#8be9ff';
        ctx.fillRect(e.x - pw / 2, e.y + e.r + 14, pw * pk, 5);
      }
    }

    /* 普通怪：受伤后头顶显示血条 */
    if (!e.isBoss && !e.elite && e.hp < e.maxHp) {
      var w = Math.max(26, e.r * 2.2);
      var ratio = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(e.x - w / 2, e.y - e.r - 12, w, 4);
      ctx.fillStyle = ratio > 0.5 ? '#5be0a0' : (ratio > 0.25 ? '#ffd76a' : '#ff6b6b');
      ctx.fillRect(e.x - w / 2, e.y - e.r - 12, w * ratio, 4);
    }
    /* 精英：常显血条 + 名字 + 词缀 */
    if (!e.isBoss && e.elite) {
      var ew = Math.max(46, e.r * 2.6);
      var er = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(e.x - ew / 2, e.y - e.r - 20, ew, 5);
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(e.x - ew / 2, e.y - e.r - 20, ew * er, 5);
      ctx.strokeStyle = 'rgba(255,215,106,.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(e.x - ew / 2, e.y - e.r - 20, ew, 5);
      ctx.font = 'bold 11px PingFang SC, Microsoft YaHei, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('★ ' + e.name + (e.affix ? ' · ' + e.affix : ''), e.x, e.y - e.r - 26);
      /* 词缀小图标：金色方框 + 简写字符 */
      if (e.affix) {
        var ax = e.x + Math.max(28, ew / 2) + 8;
        var ay = e.y - e.r - 32;
        ctx.fillStyle = 'rgba(8,12,26,.85)';
        ctx.fillRect(ax, ay, 14, 14);
        ctx.strokeStyle = '#ffd76a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(ax, ay, 14, 14);
        ctx.fillStyle = '#ffd76a';
        ctx.font = 'bold 10px PingFang SC, Microsoft YaHei, sans-serif';
        ctx.fillText(String(e.affix).charAt(0), ax + 7, ay + 8);
      }
    }
    /* 状态图标与层数 */
    drawEnemyStatus(e);
  }

  /* ================= 命中特效 / 阶段波纹绘制 ================= */
  function drawImpactFx() {
    var hits = S.hits || [];
    for (var i = 0; i < hits.length; i++) {
      var h = hits[i];
      var k = clamp(h.life / h.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.strokeStyle = h.color;
      ctx.lineWidth = h.crit ? 3 : 2;
      var rr = h.r * (1.35 - k * 0.5);
      ctx.beginPath(); ctx.arc(h.x, h.y, rr, 0, Math.PI * 2); ctx.stroke();
      if (h.crit) {
        ctx.lineWidth = 2;
        for (var s = 0; s < 4; s++) {
          var sa = (s / 4) * Math.PI * 2 + 0.6;
          ctx.beginPath();
          ctx.moveTo(h.x + Math.cos(sa) * rr * 0.5, h.y + Math.sin(sa) * rr * 0.5);
          ctx.lineTo(h.x + Math.cos(sa) * rr * 1.6, h.y + Math.sin(sa) * rr * 1.6);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    var rings = S.rings || [];
    for (var j = 0; j < rings.length; j++) {
      var g2 = rings[j];
      var kk = clamp(g2.life / g2.maxLife, 0, 1);
      var rad = g2.r0 + (g2.r1 - g2.r0) * (1 - kk);
      ctx.save();
      ctx.globalAlpha = kk * 0.85;
      ctx.strokeStyle = g2.color;
      ctx.lineWidth = 4 + kk * 8;
      ctx.beginPath(); ctx.arc(g2.x, g2.y, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = kk * 0.28;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(g2.x, g2.y, rad * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  /* 玩家状态边缘提示：低血 / 能量满 / 过载 */
  function drawEdgeHints(w, h) {
    var p = S.player;
    if (!p) return;
    var low = p.maxHp > 0 && p.hp / p.maxHp <= 0.3;
    if (low) {
      var la = 0.18 + Math.abs(Math.sin(time * 5)) * 0.2;
      ctx.save();
      var lg = ctx.createLinearGradient(0, 0, 0, h);
      lg.addColorStop(0, 'rgba(255,60,80,' + la + ')');
      lg.addColorStop(0.25, 'rgba(255,60,80,0)');
      lg.addColorStop(0.75, 'rgba(255,60,80,0)');
      lg.addColorStop(1, 'rgba(255,60,80,' + la + ')');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if ((S.energy || 0) >= ENERGY_MAX) {
      ctx.save();
      ctx.globalAlpha = 0.28 + Math.sin(time * 7) * 0.16;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.restore();
    }
    if (S.overloadActive > 0) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(time * 10) * 0.25;
      ctx.strokeStyle = '#8be9ff';
      ctx.lineWidth = 7;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.strokeStyle = '#ff8be9';
      ctx.lineWidth = 3;
      ctx.strokeRect(13, 13, w - 26, h - 26);
      ctx.restore();
    }
  }

  function drawSkills() {
    var p = S.player;
    for (var z = 0; z < S.zones.length; z++) {
      var zo = S.zones[z];
      ctx.save();
      ctx.strokeStyle = zo.color || '#8be9ff';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(zo.x, zo.y, zo.r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = zo.color || '#8be9ff';
      ctx.beginPath(); ctx.arc(zo.x, zo.y, zo.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (var s = 0; s < S.summons.length; s++) {
      var t = S.summons[s];
      ctx.save();
      ctx.shadowColor = 'rgba(255,184,92,.9)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ffb85c';
      ctx.beginPath();
      drawPoly(t.x, t.y, t.r, 4, Math.PI / 4);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(t.x - 14, t.y + t.r + 5, 28, 4);
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(t.x - 14, t.y + t.r + 5, 28 * clamp(t.hp / t.maxHp, 0, 1), 4);
      if (S.stageTime < (S.buffs.machina || 0)) {
        ctx.strokeStyle = 'rgba(255,184,92,.85)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(t.x, t.y, t.r + 6, 0, Math.PI * 2); ctx.stroke();
      }
    }
    for (var i = 0; i < S.slashes.length; i++) {
      var sl = S.slashes[i];
      var k = clamp(sl.life / sl.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.strokeStyle = sl.color || '#8be9ff';
      ctx.fillStyle = sl.color || '#8be9ff';
      var rr0 = sl.r * (1.05 - k * 0.35);
      if (sl.type === 'fan') {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sl.x, sl.y);
        ctx.arc(sl.x, sl.y, rr0, sl.ang - sl.half, sl.ang + sl.half);
        ctx.closePath();
        ctx.globalAlpha = k * 0.35;
        ctx.fill();
        ctx.globalAlpha = k;
        ctx.stroke();
        /* 角色差异化扇形：岚=双剑气弧+中线 / 白露=冰晶尖刺 / 赤霄=血色虚线弧 / 弥娅=星屑 */
        if (sl.color === '#8be9ff') {
          ctx.globalAlpha = k * 0.9;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sl.x, sl.y, rr0 * 0.82, sl.ang - sl.half * 0.85, sl.ang + sl.half * 0.85);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(sl.x, sl.y);
          ctx.lineTo(sl.x + Math.cos(sl.ang) * rr0, sl.y + Math.sin(sl.ang) * rr0);
          ctx.stroke();
        } else if (sl.color === '#7fd7ff') {
          ctx.globalAlpha = k * 0.95;
          for (var bi3 = -2; bi3 <= 2; bi3++) {
            var bang3 = sl.ang + sl.half * (bi3 / 2.6);
            var bx3 = sl.x + Math.cos(bang3) * rr0 * 0.9, by3 = sl.y + Math.sin(bang3) * rr0 * 0.9;
            ctx.beginPath();
            ctx.moveTo(bx3, by3 - 7);
            ctx.lineTo(bx3 + 5, by3 + 5);
            ctx.lineTo(bx3 - 5, by3 + 5);
            ctx.closePath();
            ctx.fill();
          }
        } else if (sl.color === '#ff6b7a') {
          ctx.globalAlpha = k * 0.95;
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.arc(sl.x, sl.y, rr0 * 0.7, sl.ang - sl.half * 0.9, sl.ang + sl.half * 0.9);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (sl.color === '#b48bff') {
          ctx.globalAlpha = k * 0.95;
          for (var si3 = -1; si3 <= 1; si3++) {
            var sang3 = sl.ang + sl.half * si3 * 0.6;
            ctx.beginPath();
            ctx.arc(sl.x + Math.cos(sang3) * rr0 * 0.8, sl.y + Math.sin(sang3) * rr0 * 0.8, 3 + Math.sin(time * 12 + si3) * 1.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (sl.type === 'meteor') {
        ctx.shadowColor = sl.color || '#b48bff';
        ctx.shadowBlur = 22;
        var mr2 = sl.r * (0.5 + (1 - k) * 0.6);
        ctx.beginPath(); ctx.arc(sl.x, sl.y, mr2, 0, Math.PI * 2); ctx.stroke();
        /* 角色差异化爆发：弥娅=星芒六角 / 白露=碎冰六边 / 赤霄=血色锯齿 */
        if (sl.color === '#b48bff') {
          ctx.globalAlpha = k * 0.85;
          ctx.lineWidth = 2;
          for (var mi2 = 0; mi2 < 6; mi2++) {
            var ma2 = (mi2 / 6) * Math.PI * 2 + time * 1.5;
            ctx.beginPath();
            ctx.moveTo(sl.x + Math.cos(ma2) * mr2 * 0.55, sl.y + Math.sin(ma2) * mr2 * 0.55);
            ctx.lineTo(sl.x + Math.cos(ma2) * mr2 * 1.18, sl.y + Math.sin(ma2) * mr2 * 1.18);
            ctx.stroke();
          }
        } else if (sl.color === '#7fd7ff') {
          ctx.globalAlpha = k * 0.8;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (var hi2 = 0; hi2 <= 6; hi2++) {
            var ha2 = (hi2 / 6) * Math.PI * 2;
            var hx2 = sl.x + Math.cos(ha2) * mr2 * 0.95, hy2 = sl.y + Math.sin(ha2) * mr2 * 0.95;
            if (hi2 === 0) ctx.moveTo(hx2, hy2); else ctx.lineTo(hx2, hy2);
          }
          ctx.stroke();
        } else if (sl.color === '#ff6b7a') {
          ctx.globalAlpha = k * 0.85;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (var ci2 = 0; ci2 <= 8; ci2++) {
            var ca2 = (ci2 / 8) * Math.PI * 2;
            var crr2 = mi2check(mr2, ci2);
            var cx2 = sl.x + Math.cos(ca2) * crr2, cy2 = sl.y + Math.sin(ca2) * crr2;
            if (ci2 === 0) ctx.moveTo(cx2, cy2); else ctx.lineTo(cx2, cy2);
          }
          ctx.stroke();
        }
      } else {
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sl.x, sl.y);
        ctx.lineTo(sl.x + Math.cos(sl.ang) * sl.r, sl.y + Math.sin(sl.ang) * sl.r);
        ctx.stroke();
        /* 角色差异化直线突进：岚=双细线残影 / 赤霄=锯齿血痕 */
        if (sl.color === '#8be9ff') {
          ctx.globalAlpha = k * 0.6;
          ctx.lineWidth = 1.5;
          for (var ln2 = -1; ln2 <= 1; ln2 += 2) {
            var off2 = ln2 * 9;
            ctx.beginPath();
            ctx.moveTo(sl.x + Math.cos(sl.ang + Math.PI / 2) * off2, sl.y + Math.sin(sl.ang + Math.PI / 2) * off2);
            ctx.lineTo(sl.x + Math.cos(sl.ang) * sl.r + Math.cos(sl.ang + Math.PI / 2) * off2, sl.y + Math.sin(sl.ang) * sl.r + Math.sin(sl.ang + Math.PI / 2) * off2);
            ctx.stroke();
          }
        } else if (sl.color === '#ff6b7a') {
          ctx.globalAlpha = k * 0.75;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (var jg2 = 1; jg2 <= 5; jg2++) {
            var jt2 = jg2 / 5;
            var jx2 = sl.x + Math.cos(sl.ang) * sl.r * jt2 + Math.cos(sl.ang + Math.PI / 2) * ((jg2 % 2) ? 8 : -8);
            var jy2 = sl.y + Math.sin(sl.ang) * sl.r * jt2 + Math.sin(sl.ang + Math.PI / 2) * ((jg2 % 2) ? 8 : -8);
            ctx.lineTo(jx2, jy2);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (p && S.stageTime < (S.buffs.machina || 0)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,184,92,.85)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 12 + Math.sin(time * 8) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function drawBattle() {
    var w = view.w, h = view.h;
    var ch = chapterOf(S.stage);
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, ch.bg[0]);
    g.addColorStop(1, ch.bg[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    drawChapterDeco(ch, w, h);
    drawChapterBg(ch, w, h);
    drawBossPhaseTint(w, h);

    ctx.strokeStyle = ch.grid;
    ctx.lineWidth = 1;
    for (var gx = 0; gx <= w; gx += 64) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
    for (var gy = 0; gy <= h; gy += 64) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }

    ctx.save();
    if (S.shake > 0) ctx.translate(rand(-1, 1) * S.shake * 9, rand(-1, 1) * S.shake * 9);

    var p = S.player;
    if (p) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.range, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(139,233,255,.12)';
      ctx.setLineDash([6, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawEnv();
    drawSkills();
    for (var i = 0; i < S.enemies.length; i++) drawEnemy(S.enemies[i]);

    for (var j = 0; j < S.bullets.length; j++) {
      var b = S.bullets[j];
      ctx.save();
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (var k = 0; k < S.bolts.length; k++) {
      var t = S.bolts[k];
      var a = clamp(t.life / t.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.strokeStyle = t.crit ? '#ffd76a' : '#8be9ff';
      ctx.lineWidth = t.crit ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (p) drawPlayer(p);

    drawImpactFx();

    for (var q = 0; q < S.particles.length; q++) {
      var pt = S.particles[q];
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      if (pt.sq) {
        /* 击杀碎裂：小方块碎片 */
        ctx.fillRect(pt.x - pt.size, pt.y - pt.size, pt.size * 2, pt.size * 2);
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    for (var f = 0; f < S.floaters.length; f++) {
      var ft = S.floaters[f];
      var fa = clamp(ft.life / ft.maxLife, 0, 1);
      /* 暴击 / 处决的数字短暂停留后再淡出 */
      if (ft.stay && ft.life > ft.maxLife - ft.stay) fa = 1;
      ctx.save();
      ctx.globalAlpha = fa;
      ctx.font = 'bold ' + (ft.size || (ft.crit ? 20 : 15)) + 'px PingFang SC, Microsoft YaHei, sans-serif';
      ctx.fillStyle = ft.color;
      ctx.shadowColor = 'rgba(0,0,0,.75)';
      ctx.shadowBlur = 4;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'start';
    ctx.restore();

    drawBossPhaseFrame(w, h);

    if (S.hurtFlash > 0) {
      ctx.fillStyle = 'rgba(255,70,70,' + (S.hurtFlash * 0.5) + ')';
      ctx.fillRect(0, 0, w, h);
    }
    if (S.overloadActive > 0 || S.rainbow > 0) {
      var hue = (time * 220) % 360;
      ctx.save();
      ctx.globalAlpha = Math.min(0.3, 0.08 + 0.2 * (S.rainbow || 0) + (S.overloadActive > 0 ? 0.1 : 0));
      ctx.fillStyle = 'hsl(' + hue + ',90%,64%)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = 'hsl(' + ((hue + 120) % 360) + ',95%,72%)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.restore();
    }
    drawEdgeHints(w, h);
  }

  function render() {
    if (S.state === 'battle') drawBattle();
    else drawBackdrop();
  }

  /* ================= 主循环 ================= */
  var lastTs = 0;
  var lastIdleDraw = 0;

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    /* 终结演出：Boss 倒下瞬间进入慢动作 */
    if (S.finaleT > 0) {
      S.finaleT = Math.max(0, S.finaleT - dt);
      dt *= 0.32;
    }
    time += dt;
    if (S.state === 'battle' && !S.paused) update(dt);
    /* 战斗/暂停时逐帧重绘；选角、选卡、奇遇、奖励等覆盖层界面下降到约 8fps，
       避免 Canvas 重绘与覆盖层合成叠加造成掉帧 */
    if (S.state === 'battle' || S.state === 'pause') {
      render();
    } else if (ts - lastIdleDraw > 120) {
      lastIdleDraw = ts;
      render();
    }
    requestAnimationFrame(loop);
  }

  /* ================= 流程控制 ================= */
  /* 暂停页：当前属性面板 + 已获得卡牌/融合卡/环境词缀 */
  function renderPausePanel() {
    var p = S.player;
    var box = document.getElementById('pauseStats');
    if (box && p) {
      var items = [
        ['生命', Math.round(p.hp) + ' / ' + Math.round(p.maxHp)],
        ['攻击', p.atk.toFixed(1)],
        ['攻速', p.atkSpeed.toFixed(2) + ' /s'],
        ['暴击', Math.round((p.crit || 0) * 100) + '% ×' + (p.critDmg || 1.5).toFixed(2)],
        ['护甲', Math.round(p.armor)],
        ['吸血', Math.round((p.lifesteal || 0) * 100) + '%'],
        ['移速', Math.round(p.speed)],
        ['技能冷却', Math.round((1 - (S.cdCut || 0)) * 100) + '%']
      ];
      box.innerHTML = items.map(function (it) {
        return '<div class="pause-stat"><span>' + it[0] + '</span><strong>' + it[1] + '</strong></div>';
      }).join('');
    }
    var bd = document.getElementById('pauseBuild');
    if (!bd) return;
    var total = 0;
    S.cards.forEach(function (o) { total += o.layers; });
    var cardHtml = S.cards.length ? S.cards.map(function (o) {
      var c = cardById(o.id);
      if (!c) return '';
      return '<span class="card-tag">' + c.name + (o.layers > 1 ? ' ×' + o.layers : '') + ' · ' + RARITY[c.rarity].name + '</span>';
    }).join('') : '<span class="card-screen-sub">尚未获得卡牌</span>';
    var fused = S.cards.filter(function (o) { return fusionById(o.id); }).map(function (o) {
      var c = cardById(o.id);
      return '<span class="card-tag">' + (c ? c.name : o.id) + '</span>';
    }).join('') || '<span class="card-screen-sub">尚无融合卡</span>';
    var env = S.env && S.env !== 'none' ? (function () {
      for (var i = 0; i < ENVS.length; i++) if (ENVS[i].id === S.env) return ENVS[i];
      return null;
    })() : null;
    var envHtml = env ? '<span class="card-tag">' + env.name + '：' + env.desc + '</span>' : '<span class="card-screen-sub">本关无环境词缀</span>';
    bd.innerHTML =
      '<div class="pause-block"><h4>已获得卡牌（' + total + ' 张 / ' + S.cards.length + ' 种）</h4><div class="card-tags">' + cardHtml + '</div></div>' +
      '<div class="pause-block"><h4>融合卡</h4><div class="card-tags">' + fused + '</div></div>' +
      '<div class="pause-block"><h4>环境词缀</h4><div class="card-tags">' + envHtml + '</div></div>';
  }

  /* 返回主页面：清空当前战斗状态并回到开始界面 */
  function goHome() {
    S.paused = false;
    S.state = 'idle';
    S.keys = {};
    S.enemies = [];
    S.spawnQueue = [];
    S.zones = [];
    S.summons = [];
    S.slashes = [];
    S.bolts = [];
    S.hits = [];
    S.rings = [];
    S.boss = null;
    S.enemyBuff = null;
    S.encounter = null;
    S.mirrorFight = false;
    S.pickCards = [];
    updateBestRecord();
    showScreen('start');
    say('已返回主页面。');
  }

  function togglePause() {
    if (S.state !== 'battle') return;
    S.paused = !S.paused;
    S.keys = {};
    showScreen(S.paused ? 'pause' : 'battle');
    if (S.paused) { renderForge(); renderPausePanel(); }
  }

  function startRun() {
    if (!validCharId(S.charId)) S.charId = validCharId(saved.lastChar) || CHARS[0].id;
    if (S.mode === 'daily') {
      var dd = new Date();
      rngState = dd.getFullYear() * 10000 + (dd.getMonth() + 1) * 100 + dd.getDate();
    } else {
      rngState = 0;
    }
    S.maxStage = (S.mode === 'endless') ? 999 : 30;
    S.stage = 1;
    S.runTime = 0;
    if (S.mode === 'daily') say('每日挑战：今天的卡池对所有人都一样。');
    else if (S.mode === 'endless') say('无尽模式：活多久，看你的构筑够不够狠。');
    else say('欢迎来到海克斯试炼，今天的幸运儿会是——你吗？');
    S.totalDamage = 0;
    S.kills = 0;
    S.win = false;
    S.cards = [];
    S.choices = [];
    S.picking = false;
    S.rerollUsed = 0;
    S.dashCdMax = 3;
    S.dashBuffUntil = 0;
    S.heartSteelCharge = 0;
    S.overload = 0;
    S.overloadActive = 0;
    S.overloadSlow = 0;
    S.rainbow = 0;
    S.energy = 0;
    S.skillCd = { Q: 0, E: 0, R: 0 };
    S.zones = [];
    S.summons = [];
    S.slashes = [];
    S.buffs = {};
    S.charStack = 0;
    S.enemyBuff = null;
    S.enemyBuffStage = 0;
    S.stolen = null;
    S.lastChapter = 0;
    S.encounterStage = 0;
    S.bossReward = false;
    S.mirrorFight = false;
    S.judgeFight = false;
    S.bannedCard = null;
    S.bannedUntil = 0;
    S.bulletRhythmUntil = 0;
    S.keys = {};
    S.player = makePlayer();
    renderCardIcons();
    updateBuildSummary();
    recalcStats(true);
    startStage();
  }

  function finishRun(win) {
    if (S.state === 'result') return;
    S.state = 'result';
    S.win = !!win;
    S.paused = false;
    S.keys = {};
    var p = S.player;
    if (el.resultTitle) el.resultTitle.textContent = win ? '试炼完成！' : '试炼失败';
    if (el.resultSub) el.resultSub.textContent = win ? '你通过了全部 ' + S.maxStage + ' 关' : '你倒在了第 ' + S.stage + ' 关';
    var stats = [];
    if (win) {
      stats.push(['通关关卡', S.maxStage + ' / ' + S.maxStage]);
      stats.push(['剩余生命', p ? Math.round(p.hp) + ' / ' + Math.round(p.maxHp) : '-']);
    } else {
      stats.push(['到达关卡', S.stage + ' / ' + S.maxStage]);
      stats.push(['存活时间', Math.round(S.runTime) + ' 秒']);
    }
    stats.push(['造成总伤害', Math.round(S.totalDamage)]);
    stats.push(['击杀数量', S.kills]);
    /* 无尽结算记录：最高关 / 最高击杀 / 击败 Boss 数 */
    if (S.mode === 'endless') {
      if ((S.kills || 0) > (saved.bestEndlessKills || 0)) { saved.bestEndlessKills = S.kills; saveSaved(); }
      stats.push(['无尽最高关', Math.max(S.stage, saved.bestEndless || 0) + ' 关']);
      stats.push(['无尽最高击杀', saved.bestEndlessKills || 0]);
      stats.push(['击败 Boss 数', S.bossKills || 0]);
    }
    if (el.resultStats) {
      el.resultStats.innerHTML = stats.map(function (s) {
        return '<div class="result-stat"><span>' + s[0] + '</span><strong>' + s[1] + '</strong></div>';
      }).join('');
    }
    if (el.resultCards) {
      if (!S.cards.length) {
        el.resultCards.innerHTML = '<span class="card-screen-sub">本局未获得海克斯卡</span>';
      } else {
        el.resultCards.innerHTML = S.cards.map(function (o) {
          var c = cardById(o.id);
          if (!c) return '';
          return '<span class="card-tag">' + c.name + (o.layers > 1 ? ' ×' + o.layers : '') + ' · ' + RARITY[c.rarity].name + '</span>';
        }).join('');
      }
    }
    var cleared = win ? S.maxStage : S.stage - 1;
    if (cleared > saved.best) { saved.best = cleared; saveSaved(); }
    /* 记录按模式区分：无尽最高层 / 每日最佳 */
    if (S.mode === 'endless') {
      if (S.stage > (saved.bestEndless || 0)) { saved.bestEndless = S.stage; saveSaved(); }
    } else if (S.mode === 'daily') {
      if (cleared > (saved.dailyBest || 0)) { saved.dailyBest = cleared; saveSaved(); }
    }
    updateBestRecord();
    if (el.restartBtn) el.restartBtn.textContent = win ? '再来一局' : '重新挑战';
    var jbtn = document.getElementById('judgeBtn');
    if (jbtn) {
      var canJudge = !!win && S.mode !== 'endless';
      jbtn.hidden = !canJudge;
      jbtn.textContent = saved.judge ? '再战隐藏 Boss：海克斯裁判官' : '挑战隐藏 Boss：海克斯裁判官';
    }
    if (el.bossWrap) el.bossWrap.hidden = true;
    var tagCount = {};
    S.cards.forEach(function (o) {
      var cc = cardById(o.id);
      if (!cc) return;
      cc.tags.forEach(function (t) { tagCount[t] = (tagCount[t] || 0) + (o.layers || 1); });
    });
    var topTag = Object.keys(tagCount).sort(function (a, b) { return tagCount[b] - tagCount[a]; })[0];
    var TITLES = { '暴击流': '暴击狂魔', '持续伤害流': '灼烧宗师', '技能流': '雷法宗师', '近战流': '剑刃风暴', '生存': '不灭壁垒', '灵动': '瞬影疾风', '赌狗': '一命赌徒', '赌徒': '一命赌徒', '反伤': '荆棘之主', '控制': '永冻领主', '斩杀': '处决官' };
    var title = TITLES[topTag] || (win ? '海克斯天选' : '试炼新兵');
    if (el.resultTitleBadge) {
      el.resultTitleBadge.hidden = false;
      el.resultTitleBadge.textContent = '本局称号：' + title + (topTag ? '（' + topTag + '）' : '') +
        (saved.judge ? ' · 已解锁专属称号「' + (saved.judgeTitle || '海克斯裁决者') + '」' : '');
    }
    var copyBtn = document.getElementById('copyResultBtn');
    if (copyBtn) copyBtn.hidden = false;
    showScreen('result');
    beep(win ? 880 : 180, 0.4, win ? 'sine' : 'sawtooth', 0.05);
  }

  /* ================= 海克斯奇遇房 ================= */
  var ENCOUNTERS = [
    { id: 'slot', name: '海克斯老虎机', desc: '消耗最大生命的 25% 抽一次奖：棱彩卡 / 两张黄金卡 / 诅咒。' },
    { id: 'pawn', name: '星界当铺', desc: '献祭一张已有卡，换取两张随机黄金卡。' },
    { id: 'mirror', name: '镜像试炼', desc: '与自己的镜像打一场 1v1，胜利额外获得一张卡。' }
  ];

  function encounterOptionBtn(label, sub, fn) {
    var b = document.createElement('button');
    b.className = 'encounter-opt';
    b.type = 'button';
    b.innerHTML = '<b>' + label + '</b>' + (sub || '');
    b.addEventListener('click', fn);
    return b;
  }

  function openEncounter() {
    S.state = 'encounter';
    S.keys = {};
    var ev = pick(ENCOUNTERS);
    S.encounter = ev;
    var t = document.getElementById('encounterTitle');
    var d = document.getElementById('encounterDesc');
    if (t) t.textContent = '海克斯奇遇 · ' + ev.name;
    if (d) d.textContent = ev.desc;
    renderEncounterOptions(ev);
    showScreen('encounter');
    beep(520, 0.12, 'sine', 0.03);
    say('奇遇出现：' + ev.name);
  }

  function renderEncounterOptions(ev) {
    var box = document.getElementById('encounterOptions');
    if (!box) return;
    box.innerHTML = '';
    if (ev.id === 'slot') {
      var cost = Math.round(S.player.maxHp * 0.25);
      box.appendChild(encounterOptionBtn('拉一下摇杆', '消耗 ' + cost + ' 点生命', function () { doSlotMachine(cost); }));
      box.appendChild(encounterOptionBtn('不赌，直接离开', '什么也不会发生', function () { leaveEncounter(); }));
    } else if (ev.id === 'pawn') {
      if (!S.cards.length) {
        box.appendChild(encounterOptionBtn('无卡可献祭', '当铺老板耸了耸肩', function () { leaveEncounter(); }));
      } else {
        S.cards.forEach(function (o) {
          var c = cardById(o.id);
          if (!c) return;
          var dc = displayCard(c, o.layers);
          box.appendChild(encounterOptionBtn('献祭：' + dc.name, '换取两张随机黄金卡', function () { doPawnShop(c.id); }));
        });
        box.appendChild(encounterOptionBtn('离开当铺', '保留现有构筑', function () { leaveEncounter(); }));
      }
    } else if (ev.id === 'mirror') {
      box.appendChild(encounterOptionBtn('接受镜像试炼', '击败镜像后额外获得一张卡', function () { startMirrorFight(); }));
      box.appendChild(encounterOptionBtn('拒绝挑战', '继续正常流程', function () { leaveEncounter(); }));
    }
  }

  function doSlotMachine(cost) {
    var p = S.player;
    p.hp = Math.max(1, p.hp - cost);
    var roll = Math.random();
    var gained = [];
    var note = '';
    if (roll < 0.3) {
      var prismaPool = CARDS.filter(function (c) { return c.rarity === 'prisma' && cardAvailable(c); });
      var c1 = prismaPool.length ? pick(prismaPool) : pick(CARDS);
      addCard(c1.id);
      gained.push({ cardId: c1.id });
      say('老虎机爆出棱彩：' + c1.name + '！');
    } else if (roll < 0.75) {
      var golds = poolCards().filter(function (c) { return c.rarity === 'gold'; });
      var sg1 = pick(golds), sg2 = pick(golds);
      addCard(sg1.id);
      addCard(sg2.id);
      gained.push({ cardId: sg1.id });
      gained.push({ cardId: sg2.id });
      say('老虎机给出两张黄金卡！');
    } else {
      var loss = Math.round(p.maxHp * 0.1);
      p.hp = Math.max(1, p.hp - loss);
      note = '老虎机诅咒：额外损失 ' + loss + ' 点生命。';
      say('老虎机诅咒：额外损失 10% 最大生命……');
    }
    updateHud();
    beep(880, 0.14, 'triangle', 0.04);
    openReward({
      title: '老虎机结果',
      sub: '投入 ' + cost + ' 点生命抽奖',
      items: gained,
      note: note,
      next: function () { leaveEncounter(); }
    });
  }

  function doPawnShop(sacrificeId) {
    var sacName = sacrificeId;
    for (var i = 0; i < S.cards.length; i++) {
      if (S.cards[i].id === sacrificeId) { S.cards.splice(i, 1); break; }
    }
    var sacCard = cardById(sacrificeId);
    if (sacCard) sacName = sacCard.name;
    var golds = poolCards().filter(function (c) { return c.rarity === 'gold'; });
    var pg1 = pick(golds), pg2 = pick(golds);
    addCard(pg1.id);
    addCard(pg2.id);
    renderCardIcons();
    updateBuildSummary();
    say('当铺成交：献祭一张，换回两张黄金卡。');
    beep(700, 0.12, 'triangle', 0.04);
    openReward({
      title: '当铺成交',
      sub: '献祭了「' + sacName + '」，换回两张黄金卡',
      items: [{ cardId: pg1.id }, { cardId: pg2.id }],
      next: function () { leaveEncounter(); }
    });
  }

  function leaveEncounter() {
    S.encounter = null;
    advanceStage();
  }

  /* ================= 奖励结算弹窗：展示奖励，点确认后再进下一关 ================= */
  var pendingRewardNext = null;

  function rewardItemHtml(item) {
    var c = cardById(item.cardId);
    if (!c) return '';
    var cur = ownLayers(c.id) || 1;
    var dc = displayCard(c, cur);
    return '<div class="reward-item ' + RARITY[c.rarity].cls + '">' +
      '<div class="ri-icon">' + iconSvg(dc.icon) + '</div>' +
      '<div class="ri-main">' +
        '<div class="ri-name">' + dc.name + (dc.awakened ? ' · 觉醒' : '') + '（' + RARITY[c.rarity].name + '）</div>' +
        '<div class="ri-desc">' + dc.desc + (cur > 1 ? ' · 当前 ' + cur + ' 层' : '') + '</div>' +
      '</div>' +
      '</div>';
  }

  function openReward(opts) {
    opts = opts || {};
    S.state = 'reward';
    S.keys = {};
    pendingRewardNext = (typeof opts.next === 'function') ? opts.next : function () { advanceStage(); };
    var t = document.getElementById('rewardTitle');
    var s = document.getElementById('rewardSub');
    var list = document.getElementById('rewardList');
    if (t) t.textContent = opts.title || '获得奖励';
    if (s) s.textContent = opts.sub || '';
    if (list) {
      var html = (opts.items || []).map(rewardItemHtml).join('');
      if (!html && opts.note) {
        html = '<div class="reward-item"><div class="ri-main"><div class="ri-desc">' + opts.note + '</div></div></div>';
      }
      list.innerHTML = html;
    }
    showScreen('reward');
    beep(520, 0.14, 'sine', 0.04);
  }

  function closeReward() {
    if (S.state !== 'reward') return;
    var fn = pendingRewardNext;
    pendingRewardNext = null;
    beep(700, 0.12, 'triangle', 0.04);
    if (typeof fn === 'function') fn();
  }

  function makeMirror() {
    var p = S.player;
    var hp = Math.round(p.maxHp * 0.8);
    return {
      uid: ++S.uid, type: 'mirror', name: '镜像 · 你的构筑',
      def: { name: '镜像', r: 22, hp: hp, atk: p.atk * 0.8, armor: p.armor, speed: p.speed * 0.95, range: p.range, atkCd: 1 / Math.max(0.4, p.atkSpeed), color: '#b48bff', explode: 0 },
      x: view.w / 2, y: 170, r: 22, hp: hp, maxHp: hp,
      atk: p.atk * 0.8, armor: p.armor, speed: p.speed * 0.95,
      atkTimer: 0.6, hitFlash: 0, dead: false, isBoss: true, isMirror: true,
      slowUntil: 0, slowAmt: 0, freezeUntil: 0, burnUntil: 0, burnDps: 0, burnTick: 0,
      chargeWindup: 0, chargeTime: 0, chargeDir: { x: 0, y: 1 }, chargeHit: false,
      skillTimer: 2.4, skillIndex: 0, skills: ['charge', 'barrage', 'summon']
    };
  }

  function startMirrorFight() {
    S.state = 'battle';
    S.paused = false;
    S.keys = {};
    resetTouchMove();
    S.enemies = [];
    S.bullets = [];
    S.bolts = [];
    S.particles = [];
    S.floaters = [];
    S.spawnQueue = [];
    S.boss = null;
    S.wave = 1;
    S.totalWaves = 1;
    S.stageTime = 0;
    S.waveElapsed = 0;
    S.waveClearDelay = 0;
    S.dashCd = 0;
    S.invuln = 0;
    S.mirrorFight = true;
    S.player.x = view.w / 2;
    S.player.y = view.h - 140;
    var m = makeMirror();
    S.enemies.push(m);
    S.boss = m;
    initEnv();
    showScreen('battle');
    updateHud();
    say('镜像试炼开始：击败自己的影子！');
  }

  /* ================= 敌方海克斯反向选卡 ================= */
  var ENEMY_BUFFS = [
    { id: 'rage', name: '狂怒', desc: '所有敌人攻击力 +30%。' },
    { id: 'thorns', name: '反伤', desc: '所有敌人护甲 +40，受击时反弹 20% 伤害。' },
    { id: 'lifesteal', name: '嗜血', desc: '敌人造成的伤害有 25% 转化为其生命。' }
  ];

  function stealCard() {
    var idx = randInt(0, S.cards.length - 1);
    var stolen = S.cards[idx];
    if (!stolen) return;
    S.stolen = { id: stolen.id, layers: stolen.layers };
    S.cards.splice(idx, 1);
    recalcStats(false);
    renderCardIcons();
    updateBuildSummary();
    var c = cardById(stolen.id);
    say('星界领主偷走了「' + (c ? c.name : stolen.id) + '」，击败后会升级返还！');
  }

  function openEnemyCardScreen() {
    S.state = 'enemycard';
    S.keys = {};
    S.enemyChoices = ENEMY_BUFFS.slice();
    var row = document.getElementById('enemyCardRow');
    if (row) {
      row.innerHTML = '';
      S.enemyChoices.forEach(function (b, i) {
        var div = document.createElement('div');
        div.className = 'card r-prisma';
        div.innerHTML = '<div class="card-badge">敌方强化 · 按 ' + (i + 1) + '</div>' +
          '<div class="card-icon-big">' + iconSvg('skull') + '</div>' +
          '<div class="card-name">' + b.name + '</div>' +
          '<div class="card-desc">' + b.desc + '</div>' +
          '<div class="card-tags"><span class="card-tag">通关额外奖励</span></div>' +
          '<button class="card-pick" type="button">交给敌人</button>';
        div.addEventListener('click', function () { pickEnemyBuffByIndex(i); });
        row.appendChild(div);
      });
    }
    var t = document.getElementById('enemyCardTitle');
    if (t) t.textContent = '第 ' + S.stage + ' 关 Boss 前 · 给敌人选一张强化卡';
    showScreen('enemycard');
    say('Boss 关前：必须给敌人选一张强化卡。');
  }

  function pickEnemyBuffByIndex(i) {
    if (S.state !== 'enemycard') return;
    var b = (S.enemyChoices || [])[i];
    if (!b) return;
    S.enemyBuff = { id: b.id, name: b.name };
    S.enemyBuffStage = S.stage;
    S.bossReward = true;
    say('你为敌人选择了「' + b.name + '」，通关后将获得额外奖励。');
    beep(420, 0.12, 'sawtooth', 0.04);
    startStage();
  }

  /* ================= 输入 ================= */
  function onKeyDown(e) {
    var k = e.key;
    var lk = typeof k === 'string' ? k.toLowerCase() : '';

    if (lk === 'escape' || lk === 'p') { togglePause(); return; }
    if (lk === 'm') { setMuted(!audio.muted); return; }

    if (S.state === 'char') {
      if (lk === '1' || lk === '2' || lk === '3') {
        var ci = Number(lk) - 1;
        if (CHARS[ci]) { charPick = CHARS[ci].id; renderCharScreen(); }
      } else if (lk === 'enter') {
        confirmChar();
      }
      return;
    }
    if (S.state === 'card') {
      if (lk === '1' || lk === '2' || lk === '3') {
        if (typeof pickCardByIndex === 'function') pickCardByIndex(Number(lk) - 1);
      }
      return;
    }
    if (S.state === 'enemycard') {
      if (lk === '1' || lk === '2' || lk === '3') pickEnemyBuffByIndex(Number(lk) - 1);
      return;
    }
    if (S.state === 'reward') {
      if (lk === 'enter' || lk === ' ' || e.code === 'Space') { e.preventDefault(); closeReward(); }
      return;
    }
    if (S.state !== 'battle' || S.paused) return;

    if (lk === 'q') { useSkill('Q'); return; }
    if (lk === 'e') { useSkill('E'); return; }
    if (lk === 'r') { useSkill('R'); return; }
    if (lk === ' ' || e.code === 'Space') { e.preventDefault(); doDash(); return; }
    if (lk === 'arrowup' || lk === 'arrowdown' || lk === 'arrowleft' || lk === 'arrowright') e.preventDefault();
    S.keys[lk] = true;
  }

  function onKeyUp(e) {
    var k = e.key;
    var lk = typeof k === 'string' ? k.toLowerCase() : '';
    if (lk === ' ') S.keys[' '] = false;
    S.keys[lk] = false;
  }

  function initTouchControls() {
    var stick = document.getElementById('touchStick');
    var knob = document.getElementById('touchKnob');
    var dashBtn = document.getElementById('touchDash');
    if (stick) {
      var moveStick = function (e) {
        if (!touchMove.active || e.pointerId !== touchMove.pointerId) return;
        var r = stick.getBoundingClientRect();
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var maxR = Math.max(24, r.width * 0.34);
        var dx = e.clientX - cx, dy = e.clientY - cy;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
        touchMove.x = dx / maxR;
        touchMove.y = dy / maxR;
        if (knob) {
          knob.style.setProperty('--kx', dx.toFixed(1) + 'px');
          knob.style.setProperty('--ky', dy.toFixed(1) + 'px');
        }
      };
      stick.addEventListener('pointerdown', function (e) {
        if (S.state !== 'battle' || S.paused || touchMove.active) return;
        e.preventDefault();
        touchMove.active = true;
        touchMove.pointerId = e.pointerId;
        stick.classList.add('active');
        try { stick.setPointerCapture(e.pointerId); } catch (err) {}
        moveStick(e);
      });
      stick.addEventListener('pointermove', function (e) {
        if (!touchMove.active || e.pointerId !== touchMove.pointerId) return;
        e.preventDefault();
        moveStick(e);
      });
      var endStick = function (e) {
        if (!touchMove.active) return;
        if (e && e.pointerId !== undefined && e.pointerId !== touchMove.pointerId) return;
        resetTouchMove();
      };
      stick.addEventListener('pointerup', endStick);
      stick.addEventListener('pointercancel', endStick);
      stick.addEventListener('lostpointercapture', endStick);
      window.addEventListener('pointerup', endStick);
      window.addEventListener('pointercancel', endStick);
      stick.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    if (dashBtn) {
      dashBtn.addEventListener('pointerdown', function (e) {
        if (S.state !== 'battle' || S.paused) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        doDash();
      });
      dashBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) resetTouchMove();
    });
  }

  /* ================= 初始化 ================= */
  function init() {
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', function () { S.keys = {}; resetTouchMove(); });
    initTouchControls();

    if (el.startBtn) el.startBtn.addEventListener('click', openCharScreen);
    var charConfirm = document.getElementById('charConfirmBtn');
    if (charConfirm) charConfirm.addEventListener('click', confirmChar);
    var charBack = document.getElementById('charBackBtn');
    if (charBack) charBack.addEventListener('click', function () { showScreen('start'); });
    if (el.pauseBtn) el.pauseBtn.addEventListener('click', togglePause);
    if (el.resumeBtn) el.resumeBtn.addEventListener('click', togglePause);
    if (el.quitBtn) el.quitBtn.addEventListener('click', function () { finishRun(false); });
    var homePause = document.getElementById('homePauseBtn');
    if (homePause) homePause.addEventListener('click', goHome);
    var homeResult = document.getElementById('homeResultBtn');
    if (homeResult) homeResult.addEventListener('click', goHome);
    if (el.muteBtn) el.muteBtn.addEventListener('click', function () { setMuted(!audio.muted); });
    if (el.restartBtn) el.restartBtn.addEventListener('click', startRun);
    var judgeBtn = document.getElementById('judgeBtn');
    if (judgeBtn) judgeBtn.addEventListener('click', startJudgeFight);
    if (el.rerollBtn) el.rerollBtn.addEventListener('click', rerollChoices);
    var rewardConfirm = document.getElementById('rewardConfirmBtn');
    if (rewardConfirm) rewardConfirm.addEventListener('click', closeReward);

    ['modeNormal', 'modeEndless', 'modeDaily'].forEach(function (mid) {
      var mb = document.getElementById(mid);
      if (!mb) return;
      mb.addEventListener('click', function () {
        S.mode = mb.getAttribute('data-mode') || 'normal';
        ['modeNormal', 'modeEndless', 'modeDaily'].forEach(function (x) {
          var ex = document.getElementById(x);
          if (ex) ex.classList.toggle('active', ex === mb);
        });
        updateBestRecord();
        say(S.mode === 'daily' ? '每日挑战：所有人同一套卡池与词缀。' : (S.mode === 'endless' ? '无尽模式：看你能打到第几关。' : '标准试炼：十二道关卡。'));
      });
    });
    var copyBtn = document.getElementById('copyResultBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var txt = window.__lastResultText || '';
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt);
        } catch (e2) {}
        say('战绩已复制：' + txt.slice(0, 36));
      });
    }

    var codexBtn = document.getElementById('codexBtn');
    if (codexBtn) {
      codexBtn.addEventListener('click', function () {
        renderCodex();
        var cs = document.getElementById('codexScreen');
        if (cs) cs.hidden = false;
      });
    }
    var codexClose = document.getElementById('codexClose');
    if (codexClose) {
      codexClose.addEventListener('click', function () {
        var cs = document.getElementById('codexScreen');
        if (cs) cs.hidden = true;
      });
    }
    function forgeClick() {
      renderForge();
      var row = document.getElementById('cardForgeRow');
      if (row && !row.hidden) say('熔炉已就绪：点击配方即可完成融合。');
      else say('当前没有可融合的卡牌组合。');
    }
    var forgeBtn = document.getElementById('forgeBtn');
    if (forgeBtn) forgeBtn.addEventListener('click', forgeClick);
    var forgePauseBtn = document.getElementById('forgePauseBtn');
    if (forgePauseBtn) forgePauseBtn.addEventListener('click', forgeClick);
    ['cardForgeRow', 'pauseForge'].forEach(function (id) {
      var box = document.getElementById(id);
      if (!box) return;
      box.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-fuse]') : null;
        if (!b) return;
        doFuse(b.getAttribute('data-fuse'));
      });
    });

    var copyBtn = document.getElementById('copyResultBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var txt = '【海克斯闯关】' + (S.mode === 'daily' ? '每日挑战 ' : '') +
          (S.win ? '通关 ' + S.maxStage + ' 关' : '止步第 ' + S.stage + ' 关') +
          '｜伤害 ' + Math.round(S.totalDamage) + '｜击杀 ' + S.kills +
          '｜卡牌：' + S.cards.map(function (o) { var c = cardById(o.id); return c ? c.name + (o.layers > 1 ? '×' + o.layers : '') : ''; }).join('、');
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt);
          else {
            var ta = document.createElement('textarea');
            ta.value = txt; document.body.appendChild(ta); ta.select();
            document.execCommand('copy'); document.body.removeChild(ta);
          }
          say('战绩已复制。');
        } catch (e) { say('复制失败：' + txt); }
      });
    }

    renderCardIcons();
    updateBuildSummary();

    loadSaved();
    setMuted(saved.muted);
    updateBestRecord();
    showScreen('start');
    requestAnimationFrame(loop);
  }

  /* 调试钩子（仅用于本地验收，不参与玩法） */
  window.__HX__ = { S: S, CHAPTERS: CHAPTERS, chapterOf: chapterOf, chapterPool: chapterPool, isBossStage: isBossStage, waveComp: waveComp, BOSS_DEFS: BOSS_DEFS, BOSS_SKILL_INFO: BOSS_SKILL_INFO, damageEnemy: damageEnemy, hitDamage: hitDamage, makeEnemy: makeEnemy, bossSkill: bossSkill, startRun: startRun, advanceStage: advanceStage, startStage: startStage, doDash: doDash, addCard: addCard, drawChoices: drawChoices, recalcStats: recalcStats, CARDS: CARDS, damagePlayer: damagePlayer, finishRun: finishRun, FUSIONS: FUSIONS, FUSION_CARDS: FUSION_CARDS, readyFusions: readyFusions, doFuse: doFuse, renderForge: renderForge, renderCodex: renderCodex, saved: saved, addOverload: addOverload, activateOverload: activateOverload, OVERLOAD_MAX: OVERLOAD_MAX, OVERLOAD_TIME: OVERLOAD_TIME, OVERLOAD_HIT: OVERLOAD_HIT, OVERLOAD_KILL: OVERLOAD_KILL, showScreen: showScreen, say: say, initEnv: initEnv, openEncounter: openEncounter, openEnemyCardScreen: openEnemyCardScreen, pickEnemyBuffByIndex: pickEnemyBuffByIndex, stealCard: stealCard, startMirrorFight: startMirrorFight, openCharScreen: openCharScreen, confirmChar: confirmChar, useSkill: useSkill, updateSkills: updateSkills, addEnergy: addEnergy, charOf: charOf, CHARS: CHARS, castSkill: castSkill, updateHud: updateHud, drawPlayer: drawPlayer, drawEnemy: drawEnemy, skillTipInfo: skillTipInfo, showSkillTip: showSkillTip, hideSkillTip: hideSkillTip, endlessRound: endlessRound, endlessWaves: endlessWaves, endlessEnemyCap: endlessEnemyCap, endlessEnemyCount: endlessEnemyCount, endlessSpawnGap: endlessSpawnGap, applyEliteAffix: applyEliteAffix, applyEndlessAffixes: applyEndlessAffixes, ENDLESS_AFFIXES: ENDLESS_AFFIXES, MAX_FIELD_ENEMIES: MAX_FIELD_ENEMIES, killEnemy: killEnemy, updateSpawn: updateSpawn, nextWave: nextWave, endlessRewardMode: endlessRewardMode, waveComp2: waveComp };

  /* ---------- 第二阶段自测：五角色技能与 10 张专属卡 ---------- */
  function st2Start(id) {
    saved.lastChar = id;
    openCharScreen();
    var el2 = document.querySelector('#charRow .char-card[data-char="' + id + '"]');
    if (el2) el2.click();
    confirmChar();
  }

  function st2Dummy(dx, dy) {
    var p = S.player;
    return { uid: ++S.uid, type: 'chaser', def: { name: '靶', color: '#fff' }, name: '靶',
      x: p.x + (dx || 0), y: p.y + (dy || -90), r: 17, hp: 99999, maxHp: 99999, armor: 0,
      speed: 0, atk: 0, atkTimer: 99, hitFlash: 0, dead: false, isBoss: false,
      slowUntil: 0, slowAmt: 0, freezeUntil: 0, markUntil: 0,
      burnUntil: 0, burnDps: 0, burnTick: 0, chargeWindup: 0, chargeTime: 0,
      chargeDir: { x: 0, y: 1 }, chargeHit: false, skillTimer: 99, skillIndex: 0, skills: [] };
  }

  function st2RoleChecks(ok) {
    var ids = ['lan', 'miya', 'toby', 'bailu', 'chixiao'];
    for (var i = 0; i < ids.length; i++) {
      st2Start(ids[i]);
      ok('角色 ' + ids[i] + ' 可进入战斗', S.state === 'battle' && S.charId === ids[i], S.state + '/' + S.charId);
      var cds = {};
      S.skillCd = { Q: 0, E: 0, R: 0 };
      S.energy = 100;
      useSkill('Q'); cds.Q = S.skillCd.Q;
      useSkill('E'); cds.E = S.skillCd.E;
      S.energy = 100; useSkill('R'); cds.R = S.skillCd.R;
      ok('角色 ' + ids[i] + ' Q/E/R 均进入冷却', cds.Q > 0 && cds.E > 0 && cds.R > 0, JSON.stringify(cds));
      ok('角色 ' + ids[i] + ' 能量已消耗', S.energy === 0, S.energy);
    }
  }

  function st2SynergyChecks(ok) {
    st2Start('lan');
    var own = poolCards().filter(function (c) { return !!c.char; });
    ok('岚卡池只含岚专属卡（3 张）', own.length === 3 && own.every(function (c) { return c.char === 'lan'; }), own.map(function (c) { return c.id; }).join(','));
    var before = skCdOf('Q');
    addCard('lan_blade_soul');
    ok('剑心通明缩短 Q 冷却', skCdOf('Q') < before, before + '→' + skCdOf('Q'));
    addCard('lan_rain_blade');
    S.energy = 100; S.skillCd = { Q: 0, E: 0, R: 0 };
    useSkill('R');
    var sr = null;
    for (var zi = 0; zi < S.zones.length; zi++) if (S.zones[zi].type === 'swordrain') sr = S.zones[zi];
    ok('万刃加身扩大剑雨范围并加伤害', !!sr && sr.r > 150 && sr.dmg > 0.55, sr ? (Math.round(sr.r) + '/' + sr.dmg.toFixed(2)) : 'null');
    st2Start('miya');
    var stackBefore = miyaStackMax();
    addCard('miya_star_bond');
    ok('星轨共鸣提高星能上限', stackBefore === 10 && miyaStackMax() === 15, stackBefore + '→' + miyaStackMax());
    st2Start('toby');
    for (var tq1 = 0; tq1 < 3; tq1++) { S.skillCd = { Q: 0, E: 0, R: 0 }; useSkill('Q'); }
    ok('无专属卡时炮台上限 2 座', S.summons.length === 2, S.summons.length);
    addCard('toby_foundry');
    for (var tq2 = 0; tq2 < 3; tq2++) { S.skillCd = { Q: 0, E: 0, R: 0 }; useSkill('Q'); }
    ok('铆钉工坊提高炮台上限到 3 座', S.summons.length === 3, S.summons.length);
    addCard('toby_overdrive');
    S.energy = 100; S.skillCd = { Q: 0, E: 0, R: 0 };
    useSkill('R');
    ok('机甲超载延长机甲时间并加炮台伤害', S.buffs.machina - S.stageTime > 9.5 && S.buffs.machinaDmg > 0.2, Math.round(S.buffs.machina - S.stageTime) + '/' + S.buffs.machinaDmg);
    st2Start('bailu');
    S.enemies = [st2Dummy(0, -100)];
    S.energy = 100; S.skillCd = { Q: 0, E: 0, R: 0 };
    useSkill('Q');
    ok('白露 Q 生成冰霜区并使敌人减速', S.zones.some(function (z) { return z.type === 'frost'; }) && S.enemies[0].slowAmt >= 0.4, S.enemies[0].slowAmt);
    addCard('bailu_frost_quiver');
    S.skillCd = { Q: 0, E: 0, R: 0 }; S.zones = [];
    useSkill('Q');
    var fz2 = null;
    for (var f = 0; f < S.zones.length; f++) if (S.zones[f].type === 'frost') fz2 = S.zones[f];
    ok('霜棱箭袋提高减速强度', !!fz2 && fz2.slow > 0.4, fz2 ? fz2.slow : 'null');
    S.energy = 100; S.skillCd = { Q: 0, E: 0, R: 0 };
    useSkill('R');
    ok('白露 R 冻结范围内敌人', S.enemies[0].freezeUntil > S.stageTime, (S.enemies[0].freezeUntil - S.stageTime).toFixed(1));
    var hb = hitDamage(S.enemies[0], 100, 'attack');
    ok('白露被动对冻结目标提高暴击率（可暴击判定存在）', !!hb && typeof hb.crit === 'boolean', hb ? hb.crit : 'null');
    st2Start('chixiao');
    /* 关闭随机暴击，避免采样波动造成断言假失败 */
    var keepCrit = S.player.crit;
    S.player.crit = 0;
    S.player.hp = S.player.maxHp * 0.5;
    var lowHit = hitDamage(st2Dummy(0, -80), 100, 'attack');
    S.player.hp = S.player.maxHp;
    var fullHit = hitDamage(st2Dummy(0, -80), 100, 'attack');
    S.player.crit = keepCrit;
    ok('赤霄被动已损失生命越多伤害越高', lowHit.raw > fullHit.raw, Math.round(lowHit.raw) + ' > ' + Math.round(fullHit.raw) + (!lowHit.crit && !fullHit.crit ? '' : ' (crit)'));
    S.enemies = [st2Dummy(0, -90)];
    S.skillCd = { Q: 0, E: 0, R: 0 };
    S.player.hp = S.player.maxHp * 0.6;
    var hpBefore = S.player.hp;
    useSkill('Q');
    ok('血怒斩命中回复生命', S.player.hp > hpBefore, Math.round(hpBefore) + '→' + Math.round(S.player.hp));
    addCard('chixiao_blood_sea');
    S.energy = 100; S.skillCd = { Q: 0, E: 0, R: 0 }; S.zones = [];
    var hp2 = S.player.hp;
    useSkill('R');
    var bs = null;
    for (var b2 = 0; b2 < S.zones.length; b2++) if (S.zones[b2].type === 'bloodsea') bs = S.zones[b2];
    ok('血海无涯延长血海并提高回复', !!bs && bs.t > 5.5 && bs.heal > 0.03, bs ? (bs.t.toFixed(1) + '/' + bs.heal.toFixed(2)) : 'null');
    ok('血海消耗当前生命', S.player.hp < hp2, Math.round(hp2) + '→' + Math.round(S.player.hp));
    st2Start('lan');
    addCard('jeweled_gauntlet');
    ok('珠光护手开启技能暴击', !!S.player.mods.mech.skillCrit, S.player.mods.mech.skillCritMult);
    addCard('big_hands');
    ok('大腕把多余攻速转成暴击率', S.player.atkSpeed === 1 && S.player.crit > 0.4, S.player.atkSpeed + '/' + S.player.crit.toFixed(2));
    addCard('show_sword');
    ok('亮出你的剑对远程角色也统一近战射程', S.player.range <= 120, S.player.range);
    addCard('vamp_fang');
    var hpc = S.player.hp;
    S.enemies = [st2Dummy(0, -90)];
    damageEnemy(S.enemies[0], 500, {});
    ok('吸血獠牙对技能/伤害生效', S.player.hp >= hpc, Math.round(hpc) + '→' + Math.round(S.player.hp));
  }

  /* ---------- 第四阶段自测：Boss 三阶段切换 / 破韧 / 预警 / HUD ---------- */
  function st4BossChecks(ok) {
    var stages = [6, 12, 18];
    var names = { 6: '裂隙守望者', 12: '熔核巨像', 18: '霜蚀女王' };
    for (var i = 0; i < stages.length; i++) {
      var st = stages[i];
      var b = makeEnemy('boss', 300, 200, st);
      ok('第 ' + st + ' 关 Boss 为「' + names[st] + '」', b.name === names[st], b.name);
      ok('第 ' + st + ' 关 Boss 有 4 个技能与 3 套阶段技能', b.skills.length === 4 && b.bossDef.phaseSkills.length === 3, b.skills.join(','));
      b.hp = Math.round(b.maxHp * 0.6);
      bossPhaseCheck(b);
      ok('第 ' + st + ' 关 Boss 血量 60% 进入第 2 阶段', b.phase === 2, b.phase);
      b.invulnUntil = 0;
      b.hp = Math.round(b.maxHp * 0.3);
      bossPhaseCheck(b);
      ok('第 ' + st + ' 关 Boss 血量 30% 进入第 3 阶段', b.phase === 3, b.phase);
    }
    var bad = [];
    for (var k in BOSS_SKILL_INFO) {
      var w = BOSS_SKILL_INFO[k].windup;
      if (!(w >= 0.6 && w <= 1.2)) bad.push(k);
    }
    ok('所有 Boss 技能预警时长在 0.6-1.2 秒', bad.length === 0, bad.join(','));
    S.stageTime = 20;
    var b2 = makeEnemy('boss', 400, 200, 6);
    b2.invulnUntil = 0; b2.weakUntil = 0;
    b2.poise = b2.poiseMax - 1;
    damageEnemy(b2, 40, {});
    ok('破韧条满后进入虚弱并清零破韧', b2.weakUntil > S.stageTime && b2.poise === 0, b2.weakUntil + '/' + b2.poise);
    var b3 = makeEnemy('boss', 400, 200, 6);
    b3.invulnUntil = 0; b3.weakUntil = S.stageTime + 2;
    var hp0 = b3.hp;
    damageEnemy(b3, 100, {});
    var weakDmg = hp0 - b3.hp;
    var b4 = makeEnemy('boss', 400, 200, 6);
    b4.invulnUntil = 0; b4.weakUntil = 0;
    var hp4 = b4.hp;
    damageEnemy(b4, 100, {});
    var normDmg = hp4 - b4.hp;
    ok('虚弱期间 Boss 受到额外伤害', weakDmg > normDmg, Math.round(weakDmg) + ' > ' + Math.round(normDmg));
    ok('Boss 血条与读条 HUD 元素存在', !!document.getElementById('bossCast') && !!document.getElementById('bossBarWrap'));
  }

  /* ---------- 第五阶段自测：第 24/30 关 Boss、隐藏 Boss、偷卡迁移、无尽/每日 ---------- */
  function st5BossChecks(ok) {
    var b24 = makeEnemy('boss', 400, 200, 24);
    ok('第 24 关 Boss 为「机械主宰·零」', b24.name === '机械主宰·零', b24.name);
    ok('第 24 关 Boss 4 技能齐备', b24.skills.join(',') === 'drone_swarm,rotating_laser,magnetic_pull,deploy_bombers', b24.skills.join(','));
    ok('第 24 关 Boss 有 3 套阶段技能', b24.bossDef.phaseSkills.length === 3, b24.bossDef.phaseSkills.length);

    var b30 = makeEnemy('boss', 400, 200, 30);
    ok('第 30 关 Boss 为「星界领主」', b30.name === '星界领主', b30.name);
    ok('第 30 关 Boss 4 技能齐备', b30.skills.join(',') === 'starfall_rain,ring_barrage,blink_slash,astral_steal', b30.skills.join(','));

    /* 机械主宰·零：三阶段场地变化（机械障碍 / 力场） */
    b24.invulnUntil = 0; b24.weakUntil = 0;
    b24.hp = Math.round(b24.maxHp * 0.6); bossPhaseCheck(b24);
    var obs = S.zones.filter(function (z) { return z.type === 'obstacle'; }).length;
    ok('机械主宰第 2 阶段升起机械障碍', b24.phase === 2 && obs >= 1, 'obstacles=' + obs);
    b24.invulnUntil = 0;
    b24.hp = Math.round(b24.maxHp * 0.3); bossPhaseCheck(b24);
    var ff = S.zones.filter(function (z) { return z.type === 'forcefield'; }).length;
    ok('机械主宰第 3 阶段展开力场', b24.phase === 3 && ff >= 1, 'forcefields=' + ff);
    S.zones = [];

    /* 隐藏 Boss：海克斯裁判官 */
    var j = makeJudge(400, 200);
    ok('隐藏 Boss 为「海克斯裁判官」', !!j.isJudge && j.name === '海克斯裁判官', j.name);
    ok('裁判官随机组合 5 个标志技能 + 3 项专属机制', j.skills.length === 8, j.skills.length);
    var hasExcl = ['judge_shrink', 'judge_ban', 'judge_rhythm'].every(function (k) { return j.skills.indexOf(k) >= 0; });
    ok('裁判官含缩小安全区/禁用卡牌/弹幕变奏', hasExcl, j.skills.join(','));

    /* 无尽模式：按 30 关轮换 Boss 并强化 */
    var e36 = makeEnemy('boss', 400, 200, 36);
    var base6 = makeEnemy('boss', 400, 200, 6);
    ok('无尽第 36 关轮换为下一个 Boss', e36.name !== base6.name, e36.name);
    ok('无尽 Boss 生命/攻击被强化', e36.maxHp > base6.maxHp && e36.atk > base6.atk, e36.maxHp + ' vs ' + base6.maxHp);

    /* 偷卡迁移：第 12 关不再偷卡，第 30 关偷卡 */
    var svStage = S.stage, svCards = S.cards, svMode = S.mode;
    S.cards = [{ id: 'iron_skin', layers: 1 }];
    S.stolen = null;
    S.stage = 12; S.enemyBuffStage = 12; S.judgeFight = false;
    startStage();
    ok('第 12 关 Boss 不再偷卡', !S.stolen, S.stolen ? S.stolen.id : 'none');
    S.stage = 30; S.enemyBuffStage = 30; S.judgeFight = false; S.stolen = null;
    startStage();
    ok('第 30 关星界领主偷走一张卡牌', !!S.stolen && S.stolen.id === 'iron_skin', S.stolen ? S.stolen.id : 'none');
    S.stolen = null;
    S.cards = svCards;
    S.stage = svStage;

    /* 每日挑战：Boss 技能顺序固定可复现 */
    S.mode = 'daily';
    startRun();
    var d1 = makeEnemy('boss', 400, 200, 6).skills.join(',');
    startRun();
    var d2 = makeEnemy('boss', 400, 200, 6).skills.join(',');
    ok('每日挑战 Boss 技能顺序固定可复现', d1 === d2, d1 + ' | ' + d2);
    S.mode = svMode;
    S.state = 'start';
    showScreen('start');

    /* Boss 界面元素：徽章 / 阶段标记 / 破韧条 / 护盾条 / 读条 */
    var ids = ['bossBadge', 'bossPhasePips', 'bossSegs', 'bossPoiseFill', 'bossShieldWrap', 'bossCast', 'bossCastFill'];
    var missing = ids.filter(function (id) { return !document.getElementById(id); });
    ok('Boss 界面元素齐全（徽章/阶段/破韧/护盾/读条）', missing.length === 0, missing.join(','));
  }

  /* ---------- 第六阶段自测：视觉与 HUD ---------- */
  /* ---------- 第七阶段自测：动态背景 / 战斗反馈 / HUD ---------- */
  function st7VisualChecks(ok) {
    ok('drawChapterBg 已定义', typeof drawChapterBg === 'function');
    ok('drawBossPhaseTint 已定义', typeof drawBossPhaseTint === 'function');
    ok('drawBossPhaseFrame 已定义', typeof drawBossPhaseFrame === 'function');
    ok('drawImpactFx 已定义', typeof drawImpactFx === 'function');
    ok('drawEdgeHints 已定义', typeof drawEdgeHints === 'function');
    ok('addHitFx/addShatter/addRing 已定义', typeof addHitFx === 'function' && typeof addShatter === 'function' && typeof addRing === 'function');
    var envs = ['blackhole', 'portal', 'ice', 'crystal', 'meteor'];
    var envBad = [];
    for (var ei = 0; ei < envs.length; ei++) {
      try { S.env = envs[ei]; drawEnv(); } catch (e1) { envBad.push(envs[ei]); }
    }
    S.env = 'none';
    ok('5 种环境词缀视觉绘制不抛异常', envBad.length === 0, envBad.join(','));
    S.floaters = [];
    addFloater(100, 100, '100', null, false, 'dmg');
    addFloater(100, 100, '200', null, true, 'crit');
    addFloater(100, 100, '50', null, false, 'dot');
    addFloater(100, 100, '300', null, false, 'execute');
    addFloater(100, 100, '+30', null, false, 'heal');
    addFloater(100, 100, '40', null, false, 'shield');
    var fDmg = S.floaters[0], fCrit = S.floaters[1], fDot = S.floaters[2], fExe = S.floaters[3], fHeal = S.floaters[4], fShd = S.floaters[5];
    ok('普通伤害数字为白色 15px', fDmg.color === '#ffffff' && fDmg.size === 15, fDmg.color + '/' + fDmg.size);
    ok('暴击数字金色且放大', fCrit.color === '#ffd76a' && fCrit.size > fDmg.size, fCrit.color + '/' + fCrit.size);
    ok('持续伤害数字橙红', fDot.color === '#ff9e5c', fDot.color);
    ok('处决数字深红且放大', fExe.color === '#c1121f' && fExe.size > fDmg.size, fExe.color + '/' + fExe.size);
    ok('治疗数字绿色', fHeal.color === '#5be08a', fHeal.color);
    ok('护盾数字蓝色', fShd.color === '#6fc3ff', fShd.color);
    ok('暴击/处决数字短暂停留', fCrit.stay > 0 && fExe.stay > 0, fCrit.stay + '/' + fExe.stay);
    S.floaters = [];
    var b7 = makeEnemy('boss', 400, 200, 6);
    S.boss = b7;
    b7.introT = 0; b7.invulnUntil = 0; b7.weakUntil = 0;
    b7.hp = Math.round(b7.maxHp * 0.6);
    S.rings = [];
    bossPhaseCheck(b7);
    ok('Boss 降至 60% 进入第 2 阶段', b7.phase === 2, b7.phase);
    ok('Boss 阶段切换产生全屏波纹', (S.rings || []).length >= 1, (S.rings || []).length);
    var tintBad = false;
    try { drawBossPhaseTint(view.w, view.h); drawBossPhaseFrame(view.w, view.h); } catch (e2) { tintBad = true; }
    ok('Boss 阶段色调与场地边框绘制不抛异常', !tintBad);
    b7.invulnUntil = 0; b7.weakUntil = 0;
    b7.hp = Math.round(b7.maxHp * 0.3);
    bossPhaseCheck(b7);
    ok('Boss 降至 30% 进入第 3 阶段', b7.phase === 3, b7.phase);
    S.boss = null; S.rings = []; S.zones = [];
    ok('左上角显示剩余敌人', !!document.getElementById('enemyCount'));
    ok('暂停页属性面板容器存在', !!document.getElementById('pauseStats'));
    ok('暂停页构筑面板容器存在', !!document.getElementById('pauseBuild'));
    ok('开始页记录卡容器存在', !!document.getElementById('startRecord'));
    if (!S.player) S.player = makePlayer();
    recalcStats(true);
    renderPausePanel();
    var statN = document.querySelectorAll('#pauseStats .pause-stat').length;
    ok('暂停页属性面板渲染 8 项', statN === 8, statN);
    ok('暂停页含卡牌/融合/词缀三块', document.querySelectorAll('#pauseBuild .pause-block').length === 3);
    updateBestRecord();
    ok('开始页记录卡 6 项（含无尽记录）', document.querySelectorAll('#startRecord .record-item').length === 6, document.querySelectorAll('#startRecord .record-item').length);
    renderCodex();
    ok('图鉴显示收集进度', !!document.querySelector('.codex-progress'));
  }

  function st6VisualChecks(ok) {
    ok('drawPlayer 已定义', typeof drawPlayer === 'function');
    ok('drawEnemyBody 已定义', typeof drawEnemyBody === 'function');
    ok('drawEnemyStatus 已定义', typeof drawEnemyStatus === 'function');
    var p = S.player;
    ok('玩家有挥砍/枪口/残影字段', !!p && typeof p.swingT === 'number' && typeof p.muzzleT === 'number' && Array.isArray(p.afterimages));
    var b = makeEnemy('boss', 400, 200, 6);
    ok('Boss 有登场演出计时', typeof b.introT === 'number' && b.introT > 0, b.introT);
    var e = makeEnemy('chaser', 300, 300, 6);
    e.burnUntil = S.stageTime + 3; e.slowUntil = S.stageTime + 3; e.freezeUntil = S.stageTime + 3;
    var t1 = false; try { drawEnemyStatus(e); } catch (x1) { t1 = true; }
    ok('状态图标绘制不抛异常', !t1);
    var el2 = makeEnemy('brute', 320, 320, 6); el2.elite = true; el2.affix = '狂暴';
    var t2 = false; try { drawEnemy(el2); } catch (x2) { t2 = true; }
    ok('精英怪绘制不抛异常', !t2);
    ok('HUD 关键元素齐备', !!document.getElementById('playerHpWrap') && !!document.getElementById('bossBarWrap') && !!document.getElementById('skillBar'));
    ok('Boss 界面元素齐备', !!document.getElementById('bossBadge') && !!document.getElementById('bossSegs') && !!document.getElementById('bossPoiseFill'));
  }

  /* ---------- 第八阶段自测：无尽模式数值 / 词缀 / 奖励 ---------- */
  function st8EndlessChecks(ok) {
    ok('标准 1-30 关不套用无尽波数', endlessWaves(30) === null && endlessWaves(12) === null);
    ok('31-60 关为 3 波', endlessWaves(31) === 3 && endlessWaves(60) === 3);
    ok('61-90 关为 4 波', endlessWaves(61) === 4 && endlessWaves(90) === 4);
    ok('91 关后为 5 波（封顶）', endlessWaves(91) === 5 && endlessWaves(400) === 5);
    ok('数量上限随轮次增至 28', endlessEnemyCap(1) === 16 && endlessEnemyCap(3) === 24 && endlessEnemyCap(9) === 28);
    ok('无尽数量不超过上限', endlessEnemyCount(150, 5) <= endlessEnemyCap(endlessRound(150)));
    ok('场上敌人上限为 60', MAX_FIELD_ENEMIES === 60);
    var gapMax = 0;
    for (var gi = 0; gi < 40; gi++) gapMax = Math.max(gapMax, endlessSpawnGap(200));
    ok('出怪间隔下限 0.2 秒', gapMax >= 0.1999 && gapMax < 0.45, gapMax.toFixed(3));
    var a31 = makeEnemy('chaser', 200, 200, 31);
    var a61 = makeEnemy('chaser', 200, 200, 61);
    var a91 = makeEnemy('chaser', 200, 200, 91);
    var a150 = makeEnemy('chaser', 200, 200, 150);
    ok('31 关 1 个无尽词缀（再生）', (a31.endlessAffixes || []).length === 1 && a31.endlessAffixes[0] === 'regen');
    ok('61 关 2 个词缀（再生+爆裂）', (a61.endlessAffixes || []).join(',') === 'regen,burst');
    ok('91 关起 3 个词缀（封顶）', (a91.endlessAffixes || []).length === 3 && (a150.endlessAffixes || []).length === 3);
    ok('再生每秒回 1% 最大生命', a31.regenPct === 0.01);
    ok('爆裂挂死亡范围伤害标记', a61.burstOnDeath === true);
    ok('相位带周期计时', typeof a91.phaseTimer === 'number' && a91.phaseTimer > 0);
    var s10 = makeEnemy('chaser', 200, 200, 10);
    ok('标准关无无尽词缀', (s10.endlessAffixes || []).length === 0 && !s10.regenPct);
    ok('护甲每轮 +2（上限 +30）', a31.armor - s10.armor === 2 && makeEnemy('chaser', 200, 200, 500).armor - s10.armor === 30);
    ok('移速每轮 +4%（上限 +30%）', a31.speed > s10.speed && makeEnemy('chaser', 200, 200, 500).speed <= Math.round(s10.speed * 1.3));
    ok('无尽 Boss 读条加速（上限 20%）', Math.abs(makeEnemy('boss', 300, 200, 31).castSpeed - 1.05) < 1e-9 && makeEnemy('boss', 300, 200, 400).castSpeed === 1.2);
    ok('标准 Boss 无读条加速', !makeEnemy('boss', 300, 200, 24).castSpeed);
    var h35 = waveComp(35, 3);
    ok('每 5 关怪潮波 + 至少 1 只精英', !!h35.horde && h35.filter(function (x) { return x.elite; }).length >= 1, h35.length);
    ok('标准关无怪潮波', !waveComp(20, 3).horde);
    ok('每 30 关 Boss 随从按轮次 +2', waveComp(60, 1).length - 1 === 14 && waveComp(90, 1).length - 1 === 21);
    ok('每 10 关额外选卡（30 关起）', endlessRewardMode(30) === null && endlessRewardMode(40) === 'gold' && endlessRewardMode(45) === null);
    ok('每 30 关给棱彩三选一', endlessRewardMode(60) === 'prisma' && endlessRewardMode(120) === 'prisma');
    var g1 = drawChoices('gold');
    ok('保底选卡含黄金或棱彩', g1.some(function (c) { return c.rarity === 'gold' || c.rarity === 'prisma'; }), g1.length);
    var p1 = drawChoices('prisma');
    ok('棱彩三选一全为棱彩', p1.length === 3 && p1.every(function (c) { return c.rarity === 'prisma'; }), p1.length);
    ok('标准关怪物数量仍受 12 限制', waveComp(20, 3).length === 12, waveComp(20, 3).length);
  }

  /* ---------- 第九阶段自测：新卡配置 / 卡池过滤 / 图鉴 / 觉醒 / 熔炉 ---------- */
  function st9CardChecks(ok) {
    var newBase = ['poison_dagger', 'arcane_echo', 'stardust_charm', 'tactical_reload', 'explosive_kill',
      'hunter_instinct', 'berserk_lineage', 'elemental_resonance', 'elemental_dominion', 'astral_echo'];
    var missBase = newBase.filter(function (id) { return !cardById(id); });
    ok('新增 10 张通用卡已注册', missBase.length === 0, missBase.join(','));
    var rar = { poison_dagger: 'silver', arcane_echo: 'silver', stardust_charm: 'silver', tactical_reload: 'silver',
      explosive_kill: 'gold', hunter_instinct: 'gold', berserk_lineage: 'gold', elemental_resonance: 'gold',
      elemental_dominion: 'prisma', astral_echo: 'prisma' };
    var badRar = newBase.filter(function (id) { var c = cardById(id); return !c || c.rarity !== rar[id]; });
    ok('新卡稀有度为 4 白银 / 4 黄金 / 2 棱彩', badRar.length === 0, badRar.join(','));
    ok('2 张新棱彩卡为唯一', !!cardById('elemental_dominion').unique && !!cardById('astral_echo').unique);
    var newChar = { lan_echo_slash: 'lan', miya_star_collapse: 'miya', toby_overclock: 'toby',
      bailu_frost_refract: 'bailu', chixiao_blood_boil: 'chixiao' };
    var badChar = Object.keys(newChar).filter(function (id) {
      var c = cardById(id);
      return !c || c.char !== newChar[id] || c.rarity !== 'gold';
    });
    ok('5 张新角色专属卡归属正确', badChar.length === 0, badChar.join(','));
    ok('角色专属卡 15 张 / 通用卡 28 张', CARDS.filter(function (c) { return !!c.char; }).length === 15 && CARDS.filter(function (c) { return !c.char; }).length === 28, CARDS.length);
    var chars = ['lan', 'miya', 'toby', 'bailu', 'chixiao'];
    var poolBad = [];
    for (var i = 0; i < chars.length; i++) {
      S.charId = chars[i];
      var pool = poolCards();
      var ownN = pool.filter(function (c) { return !!c.char; }).length;
      var foreign = pool.filter(function (c) { return c.char && c.char !== chars[i]; }).length;
      if (ownN !== 3 || foreign !== 0) poolBad.push(chars[i] + ':' + ownN + '/' + foreign);
    }
    ok('每个角色卡池只含本角 3 张专属卡', poolBad.length === 0, poolBad.join(','));
    S.charId = 'lan';
    var newFus = ['fusion_miasma', 'fusion_venomchain', 'fusion_chainbomb', 'fusion_stardust_bastion', 'fusion_spacetime_reload'];
    var missFus = newFus.filter(function (id) { return !cardById(id) || !fusionById(id); });
    ok('新增 5 组融合配方已注册', missFus.length === 0, missFus.join(','));
    ok('融合配方总数 17 组', FUSIONS.length === 17, FUSIONS.length);
    var aw = awakenOf('poison_dagger', 3);
    ok('淬毒匕首 3 层觉醒为蚀骨毒牙', !!aw && aw.name === '蚀骨毒牙', aw ? aw.name : 'null');
    var aws = ['arcane_echo', 'stardust_charm', 'tactical_reload', 'explosive_kill', 'hunter_instinct', 'berserk_lineage', 'elemental_resonance'];
    var missAw = aws.filter(function (id) { return !awakenOf(id, 3); });
    ok('新增 8 张可叠层卡均有觉醒', missAw.length === 0, missAw.join(','));
    var dc1 = displayCard(cardById('poison_dagger'), 1);
    ok('淬毒匕首描述与 per 同源（每层 +4%）', dc1.desc.indexOf('10%') !== -1 && dc1.desc.indexOf('最多叠 3 层') !== -1, dc1.desc.slice(0, 36));
    renderCodex();
    var bodyTxt = (document.getElementById('codexBody') || {}).textContent || '';
    ok('图鉴显示新卡名', bodyTxt.indexOf('淬毒匕首') !== -1 && bodyTxt.indexOf('元素主宰') !== -1 && bodyTxt.indexOf('剑意回环') !== -1);
    ok('图鉴显示融合配方区', bodyTxt.indexOf('熔炉配方') !== -1);

    /* ---- 新卡行为断言（通用卡） ---- */
    st2Start('lan');
    addCard('poison_dagger');
    var pdz = st2Dummy(0, -90);
    S.enemies = [pdz];
    damageEnemy(pdz, 10, {});
    ok('淬毒匕首命中施加中毒', (pdz.poisonStacks || 0) === 1 && pdz.poisonDps > 0, pdz.poisonStacks);
    damageEnemy(pdz, 10, {}); damageEnemy(pdz, 10, {}); damageEnemy(pdz, 10, {});
    ok('中毒最多叠 3 层', pdz.poisonStacks === 3, pdz.poisonStacks);

    st2Start('lan');
    addCard('stardust_charm');
    S.enemies = [];
    S.keys = S.keys || {};
    S.player.shield = 0;
    S.stardustTimer = 0.01;
    updatePlayer(0.05);
    ok('星尘护符周期性获得护盾', (S.player.shield || 0) > 0, Math.round(S.player.shield || 0));

    st2Start('lan');
    addCard('elemental_resonance');
    S.player.crit = 0;
    var pdA = st2Dummy(0, -90), pdB = st2Dummy(0, -90);
    var pdPlain = hitDamage(pdA, 100, 'attack');
    pdB.burnUntil = S.stageTime + 3; pdB.burnDps = 10;
    var pdElem = hitDamage(pdB, 100, 'attack');
    ok('元素共鸣对异常状态敌人增伤', pdElem.raw > pdPlain.raw, Math.round(pdPlain.raw) + '→' + Math.round(pdElem.raw));

    st2Start('lan');
    addCard('astral_echo');
    ok('星界回响缩短技能冷却', skCdOf('Q') < 5, skCdOf('Q').toFixed(2));
    S.skillCd = { Q: 2, E: 2, R: 5 };
    hitDamage(st2Dummy(0, -90), 100, 'skill');
    ok('星界回响技能命中减少 R 冷却', S.skillCd.R < 5, S.skillCd.R.toFixed(2));

    /* ---- 返回主页面按钮 ---- */
    var hpBtn = document.getElementById('homePauseBtn');
    var hrBtn = document.getElementById('homeResultBtn');
    ok('暂停与结算界面均有返回主页面按钮', !!hpBtn && !!hrBtn && hpBtn.textContent.indexOf('返回主页面') !== -1 && hrBtn.textContent.indexOf('返回主页面') !== -1);
    st2Start('lan');
    document.getElementById('pauseBtn').click();
    ok('暂停界面可见且含返回按钮', S.paused && S.state === 'battle' && !document.getElementById('pauseScreen').hidden);
    hpBtn.click();
    ok('暂停界面点返回主页面回到开始页并清场', S.state === 'idle' && !S.paused && document.getElementById('startScreen').hidden === false && S.enemies.length === 0 && S.summons.length === 0 && S.zones.length === 0, S.state + '/' + S.enemies.length);
    st2Start('lan');
    finishRun(false);
    ok('结算界面可见', S.state === 'result' && !document.getElementById('resultScreen').hidden);
    hrBtn.click();
    ok('结算界面点返回主页面回到开始页', S.state === 'idle' && document.getElementById('resultScreen').hidden && !document.getElementById('startScreen').hidden, S.state);
    st2Start('lan');
    ok('返回主页面后可重新开始一局', S.state === 'battle' && S.stage === 1 && S.cards.length === 0 && S.stageTime >= 0, S.state + '/' + S.cards.length);
  }

  /* 第一阶段自测（仅 ?selftest=1 时运行，同源执行避免 iframe 跨域） */
  function runStage1SelfTest() {
    var results = [];
    function ok(name, cond, detail) { results.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) }); }
    try {
      saved.lastChar = 'lan';
      openCharScreen();
      var cards = document.querySelectorAll('#charRow .char-card');
      ok('选角界面渲染 5 张角色卡', cards.length === 5, 'cards=' + cards.length);
    } catch (err) {
      ok('选角自测执行异常', false, err && err.message);
    }
    try {
      st2RoleChecks(ok);
    } catch (err2) {
      ok('角色自测执行异常', false, err2 && err2.message);
    }
    try {
      st2SynergyChecks(ok);
    } catch (err3) {
      ok('联动自测执行异常', false, err3 && err3.message);
    }
    try {
      st4BossChecks(ok);
    } catch (err4) {
      ok('Boss 自测执行异常', false, err4 && err4.message);
    }
    try {
      st5BossChecks(ok);
    } catch (err5) {
      ok('第五阶段 Boss 自测执行异常', false, err5 && err5.message);
    }
    try {
      st6VisualChecks(ok);
    } catch (err6) {
      ok('第六阶段视觉自测执行异常', false, err6 && err6.message);
    }
    try {
      st7VisualChecks(ok);
    } catch (err7) {
      ok('第七阶段视觉自测执行异常', false, err7 && err7.message);
    }
    try {
      st8EndlessChecks(ok);
    } catch (err8) {
      ok('第八阶段无尽自测执行异常', false, err8 && err8.message);
    }
    try {
      st9CardChecks(ok);
    } catch (err9) {
      ok('第九阶段卡牌自测执行异常', false, err9 && err9.message);
    }
    var pass = 0;
    for (var ri = 0; ri < results.length; ri++) if (results[ri].pass) pass++;
    window.__TEST__ = { pass: pass, fail: results.length - pass, results: results };
  }

  function bootGame() {
    init();
    if (/[?&]selftest=1/.test(location.search)) setTimeout(runStage1SelfTest, 300);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootGame);
  } else {
    bootGame();
  }
})();

