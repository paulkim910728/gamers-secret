// Supabase Edge Function: gs-ai (Gamer's secret AI proxy)
// Calls Gemini with the owner's key so app users need no key of their own.
// Secrets (set in Supabase > Edge Functions > Secrets):
//   GS_GEMINI_API_KEY   Gemini key for Gamer's secret (falls back to GEMINI_API_KEY if not set)
//   GS_GEMINI_MODEL     optional, preferred model
//   GS_AI_DAILY_LIMIT   optional, free calls per user per day (default 20)
//   GS_AI_GLOBAL_LIMIT  optional, total calls per day for the whole app (default 300, 0 = no cap)

const cors: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
}
function intEnv(name: string, def: number, max: number) {
  const v = Number(Deno.env.get(name) ?? "");
  return Number.isFinite(v) && v >= 0 && Deno.env.get(name) ? Math.min(max, Math.floor(v)) : def;
}

async function getUser(req: Request, url: string, anon: string) {
  const m = (req.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  try {
    const r = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: `Bearer ${m[1].trim()}`, apikey: anon } });
    if (!r.ok) return null;
    const u = await r.json();
    return u?.id && !u.is_anonymous ? { id: u.id as string } : null;
  } catch { return null; }
}

async function rpc(url: string, service: string, fn: string, body: unknown) {
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${service}`, apikey: service, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${fn} ${r.status}: ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function callGemini(key: string, prompt: string, web: boolean) {
  const pref = Deno.env.get("GS_GEMINI_MODEL")?.trim();
  const models = pref ? [pref, ...MODELS.filter((m) => m !== pref)] : MODELS;
  const body: Record<string, unknown> = { contents: [{ role: "user", parts: [{ text: prompt }] }] };
  if (web) { body.tools = [{ google_search: {} }]; body.generationConfig = { temperature: 0.4 }; }
  else body.generationConfig = { temperature: 0.4, responseMimeType: "application/json" };
  let last: Response | null = null, used = models[0];
  for (const m of models) {
    used = m;
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body),
    });
    last = r;
    if (r.status !== 404 && r.status !== 503) break;
  }
  return { res: last!, model: used };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const key = Deno.env.get("GS_GEMINI_API_KEY") || Deno.env.get("GEMINI_API_KEY");
  if (!url || !anon || !service) return json({ error: "서버 설정이 아직 안 됐어요.", code: "SERVER_ENV" }, 500);
  if (!key) return json({ error: "AI 키가 아직 서버에 없어요.", code: "NO_KEY" }, 503);

  const user = await getUser(req, url, anon);
  if (!user) return json({ error: "AI는 로그인한 뒤에 쓸 수 있어요.", code: "AUTH_REQUIRED" }, 401);

  let b: { prompt?: unknown; web?: unknown };
  try { b = await req.json(); } catch { return json({ error: "잘못된 요청이에요.", code: "BAD_REQUEST" }, 400); }
  const prompt = typeof b.prompt === "string" ? b.prompt.trim() : "";
  if (!prompt || prompt.length > 12000) return json({ error: "요청 내용이 비었거나 너무 길어요.", code: "BAD_REQUEST" }, 400);
  const web = b.web === true;

  const limit = intEnv("GS_AI_DAILY_LIMIT", 20, 1000) || 20;
  const global = intEnv("GS_AI_GLOBAL_LIMIT", 300, 100000);
  let q: { allowed: boolean; used: number; remaining: number; reason: string };
  try {
    const rows = await rpc(url, service, "gs_consume_ai", { p_user: user.id, p_limit: limit, p_global: global });
    q = Array.isArray(rows) ? rows[0] : rows;
  } catch (e) { console.error("quota", e); return json({ error: "AI 사용 횟수를 확인하지 못했어요.", code: "QUOTA_ERROR" }, 500); }
  if (!q?.allowed) {
    return q?.reason === "global"
      ? json({ error: "오늘은 AI 요청이 많아 잠시 쉬고 있어요. 내일 다시 써 주세요.", code: "GLOBAL_LIMIT", quota: { used: q.used, limit, remaining: q.remaining } }, 429)
      : json({ error: `오늘 무료 AI ${limit}회를 모두 썼어요. 내일 다시 쓸 수 있어요.`, code: "DAILY_LIMIT", quota: { used: q?.used ?? limit, limit, remaining: 0 } }, 429);
  }

  try {
    const { res, model } = await callGemini(key, prompt, web);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("gemini", model, res.status, JSON.stringify(data).slice(0, 500));
      await rpc(url, service, "gs_refund_ai", { p_user: user.id }).catch(() => {});
      return json({ error: `AI가 답하지 못했어요 (${res.status}). 잠시 뒤 다시 해 주세요.`, code: "AI_FAILED" }, 502);
    }
    const text = (data?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || "").join("");
    if (!text) {
      await rpc(url, service, "gs_refund_ai", { p_user: user.id }).catch(() => {});
      return json({ error: "AI 답이 비어 있어요. 다시 해 주세요.", code: "AI_EMPTY" }, 502);
    }
    return json({ text, model, quota: { used: q.used, limit, remaining: q.remaining } });
  } catch (e) {
    console.error("gs-ai", e);
    await rpc(url, service, "gs_refund_ai", { p_user: user.id }).catch(() => {});
    return json({ error: "AI를 부르는 중에 문제가 생겼어요.", code: "AI_FAILED" }, 500);
  }
});
