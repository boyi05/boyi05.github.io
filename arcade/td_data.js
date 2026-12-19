/* 海島守衛戰 3D — 關卡、8 種三階 3D 防禦塔、5 種關節怪物、像素紋理與豐富音效／背景音樂模組 */
(function () {
  'use strict';

  // ===== 4 大主題 3D 關卡 =====
  const LEVELS = [
    {
      id: 0, name: '陽光珊瑚島', icon: '🏝️', diff: '入門',
      desc: '經典海灣 S 型石板路，適合熟悉 8 種防禦塔搭配！',
      sky: 0x5ec6f2, fog: 0x7fd8f9, sunCol: 0xfff5d6, hemiTop: 0xdff6ff, hemiBot: 0x3b6e3c,
      theme: 'island', startGold: 180,
      paths: [[
        [3.8, 7.8], [3.2, 6.2], [1.4, 5.5], [-1.8, 5.2], [-3.4, 4.2],
        [-3.6, 2.4], [-2.2, 1.5], [1.4, 1.3], [3.4, 0.3], [3.5, -1.4],
        [1.8, -2.3], [-1.8, -2.6], [-3.4, -3.7], [-3.1, -5.3], [-0.8, -5.9],
        [1.4, -6.2], [3.0, -7.2], [3.6, -8.3]
      ]],
      castle: [3.8, -8.8],
      trees: [[-4.8, 6.2], [-5.2, 0.6], [4.6, 4.4], [5.1, -4.1], [-3.8, -7.8], [-5.0, -7.0], [5.2, 1.8]]
    },
    {
      id: 1, name: '熔岩火山口', icon: '🌋', diff: '進階',
      desc: '滾燙岩漿河環繞的黑曜石險坡，烈焰與雷射交織的熱戰！',
      sky: 0x2b1216, fog: 0x451a1d, sunCol: 0xffb074, hemiTop: 0xff8c5a, hemiBot: 0x331010,
      theme: 'lava', startGold: 195,
      paths: [[
        [-3.8, 7.8], [-3.5, 5.2], [0.5, 4.8], [3.5, 3.6], [3.6, 1.0],
        [0.0, 0.2], [-3.5, -0.6], [-3.5, -3.4], [0.5, -4.2], [3.2, -5.4],
        [3.2, -8.1]
      ]],
      castle: [3.2, -8.8],
      trees: [[4.8, 6.4], [-5.0, 2.2], [5.0, -2.2], [-4.8, -6.4], [-1.5, -7.6]]
    },
    {
      id: 2, name: '冰封雪原堡', icon: '❄️', diff: '挑戰',
      desc: '雙路分進合擊！左右兩側同時出兵，考驗交叉火力佈陣！',
      sky: 0xaad8f5, fog: 0xcbe8fa, sunCol: 0xf4fbff, hemiTop: 0xffffff, hemiBot: 0x476a85,
      theme: 'snow', startGold: 210,
      paths: [
        [[-3.8, 7.8], [-3.8, 3.5], [-1.4, 2.0], [-1.4, -2.0], [0.0, -4.2], [0.0, -8.1]],
        [[3.8, 7.8], [3.8, 3.5], [1.4, 2.0], [1.4, -2.0], [0.0, -4.2], [0.0, -8.1]]
      ],
      castle: [0.0, -8.8],
      trees: [[-5.2, 5.8], [5.2, 5.8], [-5.0, -0.5], [5.0, -0.5], [-4.2, -6.5], [4.2, -6.5]]
    },
    {
      id: 3, name: '黃金沙漠遺跡', icon: '🏜️', diff: '大師',
      desc: '金字塔神殿超長迴廊，盡情打造滿級黃金防禦塔軍團！',
      sky: 0xf6c677, fog: 0xfad89e, sunCol: 0xfff3c4, hemiTop: 0xffe9b3, hemiBot: 0x8a5e2c,
      theme: 'desert', startGold: 210,
      paths: [[
        [0.0, 8.0], [0.0, 6.2], [4.0, 6.0], [4.0, 2.8], [-4.0, 2.6],
        [-4.0, -0.4], [4.0, -0.6], [4.0, -3.6], [-3.6, -3.8], [-3.6, -6.6],
        [0.0, -7.0], [0.0, -8.2]
      ]],
      castle: [0.0, -8.9],
      trees: [[-4.8, 6.8], [5.0, 0.8], [-5.2, -2.0], [4.8, -6.4], [-4.8, -8.0]]
    }
  ];

  // ===== 8 種特色防禦塔（3 級成長） =====
  const TOWERS = {
    archer: {
      name: '哨塔', desc: '遠程連射・雙箭三箭', emoji: '🏹', color: '#f5b041',
      cost: [70, 95, 145], dmg: [22, 38, 64], range: [4.3, 4.9, 5.6], cd: [0.48, 0.36, 0.26], multi: [1, 2, 3]
    },
    cannon: {
      name: '重砲', desc: '範圍爆破・專清怪海', emoji: '💣', color: '#e67e22',
      cost: [110, 150, 220], dmg: [46, 82, 140], range: [3.8, 4.4, 5.0], cd: [1.38, 1.18, 0.96], splash: [2.1, 2.5, 3.0]
    },
    ice: {
      name: '冰塔', desc: '冰霜緩速・深度凍結', emoji: '❄️', color: '#5dade2',
      cost: [100, 135, 195], dmg: [16, 28, 48], range: [3.8, 4.4, 5.0], cd: [0.72, 0.58, 0.45], slow: [0.50, 0.42, 0.32], slowDur: [2.5, 3.2, 4.0]
    },
    tesla: {
      name: '電塔', desc: '連鎖閃電・無視護甲', emoji: '⚡', color: '#38bdf8',
      cost: [130, 175, 250], dmg: [32, 56, 96], range: [4.1, 4.7, 5.4], cd: [1.00, 0.85, 0.68], chain: [3, 5, 7]
    },
    flame: {
      name: '烈焰塔', desc: '旋轉噴火・持續燃燒', emoji: '🔥', color: '#f97316',
      cost: [120, 160, 230], dmg: [14, 24, 42], range: [3.0, 3.5, 4.1], cd: [0.22, 0.19, 0.16], burnDps: [12, 24, 42]
    },
    poison: {
      name: '劇毒塔', desc: '地面毒霧・易傷腐蝕', emoji: '☠️', color: '#22c55e',
      cost: [115, 155, 225], dmg: [18, 32, 54], range: [3.9, 4.5, 5.1], cd: [1.35, 1.15, 0.95], poolR: [1.7, 2.1, 2.6], poolDps: [16, 30, 52]
    },
    laser: {
      name: '雷射塔', desc: '鎖定頭目・越燒越痛', emoji: '🔆', color: '#ec4899',
      cost: [160, 210, 300], dmg: [28, 52, 92], range: [4.5, 5.2, 6.0], cd: [0.12, 0.12, 0.12], ramp: [2.2, 2.8, 3.6]
    },
    mine: {
      name: '金礦塔', desc: '自動採金・周圍加速', emoji: '💰', color: '#eab308',
      cost: [140, 185, 260], dmg: [0, 0, 0], range: [2.6, 3.2, 3.8], cd: [4.8, 4.0, 3.2], income: [18, 32, 54], haste: [1.15, 1.25, 1.38]
    }
  };

  // ===== 5 種 3D 關節怪物（進階挑戰難度） =====
  const ENEMIES = {
    goblin: { name: '哥布林', hp: 92, spd: 2.25, gold: 9, score: 25, armor: 0, lives: 1, scale: 1.0 },
    scout:  { name: '海盜斥候', hp: 74, spd: 3.55, gold: 11, score: 35, armor: 0, lives: 1, scale: 0.96 },
    orc:    { name: '鐵盾重甲兵', hp: 270, spd: 1.62, gold: 16, score: 60, armor: 0.42, lives: 2, scale: 1.18 },
    golem:  { name: '巨型石魔像', hp: 1150, spd: 1.18, gold: 60, score: 260, armor: 0.48, lives: 5, scale: 1.55, boss: true },
    dragon: { name: '深淵巨龍', hp: 3100, spd: 1.42, gold: 140, score: 800, armor: 0.35, lives: 10, scale: 1.75, boss: true, fly: true }
  };

  function buildWave(n, lvlIdx) {
    const list = [];
    const push = (type, count, gap, delay) => {
      for (let i = 0; i < count; i++) list.push({ type, wait: i === 0 ? (delay || 0) : gap });
    };
    const preset = [
      () => push('goblin', 10, 0.78),
      () => { push('goblin', 10, 0.68); push('scout', 6, 0.55, 0.8); },
      () => { push('goblin', 10, 0.62); push('orc', 4, 1.15, 0.7); },
      () => { push('scout', 14, 0.45); push('orc', 4, 1.05, 0.6); push('goblin', 8, 0.52, 0.5); },
      () => { push('orc', 7, 1.0); push('goblin', 14, 0.48, 0.5); push('scout', 8, 0.42, 0.6); },
      () => { push('scout', 14, 0.40); push('orc', 7, 0.90, 0.6); push('scout', 10, 0.38, 0.5); },
      () => { push('orc', 6, 0.85); push('golem', 1, 1.8, 1.0); push('goblin', 16, 0.38, 0.6); }, // 第 7 波提早出石魔像！
      () => { push('orc', 10, 0.75); push('scout', 18, 0.36, 0.6); },
      () => { push('goblin', 18, 0.34); push('orc', 10, 0.70, 0.4); push('scout', 16, 0.34, 0.4); },
      () => { push('orc', 8, 0.78); push('golem', 2, 2.2, 1.0); push('scout', 14, 0.36, 0.8); }, // 第 10 波雙魔像！
      () => { push('scout', 24, 0.30); push('orc', 10, 0.68, 0.6); },
      () => { push('golem', 2, 2.0); push('orc', 12, 0.65, 0.5); push('goblin', 20, 0.30, 0.5); },
      () => { push('golem', 2, 1.8); push('scout', 22, 0.30, 0.7); push('orc', 10, 0.62, 0.6); },
      () => { push('orc', 15, 0.56); push('scout', 20, 0.28, 0.6); push('golem', 2, 1.8, 0.6); },
      () => { push('orc', 8, 0.65); push('dragon', 1, 2.4, 1.2); push('golem', 2, 2.0, 0.8); push('scout', 16, 0.30, 0.8); }, // 第 15 波巨龍先鋒！
      () => { push('scout', 28, 0.26); push('orc', 14, 0.54, 0.5); push('golem', 2, 1.8, 0.6); },
      () => { push('golem', 3, 1.8); push('orc', 14, 0.54, 0.6); push('scout', 18, 0.28, 0.6); },
      () => { push('orc', 18, 0.50); push('golem', 3, 1.7, 0.6); push('dragon', 1, 2.2, 1.0); },
      () => { push('scout', 30, 0.24); push('golem', 4, 1.6, 0.6); push('orc', 16, 0.48, 0.5); },
      () => { push('orc', 10, 0.55); push('golem', 3, 1.6, 0.8); push('dragon', 2, 2.6, 1.4); push('scout', 20, 0.28, 1.0); } // 第 20 波雙巨龍總攻！
    ];
    if (n <= preset.length) preset[n - 1]();
    else {
      const k = n - 20;
      push('orc', 12 + k * 2, 0.44);
      push('scout', 20 + k * 3, 0.24, 0.5);
      push('golem', 2 + Math.floor(k / 2), 1.5, 0.6);
      if (n % 3 === 0) push('dragon', 1 + Math.floor(k / 3), 2.2, 1.0);
    }
    return list;
  }

  // ===== 專業多層次立體音效＋4 關卡專屬多軌配樂（BGM）引擎 =====
  let AC = null, masterBus = null, sfxBus = null, bgmBus = null, noiseBuf = null;
  let bgmTimer = 0, bgmStep = 0;

  function ac() {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      AC = new C();
      const comp = AC.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 6;
      comp.attack.value = 0.004; comp.release.value = 0.16;
      comp.connect(AC.destination);
      masterBus = AC.createBiquadFilter();
      masterBus.type = 'lowpass';
      masterBus.frequency.value = 1350; // 溫暖總濾波：徹底切掉刺耳高頻，久聽不疲勞
      masterBus.Q.value = 0.5;
      masterBus.connect(comp);

      sfxBus = AC.createGain(); sfxBus.gain.value = 0.85;
      // 柔和短回音讓爆炸與號角更有空間感
      const dly = AC.createDelay(0.3); dly.delayTime.value = 0.11;
      const dlyG = AC.createGain(); dlyG.gain.value = 0.14;
      const dlyF = AC.createBiquadFilter(); dlyF.type = 'lowpass'; dlyF.frequency.value = 950;
      sfxBus.connect(masterBus);
      sfxBus.connect(dly); dly.connect(dlyF); dlyF.connect(dlyG); dlyG.connect(masterBus);

      bgmBus = AC.createGain(); bgmBus.gain.value = 0.42;
      bgmBus.connect(masterBus);

      // 預先建立 1.2 秒白噪音緩衝（重複使用零卡頓）
      noiseBuf = AC.createBuffer(1, Math.floor(AC.sampleRate * 1.2), AC.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
    return AC;
  }

  function jitter(f, amt) { return f * (1 + (Math.random() * 2 - 1) * (amt || 0.06)); }

  function tone(type, f1, f2, dur, vol, delay, bus, filtFreq) {
    const ctx = ac(); if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f1), t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    if (filtFreq) {
      const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.setValueAtTime(filtFreq, t);
      o.connect(flt); flt.connect(g);
    } else o.connect(g);
    g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(dur, vol, delay, fType, fStart, fEnd, q, bus) {
    const ctx = ac(); if (!ctx || !noiseBuf) return;
    const t = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    if (fType) {
      const flt = ctx.createBiquadFilter(); flt.type = fType;
      flt.frequency.setValueAtTime(fStart || 1000, t);
      if (fEnd) flt.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t + dur);
      if (q) flt.Q.value = q;
      src.connect(flt); flt.connect(g);
    } else src.connect(g);
    g.connect(bus || sfxBus);
    src.start(t, Math.random() * 0.4, dur + 0.03);
  }

  // 合成打擊樂（溫暖低頻大鼓、柔和軍鼓、輕沙鈴）
  function drumKick(vol, delay, bus) {
    tone('sine', 125, 36, 0.15, vol, delay, bus);
    tone('triangle', 85, 32, 0.09, vol * 0.45, delay, bus, 350);
  }
  function drumSnare(vol, delay, bus) {
    noise(0.09, vol * 0.45, delay, 'bandpass', 780, 420, 1.0, bus);
    tone('triangle', 175, 105, 0.06, vol * 0.45, delay, bus, 500);
  }
  function drumHat(vol, delay, bus) {
    noise(0.032, vol * 0.22, delay, 'bandpass', 1500, 1100, 1.4, bus);
  }

  // 防同時過多音效疊加的微限流
  const lastSfxT = {};
  function playSfx(kind, muted) {
    if (muted) return;
    const now = performance.now();
    const minGap = { arrow: 60, flame: 95, laser: 110, coin: 65, kill: 65, ice: 80, crit: 75 }[kind] || 25;
    if (lastSfxT[kind] && now - lastSfxT[kind] < minGap) return;
    lastSfxT[kind] = now;

    if (kind === 'arrow') {
      // 溫潤木弓撥弦＋低柔破風
      tone('triangle', jitter(260, 0.08), 130, 0.06, 0.065, 0, sfxBus, 750);
      noise(0.055, 0.03, 0.008, 'bandpass', jitter(950, 0.1), 520, 1.8);
    } else if (kind === 'cannon') {
      drumKick(0.22, 0);
      noise(0.18, 0.12, 0.005, 'lowpass', 620, 140, 1);
    } else if (kind === 'boom') {
      tone('sine', jitter(110, 0.08), 26, 0.36, 0.24);
      noise(0.36, 0.18, 0, 'lowpass', 780, 120, 0.9);
    } else if (kind === 'ice') {
      // 柔和中頻水晶共鳴（絕不尖刺）
      const f = jitter(480, 0.07);
      tone('sine', f, f * 1.18, 0.14, 0.06);
      tone('sine', f * 1.5, f * 1.25, 0.12, 0.035, 0.025);
    } else if (kind === 'tesla') {
      // 渾厚低頻電流震動
      tone('sawtooth', jitter(260, 0.10), 115, 0.12, 0.065, 0, sfxBus, 820);
      tone('triangle', jitter(440, 0.10), 190, 0.09, 0.045, 0.02, sfxBus, 900);
      noise(0.10, 0.055, 0, 'bandpass', 950, 420, 2);
    } else if (kind === 'flame') {
      noise(0.18, 0.09, 0, 'lowpass', jitter(520, 0.12), 210, 1.1);
      tone('triangle', 120, 76, 0.12, 0.04, 0, sfxBus, 380);
    } else if (kind === 'poison') {
      tone('sine', jitter(210, 0.08), 360, 0.08, 0.065);
      tone('sine', jitter(310, 0.08), 155, 0.12, 0.055, 0.05);
    } else if (kind === 'laser') {
      const f = jitter(260, 0.05);
      tone('triangle', f, f * 1.12, 0.11, 0.055, 0, sfxBus, 780);
      tone('sine', f * 1.5, f * 1.6, 0.10, 0.03, 0.01);
    } else if (kind === 'mine') {
      tone('triangle', 320, 200, 0.05, 0.055, 0, sfxBus, 700);
      [440, 554, 659].forEach((f, i) => tone('sine', f, f * 1.01, 0.14, 0.055, 0.03 + i * 0.055));
    } else if (kind === 'crit') {
      tone('triangle', 460, 620, 0.08, 0.065, 0, sfxBus, 1000);
      tone('sine', 230, 140, 0.08, 0.055);
    } else if (kind === 'kill') {
      noise(0.065, 0.045, 0, 'lowpass', 720, 240, 1.2);
      tone('sine', jitter(494, 0.05), 659, 0.085, 0.045, 0.02);
    } else if (kind === 'build') {
      drumKick(0.16, 0);
      tone('triangle', 261, 329, 0.10, 0.085, 0.02, sfxBus, 900);
      tone('triangle', 329, 440, 0.15, 0.09, 0.08, sfxBus, 950);
      tone('sine', 523, 523, 0.16, 0.05, 0.12);
    } else if (kind === 'upgrade') {
      drumKick(0.19, 0);
      [261, 329, 392, 523, 659].forEach((f, i) => {
        tone('triangle', f, f * 1.01, 0.22, 0.085, i * 0.055, sfxBus, 1050);
        tone('sine', f * 0.5, f * 0.5, 0.20, 0.05, i * 0.055);
      });
    } else if (kind === 'sell') {
      [440, 349, 261].forEach((f, i) => tone('sine', f, f * 0.96, 0.11, 0.065, i * 0.05));
    } else if (kind === 'coin') {
      tone('sine', jitter(523, 0.04), 659, 0.08, 0.05);
      tone('sine', 659, 784, 0.09, 0.035, 0.045);
    } else if (kind === 'click') {
      tone('sine', 380, 480, 0.04, 0.05);
    } else if (kind === 'wave') {
      drumSnare(0.09, 0); drumSnare(0.10, 0.09); drumKick(0.18, 0.18);
      [[261, 0.0], [329, 0.14], [392, 0.28], [523, 0.42]].forEach(([f, d]) => {
        tone('sawtooth', f, f * 1.004, 0.28, 0.065, d, sfxBus, 820);
        tone('triangle', f * 0.5, f * 0.5, 0.28, 0.065, d, sfxBus, 600);
      });
    } else if (kind === 'meteor') {
      noise(0.36, 0.10, 0, 'lowpass', 950, 220, 1.5);
      tone('triangle', 240, 68, 0.35, 0.085, 0, sfxBus, 700);
      tone('sine', 120, 24, 0.65, 0.28, 0.34);
      noise(0.62, 0.22, 0.34, 'lowpass', 850, 100, 0.8);
    } else if (kind === 'freeze') {
      noise(0.42, 0.10, 0, 'bandpass', 520, 950, 1.8);
      [392, 494, 587, 659, 784].forEach((f, i) => tone('sine', f, f * 0.99, 0.44, 0.06, 0.04 + i * 0.045));
    } else if (kind === 'hurt') {
      drumKick(0.22, 0);
      tone('sawtooth', 165, 62, 0.28, 0.14, 0, sfxBus, 520);
      noise(0.18, 0.10, 0, 'lowpass', 480, 140);
    } else if (kind === 'boss') {
      drumKick(0.26, 0); drumKick(0.26, 0.26); drumKick(0.30, 0.52);
      tone('sawtooth', 130, 74, 0.34, 0.16, 0.05, sfxBus, 480);
      tone('sawtooth', 122, 60, 0.52, 0.18, 0.40, sfxBus, 420);
    } else if (kind === 'win') {
      [261, 329, 392, 523, 659].forEach((f, i) => {
        tone('triangle', f, f, 0.34, 0.10, i * 0.11, sfxBus, 950);
        tone('sine', f * 0.5, f * 0.5, 0.34, 0.06, i * 0.11);
      });
      drumKick(0.22, 0); drumSnare(0.12, 0.20); drumKick(0.24, 0.40);
    }
  }

  // 4 張主題關卡各自 32 步溫暖中低頻多軌配樂（降八度＋柔濾波，耐聽不刺耳！）
  const TRACKS = {
    island: {
      tempo: 195, wave: 'triangle', filt: 950,
      lead: [261,0,329,392, 440,0,392,329, 293,0,329,392, 329,0,261,0, 329,0,392,440, 523,0,440,392, 329,392,440,329, 261,0,0,0],
      arp:  [196,247,293,329, 165,196,247,293, 175,220,261,329, 147,196,247,293],
      bass: [131,0,131,196, 110,0,110,165, 147,0,147,220, 196,0,147,131]
    },
    lava: {
      tempo: 175, wave: 'triangle', filt: 720,
      lead: [220,0,261,293, 329,0,293,261, 246,0,293,261, 220,0,196,0, 220,0,329,349, 392,0,349,329, 293,261,246,220, 196,0,220,0],
      arp:  [110,165,220,165, 116,174,233,174, 131,196,261,196, 110,165,196,147],
      bass: [73,73,0,82, 73,0,87,82, 65,65,0,73, 82,0,73,65]
    },
    snow: {
      tempo: 215, wave: 'sine', filt: 1050,
      lead: [329,0,392,494, 523,0,494,392, 440,0,392,329, 392,0,0,0, 392,0,494,587, 659,0,587,494, 440,494,392,329, 329,0,0,0],
      arp:  [196,247,293,329, 165,196,247,261, 175,220,261,293, 147,196,247,293],
      bass: [165,0,0,165, 131,0,0,131, 147,0,0,147, 123,0,147,0]
    },
    desert: {
      tempo: 185, wave: 'triangle', filt: 880,
      lead: [220,0,233,277, 293,0,277,233, 220,0,196,220, 233,0,220,0, 293,0,311,349, 370,0,349,293, 277,233,220,196, 220,0,0,0],
      arp:  [147,185,220,277, 155,196,233,293, 147,185,220,261, 155,185,220,277],
      bass: [110,0,110,165, 116,0,116,165, 110,0,147,110, 116,0,110,0]
    },
    boss: {
      tempo: 150, wave: 'triangle', filt: 820,
      lead: [196,196,233,196, 293,0,277,233, 220,220,261,220, 311,0,293,233, 196,233,293,349, 392,0,349,293, 311,293,261,233, 220,233,196,0],
      arp:  [110,147,196,233, 98,131,175,220, 92,131,165,196, 98,131,175,220],
      bass: [73,73,73,87, 65,65,65,82, 58,58,58,73, 65,73,82,87]
    }
  };

  function startBgm(getState) {
    stopBgm();
    bgmStep = 0;
    function tick() {
      const st = getState();
      if (!st || st.dead) return stopBgm();
      const bossing = st.enemies.some((e) => e.boss);
      const theme = bossing ? 'boss' : (LEVELS[st.lvlIdx] ? LEVELS[st.lvlIdx].theme : 'island');
      const tr = TRACKS[theme] || TRACKS.island;
      if (st.started && !st.paused && !st.over && !st.muted && st.bgmOn) {
        const i32 = bgmStep % 32, i16 = bgmStep % 16;
        const ld = tr.lead[i32], ap = tr.arp[i16], bs = tr.bass[i16];
        if (ld) tone(tr.wave, ld, ld, 0.22, bossing ? 0.048 : 0.052, 0, bgmBus, tr.filt);
        if (ap) tone('sine', ap, ap, 0.13, 0.028, 0, bgmBus);
        if (bs) tone('triangle', bs, bs * 0.99, 0.22, 0.075, 0, bgmBus, 450);
        // 完整節奏鼓組
        if (i16 % 4 === 0 || (bossing && i16 % 4 === 2)) drumKick(bossing ? 0.14 : 0.10, 0, bgmBus);
        if (i16 % 8 === 4 || (bossing && i16 === 14)) drumSnare(bossing ? 0.09 : 0.065, 0, bgmBus);
        if (i16 % 2 === 1) drumHat(0.05, 0, bgmBus);
        bgmStep++;
      }
      bgmTimer = setTimeout(tick, tr.tempo);
    }
    bgmTimer = setTimeout(tick, 180);
  }
  function stopBgm() { clearTimeout(bgmTimer); bgmTimer = 0; }

  // ===== 像素紋理工廠（4 種主題配色） =====
  function makePixelTex(THREE, drawFn) {
    const c = document.createElement('canvas'); c.width = 16; c.height = 16;
    drawFn(c.getContext('2d'));
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createThemeTextures(THREE, theme) {
    const rand = (s) => { let x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
    const nf = (g, cols, seed) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        g.fillStyle = cols[Math.floor(rand(seed + x * 17 + y * 31) * cols.length)];
        g.fillRect(x, y, 1, 1);
      }
    };
    const pal = {
      island: { top: ['#59a832','#64b838','#4f992b','#6ec43f'], dirt: ['#7c5434','#6d472a','#8a5f3c'], path: ['#b5aa97','#a69a87','#c2b8a5'], water: ['#2596be','#2ca7cf','#38b6de'], shore: ['#e9d399','#e2c98a','#f0dcab'] },
      lava:   { top: ['#3b3338','#4a3e44','#2e272b','#52424a'], dirt: ['#26181a','#1f1214','#331e21'], path: ['#6e5656','#7c6060','#5e4848'], water: ['#f97316','#ea580c','#facc15'], shore: ['#4a2520','#3b1c18','#5c2c24'] },
      snow:   { top: ['#edf6fc','#dfeffa','#ffffff','#d5e9f7'], dirt: ['#5a6c7d','#4b5c6b','#677a8c'], path: ['#93a4b5','#8395a8','#a6b6c7'], water: ['#38bdf8','#7dd3fc','#bae6fd'], shore: ['#c5e3f6','#b6daf2','#d6ecfa'] },
      desert: { top: ['#e6c57a','#deb968','#eed08c','#d6ad58'], dirt: ['#b58545','#a37438','#c29251'], path: ['#d9a55b','#cc964b','#e3b36b'], water: ['#14b8a6','#2dd4bf','#0d9488'], shore: ['#f2dba0','#e8cd8b','#f7e4b2'] }
    }[theme] || {};

    const groundTop = makePixelTex(THREE, (g) => nf(g, pal.top, 11));
    const dirt = makePixelTex(THREE, (g) => nf(g, pal.dirt, 23));
    const groundSide = makePixelTex(THREE, (g) => {
      nf(g, pal.dirt, 31);
      for (let x = 0; x < 16; x++) {
        const d = 3 + Math.floor(rand(40 + x * 7) * 3);
        for (let y = 0; y < d; y++) { g.fillStyle = pal.top[(x + y) % pal.top.length]; g.fillRect(x, y, 1, 1); }
      }
    });
    const shore = makePixelTex(THREE, (g) => nf(g, pal.shore, 57));
    const cobble = makePixelTex(THREE, (g) => {
      g.fillStyle = '#47433e'; g.fillRect(0, 0, 16, 16);
      [[1,1,6,6],[8,1,7,6],[1,8,4,7],[6,8,9,7]].forEach(([x,y,w,h], i) => {
        g.fillStyle = pal.path[i % pal.path.length]; g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h);
      });
    });
    const stone = makePixelTex(THREE, (g) => {
      g.fillStyle = '#47505c'; g.fillRect(0, 0, 16, 16);
      for (let r = 0; r < 4; r++) {
        const off = (r % 2) * 4;
        for (let c = 0; c < 3; c++) {
          g.fillStyle = ['#8a95a2', '#7a8592', '#98a3b0'][(r * 3 + c) % 3];
          g.fillRect((c * 8 + off) % 16, r * 4, 7, 3);
        }
      }
    });
    const wood = makePixelTex(THREE, (g) => {
      for (let y = 0; y < 16; y++) { g.fillStyle = y % 4 === 0 ? '#5c3c20' : (y % 2 === 0 ? '#8c5e35' : '#7d522c'); g.fillRect(0, y, 16, 1); }
    });
    const water = makePixelTex(THREE, (g) => nf(g, pal.water, 91));
    return { groundTop, dirt, groundSide, shore, cobble, stone, wood, water };
  }

  // 共用單一單位方塊幾何體與材質快取（避免每建一隻怪就 new 十幾個 Geometry/Material 造成手機發熱與記憶體洩漏！）
  let UNIT_BOX = null;
  function box(THREE, w, h, d, mat, x, y, z, cast) {
    if (!UNIT_BOX) UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
    const m = new THREE.Mesh(UNIT_BOX, mat);
    m.scale.set(w, h, d);
    m.position.set(x || 0, y || 0, z || 0);
    if (cast !== false) { m.castShadow = true; m.receiveShadow = true; }
    return m;
  }

  // ===== 建立 8 種「Lv1 → Lv2 → Lv3 脫胎換骨」3D 防禦塔 =====
  function buildTowerMesh(THREE, type, lv, tex) {
    const root = new THREE.Group();
    const head = new THREE.Group();
    const mStone = new THREE.MeshLambertMaterial({ map: tex.stone });
    const mWood = new THREE.MeshLambertMaterial({ map: tex.wood });
    const mIron = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
    const mSteel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.28 });
    const mGold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.78, roughness: 0.22, emissive: lv >= 3 ? 0xb45309 : 0x000000, emissiveIntensity: 0.45 });
    const mIce = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.55 + lv * 0.15, roughness: 0.12, transparent: true, opacity: 0.92 });
    const mElec = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.8 + lv * 0.2, roughness: 0.15 });
    const mFire = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.7 + lv * 0.2 });
    const mTox = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.65 + lv * 0.2 });
    const mLaser = new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.85 + lv * 0.2 });

    let barrel = null, spinA = null, spinB = null, arm = null;

    // 共通階梯感底座：Lv1 單石座、Lv2 加高＋鋼鐵角柱、Lv3 黃金鑲邊＋腳下發光魔法陣！
    root.add(box(THREE, 0.92, 0.22, 0.92, mStone, 0, 0.11, 0));
    if (lv >= 2) {
      root.add(box(THREE, 0.98, 0.12, 0.98, mSteel, 0, 0.26, 0));
      [[-0.44,-0.44],[0.44,-0.44],[-0.44,0.44],[0.44,0.44]].forEach(([x,z]) => root.add(box(THREE, 0.14, 0.42, 0.14, mSteel, x, 0.22, z)));
    }
    if (lv >= 3) {
      root.add(box(THREE, 1.04, 0.10, 1.04, mGold, 0, 0.34, 0));
      const aura = new THREE.Mesh(
        new THREE.RingGeometry(0.54, 0.68, 24),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(TOWERS[type].color), side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
      );
      aura.rotation.x = -Math.PI / 2; aura.position.y = 0.03;
      root.add(aura);
      spinB = aura;
    }

    const baseH = lv === 1 ? 0.22 : (lv === 2 ? 0.32 : 0.40);

    if (type === 'archer') {
      const h = 0.85 + lv * 0.25;
      [[-0.32,-0.32],[0.32,-0.32],[-0.32,0.32],[0.32,0.32]].forEach(([x,z]) => root.add(box(THREE, 0.14, h, 0.14, lv >= 3 ? mGold : mWood, x, baseH + h / 2, z)));
      root.add(box(THREE, 0.94, 0.18, 0.94, lv >= 2 ? mSteel : mWood, 0, baseH + h, 0));
      if (lv >= 3) root.add(box(THREE, 1.04, 0.10, 1.04, mGold, 0, baseH + h + 0.12, 0));
      head.position.set(0, baseH + h + 0.26, 0);
      head.add(box(THREE, 0.28, 0.18, 0.68, mWood, 0, 0, 0.06));
      head.add(box(THREE, 0.78 + lv * 0.14, 0.10, 0.12, lv >= 3 ? mGold : mIron, 0, 0.04, 0.30));
      barrel = new THREE.Group();
      if (lv < 3) {
        barrel.add(box(THREE, 0.10, 0.10, 0.72, lv >= 2 ? mGold : mIron, 0, 0.10, 0.22));
      } else {
        barrel.add(box(THREE, 0.10, 0.10, 0.82, mGold, -0.14, 0.10, 0.26));
        barrel.add(box(THREE, 0.10, 0.10, 0.82, mGold, 0.14, 0.10, 0.26));
        barrel.add(box(THREE, 0.10, 0.10, 0.86, mFire, 0, 0.16, 0.28, false));
      }
      head.add(barrel); root.add(head);
    } else if (type === 'cannon') {
      root.add(box(THREE, 0.86, 0.35 + lv * 0.14, 0.86, lv >= 2 ? mIron : mStone, 0, baseH + 0.22, 0));
      head.position.set(0, baseH + 0.52 + lv * 0.12, 0);
      head.add(box(THREE, 0.66, 0.36, 0.56, lv >= 3 ? mGold : mWood, 0, 0, -0.04));
      barrel = new THREE.Group();
      if (lv === 1) {
        barrel.add(box(THREE, 0.36, 0.36, 0.92, mIron, 0, 0.12, 0.26));
      } else if (lv === 2) {
        barrel.add(box(THREE, 0.44, 0.44, 1.06, mIron, 0, 0.14, 0.30));
        barrel.add(box(THREE, 0.50, 0.50, 0.16, mGold, 0, 0.14, 0.62));
      } else {
        barrel.add(box(THREE, 0.28, 0.30, 1.18, mIron, -0.20, 0.16, 0.36));
        barrel.add(box(THREE, 0.28, 0.30, 1.18, mIron, 0.20, 0.16, 0.36));
        barrel.add(box(THREE, 0.78, 0.38, 0.20, mGold, 0, 0.16, 0.66));
        barrel.add(box(THREE, 0.22, 0.22, 0.12, mFire, -0.20, 0.16, 0.96, false));
        barrel.add(box(THREE, 0.22, 0.22, 0.12, mFire, 0.20, 0.16, 0.96, false));
      }
      head.add(barrel); root.add(head);
    } else if (type === 'ice') {
      root.add(box(THREE, 0.70, 0.65 + lv * 0.22, 0.70, new THREE.MeshLambertMaterial({ color: lv >= 3 ? 0x1d4ed8 : 0x3b82f6 }), 0, baseH + 0.42, 0));
      [[-0.38,-0.38],[0.38,-0.38],[-0.38,0.38],[0.38,0.38]].forEach(([x,z]) => root.add(box(THREE, 0.20, 0.45 + lv * 0.22, 0.20, mIce, x, baseH + 0.35, z)));
      spinA = new THREE.Group(); spinA.position.set(0, baseH + 1.18 + lv * 0.24, 0);
      spinA.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.34 + lv * 0.08, 0), mIce));
      for (let i = 0; i < lv + 2; i++) {
        const a = (i / (lv + 2)) * Math.PI * 2;
        spinA.add(box(THREE, 0.14, 0.14, 0.14, lv >= 3 ? mGold : mIce, Math.cos(a) * (0.55 + lv * 0.08), Math.sin(i) * 0.12, Math.sin(a) * (0.55 + lv * 0.08), false));
      }
      root.add(spinA);
    } else if (type === 'tesla') {
      const h = 1.0 + lv * 0.30;
      root.add(box(THREE, 0.30, h, 0.30, mIron, 0, baseH + h / 2, 0));
      for (let i = 0; i < 2 + lv * 2; i++) {
        const s = 0.80 - i * 0.07;
        root.add(box(THREE, Math.max(0.32, s), 0.10, Math.max(0.32, s), lv >= 2 ? mGold : mSteel, 0, baseH + 0.24 + i * 0.20, 0));
      }
      spinA = new THREE.Group(); spinA.position.set(0, baseH + h + 0.26, 0);
      spinA.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + lv * 0.07, 0), mElec));
      if (lv >= 2) {
        for (let k = 0; k < lv; k++) {
          const a = (k / lv) * Math.PI * 2;
          spinA.add(box(THREE, 0.12, 0.12, 0.12, mGold, Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56, false));
        }
      }
      root.add(spinA);
    } else if (type === 'flame') {
      root.add(box(THREE, 0.78, 0.55 + lv * 0.18, 0.78, new THREE.MeshLambertMaterial({ color: 0x7f1d1d }), 0, baseH + 0.34, 0));
      head.position.set(0, baseH + 0.78 + lv * 0.18, 0);
      head.add(box(THREE, 0.56, 0.42, 0.56, lv >= 3 ? mGold : mIron, 0, 0, 0));
      const nozzles = lv === 1 ? [[0, 0.42]] : (lv === 2 ? [[-0.22, 0.46], [0.22, 0.46]] : [[-0.24, 0.52], [0.24, 0.52], [0, -0.52]]);
      nozzles.forEach(([nx, nz]) => {
        head.add(box(THREE, 0.20, 0.22, 0.42, mIron, nx, 0.04, nz));
        head.add(box(THREE, 0.16, 0.16, 0.10, mFire, nx, 0.04, nz + (nz > 0 ? 0.22 : -0.22), false));
      });
      if (lv >= 3) head.add(box(THREE, 0.36, 0.30, 0.36, mFire, 0, 0.34, 0, false));
      root.add(head);
    } else if (type === 'poison') {
      root.add(box(THREE, 0.76, 0.50 + lv * 0.18, 0.76, new THREE.MeshLambertMaterial({ color: 0x3b2f4a }), 0, baseH + 0.32, 0));
      // 頂部大毒鍋
      const potY = baseH + 0.72 + lv * 0.20;
      root.add(box(THREE, 0.82 + lv * 0.06, 0.44, 0.82 + lv * 0.06, lv >= 3 ? mGold : mIron, 0, potY, 0));
      spinA = new THREE.Group(); spinA.position.set(0, potY + 0.26, 0);
      spinA.add(box(THREE, 0.68, 0.10, 0.68, mTox, 0, 0, 0, false));
      for (let i = 0; i < lv + 2; i++) {
        const a = (i / (lv + 2)) * Math.PI * 2;
        spinA.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), mTox)).position.set(Math.cos(a) * 0.22, 0.12 + (i % 2) * 0.08, Math.sin(a) * 0.22);
      }
      root.add(spinA);
    } else if (type === 'laser') {
      const h = 1.0 + lv * 0.28;
      root.add(box(THREE, 0.52, h, 0.52, mIron, 0, baseH + h / 2, 0));
      if (lv >= 2) root.add(box(THREE, 0.76, 0.16, 0.76, mGold, 0, baseH + h * 0.65, 0));
      head.position.set(0, baseH + h + 0.24, 0);
      head.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.30 + lv * 0.07, 0), mLaser));
      spinA = new THREE.Group();
      for (let i = 0; i < 2 + lv; i++) {
        const a = (i / (2 + lv)) * Math.PI * 2;
        spinA.add(box(THREE, 0.12, 0.32, 0.12, lv >= 3 ? mGold : mSteel, Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48));
      }
      head.add(spinA); root.add(head);
    } else if (type === 'mine') {
      root.add(box(THREE, 0.86, 0.48 + lv * 0.14, 0.86, mWood, 0, baseH + 0.28, 0));
      // 閃亮金礦晶簇
      const gY = baseH + 0.62 + lv * 0.14;
      root.add(box(THREE, 0.42, 0.36 + lv * 0.10, 0.42, mGold, -0.14, gY, -0.10));
      if (lv >= 2) root.add(box(THREE, 0.30, 0.44, 0.30, mGold, 0.22, gY + 0.05, 0.16));
      if (lv >= 3) root.add(box(THREE, 0.26, 0.56, 0.26, mGold, 0.05, gY + 0.14, -0.22));
      // 敲礦機械十字鎬臂！
      arm = new THREE.Group(); arm.position.set(0.32, gY + 0.15, 0);
      arm.add(box(THREE, 0.10, 0.62, 0.10, mWood, 0, 0.28, 0));
      arm.add(box(THREE, 0.46, 0.12, 0.14, lv >= 3 ? mGold : mSteel, -0.12, 0.58, 0));
      root.add(arm);
    }

    // 底部等級金星標記
    for (let s = 0; s < lv; s++) {
      root.add(box(THREE, 0.15, 0.10, 0.15, mGold, (s - (lv - 1) / 2) * 0.24, 0.08, 0.52, false));
    }
    return { root, head, barrel, spinA, spinB, arm };
  }

  // ===== 建立 5 種 3D 關節怪物 =====
  function buildEnemyMesh(THREE, type) {
    const root = new THREE.Group();
    const parts = { legL: null, legR: null, armL: null, armR: null, wingL: null, wingR: null, body: null };
    const mats = [];
    const mkMat = (col, em) => { const m = new THREE.MeshLambertMaterial({ color: col, emissive: em || 0x000000 }); mats.push(m); return m; };

    if (type === 'goblin' || type === 'scout' || type === 'orc') {
      const isOrc = type === 'orc', isScout = type === 'scout';
      const skin = mkMat(isOrc ? 0x4d7c0f : 0x65a30d);
      const armor = mkMat(isOrc ? 0x475569 : (isScout ? 0x991b1b : 0x78350f));
      const dark = mkMat(0x1e293b), steel = mkMat(0xcbd5e1), eye = mkMat(0xfef08a, 0xca8a04);
      const body = new THREE.Group(); body.position.y = 0.55; root.add(body); parts.body = body;
      body.add(box(THREE, isOrc ? 0.58 : 0.44, 0.48, 0.32, armor, 0, 0.1, 0));
      const head = new THREE.Group(); head.position.set(0, 0.52, 0);
      head.add(box(THREE, 0.42, 0.40, 0.40, skin, 0, 0, 0));
      head.add(box(THREE, 0.24, 0.12, 0.10, skin, -0.30, 0.04, 0));
      head.add(box(THREE, 0.24, 0.12, 0.10, skin, 0.30, 0.04, 0));
      head.add(box(THREE, 0.08, 0.08, 0.05, eye, -0.10, 0.04, 0.20, false));
      head.add(box(THREE, 0.08, 0.08, 0.05, eye, 0.10, 0.04, 0.20, false));
      if (isScout) head.add(box(THREE, 0.46, 0.14, 0.44, mkMat(0xdc2626), 0, 0.16, 0));
      if (isOrc) head.add(box(THREE, 0.48, 0.24, 0.46, armor, 0, 0.14, 0));
      body.add(head);
      const legL = new THREE.Group(); legL.position.set(-0.14, -0.14, 0); legL.add(box(THREE, 0.16, 0.38, 0.18, dark, 0, -0.18, 0)); body.add(legL); parts.legL = legL;
      const legR = new THREE.Group(); legR.position.set(0.14, -0.14, 0); legR.add(box(THREE, 0.16, 0.38, 0.18, dark, 0, -0.18, 0)); body.add(legR); parts.legR = legR;
      const armL = new THREE.Group(); armL.position.set(isOrc ? -0.38 : -0.30, 0.26, 0); armL.add(box(THREE, 0.15, 0.36, 0.15, skin, 0, -0.16, 0));
      if (isOrc) armL.add(box(THREE, 0.12, 0.65, 0.46, steel, -0.08, -0.15, 0.18));
      else if (isScout) armL.add(box(THREE, 0.08, 0.08, 0.42, steel, 0, -0.30, 0.22));
      else armL.add(box(THREE, 0.08, 0.32, 0.32, mkMat(0x92400e), -0.08, -0.22, 0.10));
      body.add(armL); parts.armL = armL;
      const armR = new THREE.Group(); armR.position.set(isOrc ? 0.38 : 0.30, 0.26, 0); armR.add(box(THREE, 0.15, 0.36, 0.15, skin, 0, -0.16, 0));
      if (isOrc) { armR.add(box(THREE, 0.08, 0.08, 0.55, mkMat(0x78350f), 0, -0.30, 0.25)); armR.add(box(THREE, 0.24, 0.24, 0.24, steel, 0, -0.30, 0.52)); }
      else armR.add(box(THREE, 0.08, 0.08, 0.45, steel, 0, -0.30, 0.24));
      body.add(armR); parts.armR = armR;
    } else if (type === 'golem') {
      const rock = mkMat(0x64748b), moss = mkMat(0x4d7c0f), rune = mkMat(0x38bdf8, 0x0284c7);
      const body = new THREE.Group(); body.position.y = 0.72; root.add(body); parts.body = body;
      body.add(box(THREE, 0.92, 0.78, 0.62, rock, 0, 0.22, 0));
      body.add(box(THREE, 0.96, 0.18, 0.66, moss, 0, 0.62, 0));
      body.add(box(THREE, 0.28, 0.28, 0.06, rune, 0, 0.24, 0.32, false));
      body.add(box(THREE, 0.44, 0.40, 0.44, rock, 0, 0.82, 0.05));
      body.add(box(THREE, 0.10, 0.08, 0.06, rune, -0.10, 0.84, 0.28, false));
      body.add(box(THREE, 0.10, 0.08, 0.06, rune, 0.10, 0.84, 0.28, false));
      const legL = new THREE.Group(); legL.position.set(-0.26, -0.18, 0); legL.add(box(THREE, 0.32, 0.54, 0.36, rock, 0, -0.25, 0)); body.add(legL); parts.legL = legL;
      const legR = new THREE.Group(); legR.position.set(0.26, -0.18, 0); legR.add(box(THREE, 0.32, 0.54, 0.36, rock, 0, -0.25, 0)); body.add(legR); parts.legR = legR;
      const armL = new THREE.Group(); armL.position.set(-0.64, 0.46, 0); armL.add(box(THREE, 0.34, 0.78, 0.36, rock, 0, -0.35, 0)); body.add(armL); parts.armL = armL;
      const armR = new THREE.Group(); armR.position.set(0.64, 0.46, 0); armR.add(box(THREE, 0.34, 0.78, 0.36, rock, 0, -0.35, 0)); body.add(armR); parts.armR = armR;
    } else if (type === 'dragon') {
      const scale = mkMat(0x581c87), belly = mkMat(0xbe123c), wingM = mkMat(0x9f1239), gold = mkMat(0xfacc15, 0xd97706);
      const body = new THREE.Group(); body.position.y = 1.65; root.add(body); parts.body = body;
      body.add(box(THREE, 0.68, 0.52, 1.15, scale, 0, 0, 0));
      body.add(box(THREE, 0.54, 0.18, 0.96, belly, 0, -0.24, 0));
      body.add(box(THREE, 0.52, 0.44, 0.62, scale, 0, 0.24, 0.76));
      body.add(box(THREE, 0.10, 0.32, 0.10, gold, -0.18, 0.58, 0.64));
      body.add(box(THREE, 0.10, 0.32, 0.10, gold, 0.18, 0.58, 0.64));
      body.add(box(THREE, 0.10, 0.08, 0.06, gold, -0.14, 0.30, 1.08, false));
      body.add(box(THREE, 0.10, 0.08, 0.06, gold, 0.14, 0.30, 1.08, false));
      body.add(box(THREE, 0.26, 0.24, 0.85, scale, 0, -0.05, -0.92));
      const wingL = new THREE.Group(); wingL.position.set(-0.34, 0.18, 0.1);
      wingL.add(box(THREE, 1.35, 0.08, 0.75, wingM, -0.68, 0, -0.1));
      wingL.add(box(THREE, 1.35, 0.14, 0.12, scale, -0.68, 0.03, 0.26));
      body.add(wingL); parts.wingL = wingL;
      const wingR = new THREE.Group(); wingR.position.set(0.34, 0.18, 0.1);
      wingR.add(box(THREE, 1.35, 0.08, 0.75, wingM, 0.68, 0, -0.1));
      wingR.add(box(THREE, 1.35, 0.14, 0.12, scale, 0.68, 0.03, 0.26));
      body.add(wingR); parts.wingR = wingR;
    }
    const iceBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 1.35, 1.05),
      new THREE.MeshPhongMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.52, shininess: 100 })
    );
    iceBox.position.y = type === 'dragon' ? 1.65 : 0.65; iceBox.visible = false;
    root.add(iceBox);
    const s = ENEMIES[type].scale; root.scale.set(s, s, s);
    // 怪物改用輕量腳底陰影塊，不吃昂貴的即時陰影貼圖，30 波怪海手機也不發燙！
    root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    const sh = new THREE.Mesh(UNIT_BOX || new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }));
    sh.scale.set(0.75, 0.03, 0.75); sh.position.set(0, 0.02, 0);
    root.add(sh);
    return { root, parts, mats, iceBox };
  }

  // ===== 5 隻官方 3D 像素寵物英雄（對應海底有星星 PET_SKILLS） =====
  const PETS = {
    pxdragon: {
      id: 'pxdragon', name: '像素炎龍', emoji: '🐉', color: '#f97316',
      skillName: '地獄火', desc: '噴射範圍火球＋烈焰灼燒',
      dmg: 38, range: 4.4, cd: 0.85, ultCd: 18, fly: true
    },
    pxwolf: {
      id: 'pxwolf', name: '雷光狼', emoji: '🐺', color: '#38bdf8',
      skillName: '雷暴風', desc: '高速連鎖閃電＋落雷風暴',
      dmg: 34, range: 4.6, cd: 0.72, ultCd: 17, fly: false
    },
    pxshark: {
      id: 'pxshark', name: '機甲鯊', emoji: '🦈', color: '#60a5fa',
      skillName: '飛彈齊射', desc: '雷射連發＋六連追蹤飛彈',
      dmg: 42, range: 4.8, cd: 0.90, ultCd: 19, fly: true
    },
    pxdeer: {
      id: 'pxdeer', name: '聖誕鈴鹿', emoji: '🦌', color: '#facc15',
      skillName: '禮物流星雨', desc: '雪球緩速＋全區冰霜禮物爆破',
      dmg: 30, range: 4.5, cd: 0.82, ultCd: 18, fly: false
    },
    astral: {
      id: 'astral', name: '星珀海靈', emoji: '✨', color: '#a855f7',
      skillName: '銀河海皇破', desc: '極光水刃＋全圖星光穿透衝擊',
      dmg: 36, range: 5.0, cd: 0.78, ultCd: 19, fly: true
    }
  };

  function buildPetMesh(THREE, sp, colorHint) {
    const root = new THREE.Group();
    const parts = { body: null, legL: null, legR: null, wingL: null, wingR: null, tail: null, halo: null };
    const mk = (c, em, ei) => new THREE.MeshStandardMaterial({ color: c, emissive: em || 0x000000, emissiveIntensity: ei || 0.35, roughness: 0.45 });
    const body = new THREE.Group();
    root.add(body); parts.body = body;

    if (sp === 'pxdragon') {
      body.position.y = 1.25;
      const red = mk(0xea580c, 0x9a3412, 0.25), yel = mk(0xfacc15, 0xca8a04, 0.3), dark = mk(0x1e293b), fire = mk(0xf97316, 0xf97316, 0.9);
      body.add(box(THREE, 0.56, 0.46, 0.74, red, 0, 0, 0));
      body.add(box(THREE, 0.44, 0.16, 0.62, yel, 0, -0.20, 0));
      body.add(box(THREE, 0.46, 0.40, 0.52, red, 0, 0.30, 0.46)); // 龍頭
      body.add(box(THREE, 0.10, 0.24, 0.10, yel, -0.16, 0.58, 0.36)); // 左角
      body.add(box(THREE, 0.10, 0.24, 0.10, yel, 0.16, 0.58, 0.36)); // 右角
      body.add(box(THREE, 0.08, 0.08, 0.05, yel, -0.14, 0.36, 0.73, false));
      body.add(box(THREE, 0.08, 0.08, 0.05, yel, 0.14, 0.36, 0.73, false));
      const tail = new THREE.Group(); tail.position.set(0, -0.04, -0.40);
      tail.add(box(THREE, 0.22, 0.20, 0.55, red, 0, 0, -0.25));
      tail.add(box(THREE, 0.24, 0.28, 0.24, fire, 0, 0.08, -0.58, false)); // 尾焰
      body.add(tail); parts.tail = tail;
      const wingL = new THREE.Group(); wingL.position.set(-0.28, 0.14, 0.05);
      wingL.add(box(THREE, 0.85, 0.08, 0.48, yel, -0.44, 0, -0.05));
      wingL.add(box(THREE, 0.88, 0.12, 0.10, red, -0.44, 0.03, 0.18));
      body.add(wingL); parts.wingL = wingL;
      const wingR = new THREE.Group(); wingR.position.set(0.28, 0.14, 0.05);
      wingR.add(box(THREE, 0.85, 0.08, 0.48, yel, 0.44, 0, -0.05));
      wingR.add(box(THREE, 0.88, 0.12, 0.10, red, 0.44, 0.03, 0.18));
      body.add(wingR); parts.wingR = wingR;
      body.add(box(THREE, 0.14, 0.20, 0.16, dark, -0.20, -0.28, 0.20));
      body.add(box(THREE, 0.14, 0.20, 0.16, dark, 0.20, -0.28, 0.20));
    } else if (sp === 'pxwolf') {
      body.position.y = 0.58;
      const blue = mk(0x2563eb, 0x1d4ed8, 0.2), wht = mk(0xe2e8f0), gold = mk(0xfacc15, 0xf59e0b, 0.75);
      body.add(box(THREE, 0.50, 0.42, 0.82, blue, 0, 0.08, 0));
      body.add(box(THREE, 0.54, 0.16, 0.34, wht, 0, 0.16, 0.28)); // 白色鬃毛
      body.add(box(THREE, 0.44, 0.40, 0.46, blue, 0, 0.34, 0.48)); // 狼頭
      body.add(box(THREE, 0.24, 0.20, 0.26, wht, 0, 0.24, 0.74)); // 吻部
      body.add(box(THREE, 0.12, 0.24, 0.10, blue, -0.15, 0.62, 0.44)); // 豎耳
      body.add(box(THREE, 0.12, 0.24, 0.10, blue, 0.15, 0.62, 0.44));
      body.add(box(THREE, 0.09, 0.07, 0.05, gold, -0.13, 0.38, 0.72, false));
      body.add(box(THREE, 0.09, 0.07, 0.05, gold, 0.13, 0.38, 0.72, false));
      body.add(box(THREE, 0.54, 0.10, 0.18, gold, 0, 0.28, -0.05, false)); // 閃電背紋
      const tail = new THREE.Group(); tail.position.set(0, 0.18, -0.44);
      tail.add(box(THREE, 0.22, 0.22, 0.52, gold, 0, 0.12, -0.22, false));
      body.add(tail); parts.tail = tail;
      const legL = new THREE.Group(); legL.position.set(-0.16, -0.12, 0.24);
      legL.add(box(THREE, 0.15, 0.38, 0.15, wht, 0, -0.18, 0));
      legL.add(box(THREE, 0.15, 0.38, 0.15, blue, 0, -0.18, -0.48));
      body.add(legL); parts.legL = legL;
      const legR = new THREE.Group(); legR.position.set(0.16, -0.12, 0.24);
      legR.add(box(THREE, 0.15, 0.38, 0.15, wht, 0, -0.18, 0));
      legR.add(box(THREE, 0.15, 0.38, 0.15, blue, 0, -0.18, -0.48));
      body.add(legR); parts.legR = legR;
    } else if (sp === 'pxshark') {
      body.position.y = 1.20;
      const steel = mk(0x64748b), dark = mk(0x334155), cyan = mk(0x38bdf8, 0x0ea5e9, 0.9), red = mk(0xef4444, 0xef4444, 0.8);
      body.add(box(THREE, 0.62, 0.48, 1.05, steel, 0, 0, 0));
      body.add(box(THREE, 0.50, 0.16, 0.88, mk(0xe2e8f0), 0, -0.22, 0.04));
      body.add(box(THREE, 0.56, 0.18, 0.12, cyan, 0, 0.08, 0.54, false)); // 機甲發光護目鏡
      body.add(box(THREE, 0.14, 0.42, 0.38, dark, 0, 0.42, -0.05)); // 機甲背鰭
      body.add(box(THREE, 0.18, 0.18, 0.42, dark, -0.38, 0.16, 0.12)); // 左飛彈艙
      body.add(box(THREE, 0.18, 0.18, 0.42, dark, 0.38, 0.16, 0.12)); // 右飛彈艙
      body.add(box(THREE, 0.12, 0.12, 0.10, red, -0.38, 0.16, 0.34, false));
      body.add(box(THREE, 0.12, 0.12, 0.10, red, 0.38, 0.16, 0.34, false));
      const tail = new THREE.Group(); tail.position.set(0, 0, -0.55);
      tail.add(box(THREE, 0.16, 0.56, 0.32, dark, 0, 0.08, -0.18));
      tail.add(box(THREE, 0.22, 0.22, 0.16, cyan, 0, 0, -0.36, false)); // 噴射尾焰
      body.add(tail); parts.tail = tail;
    } else if (sp === 'pxdeer') {
      body.position.y = 0.58;
      const brown = mk(0x92400e), cream = mk(0xfef3c7), gold = mk(0xfacc15, 0xd97706, 0.5), red = mk(0xef4444, 0xdc2626, 0.8);
      body.add(box(THREE, 0.48, 0.42, 0.78, brown, 0, 0.08, 0));
      body.add(box(THREE, 0.52, 0.14, 0.24, red, 0, 0.12, 0.32)); // 紅圍巾
      body.add(box(THREE, 0.18, 0.18, 0.18, gold, 0, 0.02, 0.46, false)); // 叮噹金鈴鐺
      body.add(box(THREE, 0.40, 0.38, 0.44, brown, 0, 0.40, 0.42)); // 鹿頭
      body.add(box(THREE, 0.16, 0.14, 0.14, red, 0, 0.34, 0.68, false)); // 紅鼻子
      // 金色鹿角
      [-0.16, 0.16].forEach((ax) => {
        body.add(box(THREE, 0.08, 0.38, 0.08, gold, ax, 0.74, 0.38));
        body.add(box(THREE, 0.20, 0.08, 0.08, gold, ax * 1.4, 0.84, 0.38));
      });
      const tail = new THREE.Group(); tail.position.set(0, 0.16, -0.42);
      tail.add(box(THREE, 0.20, 0.20, 0.20, cream, 0, 0.06, -0.06));
      body.add(tail); parts.tail = tail;
      const legL = new THREE.Group(); legL.position.set(-0.15, -0.12, 0.22);
      legL.add(box(THREE, 0.13, 0.38, 0.13, brown, 0, -0.18, 0));
      legL.add(box(THREE, 0.13, 0.38, 0.13, brown, 0, -0.18, -0.44));
      body.add(legL); parts.legL = legL;
      const legR = new THREE.Group(); legR.position.set(0.15, -0.12, 0.22);
      legR.add(box(THREE, 0.13, 0.38, 0.13, brown, 0, -0.18, 0));
      legR.add(box(THREE, 0.13, 0.38, 0.13, brown, 0, -0.18, -0.44));
      body.add(legR); parts.legR = legR;
    } else {
      // astral 星珀海靈（支援四色光暈）
      body.position.y = 1.32;
      const pal = {
        blue: [0x2563eb, 0x38bdf8], purple: [0x9333ea, 0xe879f9],
        rose: [0xf43f5e, 0xfda4af], mint: [0x10b981, 0x6ee7b7]
      }[colorHint] || [0x7c3aed, 0x38bdf8];
      const mainM = mk(pal[0], pal[0], 0.45), glowM = mk(pal[1], pal[1], 0.9), starM = mk(0xfef08a, 0xfacc15, 0.9);
      body.add(box(THREE, 0.56, 0.52, 0.62, mainM, 0, 0.08, 0));
      body.add(box(THREE, 0.42, 0.32, 0.48, glowM, 0, 0.38, 0.04, false));
      body.add(box(THREE, 0.10, 0.10, 0.06, starM, -0.14, 0.14, 0.33, false));
      body.add(box(THREE, 0.10, 0.10, 0.06, starM, 0.14, 0.14, 0.33, false));
      // 飄逸雙鰭
      const wingL = new THREE.Group(); wingL.position.set(-0.30, 0.06, 0);
      wingL.add(box(THREE, 0.56, 0.08, 0.42, glowM, -0.28, 0, -0.08, false));
      body.add(wingL); parts.wingL = wingL;
      const wingR = new THREE.Group(); wingR.position.set(0.30, 0.06, 0);
      wingR.add(box(THREE, 0.56, 0.08, 0.42, glowM, 0.28, 0, -0.08, false));
      body.add(wingR); parts.wingR = wingR;
      const tail = new THREE.Group(); tail.position.set(0, -0.12, -0.34);
      tail.add(box(THREE, 0.28, 0.18, 0.52, glowM, 0, 0, -0.22, false));
      body.add(tail); parts.tail = tail;
      // 懸浮星燈光環
      const halo = new THREE.Group(); halo.position.set(0, 0.72, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        halo.add(box(THREE, 0.12, 0.12, 0.12, starM, Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42, false));
      }
      body.add(halo); parts.halo = halo;
    }

    // 寵物英雄腳下專屬金色英雄光環
    const heroRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color((PETS[sp] || PETS.pxdragon).color), side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    heroRing.rotation.x = -Math.PI / 2; heroRing.position.y = 0.04;
    root.add(heroRing);
    root.scale.set(1.12, 1.12, 1.12);
    return { root, parts };
  }

  window.TDData = {
    LEVELS, TOWERS, ENEMIES, PETS, buildWave,
    ac, playSfx, startBgm, stopBgm,
    createThemeTextures, box, buildTowerMesh, buildEnemyMesh, buildPetMesh
  };
})();
