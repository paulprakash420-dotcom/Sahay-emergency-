import express from "express";
import nodemailer from "nodemailer";
import fs from "node:fs";
import crypto from "node:crypto";

const app = express();
app.use(express.json({ limit: "20kb" }));
app.use(express.static("public"));

const users = fs.existsSync("users.json") ? JSON.parse(fs.readFileSync("users.json")) : {};
const sessions = new Map(fs.existsSync("sessions.json") ? JSON.parse(fs.readFileSync("sessions.json")) : []), hits = new Map();
const save = () => fs.writeFileSync("sessions.json", JSON.stringify([...sessions]));
const hash = (p, salt) => crypto.scryptSync(p, salt, 32).toString("hex");
const limit = (max) => (req, res, next) => {
  const k = req.ip + req.path, now = Date.now();
  const list = (hits.get(k) || []).filter(t => now - t < 60000);
  if (list.length >= max) return res.status(429).json({ error: "slow" });
  hits.set(k, [...list, now]); next();
};
const auth = (req, res, next) => {
  req.user = sessions.get(req.headers.authorization);
  req.user ? next() : res.status(401).json({ error: "login" });
};

app.post("/api/login", limit(8), (req, res) => {
  const id = String(req.body.id || "").trim().toLowerCase();
  const pass = String(req.body.password || "");
  if (id.length < 5 || pass.length < 6) return res.status(400).json({ error: "bad" });
  const key = "u:" + id;
  if (!users[key]) {
    const salt = crypto.randomBytes(16).toString("hex");
    users[key] = { salt, hash: hash(pass, salt) };
    fs.writeFileSync("users.json", JSON.stringify(users));
  } else if (hash(pass, users[key].salt) !== users[key].hash) {
    return res.status(401).json({ error: "bad" });
  }
  const token = crypto.randomUUID();
  sessions.set(token, id); save();
  res.json({ token });
});

app.post("/api/logout", auth, (req, res) => { sessions.delete(req.headers.authorization); save(); res.json({ ok: true }); });

const mail = nodemailer.createTransport({ service: "gmail",
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } });

app.post("/api/help", auth, limit(5), async (req, res) => {
  const f = k => String(req.body[k] || "").slice(0, 1000);
  if (!f("name") || !f("phone") || !f("details")) return res.status(400).json({ error: "bad" });
  const map = f("location") ? "https://maps.google.com/?q=" + encodeURIComponent(f("location")) : "not shared";
  try {
    await mail.sendMail({
      from: process.env.GMAIL_USER, to: process.env.ADMIN_EMAIL,
      subject: `HELP REQUEST (${f("type")}) from ${f("name").replace(/[\r\n]/g, " ")}`,
      text: `Name: ${f("name")}\nAge: ${f("age")}\nPhone: ${f("phone")}\nLogin: ${req.user}\nType: ${f("type")}\nAddress: ${f("address")}\nMap: ${map}\n\n${f("details")}`
    });
    res.json({ ok: true });
  } catch (e) { console.error(e.message); res.status(502).json({ error: "mail" }); }
});

const RULES = `You are a first-aid assistant on an emergency help website. Reply in the user's chosen language, in short simple steps.
If life or safety may be at risk, start your reply with [AMBULANCE], [POLICE] or [EMERGENCY] and tell them to call now.
Give safe first aid only. Do not prescribe medicines or doses; refer medicine questions to a doctor or pharmacist.
You cannot call anyone or send anyone, so never claim that you did.`;

app.post("/api/chat", auth, limit(12), async (req, res) => {
  const messages = (req.body.messages || []).slice(-10)
    .map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 1000) }));
  while (messages[0]?.role === "assistant") messages.shift();
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 500, system: `${RULES}\nLanguage: ${String(req.body.lang).slice(0, 10)}`, messages })
    });
    if (!r.ok) throw new Error(await r.text());
    const data = await r.json();
    res.json({ reply: data.content.map(c => c.text || "").join("") });
  } catch (e) { console.error(e.message); res.status(502).json({ error: "ai" }); }
});

app.listen(process.env.PORT || 3000, () => console.log("Running"));
