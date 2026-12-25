// Pluggable LLM layer. No key => deterministic demo mode (full flow still works).
// With LLM_BASE_URL + LLM_API_KEY + LLM_MODEL (any OpenAI-compatible API), the LLM
// classifies intent into a strict allowlist; deterministic safety rules ALWAYS win
// (red-flag triage and booking writes never depend on the model).
const INTENTS = ['book', 'triage', 'human', 'cancel', 'language', 'goodbye', 'fire', 'ambulance', 'police', 'disaster', 'utility', 'unknown'];

export function llmConfigured(env = process.env) {
  return Boolean(env.LLM_BASE_URL && env.LLM_API_KEY && env.LLM_MODEL);
}

export async function classifyIntentWithLLM(text, env = process.env, fetchFn = fetch) {
  if (!llmConfigured(env)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetchFn(`${env.LLM_BASE_URL.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.LLM_API_KEY}` },
      body: JSON.stringify({
        model: env.LLM_MODEL, temperature: 0, max_tokens: 20,
        messages: [
          { role: 'system', content: `Classify the caller utterance into exactly one word: ${INTENTS.join(', ')}. Reply with that word only.` },
          { role: 'user', content: String(text).slice(0, 500) },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const word = String(data?.choices?.[0]?.message?.content || '').trim().toLowerCase().split(/\s+/)[0];
    return INTENTS.includes(word) ? word : null;
  } catch { return null; } finally { clearTimeout(timer); }
}
