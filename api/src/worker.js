// Doomsday voting API — Cloudflare Worker + KV
// Routes:
//   GET  /api/results  -> { counts: { "1": n, ... }, total }
//   POST /api/vote     -> body { choice: 1..12, voter: "<uuid>" }  (one vote per voter, changeable)

const N = 12;
const TALLY_KEY = "tally";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function json(obj, status = 200){
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS },
  });
}

async function getTally(env){
  const raw = await env.VOTES.get(TALLY_KEY);
  const t = raw ? JSON.parse(raw) : {};
  for (let i = 1; i <= N; i++) if (typeof t[i] !== "number") t[i] = 0;
  return t;
}

export default {
  async fetch(request, env){
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === "/api/results" && request.method === "GET"){
      const counts = await getTally(env);
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      return json({ counts, total });
    }

    if (url.pathname === "/api/vote" && request.method === "POST"){
      let body;
      try { body = await request.json(); } catch { return json({ error: "bad json" }, 400); }
      const choice = Number(body.choice);
      const voter = String(body.voter || "").slice(0, 80);
      if (!Number.isInteger(choice) || choice < 1 || choice > N)
        return json({ error: "invalid choice" }, 400);
      if (!voter) return json({ error: "no voter id" }, 400);

      const counts = await getTally(env);
      const prev = await env.VOTES.get("voter:" + voter);

      if (prev){
        const p = Number(prev);
        if (p === choice){
          const total = Object.values(counts).reduce((a, b) => a + b, 0);
          return json({ counts, total, changed: false }); // idempotent
        }
        if (p >= 1 && p <= N) counts[p] = Math.max(0, counts[p] - 1);
      }
      counts[choice] = (counts[choice] || 0) + 1;

      await env.VOTES.put(TALLY_KEY, JSON.stringify(counts));
      await env.VOTES.put("voter:" + voter, String(choice));

      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      return json({ counts, total, changed: true });
    }

    return json({ error: "not found" }, 404);
  },
};
