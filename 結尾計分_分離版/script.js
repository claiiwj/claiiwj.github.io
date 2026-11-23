const wrap = document.getElementById("wrap");
const stage = document.getElementById("stage");
function fit() {
  const scale = Math.min(
    wrap.clientWidth / stage.offsetWidth,
    wrap.clientHeight / stage.offsetHeight,
  );
  stage.style.transform = `scale(${scale})`;
}
addEventListener("resize", fit);
fit();
const SCORE_KEY = "icecream_score";
const LAYER_POINTS = { poor: 0, good: 1, excellent: 2 };

function layerPoints(rating) {
  if (typeof rating === "number") {
    return [0, 1, 2].includes(rating) ? rating : 0;
  }
  if (typeof rating !== "string") return 0;
  const label = rating.trim().toLowerCase();
  return Object.hasOwn(LAYER_POINTS, label) ? LAYER_POINTS[label] : 0;
}

function calcStars() {
  let score;
  try {
    const incomingScore = new URLSearchParams(
      window.location.hash.slice(1),
    ).get("score");
    score = JSON.parse(incomingScore ?? localStorage.getItem(SCORE_KEY));
  } catch {
    return 0;
  }
  if (!score || typeof score !== "object" || Array.isArray(score)) return 0;

  const layers = score.stage1?.layers;
  const layerTotal =
    Array.isArray(layers) && layers.length === 3
      ? layers.reduce((total, rating) => total + layerPoints(rating), 0)
      : 0;
  const stage1Stars = layerTotal > 5 ? 1 : 0;

  const savedMissing = score.stage2?.missing;
  const missing =
    typeof savedMissing === "string" && savedMissing.trim()
      ? Number(savedMissing)
      : savedMissing;
  let stage2Stars = 0;
  if (Number.isSafeInteger(missing) && missing >= 0) {
    if (missing <= 1) stage2Stars = 2;
    else if (missing <= 4) stage2Stars = 1;
  }

  const stars = stage1Stars + stage2Stars;
  try {
    localStorage.setItem(
      "icecream_stars",
      JSON.stringify({ stars, at: Date.now() }),
    );
  } catch {
    // The animation can still use the calculated result.
  }
  return stars;
}
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const earned = calcStars();
const stars = [...document.querySelectorAll(".star")].slice(0, earned);
const review = document.querySelector(".review");
const stamp = document.querySelector(".stamp");
const tx = document.getElementById("tx");
const isLearner = earned === 1 || earned === 2;
const isZeroStar = earned === 0;

if (isLearner) {
  stage.classList.add("learner");
} else if (isZeroStar) {
  stage.classList.add("zero-star");
}

if (isLearner || isZeroStar) {
  stage.querySelector(".character").src = "assets/cc0.png";
  const portrait = review.querySelector("img");
  portrait.src = isLearner
    ? "assets/歐米雞學徒評語.png"
    : "assets/歐米雞零星評語.png";
  portrait.alt = isLearner
    ? "歐米雞：正常的冰淇淋，但口味和前店員做的有些區別"
    : "歐米雞：太難吃了，五星好評，不能只有我吃到";
  tx.hidden = true;
  const title = isLearner ? "Cooking Learner" : "Cooking Loser";
  stamp.src = `assets/${title}.png`;
  stamp.alt = isLearner ? `2 ${title}` : `3 ${title}`;
}
const reviewText = "入口即化的冰淇淋，出餐速度快\n有機會二訪";

function showReview() {
  review.classList.add("visible");
  if (tx.hidden) return;
  if (reduce) {
    tx.textContent = reviewText;
    return;
  }
  let length = 0;
  const typing = setInterval(() => {
    tx.textContent = reviewText.slice(0, ++length);
    if (length === reviewText.length) clearInterval(typing);
  }, 65);
}

stars.forEach((star) => star.classList.add("go"));
stamp.classList.add("go");
document.getElementById("crown").classList.add("go");
setTimeout(showReview, reduce ? 0 : 3200);

// crown
const cv = document.getElementById("crown");
const R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
R.setPixelRatio(1);
R.setSize(1600, 1120, false);
const sc = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(30, 1600 / 1120, 0.1, 100);
const sky = new THREE.HemisphereLight(0xfff6e0, 0x8a6a5a, 1.1);
sc.add(sky);
const dl = new THREE.DirectionalLight(0xffffff, 1.1);
dl.position.set(3, 5, 4);
sc.add(dl);
const tilt = new THREE.Group(),
  spin = new THREE.Group();
tilt.add(spin);
sc.add(tilt);
tilt.rotation.x = 0.16;
tilt.rotation.z = -0.06;
let ready = false;
const modelsByStars = ["大便.glb", "廚師帽.glb", "廚師帽.glb", "crown.glb"];
new THREE.GLTFLoader().load(
  `assets/${modelsByStars[earned]}`,
  (g) => {
    const m = g.scene,
      b = new THREE.Box3().setFromObject(m),
      c = b.getCenter(new THREE.Vector3()),
      sz = b.getSize(new THREE.Vector3());
    m.position.sub(c);
    spin.add(m);
    const r = Math.max(sz.x, sz.y, sz.z);
    cam.position.set(0, 0, r * 2.6);
    cam.lookAt(0, 0, 0);
    ready = true;
  },
  undefined,
  (e) => console.error(e),
);
(function loop() {
  requestAnimationFrame(loop);
  if (!ready) return;
  if (!reduce) spin.rotation.y += 0.005;
  R.render(sc, cam);
})();
