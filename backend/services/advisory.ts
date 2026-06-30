import { queryOne } from '../lib/db.js';

export async function getAdvisoryForCrop(cropName: string, rainfallCategory: string, predictedMm?: number): Promise<string> {
  const row = await queryOne<{ advisory_text: string }>(
    `SELECT advisory_text FROM crop_advisories WHERE crop_name = $1 AND rainfall_category = $2`,
    [cropName, rainfallCategory]
  );
  if (row) return row.advisory_text;
  // Fallback generic
  return `Advisory for ${cropName} under ${rainfallCategory} conditions. Consider alternative crops if rainfall is too low or too high.`;
}

export async function generateAIAdvisory(
  district: string,
  predictedClass: string,
  probs: { below_normal: number; normal: number; above_normal: number },
  crops: string[]
): Promise<string> {
  // Build a simple markdown advisory based on rule-based info
  let advisory = `## Seasonal Advisory for ${district}\n\n`;
  advisory += `**Predicted rainfall category:** ${predictedClass}\n\n`;
  advisory += `**Probability distribution:**\n`;
  advisory += `- Below Normal: ${(probs.below_normal * 100).toFixed(1)}%\n`;
  advisory += `- Normal: ${(probs.normal * 100).toFixed(1)}%\n`;
  advisory += `- Above Normal: ${(probs.above_normal * 100).toFixed(1)}%\n\n`;

  // Get primary crop advisory (first crop in list)
  if (crops.length > 0) {
    const primary = crops[0];
    const cat = predictedClass === 'Below Normal' ? 'Below Normal' :
                predictedClass === 'Above Normal' ? 'Above Normal' : 'Normal';
    const text = await getAdvisoryForCrop(primary, cat);
    advisory += `**Recommendation for ${primary}:**\n${text}\n\n`;
  }
  advisory += `*Advisory generated from expert rules. Always consider local conditions.*`;
  return advisory;
}