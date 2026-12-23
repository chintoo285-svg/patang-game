// Switch to true once you paste your Firebase project config below
const USE_FIREBASE = false;

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const STORAGE_KEY = "patang_city_scores_v1";

function normalizeCity(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function formatCity(name) {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Local fallback storage so the game works immediately offline/locally
function getLocalScores() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveLocalScores(map) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export async function addCityScore(cityName, points) {
  if (!cityName || points <= 0) return;

  const key = normalizeCity(cityName);
  const displayName = formatCity(cityName);

  if (!USE_FIREBASE) {
    const scores = getLocalScores();
    if (!scores[key]) {
      scores[key] = { name: displayName, totalScore: 0 };
    }
    scores[key].totalScore += points;
    saveLocalScores(scores);
    return;
  }

  // Live Firebase Firestore mode (uses atomic increment, no login required)
  const { initializeApp } = await import(
    "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js"
  );
  const {
    getFirestore,
    doc,
    setDoc,
    increment
  } = await import(
    "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"
  );

  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);
  const cityRef = doc(db, "cities", key);

  await setDoc(
    cityRef,
    {
      name: displayName,
      totalScore: increment(points)
    },
    { merge: true }
  );
}

export async function getTopCities(limitCount = 10) {
  if (!USE_FIREBASE) {
    const scores = getLocalScores();
    return Object.values(scores)
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, limitCount);
  }

  const { initializeApp } = await import(
    "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js"
  );
  const {
    getFirestore,
    collection,
    query,
    orderBy,
    limit,
    getDocs
  } = await import(
    "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"
  );

  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);
  const q = query(
    collection(db, "cities"),
    orderBy("totalScore", "desc"),
    limit(limitCount)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => d.data());
}