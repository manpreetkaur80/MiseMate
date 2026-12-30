// Gemini explains the forecast and waste numbers. It does not calculate them.
// Only dish, ingredient and waste summaries are sent: no customer names or phone numbers.
import { GoogleGenAI } from '@google/genai';
import { forecast } from './demandForecast.service.js';
import { wasteSummary } from './wasteTracker.service.js';
import { ApiError } from '../../../shared/utils/http.js';

const MODELS = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash-lite'];

function basicSummary(demand, waste) {
  const short = demand.ingredients
    .filter((i) => i.shortage > 0)
    .map((i) => `Buy ${i.suggestedPurchase} ${i.unit} of ${i.name}.`);
  const stock = !demand.enoughData ? ['Not enough order history for a forecast.']
    : short.length ? short : ['No shortages found in the forecast.'];
  return [
    'Gemini is unavailable right now. Basic summary from your data (not AI):',
    ...stock,
    `Estimated waste cost, last 30 days: ₹${waste.totalCost}.`,
  ].join('\n');
}

export async function aiAdvice() {
  if (!process.env.GEMINI_API_KEY) throw new ApiError(400, 'Add GEMINI_API_KEY to server/.env and restart', 'AI_OFF');
  const [demand, waste] = await Promise.all([forecast(), wasteSummary({ days: 30 })]);
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const input = `You advise a restaurant owner. Using only this data, give 3 short actions
for purchasing and waste reduction. Write plain text with no Markdown, symbols or
field names. Use the suggestedPurchase values for quantities. If there are no waste
entries or the orders are demo data, say so in one plain sentence.
${JSON.stringify({ demand, waste })}`;

  for (const model of MODELS) {
    try {
      const result = await ai.interactions.create({ model, input });
      if (result.output_text) return { text: result.output_text };
    } catch (err) {
      console.error(`Gemini ${model} failed: ${err.message}`);
    }
  }
  return { text: basicSummary(demand, waste) };
}