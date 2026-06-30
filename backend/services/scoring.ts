import { Crop, ScoredCrop } from '../../shared/types.js';

export function calcSuitability(rainfall: number, minRain: number, maxRain: number): number {
  if (rainfall < minRain) return Math.max(0, (rainfall - minRain + 100) / 100);
  if (rainfall > maxRain) return Math.max(0, (maxRain + 100 - rainfall) / 100);
  return 1.0;
}

export function scoreCrops(
  crops: Crop[],
  probs: { below_normal: number; normal: number; above_normal: number },
  means: { below: number; normal: number; above: number },
  predictedRainMm: number
): ScoredCrop[] {
  const pBelow = probs.below_normal;
  const pNormal = probs.normal;
  const pAbove = probs.above_normal;

  // Normalize to sum to 1
  const total = pBelow + pNormal + pAbove;
  const pB = total ? pBelow / total : 0.33;
  const pN = total ? pNormal / total : 0.34;
  const pA = total ? pAbove / total : 0.33;

  const stapleBoost = (crop: Crop) => {
    const staples = ['Maize','Common Bean','Soybean','Groundnut','Cassava','Sweet Potato','Sorghum','Pigeon Pea'];
    return staples.includes(crop.name) ? 0.05 : 0;
  };

  const scored = crops.map(crop => {
    const suitBelow = calcSuitability(means.below, crop.min_rain_mm, crop.max_rain_mm);
    const suitNormal = calcSuitability(means.normal, crop.min_rain_mm, crop.max_rain_mm);
    const suitAbove = calcSuitability(means.above, crop.min_rain_mm, crop.max_rain_mm);
    let score = pB * suitBelow + pN * suitNormal + pA * suitAbove;
    score += stapleBoost(crop);

    // Compatibility: actual predicted rainfall within ±15% of crop's range
    const low = predictedRainMm * 0.85;
    const high = predictedRainMm * 1.15;
    const isCompatible = (predictedRainMm >= crop.min_rain_mm && predictedRainMm <= crop.max_rain_mm) ||
                         (predictedRainMm >= low && predictedRainMm <= high);

    return {
      ...crop,
      score_crop: Math.min(1, Math.max(0, score)),
      is_compatible: isCompatible,
    };
  });

  scored.sort((a, b) => b.score_crop - a.score_crop);
  return scored;
}