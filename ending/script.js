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
const stars = [...document.querySelectorAll(".star")].slice(
  0,
  Math.max(earned, 1),
);
const stamp = document.querySelector(".stamp");
const isLearner = earned === 1 || earned === 2;
const isZeroStar = earned === 0;
const isGod = earned === 3;
const reviewCategory = earned >= 3 ? "好評" : earned >= 1 ? "中評" : "差評";
const reviewTrack = document.getElementById("review-track");

for (let index = 0; index < 10; index++) {
  const imageIndex = (index % 5) + 1;
  const slide = document.createElement("div");
  const image = document.createElement("img");
  slide.className = "review-slide";
  image.src = `assets/${reviewCategory}_${imageIndex}.png`;
  image.alt = index < 5 ? `${reviewCategory}第${imageIndex}則` : "";
  if (index >= 5) slide.setAttribute("aria-hidden", "true");
  slide.append(image);
  reviewTrack.append(slide);
}

if (isLearner) {
  stage.classList.add("learner");
} else if (isZeroStar) {
  stage.classList.add("zero-star");
}
if (isGod) {
  stage.classList.add("god-star");
}

if (isLearner || isZeroStar) {
  const title = isLearner ? "Cooking Learner" : "Cooking Loser";
  stamp.src = `assets/${title}.png`;
  stamp.alt = isLearner ? `2 ${title}` : `3 ${title}`;
}

const starDropAudio = document.getElementById("starDropAudio");
stars[0].addEventListener("animationstart", () => {
  starDropAudio.play().catch((error) => console.warn("星星掉落音效播放失敗", error));
}, { once: true });
stars.forEach((star) => star.classList.add("go"));
stamp.classList.add("go");
document.getElementById("crown").classList.add("go");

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
  if (!reduce) spin.rotation.y += earned === 0 ? 0.01 : 0.005;
  R.render(sc, cam);
})();

function readFinishedModel() {
  try {
    const saved = sessionStorage.getItem("icecream_finished_model");
    if (!saved) {
      console.error("找不到玩家完成的冰淇淋模型資料。");
      return null;
    }
    const model = JSON.parse(saved);
    if (!Array.isArray(model.layers) || !Array.isArray(model.toppings)) {
      console.error("玩家完成的冰淇淋模型資料格式不正確。");
      return null;
    }
    return model;
  } catch (error) {
    console.error("讀取玩家完成的冰淇淋模型資料失敗。", error);
    return null;
  }
}

function normalizeEndingModel(gltfScene, targetSize) {
  gltfScene.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(gltfScene);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = targetSize / (Math.max(size.x, size.y, size.z) || 1);
  const wrapper = new THREE.Group();
  gltfScene.scale.setScalar(scale);
  gltfScene.position.set(
    -center.x * scale,
    -center.y * scale,
    -center.z * scale,
  );
  wrapper.add(gltfScene);
  return wrapper;
}

function createEndingCup(iceGroup, cupData) {
  new THREE.TextureLoader().load(
    "../img/cup.png",
    (sourceTexture) => {
      const image = sourceTexture.image;
      const sourceCanvas = document.createElement("canvas");
      sourceCanvas.width = image.naturalWidth;
      sourceCanvas.height = image.naturalHeight;
      const sourceContext = sourceCanvas.getContext("2d", {
        willReadFrequently: true,
      });
      if (!sourceContext) {
        console.error("無法建立冰淇淋杯圖片的畫布。");
        return;
      }
      sourceContext.drawImage(image, 0, 0);
      const pixels = sourceContext.getImageData(
        0,
        0,
        sourceCanvas.width,
        sourceCanvas.height,
      ).data;
      let minX = sourceCanvas.width;
      let minY = sourceCanvas.height;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < sourceCanvas.height; y++) {
        for (let x = 0; x < sourceCanvas.width; x++) {
          if (pixels[(y * sourceCanvas.width + x) * 4 + 3] <= 8) continue;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
      if (maxX < minX || maxY < minY) {
        console.error("冰淇淋杯圖片沒有可見內容。");
        return;
      }

      const croppedCanvas = document.createElement("canvas");
      croppedCanvas.width = maxX - minX + 1;
      croppedCanvas.height = maxY - minY + 1;
      const croppedContext = croppedCanvas.getContext("2d");
      if (!croppedContext) {
        console.error("無法裁切冰淇淋杯圖片。");
        return;
      }
      croppedContext.drawImage(
        image,
        minX,
        minY,
        croppedCanvas.width,
        croppedCanvas.height,
        0,
        0,
        croppedCanvas.width,
        croppedCanvas.height,
      );
      const texture = new THREE.CanvasTexture(croppedCanvas);
      texture.encoding = THREE.sRGBEncoding;
      const cup = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texture,
          alphaTest: 0.5,
          depthTest: true,
          depthWrite: false,
        }),
      );
      cup.position.fromArray(cupData?.position ?? [0, -1.53, 0]);
      cup.scale.fromArray(cupData?.scale ?? [1, 1.5, 1]);
      cup.renderOrder = 0;
      iceGroup.add(cup);
    },
    undefined,
    (error) => console.error("載入冰淇淋杯圖片失敗。", error),
  );
}

function setupFinishedIceCream() {
  const savedModel = readFinishedModel();
  if (!savedModel) return;

  const canvas = document.getElementById("finished-icecream");
  const iceRenderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  iceRenderer.setPixelRatio(1);
  iceRenderer.localClippingEnabled = true;

  const iceScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 6.5);
  camera.lookAt(0, -0.65, 0);
  iceScene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const light = new THREE.DirectionalLight(0xffffff, 1.2);
  light.position.set(3, 8, 5);
  iceScene.add(light);

  const iceGroup = new THREE.Group();
  iceGroup.rotation.y = savedModel.rotationY || 0;
  iceGroup.scale.setScalar(1.15);
  iceScene.add(iceGroup);
  createEndingCup(iceGroup, savedModel.cup);

  const loader = new THREE.GLTFLoader();
  savedModel.layers.forEach((layerData) => {
    const modelPath = `../models/${layerData.flavor}_${layerData.grade}.glb`;
    loader.load(
      modelPath,
      (gltf) => {
        const model = normalizeEndingModel(gltf.scene, 3.4);
        const clipPlanes = layerData.clipPlanes.map(
          (plane) =>
            new THREE.Plane(
              new THREE.Vector3().fromArray(plane.normal),
              plane.constant,
            ),
        );
        model.traverse((child) => {
          if (!child.isMesh || !child.material) return;
          const wasArray = Array.isArray(child.material);
          const materials = wasArray ? child.material : [child.material];
          const clippedMaterials = materials.map((sourceMaterial) => {
            const material = sourceMaterial.clone();
            material.clippingPlanes = clipPlanes;
            material.clipShadows = true;
            return material;
          });
          child.material = wasArray ? clippedMaterials : clippedMaterials[0];
        });
        model.position.fromArray(layerData.position);
        model.traverse((child) => {
          if (child.isMesh) child.renderOrder = 1;
        });
        iceGroup.add(model);
      },
      undefined,
      (error) => console.error(`載入冰淇淋模型失敗：${modelPath}`, error),
    );
  });

  savedModel.toppings.forEach((toppingData) => {
    const modelPath = `../${toppingData.modelPath}`;
    loader.load(
      modelPath,
      (gltf) => {
        const model = normalizeEndingModel(gltf.scene, 0.36);
        const brightness =
          toppingData.toppingType === "banana"
            ? 0.58
            : toppingData.toppingType === "heartgummy"
              ? 0.56
              : 0.72;
        model.traverse((child) => {
          if (!child.isMesh || !child.material) return;
          const wasArray = Array.isArray(child.material);
          const materials = wasArray ? child.material : [child.material];
          const dimmedMaterials = materials.map((sourceMaterial) => {
            const material = sourceMaterial.clone();
            if (material.color) material.color.multiplyScalar(brightness);
            if (material.emissive)
              material.emissive.multiplyScalar(brightness);
            if (
              toppingData.toppingType === "banana" ||
              toppingData.toppingType === "heartgummy"
            ) {
              material.roughness = Math.max(material.roughness ?? 0, 0.85);
              material.metalness = 0;
            }
            return material;
          });
          child.material = wasArray ? dimmedMaterials : dimmedMaterials[0];
        });
        model.position.fromArray(toppingData.position);
        model.quaternion.fromArray(toppingData.quaternion);
        model.scale.fromArray(toppingData.scale);
        iceGroup.add(model);
      },
      undefined,
      (error) => console.error(`載入配料模型失敗：${modelPath}`, error),
    );
  });

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    iceRenderer.setSize(width, height, false);
  }
  addEventListener("resize", resize);
  resize();

  (function render() {
    requestAnimationFrame(render);
    if (!reduce) iceGroup.rotation.y += 0.003;
    iceRenderer.render(iceScene, camera);
  })();
}

setupFinishedIceCream();
