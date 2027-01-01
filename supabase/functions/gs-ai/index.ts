// Supabase Edge Function: gs-ai (Gamer's secret AI proxy + gs_game_catalog shared cache)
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
const MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest", "gemini-2.0-flash"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
}
function intEnv(name: string, def: number, max: number) {
  const v = Number(Deno.env.get(name) ?? "");
  return Number.isFinite(v) && v >= 0 && Deno.env.get(name) ? Math.min(max, Math.floor(v)) : def;
}
function slug(s: string) {
  let h = 0;
  for (const c of String(s)) h = (h * 31 + (c.codePointAt(0) ?? 0)) >>> 0;
  return "g" + h.toString(36);
}
function normQuery(s: string) {
  return String(s || "").toLowerCase().replace(/[\s:·\-_'",.!?()[\]{}]+/g, "").slice(0, 60);
}
function parseJsonLoose(t: string): Record<string, unknown> | null {
  try {
    const s = String(t || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    const a = s.indexOf("{"), b = s.lastIndexOf("}");
    const v = JSON.parse(a >= 0 && b > a ? s.slice(a, b + 1) : s);
    return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;
  } catch {
    return null;
  }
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

async function catalogFind(url: string, service: string, query: string) {
  const nk = normQuery(query);
  if (!nk) return null;
  const headers = { Authorization: `Bearer ${service}`, apikey: service };
  const filter = encodeURIComponent(JSON.stringify({ _queries: [nk] }));
  const r = await fetch(`${url}/rest/v1/gs_game_catalog?select=id,data,updated_at&data=cs.${filter}&limit=1`, { headers });
  if (r.ok) {
    const rows = await r.json().catch(() => []);
    if (Array.isArray(rows) && rows[0]?.data) return rows[0] as { id: string; data: Record<string, unknown>; updated_at: string };
  }
  const byId = await fetch(`${url}/rest/v1/gs_game_catalog?select=id,data,updated_at&id=eq.${encodeURIComponent(slug(query.toLowerCase()))}&limit=1`, { headers });
  if (byId.ok) {
    const rows = await byId.json().catch(() => []);
    if (Array.isArray(rows) && rows[0]?.data) return rows[0] as { id: string; data: Record<string, unknown>; updated_at: string };
  }
  return null;
}

async function catalogSave(url: string, service: string, query: string, parsed: Record<string, unknown>) {
  if (parsed.found !== true) return;
  const name = typeof parsed.name === "string" ? parsed.name.trim().slice(0, 60) : "";
  if (!name) return;
  const nameEn = typeof parsed.nameEn === "string" ? parsed.nameEn.trim().slice(0, 80) : "";
  const id = slug((nameEn || name).toLowerCase());
  const headers = { Authorization: `Bearer ${service}`, apikey: service };

  let prevQueries: string[] = [];
  const ex = await fetch(`${url}/rest/v1/gs_game_catalog?select=data&id=eq.${encodeURIComponent(id)}&limit=1`, { headers });
  if (ex.ok) {
    const rows = await ex.json().catch(() => []);
    const qList = rows?.[0]?.data?._queries;
    if (Array.isArray(qList)) prevQueries = qList.map((x: unknown) => normQuery(String(x))).filter(Boolean);
  }

  const queries = [...new Set([...prevQueries, normQuery(query), normQuery(name), normQuery(nameEn)].filter(Boolean))].slice(0, 20);
  const now = new Date().toISOString();
  const entry = { ...parsed, found: true, name, nameEn, _queries: queries };

  const up = await fetch(`${url}/rest/v1/gs_game_catalog?on_conflict=id`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ id, data: entry, updated_at: now }),
  });
  if (!up.ok) console.error("catalog upsert", up.status, await up.text().catch(() => ""));
}

async function discoverFlashModels(key: string): Promise<string[]> {
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models", { headers: { "x-goog-api-key": key } });
    if (!r.ok) return [];
    const data = (await r.json()) as { models?: Array<{ name?: string; supportedGenerationMethods?: string[] }> };
    const names = (data.models || [])
      .filter((m) => {
        const n = (m.name || "").toLowerCase();
        const methods = m.supportedGenerationMethods || [];
        return methods.includes("generateContent") && n.includes("gemini") && n.includes("flash") &&
          !/(embedding|imagen|veo|tts|audio|image|robotics|computer-use|aqa|thinking|live|native)/i.test(n);
      })
      .map((m) => (m.name || "").replace(/^models\//, ""));
    return names.sort((a, b) => (b.includes("lite") ? 1 : 0) - (a.includes("lite") ? 1 : 0));
  } catch {
    return [];
  }
}

async function callGemini(key: string, prompt: string, web: boolean) {
  const pref = Deno.env.get("GS_GEMINI_MODEL")?.trim();
  const models = pref ? [pref, ...MODELS.filter((m) => m !== pref)] : [...MODELS];

  const reqModel = (m: string, useWeb: boolean) => {
    const body: Record<string, unknown> = { contents: [{ role: "user", parts: [{ text: prompt }] }] };
    if (useWeb) { body.tools = [{ google_search: {} }]; body.generationConfig = { temperature: 0.4 }; }
    else body.generationConfig = { temperature: 0.4, responseMimeType: "application/json" };
    return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body),
    });
  };

  let last: Response | null = null, used = models[0];

  // 1) 웹 검색 요청이면 기본 모델로 1회 시도 (무료 티어 검색 그라운딩 429/400 시 일반 JSON 모드로 자동 폴백)
  if (web) {
    used = models[0];
    const r = await reqModel(used, true);
    last = r;
    if (r.ok || (r.status !== 400 && r.status !== 404 && r.status !== 429 && r.status !== 503)) {
      return { res: r, model: used };
    }
    console.warn("gemini web fallback", used, r.status);
  }

  // 2) 일반 JSON 모드로 후보 모델 순차 폴백 (404/429/503 시 다음 모델 시도)
  const tried = new Set<string>();
  for (const m of models) {
    tried.add(m);
    used = m;
    const r = await reqModel(m, false);
    last = r;
    if (r.ok || (r.status !== 404 && r.status !== 429 && r.status !== 503)) {
      return { res: r, model: used };
    }
    console.warn("gemini model fallback", m, r.status);
  }

  // 3) 모든 고정 모델이 404/429/503이면 사용 가능한 flash 모델 자동 탐색
  const discovered = (await discoverFlashModels(key)).filter((m) => !tried.has(m)).slice(0, 2);
  for (const m of discovered) {
    used = m;
    const r = await reqModel(m, false);
    last = r;
    if (r.ok || (r.status !== 404 && r.status !== 429 && r.status !== 503)) {
      return { res: r, model: used };
    }
    console.warn("gemini discovered fallback", m, r.status);
  }

  return { res: last!, model: used };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const key = Deno.env.get("GS_GEMINI_API_KEY") || Deno.env.get("GEMINI_API_KEY");
  if (!url || !anon || !service) return json({ error: "서버 설정이 아직 안 됐어요.", code: "SERVER_ENV" }, 500);

  const user = await getUser(req, url, anon);
  if (!user) return json({ error: "AI는 로그인한 뒤에 쓸 수 있어요.", code: "AUTH_REQUIRED" }, 401);

  let b: { prompt?: unknown; web?: unknown; catalog?: { query?: unknown; refresh?: unknown } };
  try { b = await req.json(); } catch { return json({ error: "잘못된 요청이에요.", code: "BAD_REQUEST" }, 400); }
  const prompt = typeof b.prompt === "string" ? b.prompt.trim() : "";
  if (!prompt || prompt.length > 12000) return json({ error: "요청 내용이 비었거나 너무 길어요.", code: "BAD_REQUEST" }, 400);
  const web = b.web === true;
  const catQuery = b.catalog && typeof b.catalog.query === "string" ? b.catalog.query.trim().slice(0, 80) : "";
  const catRefresh = b.catalog?.refresh === true;

  // 공용 캐시 먼저 확인 (캐시 히트 시 무료 AI 횟수를 차감하지 않음)
  if (catQuery && !catRefresh) {
    try {
      const hit = await catalogFind(url, service, catQuery);
      if (hit?.data) {
        return json({ text: JSON.stringify(hit.data), cached: true, updatedAt: hit.updated_at });
      }
    } catch (e) { console.error("catalog lookup", e); }
  }

  if (!key) return json({ error: "AI 키가 아직 서버에 없어요.", code: "NO_KEY" }, 503);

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
      console.error("gemini", model, res.status, JSON.stringify(data).slice(0, 1000));
      await rpc(url, service, "gs_refund_ai", { p_user: user.id }).catch(() => {});
      const msg = res.status === 429
        ? "AI 서버 무료 한도에 잠시 걸렸어요 (429). 잠시 뒤 다시 시도하거나 설정에서 내 Gemini 키를 연결해 주세요."
        : `AI가 답하지 못했어요 (${res.status}). 잠시 뒤 다시 해 주세요.`;
      return json({ error: msg, code: "AI_FAILED" }, 502);
    }
    const text = (data?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || "").join("");
    if (!text) {
      await rpc(url, service, "gs_refund_ai", { p_user: user.id }).catch(() => {});
      return json({ error: "AI 답이 비어 있어요. 다시 해 주세요.", code: "AI_EMPTY" }, 502);
    }
    if (catQuery) {
      const parsed = parseJsonLoose(text);
      if (parsed && parsed.found === true) {
        await catalogSave(url, service, catQuery, parsed).catch((e) => console.error("catalog save", e));
      }
    }
    return json({ text, model, cached: false, quota: { used: q.used, limit, remaining: q.remaining } });
  } catch (e) {
    console.error("gs-ai", e);
    await rpc(url, service, "gs_refund_ai", { p_user: user.id }).catch(() => {});
    return json({ error: "AI를 부르는 중에 문제가 생겼어요.", code: "AI_FAILED" }, 500);
  }
});
