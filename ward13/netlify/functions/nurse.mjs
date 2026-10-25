// Ward 13 — the AI nurse's server side on Netlify (same guardrails as worker/ai-proxy.js).
// The API key lives ONLY in Netlify's environment variables (GEMINI_API_KEY or ANTHROPIC_API_KEY),
// never in the website's code. Served at /api/nurse.
import worker from '../../worker/ai-proxy.js';

export default async (request) => worker.fetch(request, {
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  ANTHROPIC_BASE_URL: process.env.ANTHROPIC_BASE_URL,
  GOOGLE_GEMINI_BASE_URL: process.env.GOOGLE_GEMINI_BASE_URL,
  MODEL: process.env.MODEL,
  ALLOWED_ORIGIN: process.env.ALLOWED_ORIGIN
});

export const config = { path: '/api/nurse' };
