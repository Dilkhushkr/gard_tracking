import React, { useEffect, useState, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import socket from "./socket";
import "leaflet/dist/leaflet.css";

const BACKEND ="http://localhost:4000";

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS = {
  "on-duty":  { label: "On Duty",  color: "#3fb950", bg: "rgba(63,185,80,0.12)"  },
  "break":    { label: "Break",    color: "#d29922", bg: "rgba(210,153,34,0.12)" },
  "off-duty": { label: "Off Duty", color: "#f85149", bg: "rgba(248,81,73,0.12)"  },
};

// ─── Custom Leaflet icon ──────────────────────────────────────────────────────
function makeIcon(status, selected) {
  const c = STATUS[status]?.color || "#888";
  const size = selected ? 18 : 14;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size + 12}" height="${size + 12}" viewBox="0 0 ${size + 12} ${size + 12}">
      <circle cx="${(size + 12) / 2}" cy="${(size + 12) / 2}" r="${size / 2 + 4}" fill="${c}" fill-opacity="0.2"/>
      <circle cx="${(size + 12) / 2}" cy="${(size + 12) / 2}" r="${size / 2}" fill="${c}"/>
      ${selected ? `<circle cx="${(size + 12) / 2}" cy="${(size + 12) / 2}" r="${size / 2 + 6}" fill="none" stroke="${c}" stroke-width="1.5" stroke-opacity="0.5"/>` : ""}
    </svg>`;
  return L.divIcon({
    html: svg,
    className: "",
    iconSize: [size + 12, size + 12],
    iconAnchor: [(size + 12) / 2, (size + 12) / 2],
  });
}

// ─── Auto-fit map to guards ───────────────────────────────────────────────────
function MapFitter({ guards }) {
  const map = useMap();
  useEffect(() => {
    if (guards.length === 0) return;
    const bounds = L.latLngBounds(guards.map((g) => [g.lat, g.lng]));
    map.fitBounds(bounds, { padding: [50, 50] });
  }, []); // only on mount
  return null;
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const S = {
  app: {
    display: "flex",
    flexDirection: "column",
    height: "100vh",
    background: "#0d1117",
    color: "#e6edf3",
    fontFamily: "'Inter', system-ui, sans-serif",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 20px",
    height: 52,
    background: "#161b22",
    borderBottom: "1px solid #21262d",
    flexShrink: 0,
  },
  headerLeft: { display: "flex", alignItems: "center", gap: 12 },
  logo: { fontSize: 15, fontWeight: 600, color: "#e6edf3", letterSpacing: "-0.02em" },
  liveBadge: {
    display: "flex", alignItems: "center", gap: 5,
    background: "rgba(63,185,80,0.12)", border: "1px solid rgba(63,185,80,0.3)",
    borderRadius: 99, padding: "3px 10px",
  },
  liveDot: {
    width: 6, height: 6, borderRadius: "50%", background: "#3fb950",
    animation: "pulse 1.4s infinite",
  },
  liveText: { fontSize: 11, fontWeight: 600, color: "#3fb950", letterSpacing: "0.05em" },
  clockText: { fontSize: 12, color: "#8b949e", fontVariantNumeric: "tabular-nums" },
  body: { display: "flex", flex: 1, overflow: "hidden" },
  sidebar: {
    width: 300,
    background: "#161b22",
    borderRight: "1px solid #21262d",
    display: "flex",
    flexDirection: "column",
    flexShrink: 0,
    overflow: "hidden",
  },
  sidebarSection: { padding: "12px 14px 8px", borderBottom: "1px solid #21262d" },
  sectionTitle: { fontSize: 11, fontWeight: 600, color: "#8b949e", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 },
  statsRow: { display: "flex", gap: 6 },
  statChip: (color) => ({
    flex: 1, background: STATUS[color]?.bg || "#1c2128",
    border: `1px solid ${STATUS[color]?.color || "#333"}33`,
    borderRadius: 8, padding: "6px 8px", textAlign: "center",
  }),
  statNum: (color) => ({ fontSize: 18, fontWeight: 700, color: STATUS[color]?.color || "#e6edf3", display: "block" }),
  statLabel: { fontSize: 10, color: "#8b949e" },
  guardList: { flex: 1, overflowY: "auto", padding: "8px 0" },
  guardCard: (selected, status) => ({
    padding: "10px 14px",
    cursor: "pointer",
    background: selected ? "#1c2128" : "transparent",
    borderLeft: `2px solid ${selected ? STATUS[status]?.color || "#3fb950" : "transparent"}`,
    transition: "background 0.15s",
    display: "flex",
    alignItems: "center",
    gap: 10,
  }),
  guardDot: (status) => ({
    width: 10, height: 10, borderRadius: "50%", flexShrink: 0,
    background: STATUS[status]?.color || "#888",
    boxShadow: `0 0 6px ${STATUS[status]?.color || "#888"}`,
  }),
  guardName: { fontSize: 13, fontWeight: 500, color: "#e6edf3", marginBottom: 2 },
  guardMeta: { fontSize: 11, color: "#8b949e" },
  guardBadge: (status) => ({
    marginLeft: "auto", fontSize: 10, fontWeight: 600,
    color: STATUS[status]?.color || "#888",
    background: STATUS[status]?.bg || "#1c2128",
    padding: "2px 7px", borderRadius: 99,
  }),
  map: { flex: 1, position: "relative" },
  alertsPanel: {
    width: 280, background: "#161b22", borderLeft: "1px solid #21262d",
    display: "flex", flexDirection: "column", flexShrink: 0, overflow: "hidden",
  },
  alertHeader: {
    padding: "12px 14px 8px", borderBottom: "1px solid #21262d",
    display: "flex", alignItems: "center", justifyContent: "space-between",
  },
  alertList: { flex: 1, overflowY: "auto", padding: "8px 0" },
  alertItem: (type) => ({
    padding: "8px 14px",
    borderLeft: `2px solid ${type === "danger" ? "#f85149" : type === "warning" ? "#d29922" : "#3fb950"}`,
    marginBottom: 1,
  }),
  alertMsg: { fontSize: 12, color: "#c9d1d9", marginBottom: 3, lineHeight: 1.4 },
  alertTime: { fontSize: 10, color: "#8b949e" },
  detailPanel: {
    position: "absolute", top: 12, left: "50%", transform: "translateX(-50%)",
    background: "#161b22", border: "1px solid #21262d",
    borderRadius: 10, padding: "12px 16px", minWidth: 220, zIndex: 1000,
    boxShadow: "0 4px 24px rgba(0,0,0,0.5)",
  },
  btn: (color) => ({
    display: "inline-block", padding: "4px 10px", borderRadius: 6, fontSize: 11,
    fontWeight: 500, cursor: "pointer", border: `1px solid ${color}44`,
    background: `${color}18`, color, marginRight: 4, marginTop: 4,
    transition: "background 0.15s",
  }),
  clearBtn: {
    fontSize: 11, color: "#8b949e", cursor: "pointer",
    background: "none", border: "none", textDecoration: "underline",
  },
  connStatus: (connected) => ({
    display: "flex", alignItems: "center", gap: 5,
  }),
  connDot: (connected) => ({
    width: 7, height: 7, borderRadius: "50%",
    background: connected ? "#3fb950" : "#f85149",
  }),
  connText: (connected) => ({
    fontSize: 11, color: connected ? "#3fb950" : "#f85149",
  }),
};

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [guards, setGuards] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [connected, setConnected] = useState(false);
  const [clock, setClock] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ name: "", badge: "", zone: "", phone: "" });

  // Clock
  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString("en-IN", { hour12: false }));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  // Socket
  useEffect(() => {
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("guards:init", (data) => setGuards(data));
    socket.on("guards:update", (data) => setGuards(data));
    socket.on("alerts:init", (data) => setAlerts(data));
    socket.on("alert", (a) => setAlerts((prev) => [a, ...prev].slice(0, 50)));
    return () => socket.removeAllListeners();
  }, []);

  const stats = {
    "on-duty": guards.filter((g) => g.status === "on-duty").length,
    break: guards.filter((g) => g.status === "break").length,
    "off-duty": guards.filter((g) => g.status === "off-duty").length,
  };

  const changeStatus = useCallback(async (id, status) => {
    await fetch(`${BACKEND}/api/guards/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
  }, []);

  const removeGuard = useCallback(async (id) => {
    await fetch(`${BACKEND}/api/guards/${id}`, { method: "DELETE" });
    setSelected(null);
  }, []);

  const addGuard = useCallback(async () => {
    if (!addForm.name.trim()) return;
    await fetch(`${BACKEND}/api/guards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(addForm),
    });
    setAddForm({ name: "", badge: "", zone: "", phone: "" });
    setShowAddModal(false);
  }, [addForm]);

  const clearAlerts = useCallback(async () => {
    await fetch(`${BACKEND}/api/alerts`, { method: "DELETE" });
    setAlerts([]);
  }, []);

  const selectedGuard = guards.find((g) => g.id === selected);

  // Default center (Bengaluru)
  const center = guards.length > 0 ? [guards[0].lat, guards[0].lng] : [12.9716, 77.5946];

  return (
    <div style={S.app}>
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.35} }
        .leaflet-container { background: #0d1117 !important; }
        .leaflet-tile { filter: brightness(0.6) saturate(0.4) hue-rotate(180deg); }
        .leaflet-popup-content-wrapper { background: #161b22; color: #e6edf3; border: 1px solid #21262d; border-radius: 8px; }
        .leaflet-popup-tip { background: #161b22; }
        .leaflet-popup-close-button { color: #8b949e !important; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: #0d1117; } ::-webkit-scrollbar-thumb { background: #21262d; border-radius: 2px; }
        .guard-card-hover:hover { background: #1c2128 !important; }
        input, select { background: #0d1117; border: 1px solid #21262d; color: #e6edf3; border-radius: 6px; padding: 7px 10px; font-size: 13px; width: 100%; margin-bottom: 8px; outline: none; }
        input:focus, select:focus { border-color: #388bfd; }
        label { font-size: 11px; color: #8b949e; display: block; margin-bottom: 3px; }
      `}</style>

      {/* Header */}
      <div style={S.header}>
        <div style={S.headerLeft}>
          <span style={{ fontSize: 18 }}>🛡️</span>
          <span style={S.logo}>Guard Tracker</span>
          <div style={S.liveBadge}>
            <div style={S.liveDot} />
            <span style={S.liveText}>LIVE</span>
          </div>
          <div style={S.connStatus(connected)}>
            <div style={S.connDot(connected)} />
            <span style={S.connText(connected)}>{connected ? "Connected" : "Disconnected"}</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span style={S.clockText}>{clock}</span>
          <button
            onClick={() => setShowAddModal(true)}
            style={{ background: "#238636", border: "1px solid #2ea043", color: "#fff", borderRadius: 6, padding: "5px 12px", fontSize: 12, cursor: "pointer", fontWeight: 500 }}
          >
            + Add Guard
          </button>
        </div>
      </div>

      {/* Body */}
      <div style={S.body}>
        {/* Sidebar */}
        <div style={S.sidebar}>
          <div style={S.sidebarSection}>
            <div style={S.sectionTitle}>Overview</div>
            <div style={S.statsRow}>
              <div style={S.statChip("on-duty")}>
                <span style={S.statNum("on-duty")}>{stats["on-duty"]}</span>
                <span style={S.statLabel}>On Duty</span>
              </div>
              <div style={S.statChip("break")}>
                <span style={S.statNum("break")}>{stats["break"]}</span>
                <span style={S.statLabel}>Break</span>
              </div>
              <div style={S.statChip("off-duty")}>
                <span style={S.statNum("off-duty")}>{stats["off-duty"]}</span>
                <span style={S.statLabel}>Off Duty</span>
              </div>
            </div>
          </div>

          <div style={{ padding: "8px 14px 4px" }}>
            <span style={S.sectionTitle}>Guards ({guards.length})</span>
          </div>

          <div style={S.guardList}>
            {guards.map((g) => (
              <div
                key={g.id}
                className="guard-card-hover"
                style={S.guardCard(selected === g.id, g.status)}
                onClick={() => setSelected(selected === g.id ? null : g.id)}
              >
                <div style={S.guardDot(g.status)} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={S.guardName}>{g.badge} · {g.name}</div>
                  <div style={S.guardMeta}>{g.zone}</div>
                </div>
                <div style={S.guardBadge(g.status)}>{STATUS[g.status]?.label}</div>
              </div>
            ))}
          </div>

          {/* Selected guard detail */}
          {selectedGuard && (
            <div style={{ padding: "12px 14px", borderTop: "1px solid #21262d", background: "#0d1117" }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#e6edf3", marginBottom: 6 }}>
                {selectedGuard.badge} · {selectedGuard.name}
              </div>
              <div style={{ fontSize: 11, color: "#8b949e", marginBottom: 8 }}>
                📍 {selectedGuard.lat.toFixed(5)}, {selectedGuard.lng.toFixed(5)}<br />
                ⚡ {selectedGuard.speed} m/s &nbsp;|&nbsp; 📞 {selectedGuard.phone}<br />
                🕐 {new Date(selectedGuard.lastSeen).toLocaleTimeString()}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 8 }}>
                {["on-duty", "break", "off-duty"].map((s) => (
                  <button
                    key={s}
                    onClick={() => changeStatus(selectedGuard.id, s)}
                    style={{
                      ...S.btn(STATUS[s].color),
                      fontWeight: selectedGuard.status === s ? 700 : 500,
                      borderWidth: selectedGuard.status === s ? 1 : 1,
                      opacity: selectedGuard.status === s ? 1 : 0.6,
                    }}
                  >
                    {STATUS[s].label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => removeGuard(selectedGuard.id)}
                style={{ fontSize: 11, color: "#f85149", background: "none", border: "none", cursor: "pointer", padding: 0 }}
              >
                Remove guard ×
              </button>
            </div>
          )}
        </div>

        {/* Map */}
        <div style={S.map}>
          <MapContainer
            center={center}
            zoom={15}
            style={{ width: "100%", height: "100%" }}
            zoomControl={true}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; OpenStreetMap contributors'
            />
            <MapFitter guards={guards} />
            {guards.map((g) => (
              <Marker
                key={g.id}
                position={[g.lat, g.lng]}
                icon={makeIcon(g.status, selected === g.id)}
                eventHandlers={{ click: () => setSelected(g.id) }}
              >
                <Popup>
                  <div style={{ minWidth: 160 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6, color: "#e6edf3" }}>
                      {g.badge} · {g.name}
                    </div>
                    <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.7 }}>
                      <span style={{ color: STATUS[g.status]?.color }}>● {STATUS[g.status]?.label}</span><br />
                      Zone: {g.zone}<br />
                      Speed: {g.speed} m/s<br />
                      Last seen: {new Date(g.lastSeen).toLocaleTimeString()}
                    </div>
                    <div style={{ marginTop: 8, display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {["on-duty", "break", "off-duty"].map((s) => (
                        <button
                          key={s}
                          onClick={() => changeStatus(g.id, s)}
                          style={S.btn(STATUS[s].color)}
                        >
                          {STATUS[s].label}
                        </button>
                      ))}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        {/* Alerts Panel */}
        <div style={S.alertsPanel}>
          <div style={S.alertHeader}>
            <span style={S.sectionTitle}>Alerts ({alerts.length})</span>
            {alerts.length > 0 && (
              <button style={S.clearBtn} onClick={clearAlerts}>Clear</button>
            )}
          </div>
          <div style={S.alertList}>
            {alerts.length === 0 && (
              <div style={{ padding: "20px 14px", color: "#8b949e", fontSize: 12, textAlign: "center" }}>
                No alerts yet
              </div>
            )}
            {alerts.map((a) => (
              <div key={a.id} style={S.alertItem(a.type)}>
                <div style={S.alertMsg}>{a.message}</div>
                <div style={S.alertTime}>{new Date(a.timestamp).toLocaleTimeString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Add Guard Modal */}
      {showAddModal && (
        <div
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)",
            display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999,
          }}
          onClick={(e) => e.target === e.currentTarget && setShowAddModal(false)}
        >
          <div style={{
            background: "#161b22", border: "1px solid #21262d", borderRadius: 12,
            padding: 24, width: 340, boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
          }}>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>Add New Guard</div>
            <label>Full Name *</label>
            <input value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} placeholder="e.g. Vikram Nair" />
            <label>Badge ID</label>
            <input value={addForm.badge} onChange={(e) => setAddForm({ ...addForm, badge: e.target.value })} placeholder="e.g. G-06" />
            <label>Zone</label>
            <input value={addForm.zone} onChange={(e) => setAddForm({ ...addForm, zone: e.target.value })} placeholder="e.g. Zone E – Lobby" />
            <label>Phone</label>
            <input value={addForm.phone} onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })} placeholder="+91 98765 XXXXX" />
            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
              <button
                onClick={addGuard}
                style={{ flex: 1, background: "#238636", border: "1px solid #2ea043", color: "#fff", borderRadius: 6, padding: "8px", fontSize: 13, cursor: "pointer", fontWeight: 500 }}
              >
                Add Guard
              </button>
              <button
                onClick={() => setShowAddModal(false)}
                style={{ flex: 1, background: "#21262d", border: "1px solid #30363d", color: "#e6edf3", borderRadius: 6, padding: "8px", fontSize: 13, cursor: "pointer" }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}