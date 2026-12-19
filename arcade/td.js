/* 海島守衛戰 3D（自由蓋塔＋8 種三階 3D 塔＋4 大主題關卡＋動態光影粒子＋豐富音效／BGM）
 * 依賴：three.min.js、td_data.js
 */
(function () {
  'use strict';

  function distToPaths(paths, x, z) {
    let best = 999;
    for (let p = 0; p < paths.length; p++) {
      const pts = paths[p];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        let t = l2 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
        t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
        if (d < best) best = d;
      }
    }
    return best;
  }

  // ===== 建立主題 3D 關卡場景，並回傳可自由蓋塔的座標集合 =====
  function buildLevelWorld(THREE, D, scene, lvl, tex) {
    const group = new THREE.Group();
    const anim = { sea: null, falls: [], trees: [], flag: null, ambientParts: [] };
    const buildable = new Set(); // key: "gx,gz"
    const keyOf = (gx, gz) => gx + ',' + gz;

    const mTop = new THREE.MeshLambertMaterial({ map: tex.groundTop });
    const mSide = new THREE.MeshLambertMaterial({ map: tex.groundSide });
    const mDirt = new THREE.MeshLambertMaterial({ map: tex.dirt });
    const mBlock = [mSide, mSide, mTop, mDirt, mSide, mSide];
    const mShore = new THREE.MeshLambertMaterial({ map: tex.shore });
    const mCobble = new THREE.MeshLambertMaterial({ map: tex.cobble });
    const mStone = new THREE.MeshLambertMaterial({ map: tex.stone });
    const mWood = new THREE.MeshLambertMaterial({ map: tex.wood });
    const mDark = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const isLava = lvl.theme === 'lava', isSnow = lvl.theme === 'snow', isDesert = lvl.theme === 'desert';

    const mWater = isLava
      ? new THREE.MeshStandardMaterial({ map: tex.water, color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.75, roughness: 0.3 })
      : new THREE.MeshPhongMaterial({ map: tex.water, color: isSnow ? 0x93c5fd : (isDesert ? 0x2dd4bf : 0x38bdf8), transparent: true, opacity: 0.86, shininess: 90 });

    // 1. 動態液體底板（輕量 8x10 格＋貼圖滾動，省下 95% 每幀頂點計算！）
    const seaGeo = new THREE.PlaneGeometry(42, 46, 6, 8);
    seaGeo.rotateX(-Math.PI / 2);
    const sea = new THREE.Mesh(seaGeo, mWater);
    sea.position.set(0, -0.05, 0);
    group.add(sea);
    anim.sea = sea;
    anim.waterTex = tex.water;

    // 記錄樹木與城堡位置以避開可建塔格
    const blocked = new Set();
    const [cx0, cz0] = lvl.castle;
    for (let x = Math.floor(cx0) - 2; x <= Math.ceil(cx0) + 2; x++) {
      for (let z = Math.floor(cz0) - 2; z <= Math.ceil(cz0) + 2; z++) blocked.add(keyOf(x, z));
    }
    lvl.trees.forEach(([tx, tz]) => blocked.add(keyOf(Math.round(tx), Math.round(tz))));

    // 2. 體素地形（13 × 20 格，所有非路非水非樹的平坦高地都可自由蓋塔！）
    const blockGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let gx = -6; gx <= 6; gx++) {
      for (let gz = -10; gz <= 9; gz++) {
        const nx = gx / 6.3, nz = (gz + 0.5) / 9.9;
        const r = nx * nx + nz * nz + Math.sin(gx * 1.2 + gz * 0.7 + lvl.id) * 0.05;
        if (r > 1.08) continue;

        const dp = distToPaths(lvl.paths, gx, gz);
        const isRiver = (lvl.theme === 'island' && ((gz <= -6 && gz >= -9 && gx >= 0 && gx <= 1) || (gz === -6 && gx === 2)));

        if (r > 0.88 && gz > 4 && dp >= 0.85) {
          const b = new THREE.Mesh(blockGeo, mShore);
          b.scale.set(1, 0.45, 1); b.position.set(gx, 0.225, gz);
          b.receiveShadow = true; b.castShadow = true; group.add(b);
        } else if (isRiver) {
          const b = new THREE.Mesh(blockGeo, mDark);
          b.scale.set(1, 0.3, 1); b.position.set(gx, 0.15, gz); group.add(b);
          const w = new THREE.Mesh(blockGeo, mWater);
          w.scale.set(1, 0.26, 1); w.position.set(gx, 0.42, gz); group.add(w);
        } else {
          const isPath = dp < 0.82;
          const h = isPath ? 0.88 : 0.94;
          const b = new THREE.Mesh(blockGeo, isPath ? mCobble : mBlock);
          b.scale.set(1, h, 1); b.position.set(gx, h / 2, gz);
          b.receiveShadow = true; b.castShadow = true; group.add(b);
          if (!isPath && !blocked.has(keyOf(gx, gz)) && gz >= -8 && gz <= 8 && gx >= -5 && gx <= 5) {
            buildable.add(keyOf(gx, gz));
          }
        }
      }
    }

    // 3. 關卡特色地標（瀑布／火山岩漿柱／雪山冰柱／金字塔）
    if (lvl.theme === 'island') {
      group.add(D.box(THREE, 2.4, 3.0, 1.8, mStone, 0.5, 1.5, -10.0));
      group.add(D.box(THREE, 2.5, 0.45, 1.9, mBlock, 0.5, 3.1, -10.0));
      group.add(D.box(THREE, 1.1, 2.6, 0.25, mWater, 0.5, 1.6, -9.02, false));
      const mFoam = new THREE.MeshLambertMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.78 });
      for (let i = 0; i < 10; i++) {
        const drop = D.box(THREE, 0.26, 0.26, 0.26, i % 2 ? mFoam : mWater, 0.1 + Math.random() * 0.8, 0.5 + Math.random() * 2.4, -8.9, false);
        group.add(drop); anim.falls.push({ m: drop, spd: 2.0 + Math.random() * 1.4 });
      }
      // 木橋
      const bridge = new THREE.Group();
      for (let i = -2; i <= 2; i++) bridge.add(D.box(THREE, 0.34, 0.14, 1.5, mWood, i * 0.38, 0.94, 0));
      bridge.position.set(1.2, 0, -6.2); bridge.rotation.y = 0.28; group.add(bridge);
    } else if (isLava) {
      // 火山岩漿瀑布
      group.add(D.box(THREE, 2.8, 3.6, 2.0, mDark, -3.6, 1.8, -10.0));
      group.add(D.box(THREE, 1.2, 3.2, 0.3, mWater, -3.6, 1.8, -8.95, false));
      for (let i = 0; i < 10; i++) {
        const drop = D.box(THREE, 0.28, 0.28, 0.28, mWater, -4.1 + Math.random() * 1.0, 0.5 + Math.random() * 2.8, -8.85, false);
        group.add(drop); anim.falls.push({ m: drop, spd: 1.5 + Math.random() * 1.2 });
      }
    } else if (isDesert) {
      // 沙漠小金字塔裝飾
      const mPyr = new THREE.MeshLambertMaterial({ color: 0xd99b43 });
      for (let k = 0; k < 5; k++) group.add(D.box(THREE, 3.4 - k * 0.65, 0.55, 3.4 - k * 0.65, mPyr, -4.2, 1.15 + k * 0.55, -9.2));
    }

    // 4. 城堡要塞（終點）
    const castle = new THREE.Group();
    castle.position.set(cx0, 0.92, cz0);
    const roofCol = isLava ? 0x7f1d1d : (isSnow ? 0x2563eb : (isDesert ? 0xd97706 : 0xb91c1c));
    const mRoof = new THREE.MeshLambertMaterial({ color: roofCol });
    castle.add(D.box(THREE, 3.2, 2.1, 2.2, mStone, 0, 1.05, 0));
    castle.add(D.box(THREE, 1.1, 1.35, 0.2, new THREE.MeshLambertMaterial({ color: 0x2c1b10 }), 0, 0.68, 1.06));
    [-1.3, 1.3].forEach((tx) => {
      castle.add(D.box(THREE, 1.05, 3.0, 1.05, mStone, tx, 1.5, 0.8));
      for (let k = -1; k <= 1; k += 2) castle.add(D.box(THREE, 0.34, 0.34, 0.34, mStone, tx + k * 0.32, 3.15, 1.1));
    });
    castle.add(D.box(THREE, 1.4, 3.6, 1.3, mStone, 0, 1.8, -0.35));
    castle.add(D.box(THREE, 1.7, 0.5, 1.6, mRoof, 0, 3.8, -0.35));
    castle.add(D.box(THREE, 0.08, 1.3, 0.08, mWood, 0, 4.7, -0.35));
    const flag = D.box(THREE, 0.82, 0.45, 0.08, new THREE.MeshLambertMaterial({ color: 0xfacc15, emissive: 0x713f12, emissiveIntensity: 0.3 }), 0.42, 5.05, -0.35);
    castle.add(flag); anim.flag = flag;
    group.add(castle);

    // 5. 關卡主題樹木／裝飾（椰子樹、黑曜石晶簇、雪松、仙人掌）
    lvl.trees.forEach(([px, pz], idx) => {
      const tr = new THREE.Group(); tr.position.set(px, 0.92, pz);
      if (isLava) {
        const mObs = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0xea580c, emissiveIntensity: 0.35 });
        tr.add(D.box(THREE, 0.55, 1.4, 0.55, mObs, 0, 0.7, 0));
        tr.add(D.box(THREE, 0.35, 0.9, 0.35, mWater, 0.32, 0.45, 0.2, false));
      } else if (isSnow) {
        const mPine = new THREE.MeshLambertMaterial({ color: 0x1e5631 });
        const mSnowCap = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
        tr.add(D.box(THREE, 0.32, 0.7, 0.32, mWood, 0, 0.35, 0));
        tr.add(D.box(THREE, 1.25, 0.65, 1.25, mPine, 0, 0.95, 0));
        tr.add(D.box(THREE, 0.95, 0.55, 0.95, mPine, 0, 1.50, 0));
        tr.add(D.box(THREE, 0.62, 0.45, 0.62, mSnowCap, 0, 1.95, 0));
        anim.trees.push({ g: tr, phase: idx });
      } else if (isDesert) {
        const mCac = new THREE.MeshLambertMaterial({ color: 0x16a34a });
        tr.add(D.box(THREE, 0.36, 1.5, 0.36, mCac, 0, 0.75, 0));
        tr.add(D.box(THREE, 0.55, 0.24, 0.28, mCac, 0.32, 0.9, 0));
        tr.add(D.box(THREE, 0.24, 0.52, 0.28, mCac, 0.50, 1.15, 0));
      } else {
        const mL1 = new THREE.MeshLambertMaterial({ color: 0x3b8c2a }), mL2 = new THREE.MeshLambertMaterial({ color: 0x4ca638 });
        for (let s = 0; s < 4; s++) tr.add(D.box(THREE, 0.30 - s * 0.03, 0.52, 0.30 - s * 0.03, mWood, s * 0.07, 0.25 + s * 0.48, 0));
        const cr = new THREE.Group(); cr.position.set(0.26, 2.15, 0);
        for (let a = 0; a < 5; a++) {
          const lf = new THREE.Group(); lf.rotation.y = (a / 5) * Math.PI * 2 + idx;
          lf.add(D.box(THREE, 1.05, 0.16, 0.38, a % 2 ? mL1 : mL2, 0.52, 0.05, 0));
          cr.add(lf);
        }
        tr.add(cr); anim.trees.push({ g: cr, phase: idx });
      }
      group.add(tr);
    });

    // 6. 空中漂浮主題光塵粒子（雪花／火山火星／陽光光點／金沙）
    const pCol = isLava ? 0xf97316 : (isSnow ? 0xffffff : (isDesert ? 0xfde047 : 0xfef9c3));
    const pMat = new THREE.MeshBasicMaterial({ color: pCol, transparent: true, opacity: 0.78 });
    const pGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(pGeo, pMat);
      m.position.set((Math.random() - 0.5) * 14, 1.5 + Math.random() * 7, (Math.random() - 0.5) * 18);
      group.add(m);
      anim.ambientParts.push({ m, vy: isLava ? (0.8 + Math.random() * 0.8) : (isSnow ? -(1.2 + Math.random() * 0.8) : 0.25), ph: Math.random() * 6.28 });
    }

    scene.add(group);
    return { group, anim, buildable };
  }

  function ensureCss() {
    if (document.getElementById('tdx-style')) return;
    const st = document.createElement('style');
    st.id = 'tdx-style';
    st.textContent = `
      .tdx-wrap{position:relative;width:100%;min-width:280px;max-width:440px;margin:0 auto;background:#0e1b26;border-radius:14px;overflow:hidden;box-shadow:0 12px 34px rgba(0,0,0,.55);user-select:none;-webkit-user-select:none;touch-action:manipulation;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans TC","Microsoft JhengHei",sans-serif}
      .tdx-stage{position:relative;width:100%;aspect-ratio:9/16;min-height:480px;background:#132a3e;overflow:hidden}
      .tdx-gl,.tdx-2d{position:absolute;inset:0;width:100%;height:100%;display:block}
      .tdx-gl{touch-action:none}
      .tdx-2d{pointer-events:none;z-index:3}
      .tdx-hud{position:absolute;top:0;left:0;right:0;padding:8px 8px 0;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;z-index:5}
      .tdx-stats{display:flex;flex-direction:column;gap:5px}
      .tdx-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 10px 3px 6px;border-radius:999px;background:linear-gradient(180deg,#2e3b48e6,#19222be6);border:2px solid #8ea3b8;box-shadow:0 3px 8px rgba(0,0,0,.45);color:#fff;font-weight:800;font-size:13px;min-width:74px}
      .tdx-pill b{font-variant-numeric:tabular-nums}
      .tdx-btns{display:flex;gap:4px;pointer-events:auto;flex-wrap:wrap;justify-content:flex-end;max-width:220px}
      .tdx-ibtn{height:33px;min-width:33px;padding:0 6px;border-radius:9px;border:2px solid #8ea3b8;background:linear-gradient(180deg,#3a4a5ae6,#1d2833e6);color:#fff;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 3px 6px rgba(0,0,0,.4)}
      .tdx-ibtn.on{border-color:#ffd54f;background:linear-gradient(180deg,#d97706,#92400e);color:#fff8d6}
      .tdx-ibtn:active{transform:scale(.93)}
      .tdx-skills{position:absolute;right:8px;bottom:14px;display:flex;gap:8px;z-index:6}
      .tdx-sk{position:relative;width:56px;height:56px;border-radius:50%;border:2.5px solid #f5c35b;padding:0;background:radial-gradient(circle,#334155,#0f172a);cursor:pointer;box-shadow:0 5px 14px rgba(0,0,0,.55);transition:transform .12s;overflow:visible;display:flex;align-items:center;justify-content:center;font-size:26px;color:#fff}
      .tdx-petrow{display:flex;gap:5px;justify-content:center;flex-wrap:wrap;margin:6px 0 8px}
      .tdx-petbtn{padding:5px 7px;border-radius:10px;border:2px solid #4b6580;background:linear-gradient(180deg,#2b3d52,#192533);color:#fff;cursor:pointer;font-size:11.5px;font-weight:800;display:flex;align-items:center;gap:3px}
      .tdx-petbtn.on{border-color:#fde047;background:linear-gradient(180deg,#526d8d,#2a415a);box-shadow:0 0 10px rgba(253,224,71,.35)}
      .tdx-sk img{width:100%;height:100%;display:block;border-radius:50%;pointer-events:none}
      .tdx-sk.aim{transform:scale(1.12);box-shadow:0 0 0 3px #ffd54f,0 0 18px #ff6f00}
      .tdx-sk.cd{filter:grayscale(.75) brightness(.65);cursor:default}
      .tdx-sk-cd{position:absolute;inset:0;border-radius:50%;background:rgba(10,18,28,.65);color:#fff;font-weight:900;font-size:18px;display:flex;align-items:center;justify-content:center}
      .tdx-sk-lbl{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);background:#141e28eb;color:#ffe082;font-size:10px;font-weight:800;padding:1px 6px;border-radius:8px;white-space:nowrap;border:1px solid #d4a74b}
      .tdx-wavebtn{position:absolute;left:10px;bottom:18px;z-index:6;border:2px solid #ffd54f;background:linear-gradient(180deg,#f59e0b,#b45309);color:#fff;font-weight:900;font-size:13px;padding:9px 13px;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,.5);cursor:pointer;display:none;align-items:center;gap:5px}
      .tdx-wavebtn.show{display:inline-flex;animation:tdxPulse 1.2s infinite}
      @keyframes tdxPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}
      .tdx-tip{position:absolute;top:52px;left:50%;transform:translateX(-50%);background:rgba(15,25,38,.92);border:1.5px solid #ffd54f;color:#fff7d6;font-size:12.5px;font-weight:800;padding:6px 13px;border-radius:999px;z-index:8;pointer-events:none;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.45);display:none}
      .tdx-tip.show{display:block}
      .tdx-banner{position:absolute;top:38%;left:0;right:0;padding:14px 10px;background:linear-gradient(90deg,transparent,rgba(150,15,25,.92) 18%,rgba(150,15,25,.92) 82%,transparent);color:#fff3c4;text-align:center;font-weight:900;font-size:20px;letter-spacing:1.5px;text-shadow:0 3px 8px #000;z-index:9;pointer-events:none;opacity:0;transition:opacity .25s}
      .tdx-banner.show{opacity:1}
      .tdx-menu{position:absolute;z-index:10;background:rgba(17,27,39,.96);border:2px solid #d4a84f;border-radius:14px;padding:8px;box-shadow:0 10px 28px rgba(0,0,0,.7);color:#fff;width:min(310px,92%);left:50%;bottom:88px;transform:translateX(-50%)}
      .tdx-mhead{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#fde047;font-weight:800;margin-bottom:6px;padding:0 2px}
      .tdx-mclose{background:#334155;border:none;color:#fff;border-radius:6px;width:22px;height:22px;cursor:pointer;font-weight:900}
      .tdx-mgrid{display:grid;grid-template-columns:1fr 1fr;gap:5px}
      .tdx-mitem{display:flex;align-items:center;gap:6px;padding:6px 7px;border-radius:9px;background:linear-gradient(180deg,#2d3f52,#1c2936);border:1.5px solid #5c768f;color:#fff;cursor:pointer;text-align:left}
      .tdx-mitem:hover{border-color:#ffd54f}
      .tdx-mitem.no{opacity:.42;filter:grayscale(.75)}
      .tdx-mitem .tdx-em{font-size:20px;line-height:1;flex-shrink:0}
      .tdx-mitem b{display:block;font-size:12px;line-height:1.15}
      .tdx-mitem small{display:block;font-size:10.5px;color:#ffd54f;font-weight:800}
      .tdx-uphead{display:flex;align-items:center;gap:8px;margin-bottom:7px;padding-bottom:6px;border-bottom:1px solid #3c5266}
      .tdx-upacts{display:flex;gap:6px}
      .tdx-upbtn{flex:1;padding:8px;border-radius:9px;border:none;font-weight:800;font-size:12px;cursor:pointer;color:#fff}
      .tdx-upbtn.up{background:linear-gradient(180deg,#22c55e,#15803d)}
      .tdx-upbtn.up.no{background:#475569;opacity:.65}
      .tdx-upbtn.sell{background:linear-gradient(180deg,#ef4444,#b91c1c)}
      .tdx-ov{position:absolute;inset:0;background:rgba(8,16,26,.72);backdrop-filter:blur(3px);z-index:12;display:flex;align-items:center;justify-content:center;padding:14px}
      .tdx-card{width:100%;max-width:350px;background:linear-gradient(180deg,#213244,#14202c);border:2.5px solid #e0b251;border-radius:18px;padding:16px 14px;text-align:center;color:#fff;box-shadow:0 14px 36px rgba(0,0,0,.65)}
      .tdx-card h2{margin:0 0 6px;font-size:21px;color:#ffe082;text-shadow:0 2px 6px #000}
      .tdx-card p{margin:0 0 10px;font-size:12.5px;color:#cbd5e1;line-height:1.45}
      .tdx-lvgrid{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:8px 0 10px}
      .tdx-lvbtn{padding:9px 8px;border-radius:11px;border:2px solid #4b6580;background:linear-gradient(180deg,#2b3d52,#192533);color:#fff;cursor:pointer;text-align:left;transition:transform .1s}
      .tdx-lvbtn.on{border-color:#fde047;background:linear-gradient(180deg,#445c78,#26394e);box-shadow:0 0 12px rgba(253,224,71,.35)}
      .tdx-lvbtn b{display:block;font-size:13px;color:#fff}
      .tdx-lvbtn small{display:inline-block;margin-top:3px;font-size:10.5px;padding:1px 6px;border-radius:6px;background:rgba(255,255,255,.12);color:#fde047}
      .tdx-cbtn{width:100%;padding:11px 14px;border-radius:12px;border:2px solid #fde047;background:linear-gradient(180deg,#f59e0b,#c2410c);color:#fff;font-size:16px;font-weight:900;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.45);margin-top:6px}
      .tdx-cbtn.sec{border-color:#94a3b8;background:linear-gradient(180deg,#475569,#334155);font-size:14px}
      .tdx-scorebox{display:flex;justify-content:space-around;background:rgba(0,0,0,.28);border-radius:12px;padding:9px;margin:8px 0}
      .tdx-scorebox div b{display:block;font-size:19px;color:#ffd54f}
      .tdx-scorebox div span{font-size:11px;color:#94a3b8}
    `;
    document.head.appendChild(st);
  }

  function mount(container, opts) {
    ensureCss();
    const THREE = window.THREE, D = window.TDData;
    if (!THREE || !D) {
      container.innerHTML = '<div style="padding:24px;color:#fff;text-align:center">3D 模組載入失敗，請重新整理</div>';
      return { destroy: () => {} };
    }
    const o = Object.assign({ assetBase: 'arcade/td/', bestWaves: 0, pets: null, onQuit: null, onFinish: null, muted: false }, opts || {});

    // 整理可出戰的像素寵物清單（優先使用小孩在海底有星星養的寵物，若無則開放全部 5 隻像素寵物）
    const petChoices = [];
    if (Array.isArray(o.pets) && o.pets.length) {
      o.pets.forEach((p) => {
        if (D.PETS[p.species] && !petChoices.some((x) => x.species === p.species && x.label === p.name)) {
          petChoices.push({ species: p.species, label: p.name || D.PETS[p.species].name, colorHint: p.color || '' });
        }
      });
    }
    if (!petChoices.length) {
      Object.keys(D.PETS).forEach((sp) => petChoices.push({ species: sp, label: D.PETS[sp].name, colorHint: '' }));
    }

    container.innerHTML = `
      <div class="tdx-wrap">
        <div class="tdx-stage" id="tdxStage">
          <canvas class="tdx-gl" id="tdxGl"></canvas>
          <canvas class="tdx-2d" id="tdx2d"></canvas>
          <div class="tdx-hud">
            <div class="tdx-stats">
              <div class="tdx-pill">❤️ <b id="tdxHp">20</b></div>
              <div class="tdx-pill">🪙 <b id="tdxGold">220</b></div>
              <div class="tdx-pill">⚔️ <b id="tdxWave">0/20</b></div>
            </div>
            <div class="tdx-btns">
              <button class="tdx-ibtn" id="tdxCam" title="切換 3D 視角">🎥</button>
              <button class="tdx-ibtn" id="tdxSpd" title="切換速度">1x</button>
              <button class="tdx-ibtn on" id="tdxBgm" title="背景音樂">🎵</button>
              <button class="tdx-ibtn" id="tdxSfx" title="音效">${o.muted ? '🔇' : '🔊'}</button>
              <button class="tdx-ibtn" id="tdxPause" title="暫停">⏸</button>
              <button class="tdx-ibtn" id="tdxQuit" title="離開">✕</button>
            </div>
          </div>
          <div class="tdx-tip" id="tdxTip"></div>
          <div class="tdx-banner" id="tdxBanner"></div>
          <button class="tdx-wavebtn" id="tdxNextW">⚔️ 開始第 1 波</button>
          <div class="tdx-skills">
            <button class="tdx-sk" id="tdxSkP" title="寵物必殺技">
              <span id="tdxPetEm">🐉</span>
              <span class="tdx-sk-cd" id="tdxCdP" style="display:none"></span>
              <span class="tdx-sk-lbl" id="tdxPetLbl">地獄火</span>
            </button>
            <button class="tdx-sk" id="tdxSkM" title="隕石轟炸">
              <img src="${o.assetBase}sk_meteor.webp" alt="隕石">
              <span class="tdx-sk-cd" id="tdxCdM" style="display:none"></span>
              <span class="tdx-sk-lbl">隕石轟炸</span>
            </button>
            <button class="tdx-sk" id="tdxSkF" title="全場冰凍">
              <img src="${o.assetBase}sk_freeze.webp" alt="冰凍">
              <span class="tdx-sk-cd" id="tdxCdF" style="display:none"></span>
              <span class="tdx-sk-lbl">全場冰凍</span>
            </button>
          </div>
          <div id="tdxMenuHost"></div>
          <div class="tdx-ov" id="tdxOv"></div>
        </div>
      </div>
    `;

    const $ = (id) => container.querySelector('#' + id);
    const stage = $('tdxStage'), glCv = $('tdxGl'), cv2d = $('tdx2d'), ctx2d = cv2d.getContext('2d'), menuHost = $('tdxMenuHost');

    const renderer = new THREE.WebGLRenderer({ canvas: glCv, antialias: false, powerPreference: 'default' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.5, 95);
    const CAM_MODES = [
      { pos: [0, 19.8, 15.2], look: [0, 0.5, -0.3], label: '經典 3D' },
      { pos: [4.8, 13.5, 16.5], look: [0, 0.8, -0.8], label: '斜角電影' },
      { pos: [0, 26.0, 4.5], look: [0, 0.2, -0.5], label: '戰術俯視' }
    ];
    let camIdx = 0;
    const camPos = new THREE.Vector3(...CAM_MODES[0].pos), camLook = new THREE.Vector3(...CAM_MODES[0].look);
    camera.position.copy(camPos); camera.lookAt(camLook);

    const hemi = new THREE.HemisphereLight(0xdff6ff, 0x3b6e3c, 0.72);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff5d6, 1.05);
    sun.position.set(11, 22, 10);
    sun.castShadow = true; sun.shadow.mapSize.set(512, 512);
    sun.shadow.camera.near = 4; sun.shadow.camera.far = 48;
    sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
    sun.shadow.bias = -0.002;
    scene.add(sun);

    // 動態 3D 點光源池（精簡為 2 盞，保留爆炸與大招光影又大幅降低手機著色器負擔！）
    const flashLights = [];
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 8.5);
      pl.position.set(0, -10, 0);
      scene.add(pl);
      flashLights.push({ l: pl, life: 0, max: 0.25, peak: 2.5 });
    }
    function spawnFlashLight(x, y, z, col, intensity, dur) {
      const slot = flashLights.reduce((a, b) => (a.life < b.life ? a : b));
      slot.l.color.setHex(col); slot.l.position.set(x, y, z);
      slot.l.intensity = intensity || 2.8; slot.peak = intensity || 2.8;
      slot.life = dur || 0.28; slot.max = dur || 0.28;
    }

    // 自由蓋塔選取框＋攻擊範圍 3D 圓環
    const selBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.14, 1.04),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.55 })
    );
    selBox.visible = false; scene.add(selBox);

    const rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    rangeRing.rotation.x = -Math.PI / 2; rangeRing.position.y = 1.02; rangeRing.visible = false; scene.add(rangeRing);
    const rangeFill = new THREE.Mesh(
      new THREE.CircleGeometry(0.92, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.16 })
    );
    rangeFill.rotation.x = -Math.PI / 2; rangeFill.position.y = 1.01; rangeFill.visible = false; scene.add(rangeFill);

    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.94);

    function resize() {
      const w = stage.clientWidth || 360, h = stage.clientHeight || 640;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv2d.width = Math.round(w * dpr); cv2d.height = Math.round(h * dpr);
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    const S = {
      dead: false, started: false, paused: false, over: false, endless: false,
      lvlIdx: 0, petIdx: 0, speed: 1, muted: !!o.muted, bgmOn: true,
      hp: 20, gold: 180, score: 0,
      wave: 0, cleared: 0, waveActive: false, betweenTimer: 5.5,
      spawnQueue: [], spawnTimer: 0, pathToggle: 0,
      world: null, tex: null, hero: null, moveHeroMode: false,
      towers: {}, // key "gx,gz" -> tower
      enemies: [], projs: [], beams: [], rings: [], pools: [], parts: [], texts: [], meteors: [],
      selectedCell: null, aimMeteor: false,
      cdPet: 0, cdMeteor: 0, cdFreeze: 0, freezeWaveFx: 0, shake: 0, time: 0,
      raf: 0, lastT: 0
    };

    function spawnHeroPet() {
      if (S.hero && S.hero.mesh) scene.remove(S.hero.mesh.root);
      const ch = petChoices[S.petIdx] || petChoices[0];
      const cfg = D.PETS[ch.species] || D.PETS.pxdragon;
      const mesh = D.buildPetMesh(THREE, ch.species, ch.colorHint);
      const hx = 0, hz = 1.0;
      mesh.root.position.set(hx, 0.94, hz);
      scene.add(mesh.root);
      S.hero = {
        species: ch.species, label: ch.label, cfg, mesh,
        x: hx, z: hz, tx: hx, tz: hz, rotY: 0, cd: 0, phase: 0
      };
      const em = $('tdxPetEm'), lb = $('tdxPetLbl'), skP = $('tdxSkP');
      if (em) em.textContent = cfg.emoji;
      if (lb) lb.textContent = cfg.skillName;
      if (skP) skP.style.borderColor = cfg.color;
    }

    function loadLevel(idx) {
      S.lvlIdx = idx;
      const lvl = D.LEVELS[idx];
      if (S.world) scene.remove(S.world.group);
      Object.values(S.towers).forEach((t) => scene.remove(t.mesh.root));
      S.enemies.forEach((e) => scene.remove(e.mesh.root));
      S.projs.forEach((p) => scene.remove(p.m));
      S.pools.forEach((p) => scene.remove(p.m));
      S.towers = {}; S.enemies = []; S.projs = []; S.pools = []; S.beams = []; S.rings = []; S.parts = []; S.texts = []; S.meteors = [];

      scene.background = new THREE.Color(lvl.sky);
      scene.fog = new THREE.Fog(lvl.fog, 24, 54);
      hemi.color.setHex(lvl.hemiTop); hemi.groundColor.setHex(lvl.hemiBot);
      sun.color.setHex(lvl.sunCol);
      S.tex = D.createThemeTextures(THREE, lvl.theme);
      S.world = buildLevelWorld(THREE, D, scene, lvl, S.tex);
      S.gold = lvl.startGold; S.hp = 20; S.wave = 0; S.cleared = 0; S.score = 0;
      S.waveActive = false; S.endless = false; S.over = false; S.cdPet = 0; S.cdMeteor = 0; S.cdFreeze = 0; S.moveHeroMode = false;
      spawnHeroPet();
      closeMenu(); syncHud();
    }

    const raycaster = new THREE.Raycaster(), tmpV = new THREE.Vector3();
    function project2D(wx, wy, wz) {
      tmpV.set(wx, wy, wz).project(camera);
      const w = stage.clientWidth || 360, h = stage.clientHeight || 640;
      return { x: (tmpV.x * 0.5 + 0.5) * w, y: (-tmpV.y * 0.5 + 0.5) * h, z: tmpV.z };
    }

    function showTip(msg, ms) {
      const el = $('tdxTip'); el.textContent = msg; el.classList.add('show');
      clearTimeout(S._tipT);
      if (ms) S._tipT = setTimeout(() => el.classList.remove('show'), ms);
    }
    function hideTip() { $('tdxTip').classList.remove('show'); }
    function showBanner(msg) {
      const el = $('tdxBanner'); el.textContent = msg; el.classList.add('show');
      clearTimeout(S._banT);
      S._banT = setTimeout(() => el.classList.remove('show'), 2300);
    }

    function syncHud() {
      $('tdxHp').textContent = S.hp;
      $('tdxGold').textContent = S.gold;
      $('tdxWave').textContent = S.endless ? `無盡 ${S.wave}` : `${S.wave}/20`;
      const nb = $('tdxNextW');
      if (S.started && !S.over && !S.waveActive) {
        nb.classList.add('show');
        nb.textContent = S.wave === 0 ? '⚔️ 開始第 1 波' : `⚔️ 提前出波 +15🪙 (${Math.ceil(S.betweenTimer)})`;
      } else nb.classList.remove('show');
      const cdP = $('tdxCdP'), skP = $('tdxSkP');
      if (S.cdPet > 0) { cdP.style.display = 'flex'; cdP.textContent = Math.ceil(S.cdPet); skP.classList.add('cd'); }
      else { cdP.style.display = 'none'; skP.classList.remove('cd'); }
      const cdM = $('tdxCdM'), skM = $('tdxSkM');
      if (S.cdMeteor > 0) { cdM.style.display = 'flex'; cdM.textContent = Math.ceil(S.cdMeteor); skM.classList.add('cd'); }
      else { cdM.style.display = 'none'; skM.classList.remove('cd'); }
      skM.classList.toggle('aim', S.aimMeteor);
      const cdF = $('tdxCdF'), skF = $('tdxSkF');
      if (S.cdFreeze > 0) { cdF.style.display = 'flex'; cdF.textContent = Math.ceil(S.cdFreeze); skF.classList.add('cd'); }
      else { cdF.style.display = 'none'; skF.classList.remove('cd'); }
    }

    // 地面衝擊波光環特效（共用幾何體＋上限控管）
    const ringGeo = new THREE.RingGeometry(0.4, 0.65, 24);
    const poolGeo = new THREE.CircleGeometry(1, 20);
    const ballGeo = new THREE.SphereGeometry(0.24, 6, 6);
    const sharedMatCache = {};
    function getSharedMat(hexCol, opacity) {
      const k = hexCol + '_' + (opacity || 1);
      if (!sharedMatCache[k]) {
        sharedMatCache[k] = opacity && opacity < 1
          ? new THREE.MeshBasicMaterial({ color: hexCol, transparent: true, opacity, side: THREE.DoubleSide })
          : new THREE.MeshBasicMaterial({ color: hexCol });
      }
      return sharedMatCache[k];
    }
    function spawnShockwave(x, z, col, maxR, dur) {
      if (S.rings.length >= 10) { const old = S.rings.shift(); scene.remove(old.m); old.m.material.dispose(); }
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 1.05, z);
      scene.add(m);
      S.rings.push({ m, maxR: maxR || 2.5, life: dur || 0.35, max: dur || 0.35 });
    }

    // 3D 方塊粒子爆裂（共用材質快取＋最多 55 顆上限，徹底杜絕 GPU 記憶體洩漏！）
    const partGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const MAX_PARTS = 55;
    function spawn3DBurst(x, y, z, hexCol, count, spd, upward) {
      const mat = getSharedMat(hexCol, 1);
      const n = Math.min(count, 14);
      for (let i = 0; i < n; i++) {
        if (S.parts.length >= MAX_PARTS) {
          const old = S.parts.shift();
          scene.remove(old.m);
        }
        const m = new THREE.Mesh(partGeo, mat);
        m.position.set(x, y, z);
        const sc = 0.55 + Math.random() * 0.85; m.scale.set(sc, sc, sc);
        scene.add(m);
        const a = Math.random() * 6.283, v = (0.3 + Math.random() * 0.7) * spd;
        S.parts.push({ m, vx: Math.cos(a) * v, vy: (upward || 1.8) + Math.random() * spd * 0.75, vz: Math.sin(a) * v, life: 0.32 + Math.random() * 0.28, max: 0.60 });
      }
    }

    function addText(wx, wy, wz, txt, col, size) {
      if (S.texts.length >= 26) S.texts.shift();
      S.texts.push({ wx, wy, wz, txt, col: col || '#fff', size: size || 14, life: 0.78, max: 0.78 });
    }

    function closeMenu() {
      S.selectedCell = null;
      menuHost.innerHTML = '';
      selBox.visible = false; rangeRing.visible = false; rangeFill.visible = false;
    }

    function showRangeAt(x, z, rng, col) {
      rangeRing.material.color.set(col || '#38bdf8');
      rangeFill.material.color.set(col || '#38bdf8');
      rangeRing.position.set(x, 1.03, z); rangeRing.scale.set(rng, rng, 1); rangeRing.visible = true;
      rangeFill.position.set(x, 1.02, z); rangeFill.scale.set(rng, rng, 1); rangeFill.visible = true;
    }

    function openCellMenu(gx, gz) {
      const key = gx + ',' + gz;
      S.selectedCell = { gx, gz, key }; S.aimMeteor = false; hideTip();
      selBox.position.set(gx, 0.98, gz); selBox.visible = true;
      const tw = S.towers[key];

      if (!tw) {
        showRangeAt(gx, gz, 3.8, '#4ade80');
        const items = Object.keys(D.TOWERS).map((k) => {
          const t = D.TOWERS[k], ok = S.gold >= t.cost[0];
          return `<button class="tdx-mitem${ok ? '' : ' no'}" data-build="${k}">
            <span class="tdx-em">${t.emoji}</span>
            <div><b>${t.name}</b><small>🪙 ${t.cost[0]}</small></div>
          </button>`;
        }).join('');
        menuHost.innerHTML = `<div class="tdx-menu">
          <div class="tdx-mhead"><span>🛠️ 選擇要建造的 3D 防禦塔（8 種）</span><button class="tdx-mclose" id="tdxMClose">✕</button></div>
          <div class="tdx-mgrid">${items}</div>
        </div>`;
        menuHost.querySelector('#tdxMClose').onclick = closeMenu;
        menuHost.querySelectorAll('[data-build]').forEach((btn) => {
          btn.onclick = (e) => {
            e.stopPropagation();
            const k = btn.dataset.build, cfg = D.TOWERS[k];
            if (S.gold < cfg.cost[0]) return showTip('金幣不夠喔！打怪或蓋金礦塔賺錢', 1400);
            S.gold -= cfg.cost[0];
            const mesh = D.buildTowerMesh(THREE, k, 1, S.tex);
            mesh.root.position.set(gx, 0.94, gz);
            scene.add(mesh.root);
            S.towers[key] = { key, x: gx, z: gz, type: k, lv: 1, cd: 0, spent: cfg.cost[0], recoil: 0, aimY: 0, lockTarget: null, lockTime: 0, mesh };
            spawn3DBurst(gx, 1.5, gz, 0xffe082, 16, 3.4);
            spawnShockwave(gx, gz, 0xfde047, 1.6, 0.32);
            spawnFlashLight(gx, 2.2, gz, 0xfde047, 2.6, 0.30);
            D.playSfx('build', S.muted);
            closeMenu(); syncHud();
          };
        });
      } else {
        const cfg = D.TOWERS[tw.type], maxLv = tw.lv >= 3;
        showRangeAt(gx, gz, cfg.range[tw.lv - 1], cfg.color);
        const upCost = maxLv ? 0 : cfg.cost[tw.lv], okUp = !maxLv && S.gold >= upCost;
        const sellVal = Math.round(tw.spent * 0.7);
        const infoTxt = tw.type === 'mine' ? `採金 +${cfg.income[tw.lv - 1]}・周圍攻速 +${Math.round((cfg.haste[tw.lv - 1] - 1) * 100)}%` : `攻擊 ${cfg.dmg[tw.lv - 1]}・${cfg.desc}`;
        menuHost.innerHTML = `<div class="tdx-menu">
          <div class="tdx-uphead">
            <span style="font-size:28px">${cfg.emoji}</span>
            <div style="flex:1"><b>${cfg.name} Lv.${tw.lv} ${'★'.repeat(tw.lv)}</b><div style="font-size:11px;color:#93c5fd">${infoTxt}</div></div>
            <button class="tdx-mclose" id="tdxMClose">✕</button>
          </div>
          <div class="tdx-upacts">
            <button class="tdx-upbtn up${okUp ? '' : ' no'}" id="tdxDoUp">${maxLv ? '已滿級 ★★★' : `升級 Lv.${tw.lv + 1}（🪙${upCost}）`}</button>
            <button class="tdx-upbtn sell" id="tdxDoSell">拆除 +${sellVal}</button>
          </div>
        </div>`;
        menuHost.querySelector('#tdxMClose').onclick = closeMenu;
        menuHost.querySelector('#tdxDoUp').onclick = (e) => {
          e.stopPropagation();
          if (maxLv) return;
          if (S.gold < upCost) return showTip('金幣還差一點喔！', 1400);
          S.gold -= upCost; tw.spent += upCost; tw.lv++;
          scene.remove(tw.mesh.root);
          tw.mesh = D.buildTowerMesh(THREE, tw.type, tw.lv, S.tex);
          tw.mesh.root.position.set(gx, 0.94, gz);
          scene.add(tw.mesh.root);
          // 升級金色沖天光柱＋粒子煙火＋華麗和弦！
          spawnBeam([new THREE.Vector3(gx, 1.0, gz), new THREE.Vector3(gx, 7.5, gz)], 0xfde047, 0.45, 0.12);
          spawn3DBurst(gx, 2.2, gz, 0xfde047, 26, 4.6, 3.2);
          spawnShockwave(gx, gz, 0xfde047, 2.5, 0.42);
          spawnFlashLight(gx, 3.0, gz, 0xfde047, 4.0, 0.45);
          addText(gx, 3.1, gz, tw.lv === 3 ? '★ 傳說滿級! ★' : `Lv.${tw.lv} 進化!`, '#fde047', 17);
          D.playSfx('upgrade', S.muted);
          closeMenu(); syncHud();
        };
        menuHost.querySelector('#tdxDoSell').onclick = (e) => {
          e.stopPropagation();
          S.gold += sellVal;
          scene.remove(tw.mesh.root); delete S.towers[key];
          spawn3DBurst(gx, 1.5, gz, 0xcbd5e1, 14, 3.0);
          addText(gx, 2.0, gz, `+${sellVal}🪙`, '#fde047', 15);
          D.playSfx('sell', S.muted);
          closeMenu(); syncHud();
        };
      }
    }

    function spawnBeam(points3D, hexCol, dur, jitter) {
      if (S.beams.length >= 16) {
        const old = S.beams.shift();
        scene.remove(old.line); old.line.geometry.dispose(); old.mat.dispose();
      }
      const pts = [];
      for (let i = 0; i < points3D.length - 1; i++) {
        const a = points3D[i], b = points3D[i + 1], segs = jitter ? 5 : 2;
        for (let s = 0; s <= segs; s++) {
          const u = s / segs, j = (s === 0 || s === segs) ? 0 : (jitter || 0);
          pts.push(new THREE.Vector3(a.x + (b.x - a.x) * u + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * u + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * u + (Math.random() - 0.5) * j));
        }
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: hexCol, transparent: true, opacity: 1 });
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      S.beams.push({ line, mat, life: dur, max: dur });
    }

    function spawnEnemy(type) {
      const cfg = D.ENEMIES[type], lvl = D.LEVELS[S.lvlIdx];
      const pathIdx = (S.pathToggle++) % lvl.paths.length;
      const pts = lvl.paths[pathIdx];
      const scale = (S.wave <= 20 ? Math.pow(1.16, S.wave - 1) : (Math.pow(1.16, 19) * Math.pow(1.22, S.wave - 20))) * (1 + S.lvlIdx * 0.12);
      const hp = Math.round(cfg.hp * scale);
      const mesh = D.buildEnemyMesh(THREE, type);
      const [sx, sz] = pts[0];
      mesh.root.position.set(sx, 0.90, sz);
      scene.add(mesh.root);
      S.enemies.push({
        type, pathIdx, x: sx, z: sz, seg: 0, dist: 0, rotY: Math.PI,
        hp, maxHp: hp, spd: cfg.spd * (S.wave > 20 ? 1.12 : 1),
        gold: cfg.gold, score: cfg.score, armor: cfg.armor,
        lives: cfg.lives, boss: !!cfg.boss, fly: !!cfg.fly,
        slowT: 0, slowMul: 1, freezeT: 0, burnT: 0, burnDps: 0, vulnT: 0, hitT: 0,
        phase: Math.random() * 6.28, mesh
      });
    }

    function startWave(earlyBonus) {
      if (S.waveActive || S.over) return;
      if (earlyBonus && S.wave > 0) {
        S.gold += 15; addText(0, 2.5, 4, '+15🪙 提前出波!', '#fde047', 16);
        D.playSfx('coin', S.muted);
      }
      S.wave++; S.waveActive = true;
      S.spawnQueue = D.buildWave(S.wave, S.lvlIdx); S.spawnTimer = 0.2;
      if (S.wave === 7 || S.wave === 10) { showBanner('⚠️ 頭目來襲：巨型石魔像！'); D.playSfx('boss', S.muted); }
      else if (S.wave === 15 || S.wave === 20) { showBanner(S.wave === 20 ? '🔥 最終總攻：雙深淵巨龍降臨！' : '🔥 頭目警報：深淵巨龍先鋒！'); D.playSfx('boss', S.muted); }
      else if (S.wave > 20 && S.wave % 3 === 0) { showBanner(`🔥 無盡第 ${S.wave} 波・巨龍再臨！`); D.playSfx('boss', S.muted); }
      else D.playSfx('wave', S.muted);
      syncHud();
    }

    function damageEnemy(e, rawDmg, ignoreArmor, isCrit, silent) {
      if (e.hp <= 0) return;
      const mult = (ignoreArmor ? 1 : (1 - e.armor)) * (e.vulnT > 0 ? 1.3 : 1);
      const dmg = Math.max(1, Math.round(rawDmg * mult * (isCrit ? 1.6 : 1)));
      e.hp -= dmg; e.hitT = 0.12;
      if (!silent || dmg >= 15) addText(e.x, (e.fly ? 3.2 : 2.1), e.z, isCrit ? `-${dmg}!` : `-${dmg}`, isCrit ? '#fde047' : '#fff', isCrit ? 16 : 13);
      if (isCrit && !silent) D.playSfx('crit', S.muted);
      if (e.hp <= 0) {
        S.gold += e.gold; S.score += e.score + S.wave * 10;
        spawn3DBurst(e.x, e.fly ? 2.4 : 1.5, e.z, e.boss ? 0xff9f1c : 0x86efac, e.boss ? 28 : 12, e.boss ? 5.2 : 3.4);
        if (e.boss) { spawnShockwave(e.x, e.z, 0xfde047, 3.8, 0.5); spawnFlashLight(e.x, 2.5, e.z, 0xff9f1c, 4.5, 0.5); D.playSfx('boom', S.muted); }
        addText(e.x, (e.fly ? 3.5 : 2.3), e.z, `+${e.gold}🪙`, '#fde047', 14);
        scene.remove(e.mesh.root);
        D.playSfx('kill', S.muted);
      }
    }

    function castMeteor(tx, tz) {
      S.aimMeteor = false; hideTip(); S.cdMeteor = 22;
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.82, 0),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xf97316, emissiveIntensity: 1.0 })
      );
      m.position.set(tx - 4, 15, tz - 3); scene.add(m);
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.9, 3.2, 32), new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(tx, 1.05, tz); scene.add(ring);
      S.meteors.push({ m, ring, sx: tx - 4, sz: tz - 3, tx, tz, t: 0, dur: 0.42 });
      D.playSfx('meteor', S.muted); syncHud();
    }

    function castFreeze() {
      if (S.cdFreeze > 0 || !S.started || S.over) return;
      S.cdFreeze = 26; S.freezeWaveFx = 1.0; S.shake = 0.25;
      spawnShockwave(0, 0, 0x7dd3fc, 11, 0.55);
      spawnFlashLight(0, 6, 0, 0x7dd3fc, 4.0, 0.5);
      D.playSfx('freeze', S.muted);
      S.enemies.forEach((e) => {
        e.freezeT = Math.max(e.freezeT, e.boss ? 2.4 : 3.8);
        e.slowT = Math.max(e.slowT, 5.5); e.slowMul = Math.min(e.slowMul, 0.45);
        spawn3DBurst(e.x, 1.5, e.z, 0x7dd3fc, 8, 2.5);
      });
      showTip('❄️ 全場冰凍！怪物結冰定身中', 1600);
      syncHud();
    }

    function castPetUlt() {
      if (S.cdPet > 0 || !S.started || S.over || !S.hero) return;
      const H = S.hero, sp = H.species;
      S.cdPet = H.cfg.ultCd;
      S.shake = 0.42;
      const power = (140 + S.wave * 24);
      showBanner(`${H.cfg.emoji} ${H.label}發動「${H.cfg.skillName}」！`);
      spawnShockwave(H.x, H.z, new THREE.Color(H.cfg.color).getHex(), 6.5, 0.55);
      spawnFlashLight(H.x, 3.2, H.z, new THREE.Color(H.cfg.color).getHex(), 4.5, 0.55);

      if (sp === 'pxdragon') {
        D.playSfx('meteor', S.muted);
        S.enemies.forEach((e) => {
          spawn3DBurst(e.x, 1.8, e.z, 0xf97316, 12, 4.2, 2.2);
          e.burnT = Math.max(e.burnT, 4.5); e.burnDps = Math.max(e.burnDps, 36 + S.wave * 4);
          damageEnemy(e, power * 1.15, true, true);
        });
      } else if (sp === 'pxwolf') {
        D.playSfx('tesla', S.muted);
        const pts = [new THREE.Vector3(H.x, 2.4, H.z)];
        S.enemies.slice(0, 12).forEach((e) => {
          pts.push(new THREE.Vector3(e.x, e.fly ? 2.4 : 1.5, e.z));
          spawn3DBurst(e.x, 1.8, e.z, 0x38bdf8, 10, 3.8);
          damageEnemy(e, power * 1.25, true, true);
        });
        if (pts.length > 1) { spawnBeam(pts, 0x38bdf8, 0.42, 0.55); spawnBeam(pts, 0xffffff, 0.28, 0.25); }
      } else if (sp === 'pxshark') {
        D.playSfx('boom', S.muted);
        S.enemies.slice(0, 8).forEach((e) => {
          spawnShockwave(e.x, e.z, 0x60a5fa, 2.2, 0.35);
          spawn3DBurst(e.x, 1.7, e.z, 0xf97316, 12, 4.0);
          damageEnemy(e, power * 1.35, true, true);
        });
      } else if (sp === 'pxdeer') {
        D.playSfx('freeze', S.muted);
        S.enemies.forEach((e) => {
          e.freezeT = Math.max(e.freezeT, e.boss ? 2.2 : 3.2);
          e.slowT = Math.max(e.slowT, 5.5); e.slowMul = Math.min(e.slowMul, 0.42);
          spawn3DBurst(e.x, 2.0, e.z, 0xfacc15, 10, 3.5, 2.2);
          damageEnemy(e, power * 0.95, true, true);
        });
      } else {
        // astral 星珀海靈：銀河海皇破
        D.playSfx('upgrade', S.muted);
        S.enemies.forEach((e) => {
          spawnBeam([new THREE.Vector3(H.x, 2.6, H.z), new THREE.Vector3(e.x, e.fly ? 2.4 : 1.5, e.z)], 0xe879f9, 0.42, 0.2);
          spawn3DBurst(e.x, 1.9, e.z, 0xc084fc, 12, 4.0);
          e.vulnT = Math.max(e.vulnT, 5.0);
          damageEnemy(e, power * 1.2, true, true);
        });
      }
      syncHud();
    }

    // ===== 關卡選擇＋3D 像素寵物英雄選擇畫面 =====
    function showStartModal() {
      const ov = $('tdxOv'); ov.style.display = 'flex';
      const cards = D.LEVELS.map((l) => `
        <button class="tdx-lvbtn${l.id === S.lvlIdx ? ' on' : ''}" data-lv="${l.id}">
          <b>${l.icon} ${l.name}</b>
          <small>${l.diff}</small>
        </button>`).join('');
      const petBtns = petChoices.map((p, i) => `
        <button class="tdx-petbtn${i === S.petIdx ? ' on' : ''}" data-pet="${i}">
          <span>${(D.PETS[p.species] || D.PETS.pxdragon).emoji}</span>${p.label}
        </button>`).join('');
      const cur = D.LEVELS[S.lvlIdx], curP = petChoices[S.petIdx] || petChoices[0], pCfg = D.PETS[curP.species] || D.PETS.pxdragon;
      ov.innerHTML = `<div class="tdx-card">
        <h2>🏰 海島守衛戰 3D</h2>
        <p id="tdxLvDesc">${cur.desc}</p>
        <div class="tdx-lvgrid">${cards}</div>
        <div style="font-size:11.5px;color:#fde047;font-weight:800;margin-top:4px">🐾 選擇 3D 像素寵物英雄出戰（${pCfg.skillName}：${pCfg.desc}）</div>
        <div class="tdx-petrow">${petBtns}</div>
        <button class="tdx-cbtn" id="tdxStartBtn">▶ 帶「${curP.label}」挑戰「${cur.name}」</button>
      </div>`;
      ov.querySelectorAll('[data-lv]').forEach((b) => {
        b.onclick = () => { D.playSfx('click', S.muted); loadLevel(+b.dataset.lv); showStartModal(); };
      });
      ov.querySelectorAll('[data-pet]').forEach((b) => {
        b.onclick = () => { D.playSfx('click', S.muted); S.petIdx = +b.dataset.pet; spawnHeroPet(); showStartModal(); };
      });
      ov.querySelector('#tdxStartBtn').onclick = () => {
        ov.style.display = 'none';
        S.started = true; D.ac(); D.playSfx('build', S.muted);
        D.startBgm(() => S);
        showTip(`點空地蓋塔・點「${curP.label}」可移動牠的位置支援戰線！`, 3600);
        syncHud();
      };
    }

    function showEndModal(victory) {
      S.over = true; closeMenu();
      const ov = $('tdxOv'); ov.style.display = 'flex';
      const canEndless = victory && !S.endless;
      ov.innerHTML = `<div class="tdx-card">
        <h2>${victory ? '🏆 守衛成功！' : '💥 城堡失守了'}</h2>
        <p>${victory ? `太神了！你守住了「${D.LEVELS[S.lvlIdx].name}」全部 20 波攻勢！` : `撐過了 ${S.cleared} 波攻勢，換個防禦塔組合再來挑戰！`}</p>
        <div class="tdx-scorebox">
          <div><b>${S.cleared}</b><span>守住波數</span></div>
          <div><b>${S.score}</b><span>總分</span></div>
        </div>
        ${canEndless ? '<button class="tdx-cbtn" id="tdxGoEnd">🔥 繼續挑戰無盡模式</button>' : ''}
        <button class="tdx-cbtn${canEndless ? ' sec' : ''}" id="tdxDoneBtn">${o.onFinish ? '🪙 結算成績並領獎' : '🗺️ 換關卡／再玩一次'}</button>
      </div>`;
      if (canEndless) {
        ov.querySelector('#tdxGoEnd').onclick = () => {
          S.endless = true; S.over = false; S.waveActive = false; S.betweenTimer = 4;
          ov.style.display = 'none'; showBanner('🔥 無盡模式開始！拚本週冠軍！'); syncHud();
        };
      }
      ov.querySelector('#tdxDoneBtn').onclick = () => {
        if (o.onFinish) { destroy(); o.onFinish({ waves: S.cleared, score: S.score, victory }); }
        else { S.started = false; loadLevel(S.lvlIdx); showStartModal(); }
      };
    }

    // ===== 主循環 =====
    function update(dt) {
      S.time += dt;

      // 動態點光源衰減
      flashLights.forEach((f) => {
        if (f.life > 0) { f.life = Math.max(0, f.life - dt); f.l.intensity = f.peak * (f.life / f.max); }
      });

      // 環境動態：改用貼圖 UV 滑動呈現海面／岩漿流動（零頂點重算，超省電！）
      if (S.world) {
        const A = S.world.anim;
        if (A.waterTex) { A.waterTex.offset.x = (S.time * 0.06) % 1; A.waterTex.offset.y = (S.time * 0.04) % 1; }
        if (A.sea) A.sea.position.y = -0.05 + Math.sin(S.time * 1.8) * 0.05;
        A.falls.forEach((d) => { d.m.position.y -= d.spd * dt; if (d.m.position.y < 0.45) d.m.position.y = 3.0; });
        A.trees.forEach((p) => { p.g.rotation.z = Math.sin(S.time * 1.8 + p.phase) * 0.07; });
        if (A.flag) A.flag.rotation.y = Math.sin(S.time * 5.5) * 0.28;
        A.ambientParts.forEach((p) => {
          p.m.position.y += p.vy * dt;
          p.m.position.x += Math.sin(S.time * 1.5 + p.ph) * 0.25 * dt;
          if (p.m.position.y > 9) p.m.position.y = 1.2;
          if (p.m.position.y < 1.0) p.m.position.y = 8.5;
        });
      }

      // 攝影機平滑切換＋震動
      const tgtCam = CAM_MODES[camIdx];
      camPos.lerp(new THREE.Vector3(...tgtCam.pos), Math.min(1, dt * 6));
      camLook.lerp(new THREE.Vector3(...tgtCam.look), Math.min(1, dt * 6));
      camera.position.copy(camPos);
      if (S.shake > 0.01) {
        camera.position.x += (Math.random() - 0.5) * S.shake;
        camera.position.y += (Math.random() - 0.5) * S.shake;
        S.shake = Math.max(0, S.shake - dt * 1.3);
      }
      camera.lookAt(camLook);

      if (!S.started || S.paused || S.over) {
        // 開始畫面時讓 3D 像素寵物英雄保持待命呼吸與拍翅動畫！
        if (S.hero) {
          const P = S.hero.mesh.parts;
          if (P.wingL && P.wingR) { const fl = Math.sin(S.time * 6.5); P.wingL.rotation.z = fl * 0.55; P.wingR.rotation.z = -fl * 0.55; }
          if (P.tail) P.tail.rotation.y = Math.sin(S.time * 4.5) * 0.35;
          if (P.halo) P.halo.rotation.y += dt * 2.2;
          if (S.hero.cfg.fly && P.body) P.body.position.y = 1.25 + Math.sin(S.time * 3.2) * 0.14;
        }
        return;
      }
      const step = dt * S.speed;
      if (S.cdPet > 0) S.cdPet = Math.max(0, S.cdPet - step);
      if (S.cdMeteor > 0) S.cdMeteor = Math.max(0, S.cdMeteor - step);
      if (S.cdFreeze > 0) S.cdFreeze = Math.max(0, S.cdFreeze - step);
      if (S.freezeWaveFx > 0) S.freezeWaveFx = Math.max(0, S.freezeWaveFx - dt * 1.4);

      // 3D 像素寵物英雄移動、動畫與自動追擊！
      if (S.hero) {
        const H = S.hero, P = H.mesh.parts;
        const dx = H.tx - H.x, dz = H.tz - H.z, d = Math.hypot(dx, dz);
        let moving = false;
        if (d > 0.12) {
          moving = true;
          const mv = Math.min(d, 4.2 * step);
          H.x += (dx / d) * mv; H.z += (dz / d) * mv;
          H.mesh.root.position.set(H.x, 0.94, H.z);
          const want = Math.atan2(dx, dz);
          let diff = want - H.rotY;
          while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
          H.rotY += diff * Math.min(1, step * 12);
          H.mesh.root.rotation.y = H.rotY;
        }
        H.phase += step * (moving ? 14 : 4);
        if (P.legL && P.legR) {
          const sw = moving ? Math.sin(H.phase) * 0.8 : 0;
          P.legL.rotation.x = sw; P.legR.rotation.x = -sw;
        }
        if (P.wingL && P.wingR) { const fl = Math.sin(S.time * 7.5); P.wingL.rotation.z = fl * 0.6; P.wingR.rotation.z = -fl * 0.6; }
        if (P.tail) P.tail.rotation.y = Math.sin(S.time * 5.2) * 0.35;
        if (P.halo) P.halo.rotation.y += step * 2.5;
        if (H.cfg.fly && P.body) P.body.position.y = 1.25 + Math.sin(S.time * 3.8) * 0.14;

        if (H.cd > 0) H.cd -= step;
        const inR = S.enemies.filter((e) => Math.hypot(e.x - H.x, e.z - H.z) <= H.cfg.range);
        if (inR.length) {
          inR.sort((a, b) => b.dist - a.dist);
          const tgt = inR[0];
          if (!moving) {
            const want = Math.atan2(tgt.x - H.x, tgt.z - H.z);
            let diff = want - H.rotY;
            while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
            H.rotY += diff * Math.min(1, step * 12);
            H.mesh.root.rotation.y = H.rotY;
          }
          if (H.cd <= 0) {
            H.cd = H.cfg.cd;
            const dmg = Math.round(H.cfg.dmg * (1 + S.wave * 0.12));
            const ty = tgt.fly ? 2.4 : 1.5, hy = H.cfg.fly ? 2.2 : 1.6;
            if (H.species === 'pxdragon') {
              spawnBeam([new THREE.Vector3(H.x, hy, H.z), new THREE.Vector3(tgt.x, ty, tgt.z)], 0xf97316, 0.2, 0.16);
              spawn3DBurst(tgt.x, ty, tgt.z, 0xf97316, 8, 2.8);
              tgt.burnT = Math.max(tgt.burnT, 2.5); tgt.burnDps = Math.max(tgt.burnDps, 16 + S.wave * 2);
              damageEnemy(tgt, dmg, false, Math.random() < 0.22);
              D.playSfx('flame', S.muted);
            } else if (H.species === 'pxwolf') {
              const hits = inR.slice(0, 3);
              const pts = [new THREE.Vector3(H.x, hy, H.z)].concat(hits.map((e) => new THREE.Vector3(e.x, e.fly ? 2.4 : 1.5, e.z)));
              spawnBeam(pts, 0x38bdf8, 0.22, 0.35);
              hits.forEach((e) => { damageEnemy(e, dmg, true, Math.random() < 0.20); spawn3DBurst(e.x, 1.6, e.z, 0x7dd3fc, 5, 2.5); });
              D.playSfx('tesla', S.muted);
            } else if (H.species === 'pxshark') {
              spawnBeam([new THREE.Vector3(H.x, hy, H.z), new THREE.Vector3(tgt.x, ty, tgt.z)], 0x60a5fa, 0.18, 0.05);
              spawn3DBurst(tgt.x, ty, tgt.z, 0xf97316, 9, 3.2);
              S.enemies.forEach((e) => { if (Math.hypot(e.x - tgt.x, e.z - tgt.z) <= 1.8) damageEnemy(e, dmg, false, Math.random() < 0.20); });
              D.playSfx('cannon', S.muted);
            } else if (H.species === 'pxdeer') {
              spawnBeam([new THREE.Vector3(H.x, hy, H.z), new THREE.Vector3(tgt.x, ty, tgt.z)], 0xbae6fd, 0.22, 0.12);
              spawn3DBurst(tgt.x, ty, tgt.z, 0xfef08a, 8, 2.6);
              tgt.slowT = Math.max(tgt.slowT, 2.8); tgt.slowMul = Math.min(tgt.slowMul, 0.45);
              damageEnemy(tgt, dmg, false, Math.random() < 0.18);
              D.playSfx('ice', S.muted);
            } else {
              spawnBeam([new THREE.Vector3(H.x, hy, H.z), new THREE.Vector3(tgt.x, ty, tgt.z)], 0xe879f9, 0.22, 0.12);
              spawn3DBurst(tgt.x, ty, tgt.z, 0xc084fc, 8, 2.8);
              tgt.vulnT = Math.max(tgt.vulnT, 2.5);
              damageEnemy(tgt, dmg, true, Math.random() < 0.22);
              D.playSfx('laser', S.muted);
            }
          }
        }
      }

      // 波次控制
      if (!S.waveActive) {
        if (S.wave > 0) { S.betweenTimer -= step; if (S.betweenTimer <= 0) startWave(false); }
      } else {
        if (S.spawnQueue.length) {
          S.spawnTimer -= step;
          if (S.spawnTimer <= 0) {
            const nxt = S.spawnQueue.shift(); spawnEnemy(nxt.type);
            S.spawnTimer = S.spawnQueue.length ? S.spawnQueue[0].wait : 0;
          }
        } else if (S.enemies.length === 0) {
          S.waveActive = false; S.cleared = S.wave;
          const bonus = 20 + S.wave;
          S.gold += bonus; S.score += S.wave * 100;
          addText(0, 3.0, 0, `第 ${S.wave} 波守住了！+${bonus}🪙`, '#86efac', 18);
          if (S.wave === 20 && !S.endless) { D.playSfx('win', S.muted); showEndModal(true); return; }
          S.betweenTimer = 7.0;
        }
      }

      // 毒霧池持續腐蝕傷害與冒泡粒子
      for (let i = S.pools.length - 1; i >= 0; i--) {
        const pl = S.pools[i]; pl.life -= step; pl.tick -= step;
        if (Math.random() < step * 6) spawn3DBurst(pl.x + (Math.random() - 0.5) * pl.r, 1.0, pl.z + (Math.random() - 0.5) * pl.r, 0x4ade80, 1, 0.8, 1.2);
        if (pl.tick <= 0) {
          pl.tick = 0.45;
          S.enemies.forEach((e) => {
            if (!e.fly && Math.hypot(e.x - pl.x, e.z - pl.z) <= pl.r) {
              e.vulnT = Math.max(e.vulnT, 1.2);
              damageEnemy(e, pl.dps * 0.45, true, false, true);
            }
          });
        }
        if (pl.life <= 0) { scene.remove(pl.m); S.pools.splice(i, 1); }
      }

      // 怪物移動、關節走路、燃燒扣血
      const lvl = D.LEVELS[S.lvlIdx];
      for (let i = S.enemies.length - 1; i >= 0; i--) {
        const e = S.enemies[i];
        if (e.hp <= 0) continue;
        if (e.hitT > 0) e.hitT -= step;
        if (e.vulnT > 0) e.vulnT -= step;
        if (e.burnT > 0) {
          e.burnT -= step;
          if (Math.random() < step * 10) spawn3DBurst(e.x, 1.4, e.z, 0xf97316, 1, 0.9, 1.5);
          e._bt = (e._bt || 0) - step;
          if (e._bt <= 0) { e._bt = 0.5; damageEnemy(e, e.burnDps * 0.5, true, false, true); if (e.hp <= 0) continue; }
        }
        e.mesh.iceBox.visible = e.freezeT > 0;
        e.mesh.mats.forEach((m) => {
          if (e.hitT > 0) m.emissive.setHex(0x883333);
          else if (e.freezeT > 0 || e.slowT > 0) m.emissive.setHex(0x0c4a6e);
          else if (e.burnT > 0) m.emissive.setHex(0x7c2d12);
          else if (e.vulnT > 0) m.emissive.setHex(0x14532d);
          else m.emissive.setHex(0x000000);
        });
        if (e.freezeT > 0) { e.freezeT -= step; continue; }
        if (e.slowT > 0) e.slowT -= step; else e.slowMul = 1;

        const pts = lvl.paths[e.pathIdx];
        let move = e.spd * e.slowMul * step, dirX = 0, dirZ = -1;
        while (move > 0 && e.seg < pts.length - 1) {
          const [tx, tz] = pts[e.seg + 1], dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
          if (d > 0.001) { dirX = dx / d; dirZ = dz / d; }
          if (d <= move) { e.x = tx; e.z = tz; e.seg++; e.dist += d; move -= d; }
          else { e.x += dirX * move; e.z += dirZ * move; e.dist += move; move = 0; }
        }
        e.mesh.root.position.set(e.x, 0.90, e.z);
        const wantRot = Math.atan2(dirX, dirZ);
        let diff = wantRot - e.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        e.rotY += diff * Math.min(1, step * 10);
        e.mesh.root.rotation.y = e.rotY;

        e.phase += step * (e.spd * e.slowMul) * 5.2;
        const sw = Math.sin(e.phase), P = e.mesh.parts;
        if (P.legL && P.legR) {
          P.legL.rotation.x = sw * 0.78; P.legR.rotation.x = -sw * 0.78;
          P.armL.rotation.x = -sw * 0.65; P.armR.rotation.x = sw * 0.65;
          P.body.position.y = (e.type === 'golem' ? 0.72 : 0.55) + Math.abs(sw) * 0.07;
          P.body.rotation.z = sw * (e.type === 'golem' ? 0.09 : 0.05);
        }
        if (P.wingL && P.wingR) {
          const fl = Math.sin(S.time * 7.5 + e.phase * 0.2);
          P.wingL.rotation.z = fl * 0.65; P.wingR.rotation.z = -fl * 0.65;
          P.body.position.y = 1.65 + Math.sin(S.time * 3.5) * 0.16;
        }
        if (e.seg >= pts.length - 1) {
          S.hp = Math.max(0, S.hp - e.lives); S.shake = 0.45;
          D.playSfx('hurt', S.muted);
          addText(lvl.castle[0], 3.2, lvl.castle[1] + 0.5, `-${e.lives} ❤️`, '#ff6b6b', 18);
          scene.remove(e.mesh.root); S.enemies.splice(i, 1);
          if (S.hp <= 0) { showEndModal(false); return; }
        }
      }
      S.enemies = S.enemies.filter((e) => e.hp > 0);

      // 8 種防禦塔動作與開火
      const allTowers = Object.values(S.towers);
      const mines = allTowers.filter((t) => t.type === 'mine');
      allTowers.forEach((tw) => {
        const cfg = D.TOWERS[tw.type], idx = tw.lv - 1;
        // 塔的持續動態動作！
        if (tw.mesh.spinA) tw.mesh.spinA.rotation.y += step * (tw.type === 'laser' ? 4.5 : 2.6);
        if (tw.mesh.spinB) tw.mesh.spinB.rotation.z -= step * 1.4;
        if (tw.mesh.arm) tw.mesh.arm.rotation.z = Math.sin(S.time * 5.2 + tw.x) * 0.55;
        if (tw.recoil > 0) {
          tw.recoil = Math.max(0, tw.recoil - step * 4.5);
          if (tw.mesh.barrel) tw.mesh.barrel.position.z = -tw.recoil * 0.28;
          tw.mesh.root.scale.y = 1 - tw.recoil * 0.08;
        } else tw.mesh.root.scale.y = 1;

        // 計算附近金礦塔的攻速光環加成
        let haste = 1;
        if (tw.type !== 'mine') {
          mines.forEach((m) => {
            const mCfg = D.TOWERS.mine;
            if (Math.hypot(m.x - tw.x, m.z - tw.z) <= mCfg.range[m.lv - 1]) haste = Math.max(haste, mCfg.haste[m.lv - 1]);
          });
        }

        // 金礦塔自動採金（波次進行中運作）
        if (tw.type === 'mine') {
          if (S.waveActive) {
            tw.cd -= step;
            if (tw.cd <= 0) {
              tw.cd = cfg.cd[idx];
              const inc = cfg.income[idx];
              S.gold += inc;
              spawn3DBurst(tw.x, 2.0, tw.z, 0xfde047, 10, 2.6, 2.5);
              spawnFlashLight(tw.x, 2.2, tw.z, 0xfde047, 2.2, 0.25);
              addText(tw.x, 2.5, tw.z, `+${inc}🪙`, '#fde047', 15);
              D.playSfx('mine', S.muted);
            }
          }
          return;
        }

        const rng = cfg.range[idx];
        const inRange = S.enemies.filter((e) => Math.hypot(e.x - tw.x, e.z - tw.z) <= rng);
        if (!inRange.length) { tw.lockTarget = null; tw.lockTime = 0; if (tw.cd > 0) tw.cd -= step * haste; return; }
        inRange.sort((a, b) => b.dist - a.dist);
        const target = (tw.type === 'laser' && tw.lockTarget && tw.lockTarget.hp > 0 && inRange.includes(tw.lockTarget)) ? tw.lockTarget : inRange[0];

        if (tw.type === 'archer' || tw.type === 'cannon' || tw.type === 'flame' || tw.type === 'laser') {
          const want = Math.atan2(target.x - tw.x, target.z - tw.z);
          let d = want - tw.aimY;
          while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          tw.aimY += d * Math.min(1, step * 14);
          if (tw.mesh.head) tw.mesh.head.rotation.y = tw.aimY;
        }

        if (tw.cd <= 0) {
          tw.cd = cfg.cd[idx]; tw.recoil = 1;
          const ty = target.fly ? 2.4 : 1.5;
          if (tw.type === 'archer') {
            for (let s = 0; s < Math.min(cfg.multi[idx], inRange.length); s++) {
              const t = inRange[s];
              const arr = D.box(THREE, 0.08, 0.08, 0.55, getSharedMat(tw.lv >= 3 ? 0xf97316 : 0xfef08a, 1), tw.x, 2.6, tw.z, false);
              scene.add(arr);
              S.projs.push({ kind: 'arrow', m: arr, x: tw.x, y: 2.6, z: tw.z, target: t, tx: t.x, ty: t.fly ? 2.4 : 1.5, tz: t.z, spd: 19, dmg: cfg.dmg[idx], crit: Math.random() < 0.20 });
            }
            D.playSfx('arrow', S.muted);
          } else if (tw.type === 'cannon') {
            const ball = new THREE.Mesh(ballGeo, getSharedMat(0x1e293b, 1));
            ball.position.set(tw.x, 2.2, tw.z); scene.add(ball);
            S.projs.push({ kind: 'cannon', m: ball, sx: tw.x, sy: 2.2, sz: tw.z, tx: target.x, tz: target.z, t: 0, dur: 0.40, dmg: cfg.dmg[idx], splash: cfg.splash[idx] });
            spawn3DBurst(tw.x + Math.sin(tw.aimY) * 0.7, 2.2, tw.z + Math.cos(tw.aimY) * 0.7, 0xfb923c, 5, 2.2);
            spawnFlashLight(tw.x, 2.4, tw.z, 0xf97316, 2.4, 0.16);
            D.playSfx('cannon', S.muted);
          } else if (tw.type === 'ice') {
            spawnBeam([new THREE.Vector3(tw.x, 2.8, tw.z), new THREE.Vector3(target.x, ty, target.z)], 0xbae6fd, 0.24, 0.14);
            spawnFlashLight(target.x, 2.0, target.z, 0x7dd3fc, 2.2, 0.22);
            damageEnemy(target, cfg.dmg[idx], false, false);
            S.enemies.forEach((e) => {
              if (Math.hypot(e.x - target.x, e.z - target.z) <= 2.1) {
                e.slowT = Math.max(e.slowT, cfg.slowDur[idx]); e.slowMul = Math.min(e.slowMul, cfg.slow[idx]);
              }
            });
            spawn3DBurst(target.x, ty, target.z, 0x7dd3fc, 9, 2.4);
            D.playSfx('ice', S.muted);
          } else if (tw.type === 'tesla') {
            const hits = [target]; let cur = target;
            for (let c = 1; c < cfg.chain[idx]; c++) {
              const next = S.enemies.find((e) => !hits.includes(e) && Math.hypot(e.x - cur.x, e.z - cur.z) <= 3.7);
              if (!next) break; hits.push(next); cur = next;
            }
            const pts = [new THREE.Vector3(tw.x, 3.0, tw.z)].concat(hits.map((e) => new THREE.Vector3(e.x, e.fly ? 2.4 : 1.5, e.z)));
            spawnBeam(pts, 0x38bdf8, 0.26, 0.44); spawnBeam(pts, 0xffffff, 0.18, 0.20);
            spawnFlashLight(target.x, 2.2, target.z, 0x38bdf8, 3.0, 0.24);
            hits.forEach((e, k) => { damageEnemy(e, cfg.dmg[idx] * Math.pow(0.87, k), true, Math.random() < 0.15); spawn3DBurst(e.x, e.fly ? 2.4 : 1.5, e.z, 0x7dd3fc, 6, 3.0); });
            D.playSfx('tesla', S.muted);
          } else if (tw.type === 'flame') {
            const fx = tw.x + Math.sin(tw.aimY) * 1.3, fz = tw.z + Math.cos(tw.aimY) * 1.3;
            spawn3DBurst(fx, 1.9, fz, 0xf97316, 6, 3.2, 0.6);
            spawn3DBurst(target.x, 1.5, target.z, 0xfde047, 4, 2.0, 1.0);
            spawnFlashLight(fx, 2.0, fz, 0xf97316, 2.2, 0.18);
            inRange.forEach((e) => {
              if (Math.hypot(e.x - target.x, e.z - target.z) <= 1.8) {
                e.burnT = Math.max(e.burnT, 3.0); e.burnDps = Math.max(e.burnDps, cfg.burnDps[idx]);
                damageEnemy(e, cfg.dmg[idx], false, false, true);
              }
            });
            D.playSfx('flame', S.muted);
          } else if (tw.type === 'poison') {
            const orb = new THREE.Mesh(ballGeo, getSharedMat(0x22c55e, 1));
            orb.position.set(tw.x, 2.2, tw.z); scene.add(orb);
            S.projs.push({ kind: 'poison', m: orb, sx: tw.x, sy: 2.2, sz: tw.z, tx: target.x, tz: target.z, t: 0, dur: 0.42, dmg: cfg.dmg[idx], poolR: cfg.poolR[idx], poolDps: cfg.poolDps[idx] });
            D.playSfx('poison', S.muted);
          } else if (tw.type === 'laser') {
            if (tw.lockTarget !== target) { tw.lockTarget = target; tw.lockTime = 0; }
            tw.lockTime += cfg.cd[idx];
            const rampMul = Math.min(cfg.ramp[idx], 1 + tw.lockTime * 0.45);
            const from = new THREE.Vector3(tw.x, 2.75, tw.z), to = new THREE.Vector3(target.x, ty, target.z);
            spawnBeam([from, to], 0xec4899, 0.14, 0.04);
            spawnBeam([from, to], 0xffffff, 0.10, 0.0);
            spawnFlashLight(target.x, ty + 0.3, target.z, 0xec4899, 2.5, 0.14);
            if (Math.random() < 0.5) spawn3DBurst(target.x, ty, target.z, 0xf472b6, 3, 2.2);
            damageEnemy(target, cfg.dmg[idx] * cfg.cd[idx] * 2.1 * rampMul, true, rampMul > 2.0, true);
            if (Math.random() < 0.35) D.playSfx('laser', S.muted);
          }
        }
        if (tw.cd > 0) tw.cd -= step * haste;
      });

      // 投射物
      for (let i = S.projs.length - 1; i >= 0; i--) {
        const p = S.projs[i];
        if (p.kind === 'arrow') {
          if (p.target && p.target.hp > 0) { p.tx = p.target.x; p.ty = p.target.fly ? 2.4 : 1.5; p.tz = p.target.z; }
          const dx = p.tx - p.x, dy = p.ty - p.y, dz = p.tz - p.z, d = Math.hypot(dx, dy, dz);
          if (d <= p.spd * step + 0.35) {
            if (p.target && p.target.hp > 0) damageEnemy(p.target, p.dmg, false, p.crit);
            spawn3DBurst(p.tx, p.ty, p.tz, 0xfef08a, 5, 2.0);
            scene.remove(p.m); S.projs.splice(i, 1);
          } else {
            p.x += (dx / d) * p.spd * step; p.y += (dy / d) * p.spd * step; p.z += (dz / d) * p.spd * step;
            p.m.position.set(p.x, p.y, p.z); p.m.lookAt(p.tx, p.ty, p.tz);
          }
        } else if (p.kind === 'cannon' || p.kind === 'poison') {
          p.t += step / p.dur; const u = Math.min(1, p.t);
          const cx = p.sx + (p.tx - p.sx) * u, cz = p.sz + (p.tz - p.sz) * u;
          const cy = p.sy * (1 - u) + 1.1 * u + Math.sin(u * Math.PI) * 2.8;
          p.m.position.set(cx, cy, cz);
          if (u >= 1) {
            if (p.kind === 'cannon') {
              S.shake = Math.max(S.shake, 0.24);
              D.playSfx('boom', S.muted);
              spawnShockwave(p.tx, p.tz, 0xf97316, p.splash, 0.32);
              spawnFlashLight(p.tx, 2.0, p.tz, 0xf97316, 3.6, 0.30);
              spawn3DBurst(p.tx, 1.3, p.tz, 0xf97316, 18, 4.4);
              spawn3DBurst(p.tx, 1.4, p.tz, 0xfde047, 10, 2.8);
              S.enemies.forEach((e) => { if (Math.hypot(e.x - p.tx, e.z - p.tz) <= p.splash) damageEnemy(e, p.dmg, false, false); });
            } else {
              // 毒霧池生成（共用圓形幾何與材質，最多同時 6 個！）
              if (S.pools.length >= 6) { const old = S.pools.shift(); scene.remove(old.m); }
              const pm = new THREE.Mesh(poolGeo, getSharedMat(0x22c55e, 0.45));
              pm.rotation.x = -Math.PI / 2; pm.scale.set(p.poolR, p.poolR, 1); pm.position.set(p.tx, 0.99, p.tz);
              scene.add(pm);
              S.pools.push({ m: pm, x: p.tx, z: p.tz, r: p.poolR, dps: p.poolDps, life: 4.5, tick: 0.1 });
              spawnFlashLight(p.tx, 1.8, p.tz, 0x22c55e, 2.4, 0.25);
              spawn3DBurst(p.tx, 1.2, p.tz, 0x4ade80, 14, 3.0);
              S.enemies.forEach((e) => { if (Math.hypot(e.x - p.tx, e.z - p.tz) <= p.poolR) damageEnemy(e, p.dmg, true, false); });
            }
            scene.remove(p.m); S.projs.splice(i, 1);
          }
        }
      }

      // 隕石大招
      for (let i = S.meteors.length - 1; i >= 0; i--) {
        const m = S.meteors[i]; m.t += dt / m.dur; const u = Math.min(1, m.t);
        m.m.position.set(m.sx + (m.tx - m.sx) * u, 15 * (1 - u) + 1.2, m.sz + (m.tz - m.sz) * u);
        m.m.rotation.x += dt * 8; m.m.rotation.y += dt * 6;
        if (u >= 1) {
          S.shake = 0.60;
          spawnShockwave(m.tx, m.tz, 0xef4444, 4.2, 0.48);
          spawnFlashLight(m.tx, 3.0, m.tz, 0xff5722, 5.5, 0.55);
          spawn3DBurst(m.tx, 1.5, m.tz, 0xef4444, 38, 6.4);
          spawn3DBurst(m.tx, 1.7, m.tz, 0xfde047, 24, 4.4);
          const dmg = 280 + S.wave * 34;
          S.enemies.forEach((e) => { if (Math.hypot(e.x - m.tx, e.z - m.tz) <= 3.8) damageEnemy(e, dmg, true, true); });
          scene.remove(m.m); scene.remove(m.ring); S.meteors.splice(i, 1);
        }
      }

      // 衝擊波、光束、粒子、飄字（確實釋放非共用材質）
      for (let i = S.rings.length - 1; i >= 0; i--) {
        const r = S.rings[i]; r.life -= dt; const u = 1 - Math.max(0, r.life / r.max);
        const sc = 0.5 + u * r.maxR; r.m.scale.set(sc, sc, 1); r.m.material.opacity = 1 - u;
        if (r.life <= 0) { scene.remove(r.m); r.m.material.dispose(); S.rings.splice(i, 1); }
      }
      for (let i = S.beams.length - 1; i >= 0; i--) {
        const b = S.beams[i]; b.life -= dt; b.mat.opacity = Math.max(0, b.life / b.max);
        if (b.life <= 0) { scene.remove(b.line); b.line.geometry.dispose(); b.mat.dispose(); S.beams.splice(i, 1); }
      }
      for (let i = S.parts.length - 1; i >= 0; i--) {
        const p = S.parts[i]; p.life -= dt;
        p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
        p.vy -= 9.8 * dt; p.m.rotation.x += dt * 5; p.m.rotation.y += dt * 4;
        if (p.m.position.y < 0.98) { p.m.position.y = 0.98; p.vy *= -0.35; }
        if (p.life <= 0) { scene.remove(p.m); S.parts.splice(i, 1); }
      }
      for (let i = S.texts.length - 1; i >= 0; i--) {
        const t = S.texts[i]; t.life -= dt; t.wy += 1.4 * dt;
        if (t.life <= 0) S.texts.splice(i, 1);
      }
      S.enemies = S.enemies.filter((e) => e.hp > 0);
      syncHud();
    }

    function renderOverlay2D() {
      const w = stage.clientWidth || 360, h = stage.clientHeight || 640;
      ctx2d.clearRect(0, 0, w, h);
      if (S.freezeWaveFx > 0) { ctx2d.fillStyle = `rgba(125,211,252,${S.freezeWaveFx * 0.25})`; ctx2d.fillRect(0, 0, w, h); }
      S.enemies.forEach((e) => {
        if (e.hp < e.maxHp || e.boss) {
          const p = project2D(e.x, e.fly ? 3.5 : (e.boss ? 3.0 : 2.15), e.z);
          if (p.z > 1) return;
          const bw = e.boss ? 56 : 32, bh = e.boss ? 6 : 4;
          ctx2d.fillStyle = 'rgba(15,23,42,0.85)'; ctx2d.fillRect(p.x - bw / 2 - 1, p.y - 1, bw + 2, bh + 2);
          const r = Math.max(0, e.hp / e.maxHp);
          ctx2d.fillStyle = r > 0.5 ? '#4ade80' : r > 0.25 ? '#facc15' : '#f87171';
          ctx2d.fillRect(p.x - bw / 2, p.y, bw * r, bh);
        }
      });
      S.texts.forEach((t) => {
        const p = project2D(t.wx, t.wy, t.wz);
        if (p.z > 1) return;
        ctx2d.save(); ctx2d.globalAlpha = Math.max(0, t.life / t.max);
        ctx2d.font = `900 ${t.size}px -apple-system,"Noto Sans TC",sans-serif`; ctx2d.textAlign = 'center';
        ctx2d.strokeStyle = 'rgba(10,15,25,0.92)'; ctx2d.lineWidth = 3.5;
        ctx2d.strokeText(t.txt, p.x, p.y); ctx2d.fillStyle = t.col; ctx2d.fillText(t.txt, p.x, p.y);
        ctx2d.restore();
      });
    }

    function loop(ts) {
      if (S.dead) return;
      if (!S.lastT) S.lastT = ts;
      const dt = Math.min(0.05, (ts - S.lastT) / 1000);
      S.lastT = ts;
      update(dt);
      renderer.render(scene, camera);
      renderOverlay2D();
      S.raf = requestAnimationFrame(loop);
    }

    // 自由點擊任意 3D 空地蓋塔／點擊已建塔升級
    glCv.addEventListener('pointerdown', (e) => {
      if (!S.started || S.paused || S.over) return;
      const rect = glCv.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const pt = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(groundPlane, pt)) return closeMenu();
      if (S.aimMeteor) return castMeteor(pt.x, pt.z);
      // 調度 3D 像素寵物英雄移動到指定位置！
      if (S.moveHeroMode && S.hero) {
        S.moveHeroMode = false; hideTip();
        S.hero.tx = Math.max(-5.2, Math.min(5.2, pt.x));
        S.hero.tz = Math.max(-8.2, Math.min(8.0, pt.z));
        spawnShockwave(S.hero.tx, S.hero.tz, new THREE.Color(S.hero.cfg.color).getHex(), 1.2, 0.3);
        D.playSfx('click', S.muted);
        return;
      }
      if (S.hero && Math.hypot(pt.x - S.hero.x, pt.z - S.hero.z) <= 0.95) {
        closeMenu(); S.moveHeroMode = true;
        showTip(`🐾 點擊地圖任意位置，讓「${S.hero.label}」移動過去支援！`);
        D.playSfx('click', S.muted);
        return;
      }

      const gx = Math.round(pt.x), gz = Math.round(pt.z), key = gx + ',' + gz;
      if (S.towers[key]) {
        D.playSfx('click', S.muted);
        if (S.selectedCell && S.selectedCell.key === key) closeMenu(); else openCellMenu(gx, gz);
      } else if (S.world && S.world.buildable.has(key)) {
        D.playSfx('click', S.muted);
        if (S.selectedCell && S.selectedCell.key === key) closeMenu(); else openCellMenu(gx, gz);
      } else {
        closeMenu();
        showTip('這格是道路或障礙物，請點平坦空地蓋塔喔！', 1400);
      }
    });

    $('tdxCam').onclick = () => { camIdx = (camIdx + 1) % CAM_MODES.length; D.playSfx('click', S.muted); showTip(`🎥 切換視角：${CAM_MODES[camIdx].label}`, 1200); };
    $('tdxSpd').onclick = () => {
      S.speed = S.speed === 1 ? 2 : (S.speed === 2 ? 3 : 1);
      $('tdxSpd').textContent = S.speed + 'x';
      $('tdxSpd').classList.toggle('on', S.speed > 1);
      $('tdxSpd').style.background = S.speed === 3 ? 'linear-gradient(180deg,#ef4444,#991b1b)' : '';
      D.playSfx('click', S.muted);
    };
    $('tdxBgm').onclick = () => { S.bgmOn = !S.bgmOn; $('tdxBgm').classList.toggle('on', S.bgmOn); showTip(S.bgmOn ? '🎵 背景音樂已開啟' : '🎵 背景音樂已關閉', 1100); };
    $('tdxSfx').onclick = () => { S.muted = !S.muted; $('tdxSfx').textContent = S.muted ? '🔇' : '🔊'; };
    $('tdxPause').onclick = () => {
      if (!S.started || S.over) return;
      S.paused = !S.paused; $('tdxPause').textContent = S.paused ? '▶' : '⏸'; $('tdxPause').classList.toggle('on', S.paused);
      if (S.paused) showTip('⏸ 遊戲暫停中'); else hideTip();
    };
    $('tdxQuit').onclick = () => { destroy(); if (o.onQuit) o.onQuit(); };
    $('tdxNextW').onclick = () => startWave(true);
    $('tdxSkP').onclick = () => castPetUlt();
    $('tdxSkM').onclick = () => {
      if (S.cdMeteor > 0 || !S.started || S.over) return;
      S.aimMeteor = !S.aimMeteor; closeMenu(); D.playSfx('click', S.muted);
      if (S.aimMeteor) showTip('🔥 點擊 3D 地圖任何位置發射隕石！'); else hideTip();
      syncHud();
    };
    $('tdxSkF').onclick = () => castFreeze();

    loadLevel(0);
    showStartModal();
    S.raf = requestAnimationFrame(loop);

    function destroy() {
      S.dead = true;
      D.stopBgm();
      cancelAnimationFrame(S.raf);
      clearTimeout(S._tipT); clearTimeout(S._banT);
      window.removeEventListener('resize', resize);
      renderer.dispose();
    }
    return { destroy, state: S };
  }

  window.TDGame = { mount };
})();
