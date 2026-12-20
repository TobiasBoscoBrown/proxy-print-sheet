// "Edit with Claude" tab: checks the passcode, then starts the Proxy site editor
// Claude Code routine with the request. The routine token stays on the server.
// POST /api/edit {passcode, text}     -> { ok, id }
// POST /api/edit {passcode, revert}   -> { ok, id }
// Optional photos: [base64 JPEG/PNG, ...] (up to 4) are stored in Vercel Blob
// (needs a Blob store connected to the project, which sets BLOB_READ_WRITE_TOKEN)
// and their links are added to the request so Claude can look at them.
const FIRE = "https://api.anthropic.com/v1/claude_code/routines/trig_01V3GGY9z1eLa9dY9apLC6Xp/fire";
const crypto = require("crypto");
// The passcode is checked against this scrypt hash (EDIT_PASSCODE in Vercel overrides it).
const PASS_SALT = "ff0592600ce646b75d494ec8bae0893a", PASS_HASH = "317e7ed9e430d9d0a3f471b7e4cda07932ed863c75b7acfe216b2c53558765d7";
const passOk = p => process.env.EDIT_PASSCODE ? same(p, process.env.EDIT_PASSCODE)
  : same(crypto.scryptSync(String(p).slice(0, 200), Buffer.from(PASS_SALT, "hex"), 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString("hex"), PASS_HASH);
const MAX_PHOTOS = 4, MAX_PHOTO_BYTES = 800 * 1024;
async function storePhoto(buf, id, n, blobToken){
  const png = buf[0] === 0x89 && buf[1] === 0x50, ext = png ? "png" : "jpg";
  const r = await fetch("https://blob.vercel-storage.com/?" + new URLSearchParams({ pathname: `edit-photos/${id}-${n}.${ext}` }), {
    method: "PUT", body: buf,
    headers: { authorization: "Bearer " + blobToken, "x-api-version": "9", "x-add-random-suffix": "1", "x-content-type": png ? "image/png" : "image/jpeg" }
  });
  if (!r.ok) throw new Error("blob " + r.status);
  return (await r.json()).url;
}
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
    const photos = Array.isArray(b.photos) ? b.photos : [];
    if (photos.length > MAX_PHOTOS) return send(400, { error: "Send up to " + MAX_PHOTOS + " photos." });
    if (photos.length){
      const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
      if (!blobToken) return send(503, { error: "Photo uploads aren't switched on yet. Send it without photos for now." });
      const bufs = [];
      for (const p of photos){
        const buf = Buffer.from(String(p).replace(/^data:[^,]*,/, ""), "base64");
        const ok = (buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47);
        if (!ok) return send(400, { error: "Photos have to be JPEG or PNG." });
        if (buf.length > MAX_PHOTO_BYTES) return send(400, { error: "One of the photos is too big." });
        bufs.push(buf);
      }
      try {
        const urls = await Promise.all(bufs.map((buf, i) => storePhoto(buf, id, i + 1, blobToken)));
        text += "\n\nPhotos sent with this request (open them to see what they mean):\n" + urls.join("\n");
      } catch { return send(502, { error: "Couldn't upload the photos. Try again." }); }
    }
  }
  try {
    const r = await fetch(FIRE, { method: "POST", headers: { "Authorization": "Bearer " + token, "anthropic-version": "2026-10-21", "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    if (r.status === 429) return send(429, { error: "Too many edits this hour. Try again later." });
    if (!r.ok) return send(502, { error: "Couldn't start Claude (" + r.status + ")." });
    return send(200, { ok: true, id });
  } catch { return send(502, { error: "Couldn't reach Claude." }); }
};
