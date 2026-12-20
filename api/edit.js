// "Edit with Claude" tab: checks the passcode, then starts the Proxy site editor
// Claude Code routine with the request. The routine token stays on the server.
// POST /api/edit {passcode, text}     -> { ok, id }
// POST /api/edit {passcode, revert}   -> { ok, id }
const FIRE = "https://api.anthropic.com/v1/claude_code/routines/trig_01V3GGY9z1eLa9dY9apLC6Xp/fire";
const crypto = require("crypto");
// The passcode is checked against this scrypt hash (EDIT_PASSCODE in Vercel overrides it).
const PASS_SALT = "ff0592600ce646b75d494ec8bae0893a", PASS_HASH = "317e7ed9e430d9d0a3f471b7e4cda07932ed863c75b7acfe216b2c53558765d7";
const passOk = p => process.env.EDIT_PASSCODE ? same(p, process.env.EDIT_PASSCODE)
  : same(crypto.scryptSync(String(p).slice(0, 200), Buffer.from(PASS_SALT, "hex"), 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString("hex"), PASS_HASH);
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json"); res.setHeader("Cache-Control", "no-store");
  const send = (code, obj) => { res.statusCode = code; res.end(JSON.stringify(obj)); };
  if (req.method !== "POST") return send(405, { error: "Use POST." });
  const token = process.env.ROUTINE_TOKEN;
  if (!token) return send(503, { error: "Editing isn't switched on yet." });
  let b = req.body || {}; if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  if (!passOk(b.passcode || "")) { await new Promise(r => setTimeout(r, 1200)); return send(401, { error: "Wrong passcode." }); }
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
