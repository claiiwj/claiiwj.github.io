const LAYER_POINTS = { poor: 0, good: 1, excellent: 2 };

function layerPoints(rating) {
  if (typeof rating === "number") {
    return [0, 1, 2].includes(rating) ? rating : 0;
  }
  if (typeof rating !== "string") return 0;
  const label = rating.trim().toLowerCase();
  return Object.hasOwn(LAYER_POINTS, label) ? LAYER_POINTS[label] : 0;
}

function calculateIceCreamStars(score) {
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

  return stage1Stars + stage2Stars;
}

function calculateFinalIceCreamStars(score) {
  const rounds = score?.rounds;
  if (!Array.isArray(rounds)) return calculateIceCreamStars(score);
  if (rounds.length !== 3) return 0;

  const totalStars = rounds.reduce(
    (total, round) => total + calculateIceCreamStars(round),
    0,
  );
  return Math.round(totalStars / rounds.length);
}
