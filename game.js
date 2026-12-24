import { addCityScore, getTopCities } from "./firebase.js";
import { gameAudio } from "./audio.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// UI elements
const hud = document.getElementById("hud");
const hudCity = document.getElementById("hudCity");
const hudKites = document.getElementById("hudKites");
const heartsEl = document.getElementById("hearts");
const muteBtn = document.getElementById("muteBtn");
const toast = document.getElementById("toast");
const controlsHint = document.getElementById("controlsHint");
const duckBtn = document.getElementById("duckBtn");

const cityModal = document.getElementById("cityModal");
const cityInput = document.getElementById("cityInput");
const startBtn = document.getElementById("startBtn");
const openBoardFromStart = document.getElementById("openBoardFromStart");

const leaderboardModal = document.getElementById("leaderboardModal");
const leaderboardList = document.getElementById("leaderboardList");
const closeBoardBtn = document.getElementById("closeBoardBtn");

const gameOverModal = document.getElementById("gameOverModal");
const goCity = document.getElementById("goCity");
const goKites = document.getElementById("goKites");
const goScore = document.getElementById("goScore");
const playAgainBtn = document.getElementById("playAgainBtn");
const goBoardBtn = document.getElementById("goBoardBtn");

const winModal = document.getElementById("winModal");
const winCity = document.getElementById("winCity");
const winScore = document.getElementById("winScore");
const winPlayAgainBtn = document.getElementById("winPlayAgainBtn");
const winBoardBtn = document.getElementById("winBoardBtn");

// Internal logical resolution for crisp 9:16 ratio
const W = 360;
const H = 640;
canvas.width = W;
canvas.height = H;

const TARGET_KITES = 20; // 1 Kodi!
const ROAD_Y = 505;
const SCOOTER_X = 128;
const SCOOTER_Y = ROAD_Y - 22;

// State
let state = "MENU"; // MENU, PLAYING, GAMEOVER, WIN
let currentCity = "";
let kitesCollected = 0;
let score = 0;
let lives = 3;
let speed = 175;
let roadOffset = 0;
let wheelAngle = 0;
let lastTime = 0;
let toastTimer = 0;
let hitFlash = 0;
let isMuted = false;

// Rider state
let isDucking = false;
let duckAmount = 0; // 0 = upright, 1 = fully ducked
let reachTimer = 0; // >0 = arm reaching up to grab kite thread
let swipeStartY = null;

// Dynamic entities
let kites = [];
let threads = [];
let confetti = [];
let kiteSpawnTimer = 1.1;
let threadSpawnTimer = 1.6;

function showToast(text, color = "rgba(234, 88, 12, 0.95)") {
  toast.textContent = text;
  toast.style.background = color;
  toast.classList.remove("hidden");
  toastTimer = 1.1;
}

function updateHearts() {
  heartsEl.textContent = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(Math.max(0, 3 - lives));
}

function spawnKite() {
  const colors = ["#ef4444", "#8b5cf6", "#10b981", "#ec4899", "#3b82f6", "#eab308", "#f97316"];
  const y = 215 + Math.random() * 85; // Floating above rider's head
  kites.push({
    x: W + 45,
    y,
    tailLen: 72 + Math.random() * 28,
    color: colors[Math.floor(Math.random() * colors.length)],
    size: 20,
    wobble: Math.random() * Math.PI * 2,
    caught: false
  });
}

function spawnThread() {
  // 55% throat-level (danger!), 25% above head (safe), 20% below scooter/road (safe)
  const roll = Math.random();
  let zone = "throat";
  let y = SCOOTER_Y - 78; // Right at rider's neck/throat height
  if (roll > 0.55 && roll <= 0.8) {
    zone = "high";
    y = SCOOTER_Y - 165 - Math.random() * 45;
  } else if (roll > 0.8) {
    zone = "low";
    y = ROAD_Y - 10 + Math.random() * 28;
  }

  threads.push({
    x: W + 30,
    y,
    zone,
    passed: false,
    hit: false,
    length: zone === "throat" ? 48 : 38
  });
}

function burstConfetti() {
  const colors = ["#f97316", "#facc15", "#22c55e", "#3b82f6", "#ec4899", "#ffffff"];
  confetti = [];
  for (let i = 0; i < 110; i++) {
    confetti.push({
      x: Math.random() * W,
      y: -20 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90,
      vy: 90 + Math.random() * 140,
      size: 5 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 8,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }
}

function resetGame() {
  kitesCollected = 0;
  score = 0;
  lives = 3;
  speed = 175;
  isDucking = false;
  duckAmount = 0;
  reachTimer = 0;
  hitFlash = 0;
  kites = [];
  threads = [];
  confetti = [];
  kiteSpawnTimer = 0.9;
  threadSpawnTimer = 1.8;

  hudCity.textContent = currentCity;
  hudKites.textContent = "0";
  updateHearts();

  cityModal.classList.add("hidden");
  gameOverModal.classList.add("hidden");
  winModal.classList.add("hidden");
  leaderboardModal.classList.add("hidden");
  hud.classList.remove("hidden");
  controlsHint.classList.remove("hidden");

  state = "PLAYING";
  showToast("GO! 1 KODI (20)", "rgba(14, 165, 233, 0.95)");
}

async function finishGame(won) {
  state = won ? "WIN" : "GAMEOVER";
  hud.classList.add("hidden");
  controlsHint.classList.add("hidden");
  isDucking = false;

  const finalScore = Math.floor(score);
  await addCityScore(currentCity, finalScore);

  if (won) {
    gameAudio.playWin();
    burstConfetti();
    winCity.textContent = currentCity;
    winScore.textContent = finalScore;
    winModal.classList.remove("hidden");
  } else {
    goCity.textContent = currentCity;
    goKites.textContent = `${kitesCollected}/${TARGET_KITES}`;
    goScore.textContent = finalScore;
    gameOverModal.classList.remove("hidden");
  }
}

async function openLeaderboard() {
  leaderboardList.innerHTML = "<li>Loading...</li>";
  leaderboardModal.classList.remove("hidden");
  const top = await getTopCities(10);
  if (!top.length) {
    leaderboardList.innerHTML = "<li>No scores yet. Be the first city!</li>";
    return;
  }
  leaderboardList.innerHTML = top
    .map((item, idx) => `<li><span>${idx + 1}. ${item.name}</span><span>${item.totalScore} pts</span></li>`)
    .join("");
}

// Convert screen touch/click to 360x640 canvas coordinates
function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  const pt = e.touches ? e.touches[0] : e;
  return {
    x: ((pt.clientX - rect.left) / rect.width) * W,
    y: ((pt.clientY - rect.top) / rect.height) * H
  };
}

function tryCatchKiteAt(cx, cy) {
  reachTimer = 0.28;
  for (let i = kites.length - 1; i >= 0; i--) {
    const k = kites[i];
    if (k.caught) continue;
    // Generous hitbox along the hanging thread below the kite
    const nearX = Math.abs(cx - k.x) < 52 && Math.abs(k.x - (SCOOTER_X + 18)) < 95;
    const nearY = cy >= k.y - 24 && cy <= k.y + k.tailLen + 36;
    if (nearX && nearY) {
      k.caught = true;
      kitesCollected += 1;
      score += 50;
      // Gradually increase speed after each kite collected
      speed = 175 + kitesCollected * 11;
      hudKites.textContent = kitesCollected;
      gameAudio.playCatch();
      kites.splice(i, 1);

      if (kitesCollected >= TARGET_KITES) {
        showToast("🎉 1 KODI! 🎉", "rgba(22, 163, 74, 0.96)");
        finishGame(true);
      } else {
        showToast(`+1 Kite (${kitesCollected}/20)`, "rgba(249, 115, 22, 0.95)");
      }
      return true;
    }
  }
  return false;
}

function onPointerDown(e) {
  if (state !== "PLAYING") return;
  gameAudio.unlock();
  const pt = getCanvasPoint(e);
  swipeStartY = pt.y;

  // Tap in the upper zone near a kite thread to grab it
  if (pt.y < SCOOTER_Y - 35) {
    tryCatchKiteAt(pt.x, pt.y);
  }
}

function onPointerMove(e) {
  if (state !== "PLAYING" || swipeStartY === null) return;
  const pt = getCanvasPoint(e);
  if (pt.y - swipeStartY > 28 && !isDucking) {
    isDucking = true;
    gameAudio.playDuck();
  }
}

function onPointerUp() {
  swipeStartY = null;
  if (!duckBtn.matches(":active")) {
    isDucking = false;
  }
}

canvas.addEventListener("mousedown", onPointerDown);
window.addEventListener("mousemove", onPointerMove);
window.addEventListener("mouseup", onPointerUp);
canvas.addEventListener("touchstart", onPointerDown, { passive: true });
canvas.addEventListener("touchmove", onPointerMove, { passive: true });
window.addEventListener("touchend", onPointerUp);

// Dedicated Duck button (touch + mouse)
function startDuck(e) {
  e.preventDefault();
  if (state !== "PLAYING") return;
  gameAudio.unlock();
  if (!isDucking) gameAudio.playDuck();
  isDucking = true;
}
function stopDuck() {
  isDucking = false;
}
duckBtn.addEventListener("mousedown", startDuck);
duckBtn.addEventListener("touchstart", startDuck, { passive: false });
window.addEventListener("mouseup", stopDuck);
window.addEventListener("touchend", stopDuck);

// Keyboard support for desktop testing
window.addEventListener("keydown", (e) => {
  if (state !== "PLAYING") return;
  if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
    if (!isDucking) gameAudio.playDuck();
    isDucking = true;
  }
  if (e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
    tryCatchKiteAt(SCOOTER_X + 20, SCOOTER_Y - 125);
  }
});
window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
    isDucking = false;
  }
});

// UI Buttons
document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    cityInput.value = chip.dataset.city;
  });
});

startBtn.addEventListener("click", () => {
  const entered = cityInput.value.trim();
  if (!entered) {
    cityInput.focus();
    cityInput.placeholder = "Please enter a city first!";
    return;
  }
  gameAudio.unlock();
  currentCity = entered;
  resetGame();
});

muteBtn.addEventListener("click", () => {
  isMuted = !isMuted;
  gameAudio.unlock();
  gameAudio.setMuted(isMuted);
  muteBtn.textContent = isMuted ? "🔇" : "🔊";
});

playAgainBtn.addEventListener("click", () => { gameAudio.unlock(); resetGame(); });
winPlayAgainBtn.addEventListener("click", () => { gameAudio.unlock(); resetGame(); });
openBoardFromStart.addEventListener("click", openLeaderboard);
goBoardBtn.addEventListener("click", openLeaderboard);
winBoardBtn.addEventListener("click", openLeaderboard);
closeBoardBtn.addEventListener("click", () => leaderboardModal.classList.add("hidden"));

// Drawing
function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, ROAD_Y);
  sky.addColorStop(0, "#0284c7");
  sky.addColorStop(0.55, "#38bdf8");
  sky.addColorStop(1, "#fed7aa");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, ROAD_Y);

  // Sun
  const sun = ctx.createRadialGradient(295, 110, 8, 295, 110, 72);
  sun.addColorStop(0, "rgba(255, 251, 235, 0.95)");
  sun.addColorStop(1, "rgba(253, 224, 71, 0)");
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(295, 110, 72, 0, Math.PI * 2);
  ctx.fill();

  // Parallax city rooftops
  const far = -(roadOffset * 0.22) % 240;
  ctx.fillStyle = "rgba(120, 53, 15, 0.25)";
  for (let x = far - 240; x < W + 240; x += 240) {
    ctx.fillRect(x + 8, ROAD_Y - 105, 54, 105);
    ctx.fillRect(x + 70, ROAD_Y - 140, 62, 140);
    ctx.fillRect(x + 145, ROAD_Y - 92, 52, 92);
    ctx.fillRect(x + 202, ROAD_Y - 122, 34, 122);
  }

  // Street trees / poles
  const mid = -(roadOffset * 0.55) % 180;
  for (let x = mid - 180; x < W + 180; x += 180) {
    ctx.fillStyle = "#334155";
    ctx.fillRect(x + 30, ROAD_Y - 78, 4, 78);
    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    ctx.arc(x + 115, ROAD_Y - 30, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Road
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, ROAD_Y, W, H - ROAD_Y);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(0, ROAD_Y - 8, W, 10);

  const dash = -(roadOffset % 72);
  ctx.fillStyle = "#facc15";
  for (let x = dash - 72; x < W + 72; x += 72) {
    ctx.fillRect(x, ROAD_Y + 42, 38, 6);
  }

  // Big visible MARIO MOBILITY sign banner
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.beginPath();
  ctx.roundRect(W * 0.5 - 122, 92, 244, 34, 10);
  ctx.fill();
  ctx.fillStyle = "#fb923c";
  ctx.font = "900 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("MARIO MOBILITY", W * 0.5, 109);
  ctx.restore();
}

function drawWheel(x, y, r, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -r * 0.52, Math.sin(a) * -r * 0.52);
    ctx.lineTo(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52);
    ctx.stroke();
  }
  ctx.restore();
}

function drawScooterAndRider() {
  const bob = Math.sin(wheelAngle * 0.5) * 1.8;
  const duckDrop = duckAmount * 30;
  const lean = duckAmount * 0.32;

  ctx.save();
  ctx.translate(SCOOTER_X, SCOOTER_Y + bob);

  // Wheels
  drawWheel(-48, 0, 19, wheelAngle);
  drawWheel(52, 0, 19, wheelAngle);

  // Rear Kite Box behind scooter with live kite count
  ctx.fillStyle = "#fef3c7";
  ctx.strokeStyle = "#92400e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-84, -76, 40, 38, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ea580c";
  ctx.font = "900 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(kitesCollected), -64, -56);

  ctx.fillStyle = "#78350f";
  ctx.font = "700 8px system-ui, sans-serif";
  ctx.fillText("KITES", -64, -44);

  // Chassis
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-54, -15, 114, 12, 5);
  ctx.fill();

  // Scooter body
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(-58, -17);
  ctx.quadraticCurveTo(-40, -48, -2, -44);
  ctx.lineTo(36, -36);
  ctx.lineTo(52, -72);
  ctx.lineTo(66, -72);
  ctx.lineTo(58, -14);
  ctx.closePath();
  ctx.fill();

  // Side brand label
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(-45, -37, 88, 17, 4);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.font = "900 8.5px system-ui, sans-serif";
  ctx.fillText("MARIO MOBILITY", -1, -28.5);

  // Seat
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.roundRect(-44, -49, 46, 10, 5);
  ctx.fill();

  // Rider leg
  ctx.strokeStyle = "#1d4ed8";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-18, -42);
  ctx.lineTo(12, -16);
  ctx.stroke();

  // Rider torso + head (ducks forward/down when ducking)
  ctx.save();
  ctx.translate(-14, -42);
  ctx.rotate(lean);

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-14, -44 + duckDrop * 0.4, 28, 46 - duckDrop * 0.35, 10);
  ctx.fill();

  // Reaching arm (goes UP when tapping kite thread)
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 7;
  ctx.beginPath();
  if (reachTimer > 0) {
    ctx.moveTo(4, -34 + duckDrop * 0.4);
    ctx.lineTo(28, -96);
  } else {
    ctx.moveTo(4, -34 + duckDrop * 0.4);
    ctx.lineTo(62, -26 - duckDrop * 0.15);
  }
  ctx.stroke();

  // Neck / Throat highlight (vulnerable when upright)
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(-5, -52 + duckDrop * 0.55, 10, 10);

  // Helmeted head
  ctx.fillStyle = "#ea580c";
  ctx.beginPath();
  ctx.arc(0, -60 + duckDrop * 0.6, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.roundRect(4, -66 + duckDrop * 0.6, 14, 9, 4);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawKites() {
  kites.forEach((k) => {
    const wy = k.y + Math.sin(k.wobble) * 5;

    // Hanging thread to tap
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(k.x, wy + k.size);
    ctx.quadraticCurveTo(k.x - 8, wy + k.size + k.tailLen * 0.5, k.x - 4, wy + k.size + k.tailLen);
    ctx.stroke();

    // Small glowing tap cue circle at bottom of thread
    ctx.fillStyle = "rgba(254, 240, 138, 0.85)";
    ctx.beginPath();
    ctx.arc(k.x - 4, wy + k.size + k.tailLen, 5, 0, Math.PI * 2);
    ctx.fill();

    // Diamond kite
    ctx.save();
    ctx.translate(k.x, wy);
    ctx.rotate(-0.18);
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.moveTo(0, -k.size);
    ctx.lineTo(k.size * 0.85, 0);
    ctx.lineTo(0, k.size);
    ctx.lineTo(-k.size * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(15,23,42,0.5)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -k.size);
    ctx.lineTo(0, k.size);
    ctx.stroke();
    ctx.restore();
  });
}

function drawThreads() {
  threads.forEach((t) => {
    ctx.save();
    if (t.zone === "throat") {
      // High-visibility red/white glint for dangerous throat-level manja
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(t.x - 16, t.y);
      ctx.lineTo(t.x + t.length, t.y);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(t.x - 16, t.y);
      ctx.lineTo(t.x + t.length, t.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Warning badge near right side
      ctx.fillStyle = "#ef4444";
      ctx.font = "900 12px system-ui, sans-serif";
      ctx.fillText("⚠", t.x - 2, t.y - 10);
    } else {
      // Safe high or low loose thread (nothing to do)
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(t.x - 10, t.y);
      ctx.quadraticCurveTo(t.x + 12, t.y + 6, t.x + t.length, t.y - 3);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawConfetti() {
  confetti.forEach((c) => {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size * 0.5, -c.size * 0.3, c.size, c.size * 0.6);
    ctx.restore();
  });
}

function update(dt) {
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toast.classList.add("hidden");
  }
  if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt * 2.5);
  if (reachTimer > 0) reachTimer = Math.max(0, reachTimer - dt);

  // Smooth duck animation
  const targetDuck = isDucking ? 1 : 0;
  duckAmount += (targetDuck - duckAmount) * Math.min(1, dt * 16);

  if (state === "WIN") {
    confetti.forEach((c) => {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      if (c.y > H + 20) {
        c.y = -15;
        c.x = Math.random() * W;
      }
    });
    return;
  }

  if (state !== "PLAYING") return;

  // Scroll world & wheels
  roadOffset = (roadOffset + speed * dt) % 1200;
  wheelAngle += (speed * dt) / 14;

  // Spawn kites
  kiteSpawnTimer -= dt;
  if (kiteSpawnTimer <= 0) {
    spawnKite();
    kiteSpawnTimer = Math.max(1.2, 2.5 - kitesCollected * 0.055);
  }

  // Spawn loose threads
  threadSpawnTimer -= dt;
  if (threadSpawnTimer <= 0) {
    spawnThread();
    threadSpawnTimer = Math.max(1.15, 2.6 - kitesCollected * 0.065);
  }

  // Update kites
  for (let i = kites.length - 1; i >= 0; i--) {
    const k = kites[i];
    k.x -= speed * dt;
    k.wobble += dt * 4;
    if (k.x < -60) kites.splice(i, 1);
  }

  // Update threads & throat collision
  for (let i = threads.length - 1; i >= 0; i--) {
    const t = threads[i];
    t.x -= speed * 1.15 * dt;

    if (t.zone === "throat" && !t.hit && !t.passed) {
      if (t.x <= SCOOTER_X + 12 && t.x + t.length >= SCOOTER_X - 24) {
        if (duckAmount > 0.45) {
          t.passed = true;
          score += 20;
          gameAudio.playDodgeSafe();
          showToast("SAFE! +20", "rgba(22, 163, 74, 0.9)");
        } else {
          t.hit = true;
          lives -= 1;
          hitFlash = 1;
          updateHearts();
          gameAudio.playHit();
          showToast("OUCH! -1 ❤️", "rgba(220, 38, 38, 0.95)");
          if (lives <= 0) {
            finishGame(false);
            return;
          }
        }
      }
    }

    if (t.x < -80) threads.splice(i, 1);
  }
}

function render() {
  drawBackground();
  drawKites();
  drawScooterAndRider();
  drawThreads();
  if (state === "WIN") drawConfetti();

  if (hitFlash > 0) {
    ctx.fillStyle = `rgba(220, 38, 38, ${hitFlash * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
  lastTime = ts;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
