// "Edit with Claude" tab: checks the passcode, then starts the Proxy site editor
// Claude Code routine with the request. The routine token stays on the server.
// POST /api/edit {passcode, text}     -> { ok, id }
// POST /api/edit {passcode, revert}   -> { ok, id }
const FIRE = "https://api.anthropic.com/v1/claude_code/routines/trig_01ThjMA5JZqYkvsCBf2zJWJN/fire";
const crypto = require("crypto");
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json"); res.setHeader("Cache-Control", "no-store");
  const send = (code, obj) => { res.statusCode = code; res.end(JSON.stringify(obj)); };
  if (req.method !== "POST") return send(405, { error: "Use POST." });
  const pass = process.env.EDIT_PASSCODE, token = process.env.ROUTINE_TOKEN;
  if (!pass || !token) return send(503, { error: "Editing isn't switched on yet." });
  let b = req.body || {}; if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  if (!same(b.passcode || "", pass)) { await new Promise(r => setTimeout(r, 1200)); return send(401, { error: "Wrong passcode." }); }
  let text, id;
  if (b.revert) {
    if (!/^[a-z0-9]{6,16}$/.test(String(b.revert))) return send(400, { error: "Bad edit id." });
    id = String(b.revert); text = "REVERT " + id;
  } else {
    const t = String(b.text || "").replace(/\r/g, "").trim();
    if (t.length < 5) return send(400, { error: "Say a bit more about the change." });
    if (t.length > 1500) return send(400, { error: "Keep it under 1,500 characters." });
    id = Date.now().toString(36) + crypto.randomBytes(2).toString("hex"); text = "EDIT " + id + "\n" + t;
  }
  try {
    const r = await fetch(FIRE, { method: "POST", headers: { "Authorization": "Bearer " + token, "anthropic-version": "2026-10-21", "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    if (r.status === 429) return send(429, { error: "Too many edits this hour. Try again later." });
    if (!r.ok) return send(502, { error: "Couldn't start Claude (" + r.status + ")." });
    return send(200, { ok: true, id });
  } catch { return send(502, { error: "Couldn't reach Claude." }); }
};
