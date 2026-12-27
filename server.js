const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.json());
app.use(express.static("public"));

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) {
  console.error("Set ADMIN_PASSWORD before starting the server.");
  process.exit(1);
}
let config = { winChance: 30, updatedAt: new Date().toISOString() };
let stats = { plays: 0, wins: 0, losses: 0 };

const symbols = ["🀄", "🀅", "🀆", "🀇", "🀈", "🀉", "🀊", "🀋", "🀌", "🀍"];
function makeBoard(win) {
  const board = Array.from({length: 20}, () => symbols[crypto.randomInt(symbols.length)]);
  if (win) {
    const s = symbols[crypto.randomInt(symbols.length)];
    const positions = new Set();
    while (positions.size < 4) positions.add(crypto.randomInt(20));
    for (const p of positions) board[p] = s;
    // Add a clearly visible WILD tile to the demo board.
    board[[...positions][0]] = "🌟";
  }
  return board;
}
function isAdmin(req) {
  const supplied = req.get("x-admin-password") || "";
  const a = Buffer.from(supplied);
  const b = Buffer.from(ADMIN_PASSWORD);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
app.get("/api/state", (req, res) => res.json({config, stats}));
app.post("/api/admin/config", (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({error:"Kata sandi admin salah."});
  const n = Number(req.body.winChance);
  if (!Number.isInteger(n) || n < 0 || n > 100) return res.status(400).json({error:"Peluang harus 0–100."});
  config = {winChance:n, updatedAt:new Date().toISOString()};
  io.emit("config", config);
  res.json({ok:true, config});
});
app.post("/api/spin", (req, res) => {
  const won = crypto.randomInt(100) < config.winChance;
  stats.plays++;
  if (won) stats.wins++; else stats.losses++;
  const multiplier = won ? [2, 3, 5][crypto.randomInt(3)] : 0;
  const result = {won, board:makeBoard(won), multiplier, stats, config};
  io.emit("stats", stats);
  res.json(result);
});
io.on("connection", socket => {
  socket.emit("config", config);
  socket.emit("stats", stats);
});
const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`LUCK LAB running on port ${port}`));
