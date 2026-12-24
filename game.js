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

// Internal 9:16 resolution
const W = 360;
const H = 640;
canvas.width = W;
canvas.height = H;

const TARGET_KITES = 20; // 1 Kodi
const ROAD_Y = 505;
const SCOOTER_X = 128;
const SCOOTER_Y = ROAD_Y - 22;

// Game state
let state = "MENU"; // MENU, READY, PLAYING, PAUSED, GAMEOVER, WIN
let currentCity = "";
let kitesCollected = 0;
let score = 0;
let lives = 3;
let speed = 175;
let roadOffset = 0;
let wheelAngle = 0;
let clock = 0;
let lastTime = 0;
let toastTimer = 0;
let readyTimer = 0;
let hitFlash = 0;
let isMuted = false;

// Rider state
let isDucking = false;
let duckAmount = 0; // 0 = normal ride, 1 = full lowrider stunt slide
let reachTimer = 0;
let swipeStartY = null;

// Entities
let kites = [];
let chakkars = [];
let streetProps = [];
let fireTruck = null;
let sparks = [];
let confetti = [];
let kiteSpawnTimer = 1.1;
let chakkarSpawnTimer = 1.75;
let propSpawnTimer = 1.2;
let fireTruckTimer = 10;
let hornTimer = 4.5;

function showToast(text, color = "rgba(234, 88, 12, 0.95)", duration = 1.1) {
  toast.textContent = text;
  toast.style.background = color;
  toast.classList.remove("hidden");
  toastTimer = duration;
}

function updateHearts() {
  heartsEl.textContent = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(Math.max(0, 3 - lives));
}

function spawnKite() {
  const colors = ["#ef4444", "#8b5cf6", "#10b981", "#ec4899", "#3b82f6", "#eab308", "#f97316"];
  const y = 205 + Math.random() * 82;
  kites.push({
    x: W + 45,
    y,
    tailLen: 68 + Math.random() * 26,
    color: colors[Math.floor(Math.random() * colors.length)],
    size: 20,
    wobble: Math.random() * Math.PI * 2
  });
}

function spawnChakkar() {
  const roll = Math.random();
  let zone = "throat";
  let y = SCOOTER_Y - 78;
  let radius = 21;

  if (roll > 0.54 && roll <= 0.78) {
    zone = "high";
    y = SCOOTER_Y - 178 - Math.random() * 35;
    radius = 17;
  } else if (roll > 0.78) {
    zone = "low";
    y = ROAD_Y - 14;
    radius = 18;
  }

  chakkars.push({
    x: W + 40,
    y,
    zone,
    radius,
    angle: Math.random() * Math.PI * 2,
    spinSpeed: (Math.random() < 0.5 ? -1 : 1) * (6.5 + Math.random() * 3.5),
    passed: false,
    hit: false
  });
}

function spawnStreetProp() {
  const types = ["pole", "stall", "person", "cow", "dog"];
  const type = types[Math.floor(Math.random() * types.length)];
  const kiteColors = ["#ef4444", "#facc15", "#22c55e", "#3b82f6", "#ec4899"];

  streetProps.push({
    type,
    x: W + 65,
    awningColor: ["#f97316", "#dc2626", "#0284c7", "#16a34a"][Math.floor(Math.random() * 4)],
    shirtColor: ["#2563eb", "#dc2626", "#eab308", "#7c3aed", "#0d9488"][Math.floor(Math.random() * 5)],
    coatColor: ["#f5f5f4", "#d6d3d1", "#a8a29e", "#92400e"][Math.floor(Math.random() * 4)],
    stuckKites: [
      { dx: -26, dy: 82, color: kiteColors[Math.floor(Math.random() * kiteColors.length)] },
      { dx: 28, dy: 96, color: kiteColors[Math.floor(Math.random() * kiteColors.length)] },
      { dx: 4, dy: 112, color: kiteColors[Math.floor(Math.random() * kiteColors.length)] }
    ],
    phase: Math.random() * Math.PI * 2
  });
}

function spawnFireTruck() {
  fireTruck = {
    x: W + 150,
    y: ROAD_Y - 30,
    speedMult: 1.38
  };
  gameAudio.playTrafficPass();
  gameAudio.playHorn(true);
}

function burstConfetti() {
  const colors = ["#f97316", "#facc15", "#22c55e", "#3b82f6", "#ec4899", "#ffffff"];
  confetti = [];
  for (let i = 0; i < 120; i++) {
    confetti.push({
      x: Math.random() * W,
      y: -20 - Math.random() * 280,
      vx: (Math.random() - 0.5) * 95,
      vy: 95 + Math.random() * 145,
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
  chakkars = [];
  streetProps = [];
  sparks = [];
  fireTruck = null;
  confetti = [];
  kiteSpawnTimer = 0.9;
  chakkarSpawnTimer = 1.85;
  propSpawnTimer = 0.5;
  fireTruckTimer = 9;
  hornTimer = 4.2;
  readyTimer = 2.0;

  hudCity.textContent = currentCity;
  hudKites.textContent = "0";
  updateHearts();

  cityModal.classList.add("hidden");
  gameOverModal.classList.add("hidden");
  winModal.classList.add("hidden");
  leaderboardModal.classList.add("hidden");
  hud.classList.remove("hidden");
  controlsHint.classList.remove("hidden");

  state = "READY";
  showToast("READY • TAP KITES • DUCK ⚠", "rgba(14, 165, 233, 0.95)", 2.0);
}

function setPaused(paused) {
  if (paused && (state === "PLAYING" || state === "READY")) {
    state = "PAUSED";
    isDucking = false;
    swipeStartY = null;
    gameAudio.updateMotor(speed, false, 0);
    showToast("PAUSED (Press P)", "rgba(15, 23, 42, 0.92)", 999);
  } else if (!paused && state === "PAUSED") {
    state = readyTimer > 0 ? "READY" : "PLAYING";
    toast.classList.add("hidden");
    toastTimer = 0;
  }
}

async function finishGame(won) {
  state = won ? "WIN" : "GAMEOVER";
  hud.classList.add("hidden");
  controlsHint.classList.add("hidden");
  isDucking = false;
  gameAudio.updateMotor(speed, false, 0);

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
  if (state === "PLAYING" || state === "READY") setPaused(true);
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
    const nearX = Math.abs(cx - k.x) < 54 && Math.abs(k.x - (SCOOTER_X + 18)) < 100;
    const nearY = cy >= k.y - 24 && cy <= k.y + k.tailLen + 38;
    if (nearX && nearY) {
      kitesCollected += 1;
      score += 50;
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
  if (state === "PAUSED") {
    gameAudio.unlock();
    setPaused(false);
    return;
  }
  if (state !== "PLAYING" && state !== "READY") return;
  gameAudio.unlock();
  const pt = getCanvasPoint(e);
  swipeStartY = pt.y;
  if (pt.y < SCOOTER_Y - 35) {
    tryCatchKiteAt(pt.x, pt.y);
  }
}

function onPointerMove(e) {
  if ((state !== "PLAYING" && state !== "READY") || swipeStartY === null) return;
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

function startDuck(e) {
  e.preventDefault();
  if (state === "PAUSED") setPaused(false);
  if (state !== "PLAYING" && state !== "READY") return;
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

window.addEventListener("keydown", (e) => {
  if (e.key === "p" || e.key === "P" || e.key === "Escape") {
    if (state === "PLAYING" || state === "READY") {
      setPaused(true);
      return;
    }
    if (state === "PAUSED") {
      setPaused(false);
      return;
    }
  }
  if (state !== "PLAYING" && state !== "READY") return;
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

document.addEventListener("visibilitychange", () => {
  if (document.hidden && (state === "PLAYING" || state === "READY")) {
    setPaused(true);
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

// Ahmedabad Vibe Background
function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, ROAD_Y);
  sky.addColorStop(0, "#0ea5e9");
  sky.addColorStop(0.58, "#7dd3fc");
  sky.addColorStop(1, "#fde68a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, ROAD_Y);

  const sun = ctx.createRadialGradient(298, 108, 8, 298, 108, 68);
  sun.addColorStop(0, "rgba(255, 251, 235, 0.96)");
  sun.addColorStop(1, "rgba(253, 224, 71, 0)");
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(298, 108, 68, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(120, 53, 15, 0.22)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, ROAD_Y - 56);
  ctx.quadraticCurveTo(W * 0.5, ROAD_Y - 96, W, ROAD_Y - 56);
  ctx.stroke();

  const far = -(roadOffset * 0.25) % 240;
  for (let x = far - 240; x < W + 240; x += 240) {
    ctx.fillStyle = "rgba(194, 65, 12, 0.34)";
    ctx.fillRect(x + 6, ROAD_Y - 102, 56, 102);
    ctx.fillStyle = "rgba(180, 83, 9, 0.32)";
    ctx.fillRect(x + 68, ROAD_Y - 134, 64, 134);

    ctx.fillStyle = "rgba(146, 64, 14, 0.36)";
    ctx.beginPath();
    ctx.arc(x + 165, ROAD_Y - 96, 22, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(x + 143, ROAD_Y - 96, 44, 96);
    ctx.fillRect(x + 194, ROAD_Y - 138, 10, 138);

    ctx.fillStyle = "rgba(255, 251, 235, 0.45)";
    for (let wy = ROAD_Y - 88; wy < ROAD_Y - 22; wy += 24) {
      ctx.fillRect(x + 18, wy, 10, 12);
      ctx.fillRect(x + 38, wy, 10, 12);
      ctx.fillRect(x + 84, wy - 20, 10, 12);
      ctx.fillRect(x + 106, wy - 20, 10, 12);
    }
  }

  ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 152);
  ctx.quadraticCurveTo(W * 0.5, 174, W, 152);
  ctx.stroke();

  const flagColors = ["#f97316", "#facc15", "#22c55e", "#ef4444", "#3b82f6"];
  for (let fx = 14; fx < W - 10; fx += 26) {
    const fy = 154 + Math.sin((fx / W) * Math.PI) * 14;
    ctx.fillStyle = flagColors[(fx / 26) % flagColors.length | 0];
    ctx.beginPath();
    ctx.moveTo(fx - 6, fy);
    ctx.lineTo(fx + 6, fy);
    ctx.lineTo(fx, fy + 13);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(0, ROAD_Y - 18, W, 20);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, ROAD_Y, W, H - ROAD_Y);

  const dash = -(roadOffset % 72);
  ctx.fillStyle = "#facc15";
  for (let x = dash - 72; x < W + 72; x += 72) {
    ctx.fillRect(x, ROAD_Y + 46, 38, 6);
  }

  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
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

function drawMiniKite(x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.8, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, size);
  ctx.lineTo(0, size + 10);
  ctx.stroke();
  ctx.restore();
}

function drawStreetProps() {
  streetProps.forEach((p) => {
    if (p.type === "pole") {
      ctx.fillStyle = "#334155";
      ctx.fillRect(p.x - 4, ROAD_Y - 255, 8, 255);
      ctx.fillRect(p.x - 36, ROAD_Y - 190, 72, 6);
      ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - 160, ROAD_Y - 187);
      ctx.quadraticCurveTo(p.x - 80, ROAD_Y - 155, p.x, ROAD_Y - 187);
      ctx.quadraticCurveTo(p.x + 80, ROAD_Y - 155, p.x + 160, ROAD_Y - 187);
      ctx.stroke();
      p.stuckKites.forEach((sk) => {
        drawMiniKite(p.x + sk.dx, ROAD_Y - 255 + sk.dy, 10, sk.color);
      });
    } else if (p.type === "stall") {
      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(p.x - 34, ROAD_Y - 62, 68, 44);
      ctx.fillStyle = p.awningColor;
      ctx.beginPath();
      ctx.moveTo(p.x - 40, ROAD_Y - 62);
      ctx.lineTo(p.x + 40, ROAD_Y - 62);
      ctx.lineTo(p.x + 32, ROAD_Y - 82);
      ctx.lineTo(p.x - 32, ROAD_Y - 82);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#78350f";
      ctx.font = "800 8px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("FAFḌA-KITE", p.x, ROAD_Y - 40);
    } else if (p.type === "person") {
      const wave = Math.sin(clock * 8 + p.phase) * 6;
      ctx.fillStyle = p.shirtColor;
      ctx.fillRect(p.x - 6, ROAD_Y - 44, 12, 22);
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.arc(p.x, ROAD_Y - 52, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.shirtColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + 6, ROAD_Y - 40);
      ctx.lineTo(p.x + 15, ROAD_Y - 56 + wave);
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(p.x - 5, ROAD_Y - 22, 4, 14);
      ctx.fillRect(p.x + 1, ROAD_Y - 22, 4, 14);
    } else if (p.type === "cow") {
      ctx.fillStyle = p.coatColor;
      ctx.beginPath();
      ctx.roundRect(p.x - 22, ROAD_Y - 34, 42, 20, 7);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(p.x + 14, ROAD_Y - 42, 16, 14, 5);
      ctx.fill();
      ctx.fillStyle = "#44403c";
      ctx.fillRect(p.x - 18, ROAD_Y - 16, 5, 16);
      ctx.fillRect(p.x + 10, ROAD_Y - 16, 5, 16);
    } else if (p.type === "dog") {
      const hop = Math.abs(Math.sin(clock * 10 + p.phase)) * 4;
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.roundRect(p.x - 12, ROAD_Y - 22 - hop, 24, 11, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x + 12, ROAD_Y - 24 - hop, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(p.x - 10, ROAD_Y - 12 - hop, 3, 12);
      ctx.fillRect(p.x + 6, ROAD_Y - 12 - hop, 3, 12);
    }
  });
}

function drawFireTruck() {
  if (!fireTruck) return;
  const { x, y } = fireTruck;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.roundRect(-62, -46, 124, 38, 6);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-58, -28, 116, 6);
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.strokeRect(-48, -54, 76, 8);

  const flashRed = Math.sin(clock * 18) > 0;
  ctx.fillStyle = flashRed ? "#ef4444" : "#3b82f6";
  ctx.beginPath();
  ctx.arc(24, -52, 6, 0, Math.PI * 2);
  ctx.fill();

  drawWheel(-36, -6, 11, wheelAngle * 1.3);
  drawWheel(34, -6, 11, wheelAngle * 1.3);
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
  ctx.lineWidth = 2.4;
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
  const bob = Math.sin(wheelAngle * 0.5) * 1.8 * (1 - duckAmount * 0.7);
  const wheelSpread = duckAmount * 22;
  const bodyDrop = duckAmount * 14;
  const riderDuckDrop = duckAmount * 30;
  const lean = duckAmount * 0.42;

  ctx.save();
  ctx.translate(SCOOTER_X, SCOOTER_Y + bob);

  if (duckAmount > 0.05) {
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-48, -10 + bodyDrop);
    ctx.lineTo(-48 - wheelSpread, 0);
    ctx.moveTo(52, -10 + bodyDrop);
    ctx.lineTo(52 + wheelSpread, 0);
    ctx.stroke();
  }

  drawWheel(-48 - wheelSpread, 0, 19, wheelAngle);
  drawWheel(52 + wheelSpread, 0, 19, wheelAngle);

  ctx.save();
  ctx.translate(0, bodyDrop);

  // Rear Kite Box with live counter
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

  // Chassis & body
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-54, -15, 114, 12, 5);
  ctx.fill();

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

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(-45, -37, 88, 17, 4);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.font = "900 8.5px system-ui, sans-serif";
  ctx.fillText("MARIO MOBILITY", -1, -28.5);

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

  // Rider torso + head
  ctx.save();
  ctx.translate(-14, -42);
  ctx.rotate(lean);

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-14, -44 + riderDuckDrop * 0.4, 28, 46 - riderDuckDrop * 0.35, 10);
  ctx.fill();

  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 7;
  ctx.beginPath();
  if (reachTimer > 0) {
    ctx.moveTo(4, -34 + riderDuckDrop * 0.4);
    ctx.lineTo(28, -96);
  } else {
    ctx.moveTo(4, -34 + riderDuckDrop * 0.4);
    ctx.lineTo(62, -26 - riderDuckDrop * 0.15);
  }
  ctx.stroke();

  ctx.fillStyle = "#fde68a";
  ctx.fillRect(-5, -52 + riderDuckDrop * 0.55, 10, 10);

  ctx.fillStyle = "#ea580c";
  ctx.beginPath();
  ctx.arc(0, -60 + riderDuckDrop * 0.6, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.roundRect(4, -66 + riderDuckDrop * 0.6, 14, 9, 4);
  ctx.fill();

  ctx.restore();
  ctx.restore();
  ctx.restore();
}

function drawSparks() {
  sparks.forEach((s) => {
    ctx.fillStyle = `rgba(250, 204, 21, ${s.life})`;
    ctx.fillRect(s.x, s.y, 4, 2);
  });
}

function drawKites() {
  kites.forEach((k) => {
    const wy = k.y + Math.sin(k.wobble) * 5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(k.x, wy + k.size);
    ctx.quadraticCurveTo(k.x - 8, wy + k.size + k.tailLen * 0.5, k.x - 4, wy + k.size + k.tailLen);
    ctx.stroke();

    ctx.fillStyle = "rgba(254, 240, 138, 0.9)";
    ctx.beginPath();
    ctx.arc(k.x - 4, wy + k.size + k.tailLen, 5, 0, Math.PI * 2);
    ctx.fill();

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

function drawJalebiChakkar(c) {
  ctx.save();
  ctx.translate(c.x, c.y);

  if (c.zone === "throat") {
    ctx.fillStyle = "rgba(239, 68, 68, 0.2)";
    ctx.beginPath();
    ctx.arc(0, 0, c.radius + 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#dc2626";
    ctx.font = "900 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠", 0, -c.radius - 8);
  }

  ctx.rotate(c.angle);
  ctx.strokeStyle = c.zone === "throat" ? "#f97316" : "#fbbf24";
  ctx.lineWidth = c.zone === "throat" ? 4.2 : 3.2;
  ctx.lineCap = "round";

  ctx.beginPath();
  const turns = 2.6;
  const steps = 42;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    const r = 3 + t * (c.radius - 3);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = c.zone === "throat" ? "#fef08a" : "#ffffff";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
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
  if (state === "PAUSED") {
    gameAudio.updateMotor(speed, false, 0);
    return;
  }

  clock += dt;
  if (toastTimer > 0 && toastTimer < 900) {
    toastTimer -= dt;
    if (toastTimer <= 0) toast.classList.add("hidden");
  }
  if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt * 2.5);
  if (reachTimer > 0) reachTimer = Math.max(0, reachTimer - dt);

  const targetDuck = isDucking ? 1 : 0;
  duckAmount += (targetDuck - duckAmount) * Math.min(1, dt * 16);

  const activeRun = state === "PLAYING" || state === "READY";
  gameAudio.updateMotor(speed, activeRun, duckAmount);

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

  if (!activeRun) return;

  // Keep scrolling smoothly during READY grace window before hazards spawn
  roadOffset = (roadOffset + speed * 0.75 * dt) % 1200;
  wheelAngle += (speed * 0.75 * dt) / 14;

  if (state === "READY") {
    readyTimer -= dt;
    if (readyTimer <= 0) {
      state = "PLAYING";
      showToast("GO! 20 = 1 KODI", "rgba(22, 163, 74, 0.95)", 0.9);
    }
    return;
  }

  if (duckAmount > 0.65 && Math.random() < 0.7) {
    sparks.push({
      x: SCOOTER_X - 24 + (Math.random() - 0.5) * 30,
      y: ROAD_Y - 6,
      vx: -speed * (0.6 + Math.random() * 0.4),
      vy: -25 - Math.random() * 45,
      life: 0.9
    });
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt * 3;
    if (s.life <= 0) sparks.splice(i, 1);
  }

  hornTimer -= dt;
  if (hornTimer <= 0) {
    if (Math.random() < 0.65) gameAudio.playHorn(Math.random() < 0.7);
    else gameAudio.playTrafficPass();
    hornTimer = 4 + Math.random() * 5.5;
  }

  kiteSpawnTimer -= dt;
  if (kiteSpawnTimer <= 0) {
    spawnKite();
    kiteSpawnTimer = Math.max(1.2, 2.5 - kitesCollected * 0.055);
  }

  chakkarSpawnTimer -= dt;
  if (chakkarSpawnTimer <= 0) {
    spawnChakkar();
    chakkarSpawnTimer = Math.max(1.15, 2.55 - kitesCollected * 0.065);
  }

  propSpawnTimer -= dt;
  if (propSpawnTimer <= 0) {
    spawnStreetProp();
    propSpawnTimer = 1.45 + Math.random() * 1.1;
  }

  fireTruckTimer -= dt;
  if (fireTruckTimer <= 0 && !fireTruck) {
    spawnFireTruck();
    fireTruckTimer = 14 + Math.random() * 6;
  }

  for (let i = kites.length - 1; i >= 0; i--) {
    kites[i].x -= speed * dt;
    kites[i].wobble += dt * 4;
    if (kites[i].x < -60) kites.splice(i, 1);
  }

  for (let i = streetProps.length - 1; i >= 0; i--) {
    streetProps[i].x -= speed * 0.85 * dt;
    if (streetProps[i].x < -120) streetProps.splice(i, 1);
  }

  if (fireTruck) {
    fireTruck.x -= speed * fireTruck.speedMult * dt;
    if (fireTruck.x < -160) fireTruck = null;
  }

  for (let i = chakkars.length - 1; i >= 0; i--) {
    const c = chakkars[i];
    c.x -= speed * 1.12 * dt;
    c.angle += c.spinSpeed * dt;

    if (c.zone === "throat" && !c.hit && !c.passed) {
      if (c.x + c.radius >= SCOOTER_X - 22 && c.x - c.radius <= SCOOTER_X + 10) {
        if (duckAmount > 0.45) {
          c.passed = true;
          score += 20;
          gameAudio.playDodgeSafe();
          showToast("STUNT SAFE! +20", "rgba(22, 163, 74, 0.9)");
        } else {
          c.hit = true;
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

    if (c.x < -80) chakkars.splice(i, 1);
  }
}

function render() {
  drawBackground();
  drawStreetProps();
  drawFireTruck();
  drawKites();
  drawScooterAndRider();
  drawSparks();
  chakkars.forEach(drawJalebiChakkar);
  if (state === "WIN") drawConfetti();

  if (state === "PAUSED") {
    ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 28px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", W * 0.5, H * 0.42);
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillText("Tap screen or press P to resume", W * 0.5, H * 0.47);
    ctx.restore();
  }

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
