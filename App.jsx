import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Ticket, MapPin, Camera, Clock, AlertTriangle, CheckCircle2,
  ThumbsUp, Building2, ChevronRight, X, RefreshCw, ShieldCheck, Loader2
} from "lucide-react";

/* ---------------------------------------------------------------
   NagrikSetu — Citizen Reporting & Tracking of Civic Issues
   OMNIKON National Hackathon 2026 · Smart Cities & Governance
   Implements the Phase-1 workflow:
   Report -> Route -> SLA -> Escalate -> Resolve -> Show outcome
----------------------------------------------------------------*/

const CATEGORIES = {
  roads: { label: "Roads & Potholes", dept: "Public Works Dept.", slaHours: 168 },
  garbage: { label: "Garbage & Sanitation", dept: "Sanitation Dept.", slaHours: 48 },
  streetlights: { label: "Streetlights", dept: "Electrical Dept.", slaHours: 120 },
};

const WARDS = ["Ward 1", "Ward 2", "Ward 3", "Ward 4", "Ward 5", "Ward 6"];

const STORAGE_KEY = "nagriksetu-issues-v1";

function makeTrackingId() {
  const t = Date.now().toString(36).toUpperCase().slice(-5);
  const r = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `NGS-${t}${r}`;
}

function hoursFromNow(h) {
  return new Date(Date.now() + h * 3600 * 1000).toISOString();
}

function fmtRemaining(deadlineIso, status) {
  if (status === "resolved") return "Closed";
  const diff = new Date(deadlineIso).getTime() - Date.now();
  const overdue = diff < 0;
  const abs = Math.abs(diff);
  const hrs = Math.floor(abs / 3600000);
  const mins = Math.floor((abs % 3600000) / 60000);
  const label = hrs >= 24 ? `${Math.floor(hrs / 24)}d ${hrs % 24}h` : `${hrs}h ${mins}m`;
  return overdue ? `Overdue by ${label}` : `${label} left`;
}

function isOverdue(deadlineIso, status) {
  return status !== "resolved" && Date.now() > new Date(deadlineIso).getTime();
}

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 480;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.6));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const STATUS_META = {
  open: { label: "Open", color: "var(--ink)", bg: "#EEF0F6" },
  acknowledged: { label: "Acknowledged", color: "var(--marigold-deep)", bg: "var(--amber-bg)" },
  resolved: { label: "Resolved", color: "var(--green)", bg: "var(--green-bg)" },
};

export default function App() {
  const [issues, setIssues] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("report");
  const [, forceTick] = useState(0);

  // Periodic re-render so SLA countdowns / escalation badges stay live.
  useEffect(() => {
    const id = setInterval(() => forceTick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);

  // Load from localStorage on mount.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      setIssues(raw ? JSON.parse(raw) : []);
    } catch {
      setIssues([]);
    }
    setLoaded(true);
  }, []);

  const saveIssues = useCallback((next) => {
    setIssues(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error("Could not persist to localStorage", e);
    }
  }, []);

  const addIssue = useCallback((issue) => {
    saveIssues([issue, ...issues]);
  }, [issues, saveIssues]);

  const updateIssue = useCallback((id, patch) => {
    saveIssues(issues.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }, [issues, saveIssues]);

  return (
    <div style={{ fontFamily: "var(--font-body)", background: "var(--paper)", minHeight: "100vh" }}>
      <style>{`
        :root{
          --ink:#1B2A4A; --ink-soft:#57628A; --paper:#F7F7F3; --card:#FFFFFF;
          --line:#DEDDD1; --marigold:#E8A33D; --marigold-deep:#B9791E;
          --green:#2F7A52; --green-bg:#E7F3EC; --red:#B23A34; --red-bg:#FBEAE8;
          --amber-bg:#FBF1DE;
          --font-display:'Space Grotesk',sans-serif; --font-body:'Inter',sans-serif; --font-mono:'IBM Plex Mono',monospace;
        }
        .ns-btn{font-family:var(--font-body);font-weight:600;font-size:13px;border-radius:8px;padding:9px 16px;cursor:pointer;border:1px solid transparent;transition:transform .12s ease, opacity .12s ease;}
        .ns-btn:active{transform:scale(0.97);}
        .ns-btn-primary{background:var(--ink);color:#fff;}
        .ns-btn-primary:hover{opacity:.9;}
        .ns-btn-ghost{background:transparent;color:var(--ink);border-color:var(--line);}
        .ns-btn-ghost:hover{background:#EFEEE6;}
        .ns-btn-marigold{background:var(--marigold);color:#2A1B04;}
        .ns-btn-marigold:hover{opacity:.9;}
        .ns-input, .ns-select, .ns-textarea{
          width:100%;font-family:var(--font-body);font-size:14px;padding:10px 12px;
          border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);outline:none;
        }
        .ns-input:focus, .ns-select:focus, .ns-textarea:focus{border-color:var(--ink);}
        .ns-label{font-size:12px;font-weight:600;color:var(--ink-soft);text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px;display:block;}
        .perforation{border-bottom:2px dashed var(--line);position:relative;}
        .ns-tab{font-family:var(--font-display);font-weight:600;font-size:13px;padding:9px 14px;border-radius:999px;cursor:pointer;letter-spacing:.02em;}
        .ns-card{background:var(--card);border:1px solid var(--line);border-radius:14px;}
        .spin{animation:spin 1s linear infinite}
        @keyframes spin{to{transform:rotate(360deg)}}
        @media (max-width: 760px){
          .ns-report-grid{grid-template-columns:1fr !important;}
          .ns-ward-grid{grid-template-columns:repeat(2,1fr) !important;}
        }
        @media (max-width: 480px){
          .ns-ward-grid{grid-template-columns:1fr !important;}
        }
      `}</style>

      {/* Header */}
      <div style={{ background: "var(--ink)", color: "#fff", padding: "22px 24px" }}>
        <div style={{ maxWidth: 980, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: "var(--marigold)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Ticket size={20} color="#2A1B04" />
            </div>
            <div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 700, lineHeight: 1 }}>NagrikSetu</div>
              <div style={{ fontSize: 12, color: "#B9C2DA", marginTop: 3 }}>A civic complaint, treated like a ticket — not a suggestion box.</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, background: "rgba(255,255,255,0.08)", padding: 5, borderRadius: 999 }}>
            {[
              { id: "report", label: "Report Issue" },
              { id: "map", label: "Ward Map" },
              { id: "dashboard", label: "Authority Desk" },
            ].map((t) => (
              <div
                key={t.id}
                className="ns-tab"
                onClick={() => setTab(t.id)}
                style={{ background: tab === t.id ? "var(--marigold)" : "transparent", color: tab === t.id ? "#2A1B04" : "#fff" }}
              >
                {t.label}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 980, margin: "0 auto", padding: "28px 24px 60px" }}>
        {!loaded ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--ink-soft)", padding: 40, justifyContent: "center" }}>
            <Loader2 className="spin" size={18} />
            <span>Loading civic ticket queue…</span>
          </div>
        ) : tab === "report" ? (
          <ReportTab issues={issues} onAdd={addIssue} onUpvote={(id) => updateIssue(id, { upvotes: (issues.find((i) => i.id === id)?.upvotes || 0) + 1 })} />
        ) : tab === "map" ? (
          <MapTab issues={issues} />
        ) : (
          <DashboardTab issues={issues} onUpdate={updateIssue} />
        )}
      </div>

      <div style={{ textAlign: "center", fontSize: 11, color: "var(--ink-soft)", padding: "0 24px 28px" }}>
        Demo data is stored locally in your browser. Reporter phone numbers are never collected.
      </div>
    </div>
  );
}

/* ------------------------------- Report Tab ------------------------------- */

function ReportTab({ issues, onAdd, onUpvote }) {
  const [category, setCategory] = useState("roads");
  const [ward, setWard] = useState(WARDS[0]);
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationCaptured, setLocationCaptured] = useState(false);
  const [dupCandidates, setDupCandidates] = useState([]);
  const [confirmed, setConfirmed] = useState(null);
  const fileRef = useRef(null);

  const openInSameSpot = useMemo(
    () => issues.filter((i) => i.category === category && i.ward === ward && i.status !== "resolved"),
    [issues, category, ward]
  );

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImage(file);
    setPhoto(dataUrl);
  };

  const captureLocation = () => {
    setLocating(true);
    // Attempts real geolocation where available, falls back to a simulated capture.
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        () => { setLocating(false); setLocationCaptured(true); },
        () => { setLocating(false); setLocationCaptured(true); },
        { timeout: 3000 }
      );
    } else {
      setTimeout(() => { setLocating(false); setLocationCaptured(true); }, 900);
    }
  };

  const trySubmit = (e) => {
    e.preventDefault();
    if (!photo || !locationCaptured || !description.trim()) return;
    if (openInSameSpot.length > 0) {
      setDupCandidates(openInSameSpot);
      return;
    }
    finalizeSubmit();
  };

  const finalizeSubmit = () => {
    const meta = CATEGORIES[category];
    const issue = {
      id: makeTrackingId(),
      category,
      ward,
      description: description.trim(),
      photo,
      status: "open",
      department: meta.dept,
      createdAt: new Date().toISOString(),
      slaDeadline: hoursFromNow(meta.slaHours),
      ackAt: null,
      resolvedAt: null,
      upvotes: 0,
    };
    onAdd(issue);
    setConfirmed(issue);
    setDupCandidates([]);
    setDescription("");
    setPhoto(null);
    setLocationCaptured(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const confirmExisting = (id) => {
    onUpvote(id);
    setConfirmed(issues.find((i) => i.id === id) || null);
    setDupCandidates([]);
  };

  if (confirmed) {
    return <TicketStub issue={confirmed} onNew={() => setConfirmed(null)} />;
  }

  return (
    <div className="ns-report-grid" style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 24, alignItems: "start" }}>
      <div className="ns-card" style={{ padding: 24 }}>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 700, color: "var(--ink)", marginBottom: 4 }}>
          File a civic report
        </div>
        <div style={{ fontSize: 13, color: "var(--ink-soft)", marginBottom: 20 }}>
          Every report becomes a tracked ticket with an owner, a deadline, and a public status.
        </div>

        {dupCandidates.length > 0 ? (
          <div>
            <div style={{ display: "flex", gap: 8, alignItems: "flex-start", background: "var(--amber-bg)", border: "1px solid var(--marigold)", borderRadius: 10, padding: 14, marginBottom: 16 }}>
              <AlertTriangle size={18} color="var(--marigold-deep)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, color: "#5A3F0F" }}>
                {dupCandidates.length} open {CATEGORIES[category].label.toLowerCase()} report{dupCandidates.length > 1 ? "s" : ""} already exist{dupCandidates.length > 1 ? "" : "s"} in {ward}. Is this the same issue?
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
              {dupCandidates.map((c) => (
                <div key={c.id} className="ns-card" style={{ padding: 12, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--ink-soft)" }}>{c.id}</div>
                    <div style={{ fontSize: 13, color: "var(--ink)" }}>{c.description.slice(0, 70)}{c.description.length > 70 ? "…" : ""}</div>
                  </div>
                  <button type="button" className="ns-btn ns-btn-marigold" style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }} onClick={() => confirmExisting(c.id)}>
                    <ThumbsUp size={14} /> Yes, confirm this one
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="ns-btn ns-btn-ghost" onClick={() => setDupCandidates([])}>Go back</button>
              <button className="ns-btn ns-btn-primary" onClick={finalizeSubmit}>No — this is a different issue</button>
            </div>
          </div>
        ) : (
          <form onSubmit={trySubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <label className="ns-label">Category</label>
              <select className="ns-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {Object.entries(CATEGORIES).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="ns-label">Ward</label>
              <select className="ns-select" value={ward} onChange={(e) => setWard(e.target.value)}>
                {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
              </select>
            </div>
            <div>
              <label className="ns-label">What's the issue?</label>
              <textarea className="ns-textarea" rows={3} placeholder="e.g. Deep pothole near the bus stop, causing traffic to swerve." value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div>
              <label className="ns-label">Photo evidence</label>
              <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} style={{ display: "none" }} id="photo-input" />
              <label htmlFor="photo-input" className="ns-btn ns-btn-ghost" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Camera size={15} /> {photo ? "Photo attached — change" : "Attach a photo"}
              </label>
              {photo && <img src={photo} alt="evidence" style={{ marginTop: 10, width: "100%", maxHeight: 160, objectFit: "cover", borderRadius: 8, border: "1px solid var(--line)" }} />}
            </div>
            <div>
              <label className="ns-label">Location</label>
              <button type="button" className="ns-btn ns-btn-ghost" onClick={captureLocation} disabled={locating} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                {locating ? <RefreshCw size={15} className="spin" /> : <MapPin size={15} />}
                {locationCaptured ? "Location captured ✓" : locating ? "Capturing…" : "Capture current location"}
              </button>
            </div>
            <button type="submit" className="ns-btn ns-btn-primary" disabled={!photo || !locationCaptured || !description.trim()} style={{ opacity: (!photo || !locationCaptured || !description.trim()) ? 0.5 : 1 }}>
              Submit report &amp; get tracking ID
            </button>
          </form>
        )}
      </div>

      <TicketPreview category={category} ward={ward} description={description} photo={photo} />
    </div>
  );
}

function ticketBarcode(id) {
  let seed = 0;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  const bars = [];
  for (let i = 0; i < 26; i++) {
    seed = (seed * 1103515245 + 12345) % 233280;
    bars.push(2 + (seed % 5));
  }
  return bars;
}

function TicketPreview({ category, ward, description, photo }) {
  const meta = CATEGORIES[category];
  const bars = ticketBarcode(category + ward + description.length);
  return (
    <div className="ns-card" style={{ padding: 0, overflow: "hidden", position: "sticky", top: 20 }}>
      <div style={{ background: "var(--ink)", color: "#fff", padding: "16px 20px" }}>
        <div style={{ fontSize: 11, letterSpacing: ".08em", color: "#B9C2DA", textTransform: "uppercase" }}>Ticket preview</div>
        <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 16, marginTop: 2 }}>{meta.label}</div>
      </div>
      <div style={{ padding: 20 }} className="perforation">
        <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>Routed to</div>
        <div style={{ fontFamily: "var(--font-display)", fontWeight: 600, color: "var(--ink)", display: "flex", alignItems: "center", gap: 6, marginTop: 2, marginBottom: 12 }}>
          <Building2 size={15} /> {meta.dept} · {ward}
        </div>
        <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>SLA window</div>
        <div style={{ fontWeight: 600, color: "var(--ink)", marginTop: 2, marginBottom: 12 }}>
          {meta.slaHours >= 24 ? `${meta.slaHours / 24} days` : `${meta.slaHours} hours`} to acknowledge & resolve
        </div>
        {photo && <img src={photo} alt="preview" style={{ width: "100%", height: 120, objectFit: "cover", borderRadius: 8, marginBottom: 12 }} />}
        <div style={{ fontSize: 13, color: "var(--ink)", fontStyle: description ? "normal" : "italic", opacity: description ? 1 : 0.5 }}>
          {description || "Description will appear here…"}
        </div>
      </div>
      <div style={{ padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--ink-soft)" }}>TRACKING ID<br /><span style={{ fontSize: 13, color: "var(--ink)" }}>Assigned on submit</span></div>
        <div style={{ display: "flex", gap: 2, alignItems: "flex-end", height: 28 }}>
          {bars.map((h, i) => <div key={i} style={{ width: 2, height: h * 4, background: "var(--ink)", opacity: 0.7 }} />)}
        </div>
      </div>
    </div>
  );
}

function TicketStub({ issue, onNew }) {
  const meta = CATEGORIES[issue.category];
  const bars = ticketBarcode(issue.id);
  return (
    <div style={{ maxWidth: 480, margin: "0 auto" }}>
      <div className="ns-card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ background: "var(--green)", color: "#fff", padding: "18px 22px", display: "flex", alignItems: "center", gap: 10 }}>
          <CheckCircle2 size={22} />
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 16 }}>Ticket created</div>
            <div style={{ fontSize: 12, opacity: 0.9 }}>Your report is now being tracked.</div>
          </div>
        </div>
        <div className="perforation" style={{ padding: 22 }}>
          <div style={{ fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 600, color: "var(--ink)", letterSpacing: ".03em" }}>{issue.id}</div>
          <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 4 }}>{meta.label} · {issue.ward}</div>
          {issue.photo && <img src={issue.photo} alt="submitted" style={{ width: "100%", height: 160, objectFit: "cover", borderRadius: 8, margin: "14px 0" }} />}
          <div style={{ fontSize: 13, color: "var(--ink)", marginBottom: 12 }}>{issue.description}</div>
          <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: "var(--ink-soft)" }}>
            <Building2 size={13} /> Routed to {issue.department}
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: "var(--ink-soft)", marginTop: 4 }}>
            <Clock size={13} /> SLA deadline: {new Date(issue.slaDeadline).toLocaleString()}
          </div>
        </div>
        <div style={{ padding: "16px 22px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>Keep this ID to track status on the Ward Map.</div>
          <div style={{ display: "flex", gap: 2, alignItems: "flex-end", height: 24 }}>
            {bars.map((h, i) => <div key={i} style={{ width: 2, height: h * 3.5, background: "var(--ink)", opacity: 0.6 }} />)}
          </div>
        </div>
      </div>
      <button className="ns-btn ns-btn-ghost" style={{ marginTop: 16, width: "100%" }} onClick={onNew}>File another report</button>
    </div>
  );
}

/* ------------------------------- Map Tab ------------------------------- */

function MapTab({ issues }) {
  const [openWard, setOpenWard] = useState(null);

  const stats = useMemo(() => {
    const total = issues.length;
    const resolved = issues.filter((i) => i.status === "resolved").length;
    const escalated = issues.filter((i) => isOverdue(i.slaDeadline, i.status)).length;
    const withinSla = issues.filter((i) => i.status === "resolved" && new Date(i.resolvedAt) <= new Date(i.slaDeadline)).length;
    const pct = resolved ? Math.round((withinSla / resolved) * 100) : null;
    return { total, resolved, escalated, pct };
  }, [issues]);

  const byWard = useMemo(() => {
    const m = {};
    WARDS.forEach((w) => { m[w] = issues.filter((i) => i.ward === w); });
    return m;
  }, [issues]);

  return (
    <div>
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <StatCard label="Total tickets" value={stats.total} />
        <StatCard label="Resolved" value={stats.resolved} accent="var(--green)" />
        <StatCard label="Escalated" value={stats.escalated} accent="var(--red)" />
        <StatCard label="Resolved within SLA" value={stats.pct === null ? "—" : `${stats.pct}%`} accent="var(--marigold-deep)" />
      </div>

      <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 16, color: "var(--ink)", marginBottom: 12 }}>Public ward map</div>
      <div className="ns-ward-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
        {WARDS.map((w) => {
          const wIssues = byWard[w];
          const open = wIssues.filter((i) => i.status === "open").length;
          const ack = wIssues.filter((i) => i.status === "acknowledged").length;
          const resolved = wIssues.filter((i) => i.status === "resolved").length;
          const escalated = wIssues.filter((i) => isOverdue(i.slaDeadline, i.status)).length;
          return (
            <div key={w} className="ns-card" style={{ padding: 16, cursor: "pointer" }} onClick={() => setOpenWard(w)}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 600, color: "var(--ink)" }}>{w}</div>
                {escalated > 0 && <span style={{ background: "var(--red-bg)", color: "var(--red)", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999 }}>{escalated} escalated</span>}
              </div>
              <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 8 }}>
                {wIssues.length === 0 ? "No reports yet" : `${open} open · ${ack} acknowledged · ${resolved} resolved`}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 10, fontSize: 12, color: "var(--ink)", fontWeight: 600 }}>
                View tickets <ChevronRight size={14} />
              </div>
            </div>
          );
        })}
      </div>

      {openWard && (
        <WardDrawer ward={openWard} issues={byWard[openWard]} onClose={() => setOpenWard(null)} />
      )}
    </div>
  );
}

function StatCard({ label, value, accent }) {
  return (
    <div className="ns-card" style={{ padding: "14px 18px", flex: "1 1 140px" }}>
      <div style={{ fontSize: 11, color: "var(--ink-soft)", textTransform: "uppercase", letterSpacing: ".04em" }}>{label}</div>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 700, color: accent || "var(--ink)", marginTop: 4 }}>{value}</div>
    </div>
  );
}

function WardDrawer({ ward, issues, onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(27,42,74,0.4)", display: "flex", justifyContent: "flex-end", zIndex: 50 }} onClick={onClose}>
      <div className="ns-card" style={{ width: 380, maxWidth: "90vw", height: "100%", borderRadius: 0, overflowY: "auto", padding: 20 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 17, color: "var(--ink)" }}>{ward}</div>
          <X size={18} style={{ cursor: "pointer" }} onClick={onClose} />
        </div>
        {issues.length === 0 && <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>No reports for this ward yet.</div>}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {issues.map((i) => <IssueRow key={i.id} issue={i} />)}
        </div>
      </div>
    </div>
  );
}

function IssueRow({ issue }) {
  const meta = CATEGORIES[issue.category];
  const overdue = isOverdue(issue.slaDeadline, issue.status);
  const sm = STATUS_META[overdue ? "open" : issue.status];
  return (
    <div className="ns-card" style={{ padding: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div>
          <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--ink-soft)" }}>{issue.id}</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>{meta.label}</div>
        </div>
        <span style={{ background: overdue ? "var(--red-bg)" : sm.bg, color: overdue ? "var(--red)" : sm.color, fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 999, whiteSpace: "nowrap" }}>
          {overdue ? "ESCALATED" : sm.label.toUpperCase()}
        </span>
      </div>
      <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 6 }}>{issue.description.slice(0, 90)}{issue.description.length > 90 ? "…" : ""}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8, fontSize: 11, color: "var(--ink-soft)" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 4 }}><Clock size={12} /> {fmtRemaining(issue.slaDeadline, issue.status)}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 4 }}><ThumbsUp size={12} /> {issue.upvotes}</span>
      </div>
    </div>
  );
}

/* ---------------------------- Dashboard Tab ---------------------------- */

function DashboardTab({ issues, onUpdate }) {
  const [dept, setDept] = useState("all");

  const filtered = useMemo(() => {
    const list = dept === "all" ? issues : issues.filter((i) => i.department === dept);
    return [...list].sort((a, b) => {
      if (a.status === "resolved" && b.status !== "resolved") return 1;
      if (b.status === "resolved" && a.status !== "resolved") return -1;
      return new Date(a.slaDeadline) - new Date(b.slaDeadline);
    });
  }, [issues, dept]);

  const depts = ["all", ...new Set(Object.values(CATEGORIES).map((c) => c.dept))];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
        <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 16, color: "var(--ink)" }}>Authority queue</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {depts.map((d) => (
            <div key={d} className="ns-tab" onClick={() => setDept(d)} style={{ background: dept === d ? "var(--ink)" : "#EFEEE6", color: dept === d ? "#fff" : "var(--ink)" }}>
              {d === "all" ? "All departments" : d}
            </div>
          ))}
        </div>
      </div>

      {filtered.length === 0 && (
        <div className="ns-card" style={{ padding: 30, textAlign: "center", color: "var(--ink-soft)", fontSize: 13 }}>
          No tickets yet. Submitted reports will queue up here for action.
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {filtered.map((issue) => (
          <DashboardRow key={issue.id} issue={issue} onUpdate={onUpdate} />
        ))}
      </div>
    </div>
  );
}

function DashboardRow({ issue, onUpdate }) {
  const meta = CATEGORIES[issue.category];
  const overdue = isOverdue(issue.slaDeadline, issue.status);
  const sm = STATUS_META[issue.status];

  const acknowledge = () => onUpdate(issue.id, { status: "acknowledged", ackAt: new Date().toISOString() });
  const resolve = () => onUpdate(issue.id, { status: "resolved", resolvedAt: new Date().toISOString() });

  return (
    <div className="ns-card" style={{ padding: 16, display: "grid", gridTemplateColumns: "70px 1fr auto", gap: 14, alignItems: "center" }}>
      {issue.photo
        ? <img src={issue.photo} alt="" style={{ width: 70, height: 70, borderRadius: 8, objectFit: "cover" }} />
        : <div style={{ width: 70, height: 70, borderRadius: 8, background: "#EFEEE6", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink-soft)", fontSize: 11 }}>No photo</div>}

      <div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--ink-soft)" }}>{issue.id}</span>
          <span style={{ background: overdue ? "var(--red-bg)" : sm.bg, color: overdue ? "var(--red)" : sm.color, fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 999 }}>
            {overdue ? "ESCALATED" : sm.label.toUpperCase()}
          </span>
          <span style={{ fontSize: 11, color: "var(--ink-soft)" }}>{meta.label} · {issue.ward}</span>
          {issue.upvotes > 0 && <span style={{ fontSize: 11, color: "var(--ink-soft)", display: "flex", alignItems: "center", gap: 3 }}><ThumbsUp size={11} /> {issue.upvotes}</span>}
        </div>
        <div style={{ fontSize: 13, color: "var(--ink)", marginTop: 4 }}>{issue.description}</div>
        <div style={{ fontSize: 11, color: overdue ? "var(--red)" : "var(--ink-soft)", marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
          <Clock size={12} /> {fmtRemaining(issue.slaDeadline, issue.status)}
        </div>
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        {issue.status === "open" && <button className="ns-btn ns-btn-marigold" onClick={acknowledge}>Acknowledge</button>}
        {issue.status !== "resolved" && <button className="ns-btn ns-btn-primary" style={{ display: "flex", alignItems: "center", gap: 6 }} onClick={resolve}><ShieldCheck size={14} /> Resolve</button>}
        {issue.status === "resolved" && <span style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--green)", fontSize: 12, fontWeight: 600 }}><CheckCircle2 size={15} /> Closed</span>}
      </div>
    </div>
  );
}
