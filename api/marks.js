// Shared checkboxes for the Commissions tab ("Ready to print" and "Printed").
// Forwards to the Card Price Optimizer's wish API, which stores the marks.
// GET  /api/marks            -> { marks: ["spencer/31/ready", ...] }
// POST /api/marks {key, on}  -> { ok: true }
const API = "https://www.cardpriceoptimizer.com/api/wish";
const LIST = "commissions-2026";
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const r = await fetch(API + "?list=" + LIST);
      const j = await r.json();
      res.statusCode = r.status; res.end(JSON.stringify({ marks: j.bought || [] })); return;
    }
    if (req.method === "POST") {
      const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const key = String(b.key || "");
      if (!/^(spencer|alex)\/\d{1,3}\/(ready|printed|ver-(flux|ours|orig))$/.test(key)) { res.statusCode = 400; res.end('{"error":"bad key"}'); return; }
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ list: LIST, card: key, bought: !!b.on }) });
      res.statusCode = r.status; res.end(await r.text()); return;
    }
    res.statusCode = 405; res.end('{"error":"method"}');
  } catch (e) { res.statusCode = 502; res.end('{"error":"upstream"}'); }
};
