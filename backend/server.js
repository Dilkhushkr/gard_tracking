const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  },
});

// ─── Initial guard data ───────────────────────────────────────────────────────
let guards = [
  {
    id: "g-001",
    name: "Rajan Kumar",
    badge: "G-01",
    phone: "+91 98765 00001",
    lat: 12.9716,
    lng: 77.5946,
    status: "on-duty",
    zone: "Zone A – Main Gate",
    lastSeen: new Date().toISOString(),
    speed: 0,
    heading: 45,
  },
  {
    id: "g-002",
    name: "Priya Menon",
    badge: "G-02",
    phone: "+91 98765 00002",
    lat: 12.9726,
    lng: 77.596,
    status: "on-duty",
    zone: "Zone B – Parking",
    lastSeen: new Date().toISOString(),
    speed: 0,
    heading: 120,
  },
  {
    id: "g-003",
    name: "Arjun Singh",
    badge: "G-03",
    phone: "+91 98765 00003",
    lat: 12.9708,
    lng: 77.5932,
    status: "break",
    zone: "Zone C – Warehouse",
    lastSeen: new Date().toISOString(),
    speed: 0,
    heading: 200,
  },
  {
    id: "g-004",
    name: "Meena Reddy",
    badge: "G-04",
    phone: "+91 98765 00004",
    lat: 12.9735,
    lng: 77.5975,
    status: "off-duty",
    zone: "Zone D – Server Room",
    lastSeen: new Date().toISOString(),
    speed: 0,
    heading: 300,
  },
  {
    id: "g-005",
    name: "Suresh Varma",
    badge: "G-05",
    phone: "+91 98765 00005",
    lat: 12.972,
    lng: 77.595,
    status: "on-duty",
    zone: "Perimeter – East",
    lastSeen: new Date().toISOString(),
    speed: 0,
    heading: 0,
  },
];

// ─── Alerts log ───────────────────────────────────────────────────────────────
let alerts = [];

function addAlert(type, message, guardId) {
  const alert = {
    id: uuidv4(),
    type,       // "info" | "warning" | "danger"
    message,
    guardId,
    timestamp: new Date().toISOString(),
  };
  alerts.unshift(alert);
  if (alerts.length > 50) alerts.pop();
  io.emit("alert", alert);
  return alert;
}

// ─── Simulate guard movement ──────────────────────────────────────────────────
function simulateMovement() {
  guards.forEach((g) => {
    if (g.status === "off-duty") return;

    const speedFactor = g.status === "break" ? 0.00001 : 0.00008;
    const jitter = () => (Math.random() - 0.5) * speedFactor * 2;

    const newLat = g.lat + jitter();
    const newLng = g.lng + jitter();

    const dlat = newLat - g.lat;
    const dlng = newLng - g.lng;
    g.heading = (Math.atan2(dlng, dlat) * 180) / Math.PI;
    g.speed = Math.round(Math.sqrt(dlat * dlat + dlng * dlng) * 1000000 * 10) / 10;

    g.lat = newLat;
    g.lng = newLng;
    g.lastSeen = new Date().toISOString();
  });

  io.emit("guards:update", guards);
}

setInterval(simulateMovement, 2000);

// Inactivity check every 30s (simulated)
let inactivityCheck = {};
setInterval(() => {
  guards.forEach((g) => {
    if (g.status === "off-duty") return;
    const last = new Date(g.lastSeen);
    const diffMin = (Date.now() - last) / 60000;
    if (diffMin > 5 && !inactivityCheck[g.id]) {
      inactivityCheck[g.id] = true;
      addAlert("warning", `${g.badge} (${g.name}) has been inactive for over 5 minutes`, g.id);
    } else if (diffMin <= 5) {
      inactivityCheck[g.id] = false;
    }
  });
}, 30000);

// ─── REST API ─────────────────────────────────────────────────────────────────

// GET all guards
app.get("/api/guards", (req, res) => {
  res.json(guards);
});

// GET single guard
app.get("/api/guards/:id", (req, res) => {
  const g = guards.find((g) => g.id === req.params.id);
  if (!g) return res.status(404).json({ error: "Guard not found" });
  res.json(g);
});

// PATCH guard status
app.patch("/api/guards/:id/status", (req, res) => {
  const g = guards.find((g) => g.id === req.params.id);
  if (!g) return res.status(404).json({ error: "Guard not found" });

  const oldStatus = g.status;
  g.status = req.body.status;
  g.lastSeen = new Date().toISOString();

  io.emit("guards:update", guards);

  addAlert(
    "info",
    `${g.badge} (${g.name}) status changed: ${oldStatus} → ${g.status}`,
    g.id
  );

  res.json(g);
});

// PATCH guard location (for real device GPS push)
app.patch("/api/guards/:id/location", (req, res) => {
  const g = guards.find((g) => g.id === req.params.id);
  if (!g) return res.status(404).json({ error: "Guard not found" });

  g.lat = req.body.lat;
  g.lng = req.body.lng;
  g.lastSeen = new Date().toISOString();

  io.emit("guards:update", guards);
  res.json(g);
});

// POST add new guard
app.post("/api/guards", (req, res) => {
  const newGuard = {
    id: uuidv4(),
    name: req.body.name,
    badge: req.body.badge || `G-0${guards.length + 1}`,
    phone: req.body.phone || "",
    lat: req.body.lat || 12.9716,
    lng: req.body.lng || 77.5946,
    status: "off-duty",
    zone: req.body.zone || "Unassigned",
    lastSeen: new Date().toISOString(),
    speed: 0,
    heading: 0,
  };
  guards.push(newGuard);
  io.emit("guards:update", guards);
  addAlert("info", `New guard added: ${newGuard.badge} (${newGuard.name})`, newGuard.id);
  res.status(201).json(newGuard);
});

// DELETE guard
app.delete("/api/guards/:id", (req, res) => {
  const idx = guards.findIndex((g) => g.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Guard not found" });
  const removed = guards.splice(idx, 1)[0];
  io.emit("guards:update", guards);
  addAlert("warning", `Guard removed: ${removed.badge} (${removed.name})`, removed.id);
  res.json({ message: "Guard removed", guard: removed });
});

// GET alerts
app.get("/api/alerts", (req, res) => {
  res.json(alerts);
});

// DELETE clear alerts
app.delete("/api/alerts", (req, res) => {
  alerts = [];
  res.json({ message: "Alerts cleared" });
});

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", guards: guards.length, uptime: process.uptime() });
});

// ─── Socket.IO ────────────────────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);

  // Send current state on connect
  socket.emit("guards:init", guards);
  socket.emit("alerts:init", alerts);

  // Guard can push their own location
  socket.on("guard:location", (data) => {
    const g = guards.find((g) => g.id === data.id);
    if (g) {
      g.lat = data.lat;
      g.lng = data.lng;
      g.lastSeen = new Date().toISOString();
      io.emit("guards:update", guards);
    }
  });

  socket.on("disconnect", () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
  });
});

// ─── Start server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`\n🛡️  Guard Tracker Backend running at http://localhost:${PORT}`);
  console.log(`   REST API  → http://localhost:${PORT}/api/guards`);
  console.log(`   Health    → http://localhost:${PORT}/health`);
  console.log(`   Socket.IO → ws://localhost:${PORT}\n`);
});