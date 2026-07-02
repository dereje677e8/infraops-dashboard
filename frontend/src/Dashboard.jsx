
import { useState, useEffect, useCallback, useRef, useMemo } from "react";

// ─── MOCK DATA ────────────────────────────────────────────────────────────────
const ACTIVITY_LOG = [];
const API_BASE = "/api";

function useOpenStackData() {
  const [instances, setInstances] = useState([]);
  const [networks, setNetworks] = useState([]);
  const [volumes, setVolumes] = useState([]);
  const [quotas, setQuotas] = useState({
    vcpus: { used: 0, total: 1 },
    ram: { used: 0, total: 1 },
    instances: { used: 0, total: 1 },
    volumes: { used: 0, total: 1 },
    storage: { used: 0, total: 1 },
  });
  const [hypervisors, setHypervisors] = useState([]);

  useEffect(() => {
    const load = () => {
      fetch(`${API_BASE}/instances`).then(r => r.json()).then(setInstances).catch(() => {});
      fetch(`${API_BASE}/networks`).then(r => r.json()).then(setNetworks).catch(() => {});
      fetch(`${API_BASE}/volumes`).then(r => r.json()).then(setVolumes).catch(() => {});
      fetch(`${API_BASE}/quotas`).then(r => r.json()).then(setQuotas).catch(() => {});
      fetch(`${API_BASE}/hypervisors`).then(r => r.json()).then(setHypervisors).catch(() => {});
    };
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, []);

  return { instances, networks, volumes, quotas, hypervisors };
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const statusColor = (s) => ({
  ACTIVE: "#00ff88", BUILD: "#ffd93d", SPAWNING: "#4fc3f7",
  SHUTOFF: "#ef5350", ERROR: "#ff1744", "in-use": "#00ff88",
  available: "#4fc3f7", up: "#00ff88", down: "#ef5350"
}[s] || "#90a4ae");

const statusBg = (s) => ({
  ACTIVE: "rgba(0,255,136,0.12)", BUILD: "rgba(255,217,61,0.12)",
  SPAWNING: "rgba(79,195,247,0.12)", SHUTOFF: "rgba(239,83,80,0.12)",
  ERROR: "rgba(255,23,68,0.12)"
}[s] || "rgba(144,164,174,0.12)");

const pct = (used, total) => Math.round((used / total) * 100);
const fmtRAM = (mb) => mb >= 1024 ? `${(mb/1024).toFixed(0)}GB` : `${mb}MB`;
const fmtTime = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

// ─── MINI RING CHART ─────────────────────────────────────────────────────────
function RingChart({ value, max, color, label, sublabel, size = 80 }) {
  const pct_ = pct(value, max);
  const r = (size - 10) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (pct_ / 100) * circ;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={8} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={8}
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
          style={{ transition: "stroke-dasharray 1s ease", filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      <div style={{ marginTop: -size * 0.85, marginBottom: 6, textAlign: "center", lineHeight: 1.2 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color, fontFamily: "monospace" }}>{pct_}%</div>
      </div>
      <div style={{ fontSize: 10, color: "#90a4ae", textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 10, color: "#607d8b" }}>{sublabel}</div>
    </div>
  );
}

// ─── MINI BAR ────────────────────────────────────────────────────────────────
function MiniBar({ value, max, color }) {
  const p = pct(value, max);
  return (
    <div style={{ height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 2, overflow: "hidden", flex: 1 }}>
      <div style={{ height: "100%", width: `${p}%`, background: color, borderRadius: 2, transition: "width 0.8s ease", boxShadow: `0 0 6px ${color}` }} />
    </div>
  );
}

// ─── GLASS CARD ──────────────────────────────────────────────────────────────
function GlassCard({ children, style = {}, glow }) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.04)",
      border: `1px solid rgba(255,255,255,0.08)`,
      borderRadius: 16,
      backdropFilter: "blur(20px)",
      padding: "20px 22px",
      boxShadow: glow ? `0 0 40px rgba(0,120,255,0.12), 0 4px 24px rgba(0,0,0,0.4)` : "0 4px 24px rgba(0,0,0,0.3)",
      ...style
    }}>
      {children}
    </div>
  );
}

// ─── STATUS BADGE ────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const isPulsing = ["BUILD", "SPAWNING"].includes(status);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "2px 9px", borderRadius: 20,
      background: statusBg(status), border: `1px solid ${statusColor(status)}44`, fontSize: 10,
      fontWeight: 700, color: statusColor(status), letterSpacing: 0.8, textTransform: "uppercase", fontFamily: "monospace" }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: statusColor(status),
        animation: isPulsing ? "pulse 1s infinite" : "none",
        boxShadow: `0 0 6px ${statusColor(status)}` }} />
      {status}
    </span>
  );
}

// ─── SKELETON LOADER ─────────────────────────────────────────────────────────
function Skeleton({ w = "100%", h = 16, radius = 6 }) {
  return <div style={{ width: w, height: h, borderRadius: radius, background: "rgba(255,255,255,0.05)",
    backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.06) 50%, rgba(255,255,255,0) 100%)",
    backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />;
}

// ─── TOPOLOGY CANVAS ─────────────────────────────────────────────────────────
function TopologyCanvas({ instances, networks }) {
  const [nodes, setNodes] = useState(() => {
    const n = [];
    networks.slice(0,4).forEach((net, i) => {
      n.push({ id: net.id, type: "network", label: net.name, x: 100 + i * 190, y: 180, data: net });
    });
    instances.slice(0,5).forEach((vm, i) => {
      n.push({ id: vm.id, type: "instance", label: vm.name, x: 60 + i * 165, y: 340, data: vm });
    });
    n.push({ id: "router-main", type: "router", label: "router-main", x: 300, y: 80, data: {} });
    n.push({ id: "ext", type: "external", label: "Internet", x: 600, y: 30, data: {} });
    return n;
  });
  const [dragging, setDragging] = useState(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [selected, setSelected] = useState(null);
  const svgRef = useRef(null);

  const nodeIcon = (type) => ({ network: "◈", instance: "▣", router: "⬡", external: "☁" }[type] || "●");
  const nodeColor = (type, data) => {
    if (type === "network") return "#4fc3f7";
    if (type === "instance") return statusColor(data.status);
    if (type === "router") return "#ce93d8";
    return "#90a4ae";
  };

  const edges = [];
  instances.forEach(vm => {
    const netId = networks.find(n => n.name === vm.network)?.id;
    if (netId) edges.push({ from: vm.id, to: netId });
  });
  edges.push({ from: "net-001", to: "router-main" });
  edges.push({ from: "net-002", to: "router-main" });
  edges.push({ from: "net-003", to: "router-main" });
  edges.push({ from: "router-main", to: "ext" });

  const getNode = (id) => nodes.find(n => n.id === id);

  const onMouseDown = (e, id) => {
    e.stopPropagation();
    setSelected(id);
    const rect = svgRef.current.getBoundingClientRect();
    const node = nodes.find(n => n.id === id);
    setDragging(id);
    setOffset({ x: e.clientX - rect.left - node.x, y: e.clientY - rect.top - node.y });
  };
  const onMouseMove = (e) => {
    if (!dragging) return;
    const rect = svgRef.current.getBoundingClientRect();
    setNodes(prev => prev.map(n => n.id === dragging ? { ...n, x: e.clientX - rect.left - offset.x, y: e.clientY - rect.top - offset.y } : n));
  };
  const onMouseUp = () => setDragging(null);

  return (
    <div style={{ position: "relative" }}>
      <div style={{ display: "flex", gap: 16, marginBottom: 12, flexWrap: "wrap" }}>
        {[["◈ Network","#4fc3f7"],["▣ Instance","#00ff88"],["⬡ Router","#ce93d8"],["☁ External","#90a4ae"]].map(([l,c]) => (
          <div key={l} style={{ fontSize: 11, color: c, display: "flex", alignItems: "center", gap: 5 }}>
            <span>{l}</span>
          </div>
        ))}
        <div style={{ marginLeft: "auto", fontSize: 11, color: "#546e7a" }}>Drag nodes to rearrange</div>
      </div>
      <svg ref={svgRef} width="100%" height={420} onMouseMove={onMouseMove} onMouseUp={onMouseUp}
        style={{ background: "rgba(0,0,0,0.2)", borderRadius: 12, border: "1px solid rgba(255,255,255,0.06)", cursor: "crosshair" }}>
        <defs>
          <filter id="glow-blue"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <filter id="glow-green"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <marker id="arrow" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="rgba(79,195,247,0.4)" />
          </marker>
        </defs>
        {edges.map((e, i) => {
          const a = getNode(e.from), b = getNode(e.to);
          if (!a || !b) return null;
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgba(79,195,247,0.15)" strokeWidth={1.5}
                strokeDasharray="4 4" markerEnd="url(#arrow)" />
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgba(79,195,247,0.06)" strokeWidth={8} />
            </g>
          );
        })}
        {nodes.map(n => {
          const col = nodeColor(n.type, n.data);
          const isSel = selected === n.id;
          return (
            <g key={n.id} transform={`translate(${n.x},${n.y})`} onMouseDown={(e) => onMouseDown(e, n.id)}
              style={{ cursor: "grab" }} onClick={() => setSelected(n.id === selected ? null : n.id)}>
              {isSel && <circle r={28} fill={`${col}18`} stroke={col} strokeWidth={1.5} strokeDasharray="3 3" />}
              <circle r={20} fill={`${col}22`} stroke={col} strokeWidth={1.5}
                style={{ filter: isSel ? `drop-shadow(0 0 12px ${col})` : `drop-shadow(0 0 4px ${col}66)` }} />
              <text textAnchor="middle" dominantBaseline="middle" fontSize={14} fill={col} fontFamily="monospace">
                {nodeIcon(n.type)}
              </text>
              <text y={32} textAnchor="middle" fontSize={9} fill={isSel ? col : "#90a4ae"} fontFamily="monospace"
                style={{ transition: "fill 0.2s" }}>
                {n.label.length > 14 ? n.label.slice(0,12)+"…" : n.label}
              </text>
              {n.type === "instance" && n.data.status && (
                <circle r={5} cx={16} cy={-16} fill={statusColor(n.data.status)}
                  style={{ filter: `drop-shadow(0 0 4px ${statusColor(n.data.status)})` }} />
              )}
            </g>
          );
        })}
      </svg>
      {selected && (() => {
        const node = nodes.find(n => n.id === selected);
        if (!node) return null;
        return (
          <div style={{ position: "absolute", top: 60, right: 16, width: "100%",
            background: "rgba(10,14,20,0.95)", border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 10, padding: 14, fontSize: 11 }}>
            <div style={{ fontWeight: 700, color: nodeColor(node.type, node.data), marginBottom: 8, fontSize: 12 }}>{node.label}</div>
            <div style={{ color: "#607d8b", textTransform: "uppercase", fontSize: 9, marginBottom: 6 }}>{node.type}</div>
            {node.data.status && <div style={{ color: "#90a4ae" }}>Status: <StatusBadge status={node.data.status} /></div>}
            {node.data.ip && <div style={{ color: "#90a4ae", marginTop: 4 }}>IP: <span style={{ color: "#4fc3f7", fontFamily: "monospace" }}>{node.data.ip}</span></div>}
            {node.data.subnets && <div style={{ color: "#90a4ae", marginTop: 4 }}>Subnet: <span style={{ color: "#4fc3f7", fontFamily: "monospace" }}>{node.data.subnets[0]}</span></div>}
            <button onClick={() => setSelected(null)} style={{ marginTop: 10, width: "100%", padding: "4px 0",
              background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 6, color: "#90a4ae", fontSize: 10, cursor: "pointer" }}>Deselect</button>
          </div>
        );
      })()}
    </div>
  );
}

// ─── BLUEPRINT BUILDER ────────────────────────────────────────────────────────
const PALETTE_ITEMS = [
  { type: "instance", label: "VM Instance", icon: "▣", color: "#00ff88" },
  { type: "network", label: "Network", icon: "◈", color: "#4fc3f7" },
  { type: "volume", label: "Volume", icon: "💾", color: "#ffd93d" },
  { type: "router", label: "Router", icon: "⬡", color: "#ce93d8" },
  { type: "subnet", label: "Subnet", icon: "▦", color: "#ff9800" },
];

function BlueprintBuilder() {
  const [placed, setPlaced] = useState([
    { id: "b1", type: "router", label: "router-01", icon: "⬡", color: "#ce93d8", x: 340, y: 80 },
    { id: "b2", type: "network", label: "net-prod", icon: "◈", color: "#4fc3f7", x: 160, y: 220 },
    { id: "b3", type: "instance", label: "vm-web-01", icon: "▣", color: "#00ff88", x: 80, y: 340 },
    { id: "b4", type: "volume", label: "data-vol", icon: "💾", color: "#ffd93d", x: 260, y: 340 },
  ]);
  const [connections, setConnections] = useState([["b1","b2"],["b2","b3"],["b2","b4"]]);
  const [dragging, setDragging] = useState(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [connecting, setConnecting] = useState(null);
  const [orchestrating, setOrchestrating] = useState(false);
  const [orchStep, setOrchStep] = useState(0);
  const canvasRef = useRef(null);
  const counter = useRef(5);

  const orchSteps = [
    "Creating Neutron networks…",
    "Provisioning Cinder volumes…",
    "Deploying Nova instances…",
    "Polling volume readiness…",
    "Attaching volumes to instances…",
    "Configuring router interfaces…",
    "✓ Orchestration complete!",
  ];

  const onDrop = (e) => {
    e.preventDefault();
    const data = JSON.parse(e.dataTransfer.getData("text/plain"));
    const rect = canvasRef.current.getBoundingClientRect();
    setPlaced(prev => [...prev, {
      ...data, id: `b${counter.current++}`, label: `${data.type}-${counter.current}`,
      x: e.clientX - rect.left - 30, y: e.clientY - rect.top - 30
    }]);
  };

  const onMouseDown = (e, id) => {
    if (e.shiftKey) { setConnecting(id); return; }
    e.stopPropagation();
    const rect = canvasRef.current.getBoundingClientRect();
    const node = placed.find(n => n.id === id);
    setDragging(id);
    setOffset({ x: e.clientX - rect.left - node.x, y: e.clientY - rect.top - node.y });
  };
  const onMouseMove = (e) => {
    if (!dragging) return;
    const rect = canvasRef.current.getBoundingClientRect();
    setPlaced(prev => prev.map(n => n.id === dragging ? { ...n, x: e.clientX - rect.left - offset.x, y: e.clientY - rect.top - offset.y } : n));
  };
  const onMouseUp = () => setDragging(null);

  const handleNodeClick = (id) => {
    if (connecting && connecting !== id) {
      setConnections(prev => [...prev, [connecting, id]]);
      setConnecting(null);
    }
  };

  const startOrch = async () => {
    setOrchestrating(true);
    setOrchStep(0);
    for (let i = 0; i < orchSteps.length; i++) {
      await new Promise(r => setTimeout(r, 900));
      setOrchStep(i + 1);
    }
    setTimeout(() => setOrchestrating(false), 2000);
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 12, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ fontSize: 12, color: "#607d8b" }}>Palette — drag onto canvas:</div>
        {PALETTE_ITEMS.map(item => (
          <div key={item.type} draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", JSON.stringify(item))}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 12px",
              background: `${item.color}18`, border: `1px solid ${item.color}44`,
              borderRadius: 20, color: item.color, fontSize: 11, cursor: "grab", userSelect: "none",
              transition: "all 0.2s" }}>
            <span>{item.icon}</span><span>{item.label}</span>
          </div>
        ))}
        <div style={{ marginLeft: "auto", fontSize: 11, color: "#546e7a" }}>Shift+click two nodes to connect</div>
      </div>
      <div ref={canvasRef} onDrop={onDrop} onDragOver={e => e.preventDefault()}
        onMouseMove={onMouseMove} onMouseUp={onMouseUp}
        style={{ position: "relative", height: 440, background: "rgba(0,0,0,0.25)",
          border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, overflow: "hidden",
          backgroundImage: "radial-gradient(rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "28px 28px" }}>
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
          {connections.map(([a, b], i) => {
            const na = placed.find(n => n.id === a), nb = placed.find(n => n.id === b);
            if (!na || !nb) return null;
            return (
              <g key={i}>
                <line x1={na.x+30} y1={na.y+30} x2={nb.x+30} y2={nb.y+30}
                  stroke="rgba(79,195,247,0.25)" strokeWidth={2} strokeDasharray="5 4" />
                <line x1={na.x+30} y1={na.y+30} x2={nb.x+30} y2={nb.y+30}
                  stroke="rgba(79,195,247,0.06)" strokeWidth={10} />
              </g>
            );
          })}
        </svg>
        {placed.map(node => (
          <div key={node.id}
            onMouseDown={(e) => onMouseDown(e, node.id)}
            onClick={() => handleNodeClick(node.id)}
            style={{ position: "absolute", left: node.x, top: node.y, width: 70, height: 70,
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              background: `${node.color}18`, border: `1.5px solid ${node.color}66`,
              borderRadius: 12, cursor: connecting ? "crosshair" : "grab", userSelect: "none",
              boxShadow: connecting === node.id ? `0 0 16px ${node.color}` : `0 0 8px ${node.color}33`,
              transition: "box-shadow 0.2s" }}>
            <span style={{ fontSize: 20, color: node.color }}>{node.icon}</span>
            <span style={{ fontSize: 8, color: node.color, marginTop: 2, textAlign: "center", maxWidth: 56, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "monospace" }}>{node.label}</span>
          </div>
        ))}
        {connecting && (
          <div style={{ position: "absolute", top: 8, right: 8, padding: "4px 10px",
            background: "rgba(79,195,247,0.15)", border: "1px solid #4fc3f7", borderRadius: 20,
            fontSize: 10, color: "#4fc3f7" }}>Connecting from {placed.find(n=>n.id===connecting)?.label} — click target node</div>
        )}
      </div>
      <div style={{ marginTop: 14, display: "flex", gap: 10, alignItems: "center" }}>
        <button onClick={startOrch} disabled={orchestrating}
          style={{ padding: "8px 22px", background: orchestrating ? "rgba(0,255,136,0.08)" : "linear-gradient(135deg,#0078ff,#00c6ff)",
            border: "none", borderRadius: 8, color: orchestrating ? "#00ff88" : "#fff",
            fontWeight: 600, fontSize: 12, cursor: orchestrating ? "not-allowed" : "pointer",
            boxShadow: orchestrating ? "none" : "0 0 20px rgba(0,120,255,0.4)", transition: "all 0.3s" }}>
          {orchestrating ? "Orchestrating…" : "▶ Deploy Infrastructure"}
        </button>
        <button onClick={() => { setPlaced([]); setConnections([]); }}
          style={{ padding: "8px 16px", background: "rgba(239,83,80,0.12)", border: "1px solid rgba(239,83,80,0.3)",
            borderRadius: 8, color: "#ef5350", fontSize: 12, cursor: "pointer" }}>
          ✕ Clear
        </button>
        {orchestrating && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
            {orchSteps.slice(0, orchStep).map((s, i) => (
              <div key={i} style={{ fontSize: 11, color: i === orchStep - 1 ? "#00ff88" : "#546e7a",
                display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ color: "#00ff88" }}>{i === orchStep - 1 ? "→" : "✓"}</span>{s}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── SPARKLINE ────────────────────────────────────────────────────────────────
function Sparkline({ data, color, height = 36, width = 120 }) {
  const max = Math.max(...data), min = Math.min(...data);
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / (max - min + 1)) * height;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`sg${color.replace("#","")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${height} ${pts} ${width},${height}`} fill={`url(#sg${color.replace("#","")})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5}
        style={{ filter: `drop-shadow(0 0 3px ${color})` }} />
      <circle cx={data.map((v,i)=>(i/(data.length-1))*width).at(-1)}
        cy={data.map((v,i)=>height-((v-min)/(max-min+1))*height).at(-1)}
        r={2.5} fill={color} style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
    </svg>
  );
}

// ─── AUTH PANEL ──────────────────────────────────────────────────────────────

function AuthPanel({ onAuth }) {
  const [form, setForm] = useState({
    url: "http://172.24.33.58:9000",
    label: "INFRA·OPS Cloud",
  });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  const login = async () => {
    if (!form.url) { setErr("Backend URL is required."); return; }
    setLoading(true); setErr(null);
    try {
      const res = await fetch(`${form.url}/api/hypervisors`);
      if (!res.ok) throw new Error(`HTTP ${res.status} — backend unreachable`);
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error("Unexpected response from backend");

      localStorage.setItem("infraops_api_base", form.url);
      onAuth({
        apiBase: form.url,
        label: form.label,
        token: "proxy-verified-" + Date.now(),
        expires: new Date(Date.now() + 3600000).toISOString(),
      });
    } catch (e) {
      setErr(e.message || "Connection failed — check backend URL");
    } finally {
      setLoading(false);
    }
  };

  const field = (k, label, type = "text") => (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{
        fontSize: 10, color: "#607d8b",
        textTransform: "uppercase", letterSpacing: 0.8
      }}>{label}</label>
      <input
        type={type}
        value={form[k] || ""}
        onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))}
        onKeyDown={e => e.key === "Enter" && login()}
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 8, padding: "8px 12px",
          color: "#e8eaf6", fontSize: 13,
          outline: "none", fontFamily: "monospace",
          transition: "border 0.2s"
        }}
        onFocus={e => e.target.style.borderColor = "#0078ff"}
        onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.1)"}
      />
    </div>
  );

  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(135deg, #0D1F35 0%, #0a1628 60%, #091220 100%)"
    }}>
      <div style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 16, padding: "2.5rem 2rem",
        width: 340, maxWidth: "90vw", display: "flex", flexDirection: "column", gap: 20
      }}>

        {/* Logo + title */}
        <div style={{ textAlign: "center", marginBottom: 4 }}>
          <div style={{
            display: "inline-flex", alignItems: "center",
            justifyContent: "center", width: 48, height: 48,
            borderRadius: 10, background: "#1A3A5C", marginBottom: 12
          }}>
            <svg width="28" height="28" viewBox="0 0 52 52" fill="none">
              <path d="M8 36 L16 22 L24 30 L34 14 L44 24"
                stroke="#00D4AA" strokeWidth="3"
                strokeLinecap="round" strokeLinejoin="round" fill="none"/>
              <circle cx="44" cy="24" r="3.5" fill="#00D4AA"/>
              <rect x="8" y="38" width="7" height="7" rx="1.5" fill="#2577C8" opacity="0.7"/>
              <rect x="19" y="34" width="7" height="11" rx="1.5" fill="#2577C8" opacity="0.85"/>
              <rect x="30" y="30" width="7" height="15" rx="1.5" fill="#2577C8"/>
            </svg>
          </div>
          <div style={{
            fontFamily: "monospace", fontSize: 18,
            fontWeight: 700, color: "#ffffff", letterSpacing: "0.05em"
          }}>INFRA·OPS</div>
          <div style={{
            fontFamily: "monospace", fontSize: 10,
            color: "#00D4AA", letterSpacing: "0.2em", marginTop: 2
          }}>// CLOUD PLATFORM</div>
          <div style={{
            fontFamily: "monospace", fontSize: 10,
            color: "#607d8b", letterSpacing: "0.15em", marginTop: 6
          }}>PORTFOLIO INFRASTRUCTURE LAB</div>
        </div>

        {/* Region badge */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          gap: 6, padding: "6px 12px",
          background: "rgba(0,212,170,0.08)",
          border: "1px solid rgba(0,212,170,0.2)",
          borderRadius: 6
        }}>
          <div style={{
            width: 6, height: 6, borderRadius: "50%",
            background: "#00D4AA",
            boxShadow: "0 0 6px #00D4AA"
          }}/>
          <span style={{
            fontFamily: "monospace", fontSize: 11,
            color: "#00D4AA", letterSpacing: "0.1em"
          }}>Addis-Ababa-AZ1</span>
        </div>

        {/* Fields */}
        {field("url", "Backend Proxy URL")}
        {field("label", "Environment Label")}

        {/* Error */}
        {err && (
          <div style={{
            padding: "8px 12px",
            background: "rgba(239,68,68,0.1)",
            border: "1px solid rgba(239,68,68,0.3)",
            borderRadius: 8, fontFamily: "monospace",
            fontSize: 12, color: "#f87171"
          }}>
            ⚠ {err}
          </div>
        )}

        {/* Connect button */}
        <button
          onClick={login}
          disabled={loading}
          style={{
            padding: "10px 0",
            background: loading
              ? "rgba(0,212,170,0.3)"
              : "linear-gradient(135deg, #00D4AA, #0078ff)",
            border: "none", borderRadius: 8,
            color: loading ? "#a0b4c8" : "#0D1F35",
            fontFamily: "monospace", fontSize: 13,
            fontWeight: 700, letterSpacing: "0.15em",
            cursor: loading ? "not-allowed" : "pointer",
            transition: "all 0.2s"
          }}
        >
          {loading ? "CONNECTING..." : "CONNECT"}
        </button>

        {/* Footer */}
        <div style={{
          textAlign: "center", fontFamily: "monospace",
          fontSize: 10, color: "#37474f", letterSpacing: "0.08em"
        }}>
          DERIK · INFRA·OPS CLOUD · 2025
        </div>

      </div>
    </div>
  );
}
// ─── MAIN APP ─────────────────────────────────────────────────────────────────

function App() {
  const [auth, setAuth] = useState(null);
  const [tab, setTab] = useState("compute");
  const { instances, networks, volumes, quotas, hypervisors } = useOpenStackData();
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [cpuHistory] = useState(() => Array.from({ length: 20 }, () => 30 + Math.random() * 40));
  const [ramHistory] = useState(() => Array.from({ length: 20 }, () => 40 + Math.random() * 30));
  const [netHistory] = useState(() => Array.from({ length: 20 }, () => 10 + Math.random() * 80));
  const [tick, setTick] = useState(0);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    if (!auth) return;
    setLoading(true);
    setTimeout(() => setLoading(false), 900);
    const interval = setInterval(() => {
      setTick(t => t + 1);
      setInstances(prev => prev.map(vm => {
        if (vm.status === "BUILD" && Math.random() > 0.6) return { ...vm, status: "SPAWNING" };
        if (vm.status === "SPAWNING" && Math.random() > 0.5) return { ...vm, status: "ACTIVE", ip: `192.168.1.${Math.floor(Math.random()*50+15)}` };
        return vm;
      }));
    }, 3000);
    return () => clearInterval(interval);
  }, [auth]);

  const notify = (msg, type = "success") => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3500);
  };

  const handleAction = (action, vm) => {
    const actionMap = { start: "ACTIVE", stop: "SHUTOFF", reboot: "BUILD" };
    setInstances(prev => prev.map(v => v.id === vm.id ? { ...v, status: actionMap[action] || v.status } : v));
    notify(`${action.charAt(0).toUpperCase() + action.slice(1)} triggered on ${vm.name}`);
  };

  if (!auth) return <AuthPanel onAuth={setAuth} />;

  const TABS = [
    { id: "compute", label: "Compute", icon: "▣" },
    { id: "networks", label: "Networks", icon: "◈" },
    { id: "storage", label: "Storage", icon: "💾" },
    { id: "topology", label: "SDN Topology", icon: "⬡" },
    { id: "blueprint", label: "Blueprint", icon: "⬕" },
    { id: "analytics", label: "Analytics", icon: "◉" },
  ];

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#080c14", color: "#e8eaf6", fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', monospace" }}>
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.5;transform:scale(1.4)} }
        @keyframes shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes slideIn { from{transform:translateX(-16px);opacity:0} to{transform:translateX(0);opacity:1} }
        @keyframes spin { to{transform:rotate(360deg)} }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 2px; }
        button:hover { opacity: 0.88; }
      `}</style>

      {/* SIDEBAR */}
      <aside style={{ width: sidebarOpen ? 220 : 60, background: "rgba(255,255,255,0.02)", borderRight: "1px solid rgba(255,255,255,0.06)",
        display: "flex", flexDirection: "column", transition: "width 0.3s ease", overflow: "hidden", flexShrink: 0 }}>
        <div style={{ padding: "20px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: "100%", height: 32, borderRadius: 8, background: "linear-gradient(135deg,#0052cc,#00c6ff)",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>☁</div>
          {sidebarOpen && <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#e8eaf6" }}>CloudOS</div>
            <div style={{ fontSize: 10, color: "#546e7a" }}>{auth.project}</div>
          </div>}
          <button onClick={() => setSidebarOpen(o => !o)}
            style={{ marginLeft: "auto", background: "none", border: "none", color: "#546e7a", cursor: "pointer", fontSize: 14, flexShrink: 0 }}>
            {sidebarOpen ? "◂" : "▸"}
          </button>
        </div>
        <nav style={{ flex: 1, padding: "12px 8px", display: "flex", flexDirection: "column", gap: 2 }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", borderRadius: 10,
                background: tab === t.id ? "rgba(0,120,255,0.15)" : "none",
                border: tab === t.id ? "1px solid rgba(0,120,255,0.3)" : "1px solid transparent",
                color: tab === t.id ? "#4fc3f7" : "#607d8b", cursor: "pointer", fontSize: 12, fontWeight: tab === t.id ? 600 : 400,
                textAlign: "left", width: "100%", transition: "all 0.2s", whiteSpace: "nowrap" }}>
              <span style={{ fontSize: 15, flexShrink: 0 }}>{t.icon}</span>
              {sidebarOpen && t.label}
            </button>
          ))}
        </nav>
        {sidebarOpen && (
          <div style={{ padding: "14px 16px", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#00ff88", boxShadow: "0 0 6px #00ff88", animation: "pulse 2s infinite" }} />
              {sidebarOpen && <span style={{ fontSize: 11, color: "#546e7a" }}>Connected · {auth.username}</span>}
            </div>
            <button onClick={() => setAuth(null)}
              style={{ width: "100%", padding: "6px 0", background: "rgba(239,83,80,0.08)",
                border: "1px solid rgba(239,83,80,0.2)", borderRadius: 8, color: "#ef5350", fontSize: 11, cursor: "pointer" }}>
              Sign out
            </button>
          </div>
        )}
      </aside>

      {/* MAIN */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* TOPBAR */}
        <header style={{ height: 56, borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex",
          alignItems: "center", padding: "0 24px", gap: 16, background: "rgba(255,255,255,0.01)", flexShrink: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#90a4ae" }}>
            {TABS.find(t => t.id === tab)?.icon} {TABS.find(t => t.id === tab)?.label}
          </div>
          <div style={{ flex: 1 }} />
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {loading && <div style={{ width: "100%", height: 14, border: "2px solid rgba(79,195,247,0.3)", borderTopColor: "#4fc3f7", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />}
            <div style={{ fontSize: 11, color: "#546e7a", fontFamily: "monospace" }}>
              Token expires: {new Date(auth.expires).toLocaleTimeString()}
            </div>
            <div style={{ padding: "4px 10px", background: "rgba(0,255,136,0.08)", border: "1px solid rgba(0,255,136,0.2)", borderRadius: 20, fontSize: 10, color: "#00ff88", fontFamily: "monospace" }}>
              ● LIVE
            </div>
          </div>
        </header>

        {/* CONTENT */}
        <div style={{ flex: 1, overflow: "auto", padding: 24 }}>
          {loading ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 16 }}>
              {[1,2,3,4,5,6].map(i => (
                <GlassCard key={i}>
                  <Skeleton h={12} w="60%" /><br/>
                  <Skeleton h={8} /><br/>
                  <Skeleton h={8} w="80%" /><br/>
                  <Skeleton h={8} w="40%" />
                </GlassCard>
              ))}
            </div>
          ) : (
            <>
              {tab === "compute" && <ComputeTab instances={instances} quotas={quotas} hypervisors={hypervisors} onAction={handleAction} cpuHistory={cpuHistory} ramHistory={ramHistory} netHistory={netHistory} />}
              {tab === "networks" && <NetworksTab networks={networks} instances={instances} />}
              {tab === "storage" && <StorageTab volumes={volumes} instances={instances} notify={notify} />}
              {tab === "topology" && (
                <GlassCard><TopologyCanvas instances={instances} networks={networks} /></GlassCard>
              )}
              {tab === "blueprint" && (
                <GlassCard><BlueprintBuilder /></GlassCard>
              )}
              {tab === "analytics" && <AnalyticsTab quotas={quotas} hypervisors={hypervisors} instances={instances} cpuHistory={cpuHistory} ramHistory={ramHistory} netHistory={netHistory} tick={tick} />}
            </>
          )}
        </div>
      </main>

      {/* ACTIVITY SIDEBAR */}
      <aside style={{ width: 220, borderLeft: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)", padding: "16px 14px", display: "flex", flexDirection: "column", gap: 12, flexShrink: 0, overflow: "auto" }}>
        <div style={{ fontSize: 10, color: "#607d8b", textTransform: "uppercase", letterSpacing: 1, fontWeight: 700 }}>Activity Log</div>
        {ACTIVITY_LOG.map(ev => (
          <div key={ev.id} style={{ animation: "slideIn 0.3s ease", padding: "10px 12px",
            background: "rgba(255,255,255,0.03)", borderRadius: 10, border: "1px solid rgba(255,255,255,0.06)" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              <span style={{ fontSize: 16 }}>{ev.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#b0bec5" }}>{ev.name}</div>
                <div style={{ fontSize: 10, color: "#607d8b", marginTop: 2 }}>{ev.type} · {ev.resource}</div>
                <div style={{ display: "flex", gap: 6, marginTop: 5, alignItems: "center" }}>
                  <div style={{ fontSize: 9, color: ev.status === "success" ? "#00ff88" : "#ffd93d",
                    padding: "1px 6px", background: ev.status === "success" ? "rgba(0,255,136,0.1)" : "rgba(255,217,61,0.1)",
                    borderRadius: 10, border: `1px solid ${ev.status === "success" ? "rgba(0,255,136,0.2)" : "rgba(255,217,61,0.2)"}` }}>
                    {ev.status}
                  </div>
                  <div style={{ fontSize: 9, color: "#37474f", marginLeft: "auto" }}>{ev.time}</div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </aside>

      {/* NOTIFICATION */}
      {notification && (
        <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)",
          padding: "12px 24px", background: notification.type === "error" ? "rgba(239,83,80,0.15)" : "rgba(0,255,136,0.12)",
          border: `1px solid ${notification.type === "error" ? "rgba(239,83,80,0.4)" : "rgba(0,255,136,0.3)"}`,
          borderRadius: 12, color: notification.type === "error" ? "#ef5350" : "#00ff88",
          fontSize: 13, fontWeight: 600, backdropFilter: "blur(20px)", animation: "fadeIn 0.3s ease",
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)", zIndex: 9999, whiteSpace: "nowrap" }}>
          {notification.type === "error" ? "✕" : "✓"} {notification.msg}
        </div>
      )}
    </div>
  );
}

// ─── COMPUTE TAB ──────────────────────────────────────────────────────────────
function ComputeTab({ instances, quotas, hypervisors, onAction, cpuHistory, ramHistory, netHistory }) {
  const [filter, setFilter] = useState("ALL");
  const filtered = filter === "ALL" ? instances : instances.filter(v => v.status === filter);
  const statuses = ["ALL", "ACTIVE", "SHUTOFF", "BUILD", "SPAWNING"];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* QUOTA STRIP */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12 }}>
        {[
          { label: "vCPUs", used: quotas.vcpus.used, total: quotas.vcpus.total, unit: "", color: "#4fc3f7" },
          { label: "RAM", used: quotas.ram.used, total: quotas.ram.total, unit: "", color: "#ce93d8", fmt: fmtRAM },
          { label: "Instances", used: quotas.instances.used, total: quotas.instances.total, unit: "", color: "#00ff88" },
          { label: "Volumes", used: quotas.volumes.used, total: quotas.volumes.total, unit: "", color: "#ffd93d" },
          { label: "Storage", used: quotas.storage.used, total: quotas.storage.total, unit: "GB", color: "#ff9800" },
        ].map(q => (
          <GlassCard key={q.label} style={{ padding: "14px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
              <div style={{ fontSize: 10, color: "#607d8b", textTransform: "uppercase", letterSpacing: 0.8 }}>{q.label}</div>
              <div style={{ fontSize: 11, color: q.color, fontFamily: "monospace" }}>{pct(q.used, q.total)}%</div>
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#e8eaf6", marginBottom: 8, fontFamily: "monospace" }}>
              {q.fmt ? q.fmt(q.used) : q.used}<span style={{ fontSize: 11, color: "#546e7a" }}>/{q.fmt ? q.fmt(q.total) : q.total}{q.unit}</span>
            </div>
            <MiniBar value={q.used} max={q.total} color={q.color} />
          </GlassCard>
        ))}
      </div>

      {/* METRIC SPARKLINES */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
        {[
          { label: "CPU Usage", data: cpuHistory, color: "#4fc3f7", val: cpuHistory.at(-1).toFixed(1) + "%" },
          { label: "RAM Usage", data: ramHistory, color: "#ce93d8", val: ramHistory.at(-1).toFixed(1) + "%" },
          { label: "Network I/O", data: netHistory, color: "#00ff88", val: netHistory.at(-1).toFixed(0) + " Mb/s" },
        ].map(m => (
          <GlassCard key={m.label} style={{ padding: "14px 18px", display: "flex", alignItems: "center", gap: 18 }}>
            <div>
              <div style={{ fontSize: 10, color: "#607d8b", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 4 }}>{m.label}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: m.color, fontFamily: "monospace" }}>{m.val}</div>
            </div>
            <div style={{ marginLeft: "auto" }}><Sparkline data={m.data} color={m.color} width={100} /></div>
          </GlassCard>
        ))}
      </div>

      {/* HYPERVISORS */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
        {hypervisors.map(h => (
          <GlassCard key={h.id} style={{ padding: "14px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#e8eaf6", fontFamily: "monospace" }}>{h.name}</div>
                <div style={{ fontSize: 10, color: "#546e7a", marginTop: 2 }}>{h.vms} VMs running</div>
              </div>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: statusColor(h.state), boxShadow: `0 0 6px ${statusColor(h.state)}` }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {[
                { label: "vCPU", used: h.vcpus_used, total: h.vcpus_total, color: "#4fc3f7" },
                { label: "RAM", used: h.ram_used, total: h.ram_total, color: "#ce93d8" },
                { label: "Disk", used: h.disk_used, total: h.disk_total, color: "#ffd93d" },
              ].map(r => (
                <div key={r.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: "100%", fontSize: 9, color: "#607d8b" }}>{r.label}</div>
                  <MiniBar value={r.used} max={r.total} color={r.color} />
                  <div style={{ width: "100%", fontSize: 9, color: r.color, fontFamily: "monospace", textAlign: "right" }}>{pct(r.used, r.total)}%</div>
                </div>
              ))}
            </div>
          </GlassCard>
        ))}
      </div>

      {/* INSTANCE TABLE */}
      <GlassCard style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#e8eaf6" }}>Instances</div>
          <div style={{ display: "flex", gap: 6, marginLeft: 8 }}>
            {statuses.map(s => (
              <button key={s} onClick={() => setFilter(s)}
                style={{ padding: "3px 10px", borderRadius: 20, fontSize: 10, cursor: "pointer", fontWeight: filter === s ? 700 : 400,
                  background: filter === s ? "rgba(0,120,255,0.2)" : "transparent",
                  border: `1px solid ${filter === s ? "rgba(0,120,255,0.4)" : "rgba(255,255,255,0.08)"}`,
                  color: filter === s ? "#4fc3f7" : "#607d8b", transition: "all 0.2s" }}>
                {s}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: "auto", fontSize: 11, color: "#546e7a" }}>{filtered.length} instances</div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                {["Name","Status","Flavor","vCPUs","RAM","IP","Host","Actions"].map(h => (
                  <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: 10,
                    color: "#546e7a", textTransform: "uppercase", letterSpacing: 0.8, fontWeight: 600, whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((vm, i) => (
                <tr key={vm.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.03)",
                  background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.015)",
                  animation: "fadeIn 0.3s ease", transition: "background 0.2s" }}
                  onMouseEnter={e => e.currentTarget.style.background = "rgba(0,120,255,0.06)"}
                  onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.015)"}>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "#e8eaf6", fontFamily: "monospace" }}>{vm.name}</div>
                    <div style={{ fontSize: 10, color: "#546e7a", marginTop: 2 }}>{vm.image}</div>
                  </td>
                  <td style={{ padding: "12px 16px" }}><StatusBadge status={vm.status} /></td>
                  <td style={{ padding: "12px 16px", fontSize: 11, color: "#90a4ae", fontFamily: "monospace" }}>{vm.flavor}</td>
                  <td style={{ padding: "12px 16px", fontSize: 12, color: "#4fc3f7", fontFamily: "monospace" }}>{vm.vcpus}</td>
                  <td style={{ padding: "12px 16px", fontSize: 12, color: "#ce93d8", fontFamily: "monospace" }}>{fmtRAM(vm.ram)}</td>
                  <td style={{ padding: "12px 16px", fontSize: 11, color: "#90a4ae", fontFamily: "monospace" }}>{vm.ip || "—"}</td>
                  <td style={{ padding: "12px 16px", fontSize: 11, color: "#546e7a", fontFamily: "monospace" }}>{vm.host}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ display: "flex", gap: 4 }}>
                      {vm.status === "SHUTOFF" && (
                        <ActionBtn color="#00ff88" onClick={() => onAction("start", vm)}>▶</ActionBtn>
                      )}
                      {vm.status === "ACTIVE" && (
                        <ActionBtn color="#ef5350" onClick={() => onAction("stop", vm)}>⏹</ActionBtn>
                      )}
                      {["ACTIVE","SHUTOFF"].includes(vm.status) && (
                        <ActionBtn color="#ffd93d" onClick={() => onAction("reboot", vm)}>↺</ActionBtn>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}

function ActionBtn({ color, onClick, children }) {
  return (
    <button onClick={onClick}
      style={{ width: "100%", height: 28, borderRadius: 6, background: `${color}18`,
        border: `1px solid ${color}44`, color, cursor: "pointer", fontSize: 12, display: "flex",
        alignItems: "center", justifyContent: "center", transition: "all 0.2s" }}
      onMouseEnter={e => { e.currentTarget.style.background = `${color}30`; e.currentTarget.style.boxShadow = `0 0 10px ${color}44`; }}
      onMouseLeave={e => { e.currentTarget.style.background = `${color}18`; e.currentTarget.style.boxShadow = "none"; }}>
      {children}
    </button>
  );
}

// ─── NETWORKS TAB ─────────────────────────────────────────────────────────────
function NetworksTab({ networks, instances }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: 16 }}>
        {networks.map(net => {
          const attached = instances.filter(v => v.network === net.name);
          return (
            <GlassCard key={net.id} style={{ animation: "fadeIn 0.4s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#4fc3f7", fontFamily: "monospace" }}>{net.name}</div>
                  <div style={{ fontSize: 10, color: "#546e7a", marginTop: 3, fontFamily: "monospace" }}>{net.id}</div>
                </div>
                <StatusBadge status={net.status} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                {[
                  ["Subnet", net.subnets[0]],
                  ["Router", net.router || "—"],
                  ["Shared", net.shared ? "Yes" : "No"],
                ].map(([k,v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                    <span style={{ color: "#607d8b" }}>{k}</span>
                    <span style={{ color: "#90a4ae", fontFamily: "monospace" }}>{v}</span>
                  </div>
                ))}
              </div>
              {attached.length > 0 && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <div style={{ fontSize: 10, color: "#546e7a", marginBottom: 6 }}>ATTACHED INSTANCES</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {attached.map(v => (
                      <div key={v.id} style={{ padding: "2px 8px", borderRadius: 20, fontSize: 10,
                        background: statusBg(v.status), border: `1px solid ${statusColor(v.status)}44`,
                        color: statusColor(v.status), fontFamily: "monospace" }}>{v.name}</div>
                    ))}
                  </div>
                </div>
              )}
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}

// ─── STORAGE TAB ──────────────────────────────────────────────────────────────
function StorageTab({ volumes, instances, notify }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 16 }}>
        {volumes.map(vol => {
          const vm = instances.find(v => v.id === vol.attached_to);
          return (
            <GlassCard key={vol.id} style={{ animation: "fadeIn 0.4s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#ffd93d", fontFamily: "monospace" }}>{vol.name}</div>
                <StatusBadge status={vol.status} />
              </div>
              <div style={{ display: "flex", gap: 12, marginBottom: 10 }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 24, fontWeight: 800, color: "#ffd93d", fontFamily: "monospace" }}>{vol.size}</div>
                  <div style={{ fontSize: 10, color: "#546e7a" }}>GB</div>
                </div>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6, justifyContent: "center" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                    <span style={{ color: "#607d8b" }}>Type</span>
                    <span style={{ color: "#90a4ae", fontFamily: "monospace" }}>{vol.type}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                    <span style={{ color: "#607d8b" }}>Created</span>
                    <span style={{ color: "#90a4ae", fontFamily: "monospace" }}>{fmtTime(vol.created)}</span>
                  </div>
                </div>
              </div>
              {vm ? (
                <div style={{ padding: "8px 12px", background: "rgba(0,255,136,0.06)", borderRadius: 8,
                  border: "1px solid rgba(0,255,136,0.2)", fontSize: 11 }}>
                  <div style={{ color: "#546e7a", fontSize: 9, marginBottom: 3 }}>ATTACHED TO</div>
                  <div style={{ color: "#00ff88", fontFamily: "monospace" }}>{vm.name}</div>
                </div>
              ) : (
                <button onClick={() => notify(`Volume ${vol.name} ready to attach`)}
                  style={{ width: "100%", padding: "7px 0", background: "rgba(255,217,61,0.08)",
                    border: "1px solid rgba(255,217,61,0.25)", borderRadius: 8,
                    color: "#ffd93d", fontSize: 11, cursor: "pointer" }}>
                  + Attach to Instance
                </button>
              )}
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}

// ─── ANALYTICS TAB ───────────────────────────────────────────────────────────
function AnalyticsTab({ quotas, hypervisors, instances, cpuHistory, ramHistory, netHistory, tick }) {
  const statuses = useMemo(() => {
    const c = {};
    instances.forEach(v => { c[v.status] = (c[v.status] || 0) + 1; });
    return c;
  }, [instances]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* QUOTA RINGS */}
      <GlassCard glow>
        <div style={{ fontSize: 12, fontWeight: 600, color: "#90a4ae", marginBottom: 20 }}>Resource Quota Overview</div>
        <div style={{ display: "flex", justifyContent: "space-around", flexWrap: "wrap", gap: 24 }}>
          <RingChart value={quotas.vcpus.used} max={quotas.vcpus.total} color="#4fc3f7" label="vCPUs" sublabel={`${quotas.vcpus.used}/${quotas.vcpus.total}`} size={90} />
          <RingChart value={quotas.ram.used} max={quotas.ram.total} color="#ce93d8" label="RAM" sublabel={`${fmtRAM(quotas.ram.used)}/${fmtRAM(quotas.ram.total)}`} size={90} />
          <RingChart value={quotas.instances.used} max={quotas.instances.total} color="#00ff88" label="Instances" sublabel={`${quotas.instances.used}/${quotas.instances.total}`} size={90} />
          <RingChart value={quotas.volumes.used} max={quotas.volumes.total} color="#ffd93d" label="Volumes" sublabel={`${quotas.volumes.used}/${quotas.volumes.total}`} size={90} />
          <RingChart value={quotas.storage.used} max={quotas.storage.total} color="#ff9800" label="Storage" sublabel={`${quotas.storage.used}/${quotas.storage.total}GB`} size={90} />
        </div>
      </GlassCard>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {/* HYPERVISOR BARS */}
        <GlassCard>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#90a4ae", marginBottom: 16 }}>Hypervisor Utilization</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {hypervisors.map(h => (
              <div key={h.id}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 6 }}>
                  <span style={{ color: "#b0bec5", fontFamily: "monospace" }}>{h.name}</span>
                  <span style={{ color: "#546e7a" }}>{h.vms} VMs</span>
                </div>
                {[
                  { k: "CPU", used: h.vcpus_used, total: h.vcpus_total, color: "#4fc3f7" },
                  { k: "RAM", used: h.ram_used, total: h.ram_total, color: "#ce93d8" },
                  { k: "Disk", used: h.disk_used, total: h.disk_total, color: "#ffd93d" },
                ].map(m => (
                  <div key={m.k} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ width: "100%", fontSize: 9, color: "#546e7a" }}>{m.k}</span>
                    <MiniBar value={m.used} max={m.total} color={m.color} />
                    <span style={{ width: "100%", fontSize: 9, color: m.color, fontFamily: "monospace" }}>{pct(m.used, m.total)}%</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </GlassCard>

        {/* INSTANCE STATUS PIE */}
        <GlassCard>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#90a4ae", marginBottom: 16 }}>Instance Status Distribution</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
            {Object.entries(statuses).map(([status, count]) => (
              <div key={status} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: statusColor(status), boxShadow: `0 0 6px ${statusColor(status)}` }} />
                <div style={{ fontSize: 12, color: "#90a4ae", width: "100%", fontFamily: "monospace" }}>{status}</div>
                <div style={{ flex: 1, height: 6, background: "rgba(255,255,255,0.04)", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${(count/instances.length)*100}%`, background: statusColor(status),
                    borderRadius: 3, transition: "width 0.8s ease", boxShadow: `0 0 6px ${statusColor(status)}` }} />
                </div>
                <div style={{ width: "100%", fontSize: 13, fontWeight: 700, color: statusColor(status), textAlign: "right", fontFamily: "monospace" }}>{count}</div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 24 }}>
            <div style={{ fontSize: 11, color: "#546e7a", marginBottom: 12 }}>Live Metrics Trend</div>
            <div style={{ display: "flex", justifyContent: "space-around" }}>
              <div style={{ textAlign: "center" }}>
                <Sparkline data={cpuHistory} color="#4fc3f7" width={70} height={30} />
                <div style={{ fontSize: 9, color: "#546e7a", marginTop: 3 }}>CPU</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <Sparkline data={ramHistory} color="#ce93d8" width={70} height={30} />
                <div style={{ fontSize: 9, color: "#546e7a", marginTop: 3 }}>RAM</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <Sparkline data={netHistory} color="#00ff88" width={70} height={30} />
                <div style={{ fontSize: 9, color: "#546e7a", marginTop: 3 }}>NET</div>
              </div>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* TENANT METRICS TABLE */}
      <GlassCard>
        <div style={{ fontSize: 12, fontWeight: 600, color: "#90a4ae", marginBottom: 14 }}>Tenant Resource Summary</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 0 }}>
          {[
            { label: "Total vCPUs Allocated", value: `${quotas.vcpus.used} / ${quotas.vcpus.total}`, color: "#4fc3f7" },
            { label: "Total RAM Allocated", value: `${fmtRAM(quotas.ram.used)} / ${fmtRAM(quotas.ram.total)}`, color: "#ce93d8" },
            { label: "Running Instances", value: `${instances.filter(v=>v.status==="ACTIVE").length} active`, color: "#00ff88" },
            { label: "Compute Hosts", value: `3 hypervisors`, color: "#ffd93d" },
          ].map((m, i) => (
            <div key={m.label} style={{ padding: "16px 20px", borderRight: i < 3 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
              <div style={{ fontSize: 10, color: "#546e7a", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 6 }}>{m.label}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: m.color, fontFamily: "monospace" }}>{m.value}</div>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
export default App;
