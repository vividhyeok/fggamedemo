/* ============================================================
   PIXEL FIGHTER — 8bit 격투게임
   순수 캔버스. 스프라이트는 코드로 그려서 생성(외부 이미지 없음).
   ============================================================ */
(() => {
  "use strict";

  const cv = document.getElementById("game");
  const ctx = cv.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const W = cv.width;   // 640
  const H = cv.height;  // 360
  const GROUND = 300;   // y of floor

  // ---- input ----
  const keys = {};
  const DOWN = new Set();
  addEventListener("keydown", (e) => {
    if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"," "].includes(e.key)) e.preventDefault();
    keys[e.key] = true;
    if (!e.repeat) DOWN.add(e.key);
  });
  addEventListener("keyup", (e) => { keys[e.key] = false; });

  // ---- palettes (8bit limited colors) ----
  const PAL_P1 = { skin:"#f2c29b", skinD:"#c98f63", suit:"#3b6fe0", suitD:"#2347a0",
                   belt:"#ffd34d", hair:"#3a2a1a", eye:"#1a1a2a", trim:"#aee0ff" };
  const PAL_P2 = { skin:"#e8b487", skinD:"#b87a4d", suit:"#e23b53", suitD:"#9a1f33",
                   belt:"#222831", hair:"#1a1a1a", eye:"#1a1a2a", trim:"#ffb0bf" };

  // pixel helper (1 unit = 1 css pixel at internal res)
  function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x|0, y|0, w|0, h|0); }

  // ---------- Fighter ----------
  class Fighter {
    constructor(x, pal, facing, name) {
      this.x = x;
      this.y = GROUND;
      this.vx = 0; this.vy = 0;
      this.w = 34; this.h = 70;
      this.facing = facing; // 1 right, -1 left
      this.pal = pal;
      this.name = name;
      this.hp = 100;
      this.onGround = true;
      this.state = "idle"; // idle, walk, jump, crouch, punch, kick, block, hit, ko
      this.anim = 0;       // animation timer
      this.atk = null;     // {type,time,dur,hitDone,dmg,reach}
      this.hitStun = 0;
      this.blocking = false;
      this.wins = 0;
      this.flash = 0;      // hurt flash
    }

    get cx() { return this.x; }                 // center x
    get top() { return this.y - this.h; }
    rect() { return { x:this.x - this.w/2, y:this.y - this.h, w:this.w, h:this.h }; }

    startAttack(type) {
      if (this.atk || !this.onGround || this.hitStun > 0) return;
      if (type === "punch") this.atk = { type, time:0, dur:18, hit:[5,11], hitDone:false, dmg:6, reach:40 };
      else                  this.atk = { type, time:0, dur:28, hit:[9,17], hitDone:false, dmg:11, reach:52 };
      this.state = type;
      this.anim = 0;
    }

    // attack hitbox active this frame?
    activeHit() {
      if (!this.atk) return null;
      const a = this.atk;
      if (a.time < a.hit[0] || a.time > a.hit[1] || a.hitDone) return null;
      const reach = a.reach;
      const hx = this.facing === 1 ? this.x + 8 : this.x - 8 - reach;
      const hy = this.top + (a.type === "kick" ? 34 : 16);
      return { x:hx, y:hy, w:reach, h:18, dmg:a.dmg, kb: a.type==="kick"?5:3 };
    }

    update(opp) {
      // gravity
      if (!this.onGround) {
        this.vy += 0.9;
        this.y += this.vy;
        if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; this.onGround = true;
          if (this.state === "jump") this.state = "idle"; }
      }
      // face opponent when grounded & idle-ish
      if (this.onGround && !this.atk && this.hitStun <= 0) {
        this.facing = opp.x >= this.x ? 1 : -1;
      }
      // horizontal
      this.x += this.vx;
      this.x = Math.max(24, Math.min(W - 24, this.x));
      if (this.onGround) this.vx *= 0.6;

      // attack timer
      if (this.atk) {
        this.atk.time++;
        if (this.atk.time >= this.atk.dur) { this.atk = null; if (this.state==="punch"||this.state==="kick") this.state="idle"; }
      }
      if (this.hitStun > 0) { this.hitStun--; if (this.hitStun===0 && this.hp>0) this.state="idle"; }
      if (this.flash > 0) this.flash--;
      this.anim++;
    }

    takeHit(dmg, dir, kb) {
      const blocked = this.blocking && this.onGround;
      const real = blocked ? Math.max(1, dmg*0.2|0) : dmg;
      this.hp = Math.max(0, this.hp - real);
      this.flash = 6;
      this.vx = dir * (blocked ? 1.5 : kb);
      if (!blocked) { this.hitStun = 14; this.state = "hit"; }
      else { this.hitStun = 6; this.state = "block"; }
      if (this.hp <= 0) { this.state = "ko"; this.hitStun = 999; this.vy = -6; this.onGround = false; }
      return { blocked, real };
    }

    draw() {
      const p = this.pal;
      const f = this.facing;
      const t = this.top;
      const cx = this.x;
      // mirror coordinate helper: ox is offset from center, positive = forward(facing)
      const fx = (ox) => cx + f * ox;
      const hurt = this.flash > 0 && (this.flash % 2 === 0);

      ctx.save();

      // shadow
      ctx.fillStyle = "rgba(0,0,0,.35)";
      ctx.beginPath();
      ctx.ellipse(cx, GROUND + 4, 22, 6, 0, 0, Math.PI*2);
      ctx.fill();

      const SK = hurt ? "#ffffff" : p.skin, SKD = hurt ? "#ffd0d0" : p.skinD;
      const SU = hurt ? "#ffffff" : p.suit, SUD = hurt ? "#ffe0e0" : p.suitD;

      // pose offsets
      const walking = this.state === "walk";
      const legSwing = walking ? Math.sin(this.anim * 0.4) * 6 : 0;
      const crouch = this.state === "crouch" ? 14 : 0;
      const yb = t + crouch; // body top when crouching lowers

      // ---- legs ----
      const hipY = yb + 44;
      // back leg
      px(fx(-10) - 5, hipY, 9, 26 - crouch, SUD);
      px(fx(-10) - 5, hipY + (26-crouch) - 5, 11, 5, "#2a2a3a"); // foot
      // front leg (swings while walking)
      px(fx(2) - 4 + legSwing*0.0, hipY, 9, 26 - crouch, SU);
      px(fx(2) - 4, hipY + (26-crouch) - 5, 11, 5, "#1a1a28");

      // ---- torso ----
      px(fx(-9), yb + 22, 22, 24, SU);
      px(fx(-9), yb + 22, 22, 4, SUD);             // shoulder shade
      px(fx(-9), yb + 40, 22, 4, p.belt);          // belt

      // ---- head ----
      const headY = yb + 4;
      px(fx(-7), headY, 18, 18, SK);
      px(fx(-7), headY, 18, 5, p.hair);            // hair top
      px(fx(-7), headY, 4, 14, p.hair);            // hair side(back)
      // eye (front-facing direction)
      px(fx(4), headY + 8, 3, 3, p.eye);
      px(fx(-7), headY+16, 18, 3, SKD);            // jaw shade
      // headband trim
      px(fx(-7), headY + 5, 18, 2, p.trim);

      // ---- arms / attacks ----
      const armY = yb + 24;
      if (this.state === "punch") {
        const ext = this.atk ? Math.min(26, this.atk.time * 3) : 0;
        // back arm tucked
        px(fx(-12), armY, 6, 14, SKD);
        // punching arm
        px(fx(8), armY + 2, 8 + ext, 8, SU);
        px(fx(8) + (f===1?ext:-ext) + (f===1?6:-6), armY, 8, 10, SK); // fist
      } else if (this.state === "kick") {
        // arms back for balance
        px(fx(-12), armY, 6, 14, SKD);
        px(fx(6), armY, 6, 14, SU);
        // extended kicking leg overrides front leg
        const ext = this.atk ? Math.min(34, this.atk.time * 3) : 0;
        px(fx(4), hipY + 6, 14 + ext, 9, SU);
        px(fx(4) + (f===1?ext:-ext) + (f===1?14:-6), hipY + 4, 9, 9, "#1a1a28"); // foot
      } else if (this.state === "block") {
        // both forearms up in front
        px(fx(2), armY - 2, 9, 20, SK);
        px(fx(5), armY - 4, 9, 8, p.trim);
      } else {
        // idle/walk arms
        const sway = walking ? Math.sin(this.anim*0.4)*4 : Math.sin(this.anim*0.08)*1.5;
        px(fx(-12), armY + sway, 6, 14, SKD);
        px(fx(8), armY - sway, 6, 14, SK);
      }

      // KO overlay
      if (this.state === "ko") {
        ctx.globalAlpha = 0.0; // body already faded by flash off
      }

      ctx.restore();
    }
  }

  // ---------- CPU AI ----------
  function cpuThink(cpu, player) {
    if (cpu.hitStun > 0 || cpu.state === "ko" || player.state === "ko") return;
    const dist = Math.abs(cpu.x - player.x);
    const dir = player.x < cpu.x ? -1 : 1;

    cpu.blocking = false;

    // react to player's active attack: block sometimes
    if (player.atk && dist < 70) {
      if (Math.random() < (0.28 + difficulty*0.12)) { cpu.blocking = true; cpu.state = "block"; return; }
    }

    if (dist > 70) {
      // approach
      cpu.vx = dir * 2.4;
      cpu.state = "walk";
      // occasional jump-in
      if (cpu.onGround && Math.random() < 0.012) { cpu.vy = -13; cpu.onGround = false; cpu.state = "jump"; }
    } else if (dist > 38) {
      // in range: attack
      if (cpu.onGround && !cpu.atk && Math.random() < (0.025 + difficulty*0.022)) {
        cpu.startAttack(Math.random() < 0.55 ? "punch" : "kick");
      } else if (Math.random() < 0.02) {
        cpu.vx = -dir * 2; // back off a bit (spacing)
        cpu.state = "walk";
      } else if (!cpu.atk) {
        cpu.state = "idle";
      }
    } else {
      // too close, attack or retreat
      if (cpu.onGround && !cpu.atk && Math.random() < 0.08) cpu.startAttack("punch");
      else { cpu.vx = -dir * 1.6; cpu.state = "walk"; }
    }
  }

  // ---------- Game state ----------
  let mode = "title";   // title, ready, fight, roundend, matchend
  let player, cpu;
  let timer, roundNum, difficulty;
  let banner = "", bannerT = 0;
  let shake = 0;
  let hitSparks = [];

  function newMatch() {
    roundNum = 1;
    difficulty = 1;
    startRound(true);
  }
  function startRound(reset) {
    player = new Fighter(180, PAL_P1, 1, "YOU");
    cpu    = new Fighter(W - 180, PAL_P2, -1, "CPU");
    if (reset) { player.wins = 0; cpu.wins = 0; }
    else { player.wins = pW; cpu.wins = cW; }
    timer = 60 * 60; // 60s @60fps
    mode = "ready";
    banner = "ROUND " + roundNum; bannerT = 90;
  }
  let pW = 0, cW = 0;

  function spark(x, y, blocked) {
    for (let i=0;i<(blocked?6:10);i++)
      hitSparks.push({ x, y, vx:(Math.random()-0.5)*5, vy:(Math.random()-0.7)*5,
                       life:18, c: blocked? "#9fd2ff" : (Math.random()<0.5?"#ffd34d":"#ff5a3c") });
  }

  // ---------- per-frame ----------
  function update() {
    if (mode === "title") {
      if (DOWN.has("Enter") || DOWN.has(" ")) { newMatch(); }
      return;
    }
    if (mode === "matchend") {
      if (DOWN.has("Enter") || DOWN.has(" ")) { mode = "title"; }
      DOWN.clear(); return;
    }

    if (bannerT > 0) bannerT--;

    if (mode === "ready") {
      if (bannerT <= 0) { mode = "fight"; banner = "FIGHT!"; bannerT = 50; }
    }

    const live = mode === "fight";

    // ----- player control -----
    if (live && player.state !== "ko") {
      player.blocking = false;
      const canAct = player.hitStun <= 0 && !player.atk;
      if (player.onGround) {
        if (keys["Shift"]) { player.blocking = true; if (canAct) player.state = "block"; }
        else if (keys["ArrowDown"] && canAct) { player.state = "crouch"; }
        else if (canAct) {
          if (keys["ArrowLeft"])  { player.vx = -3; player.state = "walk"; }
          else if (keys["ArrowRight"]) { player.vx = 3; player.state = "walk"; }
          else if (player.state==="walk"||player.state==="crouch") player.state = "idle";
        }
        if (DOWN.has("ArrowUp") && canAct) { player.vy = -14; player.onGround = false; player.state = "jump"; }
        if (DOWN.has("z") || DOWN.has("Z")) player.startAttack("punch");
        if (DOWN.has("x") || DOWN.has("X")) player.startAttack("kick");
      }
    }

    // ----- cpu -----
    if (live && cpu.state !== "ko") cpuThink(cpu, player);

    // ----- physics -----
    if (mode !== "title") { player.update(cpu); cpu.update(player); }

    // ----- collisions: bodies push apart -----
    if (mode !== "title") {
      const d = cpu.x - player.x;
      const minD = 30;
      if (Math.abs(d) < minD) {
        const push = (minD - Math.abs(d)) / 2;
        const s = d >= 0 ? 1 : -1;
        player.x -= s * push; cpu.x += s * push;
        player.x = Math.max(24, Math.min(W-24, player.x));
        cpu.x = Math.max(24, Math.min(W-24, cpu.x));
      }
    }

    // ----- attack resolution -----
    if (live) {
      resolveHit(player, cpu);
      resolveHit(cpu, player);
    }

    // ----- timer & win check -----
    if (live) {
      timer--;
      if (player.hp <= 0 || cpu.hp <= 0 || timer <= 0) endRound();
    }

    // sparks
    hitSparks.forEach(s => { s.x += s.vx; s.y += s.vy; s.vy += 0.3; s.life--; });
    hitSparks = hitSparks.filter(s => s.life > 0);
    if (shake > 0) shake--;

    DOWN.clear();
  }

  function resolveHit(att, def) {
    const hb = att.activeHit();
    if (!hb) return;
    const r = def.rect();
    const overlap = hb.x < r.x + r.w && hb.x + hb.w > r.x &&
                    hb.y < r.y + r.h && hb.y + hb.h > r.y;
    if (overlap) {
      att.atk.hitDone = true;
      const res = def.takeHit(hb.dmg, att.facing, hb.kb);
      spark((att.facing===1? r.x : r.x+r.w), hb.y+9, res.blocked);
      shake = res.blocked ? 3 : 7;
    }
  }

  function endRound() {
    mode = "roundend";
    let msg;
    if (player.hp > cpu.hp) { pW++; msg = "YOU WIN"; cpu.state="ko"; cpu.hitStun=999; }
    else if (cpu.hp > player.hp) { cW++; msg = "YOU LOSE"; player.state="ko"; player.hitStun=999; }
    else { msg = "DRAW"; }
    banner = msg; bannerT = 140;
    setTimeout(() => {
      if (pW >= 2 || cW >= 2) {
        mode = "matchend";
        banner = pW >= 2 ? "★ YOU ARE THE CHAMPION ★" : "GAME OVER";
        bannerT = 99999;
      } else {
        roundNum++;
        difficulty = Math.min(3, difficulty + 0.6);
        startRound(false);
      }
    }, 2300);
  }

  // ---------- render ----------
  function drawBackground() {
    // sky gradient (dusk arena)
    const g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0, "#241b3a"); g.addColorStop(0.5, "#3d2b53"); g.addColorStop(1, "#1a1226");
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);

    // distant sun
    px(W/2-20, 50, 40, 40, "#ff8a4d");
    px(W/2-24, 54, 48, 32, "rgba(255,138,77,.25)");

    // mountains (pixel)
    ctx.fillStyle = "#2b2140";
    for (let i=0;i<6;i++){ const bx=i*120-30; ctx.beginPath();
      ctx.moveTo(bx,200); ctx.lineTo(bx+70,120); ctx.lineTo(bx+140,200); ctx.fill(); }

    // crowd silhouette band
    px(0, 200, W, 40, "#15101f");
    for (let i=0;i<W;i+=14){ px(i+ (i/14%2?2:6), 196 + (i%3), 8, 10, "#241830"); }

    // floor
    px(0, GROUND, W, H-GROUND, "#6b4a2a");
    px(0, GROUND, W, 6, "#8a6238");
    for (let i=0;i<W;i+=32) px(i, GROUND+6, 16, H-GROUND, "#5a3d22");
    px(0, GROUND, W, 2, "#b98a52");
  }

  function bar(x, y, w, h, hp, flip, name) {
    px(x-2,y-2,w+4,h+4, "#0a0a12");
    px(x,y,w,h, "#3a1414");
    const fillW = Math.max(0, w * hp/100)|0;
    const col = hp>50? "#37d34d" : hp>25? "#ffd34d" : "#ff3b3b";
    if (flip) px(x + (w-fillW), y, fillW, h, col);
    else px(x, y, fillW, h, col);
    // gloss
    px(x, y, w, 2, "rgba(255,255,255,.18)");
    ctx.fillStyle = "#e8e8f0"; ctx.font = "10px 'Courier New'";
    ctx.textAlign = flip? "right":"left";
    ctx.fillText(name, flip? x+w : x, y-6);
  }

  function drawHUD() {
    bar(24, 28, 250, 16, player.hp, false, player.name);
    bar(W-24-250, 28, 250, 16, cpu.hp, true, cpu.name);

    // round win pips
    for (let i=0;i<2;i++){ px(24+i*16, 52, 11, 11, i<pW? "#ffd34d":"#3a3a4a"); }
    for (let i=0;i<2;i++){ px(W-24-11-i*16, 52, 11, 11, i<cW? "#ffd34d":"#3a3a4a"); }

    // timer
    const sec = Math.max(0, Math.ceil(timer/60));
    ctx.fillStyle = "#0a0a12"; px(W/2-22, 24, 44, 26, "#0a0a12");
    ctx.fillStyle = sec<=10? "#ff5a3c" : "#ffd34d";
    ctx.font = "22px 'Courier New'"; ctx.textAlign = "center";
    ctx.fillText(String(sec).padStart(2,"0"), W/2, 45);
  }

  function drawBanner() {
    if (bannerT <= 0 && mode!=="title" && mode!=="matchend") return;
    ctx.textAlign = "center";
    if (mode === "title") {
      ctx.fillStyle = "#ffd34d"; ctx.font = "44px 'Courier New'";
      ctx.fillText("PIXEL FIGHTER", W/2, 150);
      ctx.fillStyle = "#aee0ff"; ctx.font = "16px 'Courier New'";
      ctx.fillText("8BIT 격투 · YOU vs CPU", W/2, 182);
      if (Math.floor(Date.now()/500)%2)
      { ctx.fillStyle = "#fff"; ctx.font="18px 'Courier New'";
        ctx.fillText("PRESS  ENTER / SPACE  TO START", W/2, 240); }
      ctx.fillStyle = "#8a8aa8"; ctx.font="12px 'Courier New'";
      ctx.fillText("← → 이동  ↑ 점프  ↓ 앉기  Z 펀치  X 킥  Shift 가드", W/2, 290);
      return;
    }
    const big = mode==="matchend";
    ctx.fillStyle = "rgba(0,0,0,.35)";
    if (banner==="FIGHT!"||mode==="ready"||mode==="roundend"||big)
      ctx.fillRect(0, H/2-46, W, big?70:64);
    ctx.fillStyle = banner==="YOU WIN"||banner.includes("CHAMPION") ? "#ffd34d"
                   : banner==="YOU LOSE"||banner==="GAME OVER" ? "#ff5a3c" : "#ffffff";
    ctx.font = (big?26:38) + "px 'Courier New'";
    ctx.fillText(banner, W/2, H/2 + (big?2:6));
    if (big) { ctx.fillStyle="#aee0ff"; ctx.font="14px 'Courier New'";
      ctx.fillText("PRESS ENTER TO CONTINUE", W/2, H/2+34); }
  }

  function render() {
    ctx.save();
    if (shake>0) ctx.translate((Math.random()-0.5)*shake, (Math.random()-0.5)*shake);

    drawBackground();

    if (mode === "title") { drawBanner(); ctx.restore(); return; }

    // draw fighters (back-to-front by x not needed; draw both)
    cpu.draw();
    player.draw();

    // sparks
    hitSparks.forEach(s => { ctx.globalAlpha = Math.max(0,s.life/18);
      px(s.x, s.y, 4, 4, s.c); });
    ctx.globalAlpha = 1;

    drawHUD();
    drawBanner();
    ctx.restore();
  }

  // Fixed-timestep loop driven by a timer so it keeps running even when the
  // tab is backgrounded/hidden (requestAnimationFrame is paused while hidden).
  // rAF is used as the smooth render pump when visible.
  const STEP = 1000 / 60;
  let acc = 0, last = performance.now();
  function tick(now) {
    if (now === undefined) now = performance.now();
    let dt = now - last; last = now;
    if (dt > 1000) dt = 1000;       // cap fast-forward after a long sleep
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 70) { update(); acc -= STEP; guard++; }
    render();
  }
  // Render pump: rAF when visible (smooth), interval fallback when hidden.
  function raf() { tick(); requestAnimationFrame(raf); }
  requestAnimationFrame(raf);
  setInterval(() => { if (document.hidden) tick(); }, STEP);
})();
