import { addCityScore, getTopCities } from "./firebase.js";
import { patangAudio } from "./audio.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// UI elements
const hud = document.getElementById("hud");
const hudCity = document.getElementById("hudCity");
const hudScore = document.getElementById("hudScore");
const hudCuts = document.getElementById("hudCuts");
const muteBtn = document.getElementById("muteBtn");
const toast = document.getElementById("toast");
const controlsHint = document.getElementById("controlsHint");

const cityModal = document.getElementById("cityModal");
const cityInput = document.getElementById("cityInput");
const startBtn = document.getElementById("startBtn");
const openBoardFromStart = document.getElementById("openBoardFromStart");

const leaderboardModal = document.getElementById("leaderboardModal");
const leaderboardList = document.getElementById("leaderboardList");
const leaderboardBtn = document.getElementById("leaderboardBtn");
const closeBoardBtn = document.getElementById("closeBoardBtn");

const gameOverModal = document.getElementById("gameOverModal");
const goCity = document.getElementById("goCity");
const goScore = document.getElementById("goScore");
const goCuts = document.getElementById("goCuts");
const playAgainBtn = document.getElementById("playAgainBtn");
const goBoardBtn = document.getElementById("goBoardBtn");

let width = (canvas.width = window.innerWidth);
let height = (canvas.height = window.innerHeight);

window.addEventListener("resize", () => {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
});

// Game state
let state = "MENU"; // MENU, PLAYING, GAMEOVER
let currentCity = "";
let score = 0;
let kitesCut = 0;
let wind = 0;
let windTarget = 0;
let lastTime = 0;
let survivalTimer = 0;
let spawnTimer = 0;
let toastTimer = 0;
let isMuted = false;

// Mario Mobility electric scooter state
let scooterMode = true;
let roadOffset = 0;
let wheelAngle = 0;
let scooterSpeed = 190;
const keys = { left: false, right: false };

window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
});

// Player kite
const player = {
  x: width * 0.5,
  y: height * 0.36,
  targetX: width * 0.5,
  targetY: height * 0.36,
  vx: 0,
  vy: 0,
  angle: 0,
  color: "#f97316",
  stripeColor: "#fde047",
  pulling: false,
  pullPower: 0
};

// Rival kites & cut kites drifting away
let rivals = [];
let fallingKites = [];
let birds = [
  { x: width * 0.2, y: height * 0.18, speed: 32, flap: 0 },
  { x: width * 0.65, y: height * 0.12, speed: 26, flap: 1.5 },
  { x: width * 0.85, y: height * 0.22, speed: 38, flap: 3 }
];

// Input tracking
let isDragging = false;
let lastPointerX = 0;
let lastPointerY = 0;

function getAnchor() {
  return { x: width * 0.34 + 34, y: height - 218 };
}

function showToast(text, color = "rgba(234, 88, 12, 0.95)") {
  toast.textContent = text;
  toast.style.background = color;
  toast.classList.remove("hidden");
  toastTimer = 1.4;
}

function spawnRival() {
  const fromLeft = Math.random() < 0.5;
  const colors = ["#ef4444", "#8b5cf6", "#10b981", "#ec4899", "#3b82f6", "#eab308"];
  const color = colors[Math.floor(Math.random() * colors.length)];
  rivals.push({
    x: fromLeft ? -40 : width + 40,
    y: height * (0.14 + Math.random() * 0.34),
    vx: (fromLeft ? 1 : -1) * (55 + Math.random() * 55),
    vy: (Math.random() - 0.5) * 28,
    color,
    size: 26 + Math.random() * 10,
    wobble: Math.random() * Math.PI * 2,
    penchTimer: 0,
    calledLapet: false
  });
}

function resetGame() {
  score = 0;
  kitesCut = 0;
  survivalTimer = 0;
  spawnTimer = 1.0;
  rivals = [];
  fallingKites = [];
  player.x = width * 0.5;
  player.y = height * 0.36;
  player.targetX = width * 0.5;
  player.targetY = height * 0.36;
  player.vx = 0;
  player.vy = 0;
  player.pullPower = 0;

  hudCity.textContent = currentCity;
  hudScore.textContent = "0";
  hudCuts.textContent = "0";

  cityModal.classList.add("hidden");
  gameOverModal.classList.add("hidden");
  leaderboardModal.classList.add("hidden");
  hud.classList.remove("hidden");
  controlsHint.classList.remove("hidden");

  state = "PLAYING";
  showToast("UTTARAYAN!", "rgba(14, 165, 233, 0.92)");
}

async function endGame() {
  if (state !== "PLAYING") return;
  state = "GAMEOVER";
  hud.classList.add("hidden");
  controlsHint.classList.add("hidden");

  patangAudio.kata();

  const finalScore = Math.floor(score);
  goCity.textContent = currentCity;
  goScore.textContent = finalScore;
  goCuts.textContent = kitesCut;
  gameOverModal.classList.remove("hidden");

  await addCityScore(currentCity, finalScore);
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
    .map(
      (item, idx) =>
        `<li><span>${idx + 1}. ${item.name}</span><span>${item.totalScore} pts</span></li>`
    )
    .join("");
}

// Pointer / Touch controls
function onPointerDown(e) {
  if (state !== "PLAYING") return;
  patangAudio.unlock();
  isDragging = true;
  const pt = e.touches ? e.touches[0] : e;
  lastPointerX = pt.clientX;
  lastPointerY = pt.clientY;
  player.targetX = pt.clientX;
  player.targetY = Math.min(pt.clientY, height * 0.58);
}

function onPointerMove(e) {
  if (state !== "PLAYING" || !isDragging) return;
  const pt = e.touches ? e.touches[0] : e;
  const dx = pt.clientX - lastPointerX;
  const dy = pt.clientY - lastPointerY;
  const speed = Math.hypot(dx, dy);

  if (speed > 18) {
    player.pullPower = Math.min(1, speed / 38);
    player.pulling = true;
  }

  player.targetX = pt.clientX;
  player.targetY = Math.min(Math.max(pt.clientY, 55), height * 0.58);
  lastPointerX = pt.clientX;
  lastPointerY = pt.clientY;
}

function onPointerUp() {
  isDragging = false;
  player.pulling = false;
}

canvas.addEventListener("mousedown", onPointerDown);
window.addEventListener("mousemove", onPointerMove);
window.addEventListener("mouseup", onPointerUp);
canvas.addEventListener("touchstart", onPointerDown, { passive: true });
canvas.addEventListener("touchmove", onPointerMove, { passive: true });
canvas.addEventListener("touchend", onPointerUp);

// UI buttons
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
  patangAudio.unlock();
  currentCity = entered;
  resetGame();
});

if (muteBtn) {
  muteBtn.addEventListener("click", () => {
    isMuted = !isMuted;
    patangAudio.unlock();
    patangAudio.setMuted(isMuted);
    muteBtn.textContent = isMuted ? "Sound: OFF" : "Sound: ON";
  });
}

playAgainBtn.addEventListener("click", () => {
  patangAudio.unlock();
  resetGame();
});
leaderboardBtn.addEventListener("click", openLeaderboard);
openBoardFromStart.addEventListener("click", openLeaderboard);
goBoardBtn.addEventListener("click", openLeaderboard);
closeBoardBtn.addEventListener("click", () => {
  leaderboardModal.classList.add("hidden");
});

// Drawing helpers
function drawBackground() {
  // Warm golden-blue afternoon sky
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#0284c7");
  sky.addColorStop(0.55, "#38bdf8");
  sky.addColorStop(0.85, "#fed7aa");
  sky.addColorStop(1, "#fdba74");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Sun
  const sunX = width * 0.82;
  const sunY = height * 0.16;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 110);
  sunGlow.addColorStop(0, "rgba(255, 251, 235, 0.95)");
  sunGlow.addColorStop(0.4, "rgba(253, 224, 71, 0.35)");
  sunGlow.addColorStop(1, "rgba(253, 224, 71, 0)");
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
  ctx.fill();

  // Birds
  ctx.strokeStyle = "rgba(30, 41, 59, 0.55)";
  ctx.lineWidth = 2;
  birds.forEach((b) => {
    const wing = Math.sin(b.flap) * 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 9, b.y + wing);
    ctx.quadraticCurveTo(b.x - 4, b.y - 4, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 4, b.y - 4, b.x + 9, b.y + wing);
    ctx.stroke();
  });
}

function drawMovingBackground() {
  const roadY = height - 118;

  // Distant city skyline (slow parallax)
  const farOffset = -(roadOffset * 0.22) % 360;
  ctx.fillStyle = "rgba(120, 53, 15, 0.3)";
  for (let x = farOffset - 360; x < width + 360; x += 360) {
    ctx.fillRect(x + 10, roadY - 125, 70, 125);
    ctx.fillRect(x + 95, roadY - 165, 85, 165);
    ctx.fillRect(x + 195, roadY - 110, 65, 110);
    ctx.fillRect(x + 275, roadY - 148, 75, 148);
  }

  // Midground poles & trees (medium parallax)
  const midOffset = -(roadOffset * 0.55) % 240;
  for (let x = midOffset - 240; x < width + 240; x += 240) {
    ctx.fillStyle = "#334155";
    ctx.fillRect(x + 40, roadY - 82, 5, 82);
    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    ctx.arc(x + 140, roadY - 34, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  // Road surface
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, roadY, width, 118);

  // Sidewalk curb
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(0, roadY - 10, width, 12);

  // Moving dashed lane markings
  const dashOffset = -(roadOffset % 90);
  ctx.fillStyle = "#facc15";
  for (let x = dashOffset - 90; x < width + 90; x += 90) {
    ctx.fillRect(x, roadY + 52, 48, 8);
  }
}

function drawWheel(x, y, radius, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.58, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -radius * 0.55, Math.sin(a) * -radius * 0.55);
    ctx.lineTo(Math.cos(a) * radius * 0.55, Math.sin(a) * radius * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMarioMobilityScooter(x, y) {
  const bob = Math.sin(wheelAngle * 0.5) * 2.2;
  const lean = Math.min(0.08, Math.max(-0.04, (scooterSpeed - 190) * 0.0003));

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(lean);

  // Wheels
  drawWheel(-62, 0, 24, wheelAngle);
  drawWheel(68, 0, 24, wheelAngle);

  // Floorboard & chassis
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-70, -20, 148, 14, 6);
  ctx.fill();

  // Scooter body fairing
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(-76, -22);
  ctx.quadraticCurveTo(-55, -62, -4, -56);
  ctx.lineTo(44, -46);
  ctx.lineTo(66, -92);
  ctx.lineTo(84, -92);
  ctx.lineTo(74, -18);
  ctx.closePath();
  ctx.fill();

  // High-contrast MARIO MOBILITY badge on side panel
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(-56, -46, 118, 22, 5);
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = "900 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("MARIO MOBILITY", 3, -35);

  // Seat
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.roundRect(-58, -62, 62, 13, 6);
  ctx.fill();

  // Headlamp beam
  ctx.fillStyle = "rgba(254, 240, 138, 0.22)";
  ctx.beginPath();
  ctx.moveTo(82, -84);
  ctx.lineTo(230, -52);
  ctx.lineTo(230, -104);
  ctx.closePath();
  ctx.fill();

  // Seated Rider
  ctx.strokeStyle = "#1d4ed8";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-24, -54);
  ctx.lineTo(14, -22);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-38, -108, 34, 56, 12);
  ctx.fill();

  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-14, -96);
  ctx.lineTo(68, -88);
  ctx.stroke();

  ctx.fillStyle = "#ea580c";
  ctx.beginPath();
  ctx.arc(-16, -126, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.roundRect(-8, -133, 18, 11, 5);
  ctx.fill();

  ctx.restore();

  // Big visible top banner
  ctx.save();
  const bannerW = Math.min(420, width - 32);
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - bannerW * 0.5, 56, bannerW, 54, 12);
  ctx.fill();
  ctx.fillStyle = "#fb923c";
  ctx.font = "900 32px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("MARIO MOBILITY", width * 0.5, 83);
  ctx.restore();
}

function drawKite(x, y, size, angle, mainColor, accentColor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Tail tassel
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(0, size);
  ctx.lineTo(-size * 0.28, size * 1.48);
  ctx.lineTo(size * 0.28, size * 1.48);
  ctx.closePath();
  ctx.fill();

  // Diamond body
  ctx.fillStyle = mainColor;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.88, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.88, 0);
  ctx.closePath();
  ctx.fill();

  // Center bamboo spine & bow curve
  ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(0, size);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-size * 0.85, 0);
  ctx.quadraticCurveTo(0, -size * 0.45, size * 0.85, 0);
  ctx.stroke();

  // Center dot / accent
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawString(fromX, fromY, toX, toY, color = "rgba(255,255,255,0.85)", tension = 0) {
  ctx.strokeStyle = color;
  ctx.lineWidth = tension > 0.3 ? 2.2 : 1.4;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  const sag = (1 - tension) * 45;
  const cx = (fromX + toX) * 0.5 + wind * 0.5;
  const cy = (fromY + toY) * 0.5 + sag;
  ctx.quadraticCurveTo(cx, cy, toX, toY);
  ctx.stroke();
}

function update(dt) {
  // Subtle wind shifts
  if (Math.random() < dt * 0.4) {
    windTarget = (Math.random() - 0.5) * 90;
  }
  wind += (windTarget - wind) * dt * 1.2;
  patangAudio.updateWind(wind);

  // Birds
  birds.forEach((b) => {
    b.x += b.speed * dt;
    b.flap += dt * 7;
    if (b.x > width + 30) b.x = -30;
  });

  // Scooter speed & parallax scroll
  if (scooterMode) {
    if (keys.right) scooterSpeed = Math.min(420, scooterSpeed + 260 * dt);
    else if (keys.left) scooterSpeed = Math.max(40, scooterSpeed - 280 * dt);
    else scooterSpeed += (190 - scooterSpeed) * Math.min(1, dt * 2.5);

    roadOffset = (roadOffset + scooterSpeed * dt) % 1200;
    wheelAngle += (scooterSpeed * dt) / 18;
  }

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toast.classList.add("hidden");
  }

  if (state !== "PLAYING") return;

  // Survival score
  survivalTimer += dt;
  if (survivalTimer >= 1) {
    survivalTimer -= 1;
    score += 10;
    hudScore.textContent = Math.floor(score);
  }

  // Smooth player kite movement
  const dx = player.targetX - player.x;
  const dy = player.targetY - player.y;
  player.vx = dx * 6 + wind * 0.25;
  player.vy = dy * 6;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.angle = Math.max(-0.65, Math.min(0.65, player.vx * 0.0022));
  player.pullPower = Math.max(0, player.pullPower - dt * 2.2);

  // Spawn rivals
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnRival();
    spawnTimer = Math.max(1.4, 3.2 - kitesCut * 0.12);
  }

  // Update rivals & check Pench (collision)
  for (let i = rivals.length - 1; i >= 0; i--) {
    const r = rivals[i];
    r.wobble += dt * 3;
    r.x += (r.vx + wind * 0.2) * dt;
    r.y += (r.vy + Math.sin(r.wobble) * 18) * dt;

    if (r.x < -80 || r.x > width + 80) {
      rivals.splice(i, 1);
      continue;
    }

    const dist = Math.hypot(r.x - player.x, r.y - player.y);

    if (dist < r.size + 78 && !r.calledLapet) {
      r.calledLapet = true;
      patangAudio.lapet();
      showToast("LAPET!", "rgba(245, 158, 11, 0.95)");
    }

    if (dist < r.size + 30) {
      if (player.pullPower > 0.28 || player.pulling) {
        kitesCut += 1;
        score += 100;
        hudCuts.textContent = kitesCut;
        hudScore.textContent = Math.floor(score);
        patangAudio.kaiPoChe();
        showToast("KAI PO CHE! +100");
        fallingKites.push({
          x: r.x,
          y: r.y,
          size: r.size,
          color: r.color,
          vx: (Math.random() - 0.5) * 60,
          vy: 45,
          rot: 0
        });
        rivals.splice(i, 1);
      } else {
        endGame();
        return;
      }
    }
  }

  // Falling cut kites
  for (let i = fallingKites.length - 1; i >= 0; i--) {
    const f = fallingKites[i];
    f.x += (f.vx + wind * 0.4) * dt;
    f.y += f.vy * dt;
    f.rot += dt * 2.5;
    if (f.y > height + 60) fallingKites.splice(i, 1);
  }
}

function render() {
  drawBackground();
  drawMovingBackground();
  drawMarioMobilityScooter(width * 0.34, height - 142);

  const anchor = getAnchor();

  // Falling cut kites
  fallingKites.forEach((f) => {
    drawKite(f.x, f.y, f.size, f.rot, f.color, "#ffffff");
  });

  // Rival kites & strings
  rivals.forEach((r) => {
    const rAnchorX = r.vx > 0 ? 0 : width;
    drawString(rAnchorX, height - 118, r.x, r.y, "rgba(255,255,255,0.45)", 0.2);
    drawKite(r.x, r.y, r.size, r.vx > 0 ? 0.35 : -0.35, r.color, "#ffffff");
  });

  // Player string & kite
  drawString(
    anchor.x,
    anchor.y,
    player.x,
    player.y,
    player.pullPower > 0.28 ? "#fef08a" : "#ffffff",
    player.pullPower
  );
  drawKite(player.x, player.y, 34, player.angle, player.color, player.stripeColor);
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
  lastTime = ts;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);