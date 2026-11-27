const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { WebcastPushConnection } = require('tiktok-live-connector');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const PORT = process.env.PORT || 3000;
const ADMIN_PW = process.env.ADMIN_PASSWORD || '';
const AUTO_USER = (process.env.TIKTOK_USERNAME || '').replace(/^@/, '').trim();
const CFG_PATH = path.join(__dirname, 'heroes.json');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let CFG = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));
const viewers = new Map();
let tiktok = null;
let connected = false;
let currentUser = AUTO_USER;

function broadcast(obj) {
  const s = JSON.stringify(obj);
  for (const c of wss.clients) if (c.readyState === 1) c.send(s);
}
function log(text, kind = 'info') {
  broadcast({ type: 'log', text, kind });
}

fs.watchFile(CFG_PATH, { interval: 1500 }, () => {
  try {
    CFG = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));
    broadcast({ type: 'config', config: CFG });
    log('Reloaded heroes.json');
  } catch (e) {
    log('heroes.json error: ' + e.message, 'error');
  }
});

function tierFor(pts) {
  let t = 1;
  CFG.tiers.forEach((tr, i) => { if (pts >= tr.min) t = i + 1; });
  return t;
}
function pickHero(tier) {
  const exact = CFG.heroes.filter(h => h.tier === tier);
  const pool = exact.length ? exact : CFG.heroes.filter(h => h.tier <= tier);
  return pool[Math.floor(Math.random() * pool.length)] || CFG.heroes[0];
}
function ensureViewer(id, name, addPts) {
  let v = viewers.get(id);
  if (!v) {
    const tier = tierFor(addPts);
    const h = pickHero(tier);
    v = { id, name, pts: addPts, tier, heroId: h.id };
    viewers.set(id, v);
    broadcast({ type: 'hero', id, name, heroId: v.heroId, tier: v.tier, flag: 'join' });
    log(`${name} joined as ${h.name}`, 'hero');
  } else {
    v.name = name || v.name;
    v.pts += addPts;
    const nt = tierFor(v.pts);
    if (nt > v.tier) {
      v.tier = nt;
      const h = pickHero(nt);
      v.heroId = h.id;
      broadcast({ type: 'hero', id, name: v.name, heroId: v.heroId, tier: v.tier, flag: 'evolve' });
      log(`${v.name} EVOLVED to ${h.name}!`, 'hero');
    }
  }
  return v;
}

function handleEvent(ev) {
  const id = String(ev.userId || ev.nickname || 'guest');
  const name = String(ev.nickname || id);
  const P = CFG.points || { like: 1, comment: 3, follow: 20, share: 20, diamond: 10 };

  if (ev.type === 'like') {
    const n = Math.max(1, Number(ev.likes) || 1);
    ensureViewer(id, name, n * P.like);
    broadcast({ type: 'act', id, name, kind: 'like', n });
  } else if (ev.type === 'comment') {
    const text = String(ev.text || '').trim();
    const v = ensureViewer(id, name, P.comment);
    const low = text.toLowerCase();
    const match = CFG.heroes.find(h => h.tier <= v.tier && (h.keywords || []).some(k => low.includes(k.toLowerCase())));
    if (match && match.id !== v.heroId) {
      v.heroId = match.id;
      broadcast({ type: 'hero', id, name: v.name, heroId: match.id, tier: v.tier, flag: 'switch' });
      log(`${v.name} switched to ${match.name}`, 'hero');
    }
    broadcast({ type: 'act', id, name: v.name, kind: 'comment', text });
  } else if (ev.type === 'follow' || ev.type === 'share') {
    ensureViewer(id, name, ev.type === 'follow' ? P.follow : P.share);
    broadcast({ type: 'act', id, name, kind: ev.type });
    log(`${name} ${ev.type}ed!`);
  } else if (ev.type === 'gift') {
    const diamonds = Math.max(1, (Number(ev.diamonds) || 1) * (Number(ev.count) || 1));
    ensureViewer(id, name, diamonds * P.diamond);
    broadcast({ type: 'act', id, name, kind: 'gift', diamonds });
    log(`${name} sent gift (${diamonds} coins)!`, 'hero');
  }
}

function disconnectTikTok() {
  if (tiktok) { try { tiktok.disconnect(); } catch (e) {} tiktok = null; }
  connected = false;
  broadcast({ type: 'status', connected: false, username: currentUser });
}

async function connectTikTok(username) {
  const clean = String(username || '').replace(/^@/, '').trim();
  if (!clean) throw new Error('Enter a TikTok username');
  disconnectTikTok();
  currentUser = clean;
  const conn = new WebcastPushConnection(clean, { enableExtendedGiftInfo: true });
  tiktok = conn;

  conn.on('member', d => broadcast({ type: 'member', name: d.nickname || d.uniqueId || 'သူငယ်ချင်း' }));
  conn.on('like', d => handleEvent({ type: 'like', userId: d.userId || d.uniqueId, nickname: d.nickname || d.uniqueId, likes: d.likeCount || 1 }));
  conn.on('chat', d => handleEvent({ type: 'comment', userId: d.userId || d.uniqueId, nickname: d.nickname || d.uniqueId, text: d.comment }));
  conn.on('follow', d => handleEvent({ type: 'follow', userId: d.userId || d.uniqueId, nickname: d.nickname || d.uniqueId }));
  conn.on('share', d => handleEvent({ type: 'share', userId: d.userId || d.uniqueId, nickname: d.nickname || d.uniqueId }));
  conn.on('gift', d => {
    if (d.giftType === 1 && !d.repeatEnd) return;
    handleEvent({ type: 'gift', userId: d.userId || d.uniqueId, nickname: d.nickname || d.uniqueId, diamonds: d.diamondCount || 1, count: d.repeatCount || 1 });
  });
  conn.on('error', err => log('TikTok error: ' + err.message, 'error'));
  conn.on('streamEnd', () => { log('TikTok stream ended'); disconnectTikTok(); });
  conn.on('disconnected', () => { if (tiktok === conn) disconnectTikTok(); });

  await conn.connect();
  connected = true;
  broadcast({ type: 'status', connected: true, username: clean });
  log('Connected to TikTok LIVE @' + clean, 'hero');
}

if (AUTO_USER) {
  const tryAuto = () => { if (!connected) connectTikTok(AUTO_USER).catch(e => log('Auto-connect waiting: ' + e.message)); };
  setTimeout(tryAuto, 2000);
  setInterval(tryAuto, 25000);
}

function auth(req, res, next) {
  if (ADMIN_PW && req.headers['x-admin'] !== ADMIN_PW) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

app.post('/api/connect', auth, async (req, res) => {
  try { await connectTikTok(req.body.username || currentUser); res.json({ ok: true }); }
  catch (e) { log('Connect failed: ' + e.message, 'error'); res.status(400).json({ error: e.message }); }
});
app.post('/api/disconnect', auth, (req, res) => { disconnectTikTok(); log('Disconnected'); res.json({ ok: true }); });
app.post('/api/simulate', auth, (req, res) => { handleEvent(req.body || {}); res.json({ ok: true }); });
app.post('/api/reset', auth, (req, res) => { viewers.clear(); broadcast({ type: 'roster', list: [] }); log('Cleared all viewers'); res.json({ ok: true }); });

const ttsCache = new Map();
const ALLOWED_VOICES = new Set(['my-MM-NilarNeural', 'my-MM-ThihaNeural']);
const escXml = s => String(s).replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

app.get('/api/tts', async (req, res) => {
  const text = String(req.query.text || '').trim().slice(0, 220);
  const voice = ALLOWED_VOICES.has(req.query.voice) ? req.query.voice : 'my-MM-NilarNeural';
  if (!text) return res.status(400).end();

  const key = voice + '|' + text;
  if (ttsCache.has(key)) {
    res.setHeader('Content-Type', 'audio/mpeg');
    return res.send(ttsCache.get(key));
  }
  try {
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 15000 });
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escXml(text));
    const chunks = [];
    audioStream.on('data', d => chunks.push(d));
    audioStream.on('error', err => { if (!res.headersSent) res.status(502).json({ error: err.message }); });
    audioStream.on('close', () => {
      const buf = Buffer.concat(chunks);
      if (buf.length > 0) {
        if (ttsCache.size > 150) ttsCache.delete(ttsCache.keys().next().value);
        ttsCache.set(key, buf);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.send(buf);
      } else if (!res.headersSent) res.status(502).end();
    });
  } catch (e) {
    if (!res.headersSent) res.status(502).json({ error: e.message });
  }
});

wss.on('connection', ws => {
  ws.send(JSON.stringify({ type: 'config', config: CFG }));
  ws.send(JSON.stringify({ type: 'roster', list: [...viewers.values()] }));
  ws.send(JSON.stringify({ type: 'status', connected, username: currentUser }));
});

server.listen(PORT, () => console.log(`Superhero City running on http://localhost:${PORT}`));