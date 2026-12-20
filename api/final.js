// Finished proxy images saved from Art swap for the Commissions tab.
// Forwards to the Card Price Optimizer's comimg API, which stores them.
// GET  /api/final            -> { saved: { "spencer/12": "<time>" } }
// GET  /api/final?k=alex/3   -> the JPEG
// POST /api/final {k, data | remove}
const API = "https://www.cardpriceoptimizer.com/api/comimg";
module.exports = async (req, res) => {
  try {
    if (req.method === "GET") {
      const k = (req.query && req.query.k) || "";
      const r = await fetch(API + (k ? "?k=" + encodeURIComponent(k) : ""));
      res.statusCode = r.status;
      res.setHeader("Content-Type", r.headers.get("content-type") || "application/json");
      res.setHeader("Cache-Control", k ? "public, max-age=300" : "no-store");
      res.end(Buffer.from(await r.arrayBuffer())); return;
    }
    if (req.method === "POST") {
      const b = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: b });
      res.statusCode = r.status; res.setHeader("Content-Type", "application/json"); res.end(await r.text()); return;
    }
    res.statusCode = 405; res.end("");
  } catch (e) { res.statusCode = 502; res.setHeader("Content-Type", "application/json"); res.end('{"error":"upstream"}'); }
};
