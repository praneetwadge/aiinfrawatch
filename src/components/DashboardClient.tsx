"use client";

import React, { useState, useMemo } from "react";
import { GpuListing, getMeta, fmtP, minsAgo } from "@/lib/market-helpers";

// ── Design tokens ─────────────────────────────────────────────────────────────

const MONO:  React.CSSProperties = { fontFamily: "var(--font-mono)" };
const SANS:  React.CSSProperties = { fontFamily: "var(--font-sans)" };

// ── Constants ─────────────────────────────────────────────────────────────────

const GPU_FAMILIES  = ["All", "H100", "A100", "L40S", "A10G", "B200"];

const availColor = (a: string) =>
  a === "high" ? "var(--green)" : a === "medium" ? "var(--amber)" : a === "low" ? "var(--red)" : "var(--text-muted)";

const Rule = ({ my = 0 }: { my?: number }) => (
  <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: `${my}px 0` }} />
);




// ── H100 Spread Chart ─────────────────────────────────────────────────────────

export function H100SpreadChart({ listings }: { listings: GpuListing[] }) {
  const data = useMemo(() => {
    const h100 = listings.filter(l => l.gpu_model.includes("H100"));
    const byProvider: Record<string, { prices: number[]; cat: string }> = {};
    h100.forEach(l => {
      const meta = getMeta(l.provider);
      const key = meta.short;
      if (!byProvider[key]) byProvider[key] = { prices: [], cat: meta.cat };
      byProvider[key].prices.push(l.price_per_hour);
    });
    return Object.entries(byProvider)
      .map(([name, { prices, cat }]) => ({ name, cat, min: Math.min(...prices), max: Math.max(...prices), avg: prices.reduce((s, p) => s + p, 0) / prices.length }))
      .sort((a, b) => a.min - b.min)
      .slice(0, 12);
  }, [listings]);

  if (!data.length) return (
    <div style={{ background: "var(--panel)", border: "1px solid var(--border)", boxShadow: "var(--shadow-sm)", padding: "24px 28px" }}>
      <div style={{ ...SANS, fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)", marginBottom: 6 }}>H100 Pricing by Provider</div>
      <div style={{ ...SANS, fontSize: 12.5, color: "var(--text-muted)", padding: "20px 0" }}>No H100 listings in the current window. Coverage is expanding.</div>
    </div>
  );

  const hyperRows = data.filter(d => d.cat === "Hyperscaler");
  const specRows  = data.filter(d => d.cat !== "Hyperscaler");
  const hyperAvg  = hyperRows.length ? hyperRows.reduce((s, d) => s + d.avg, 0) / hyperRows.length : 0;
  const specAvg   = specRows.length  ? specRows.reduce((s, d)  => s + d.avg, 0) / specRows.length  : 0;
  const premiumX  = specAvg > 0 && hyperAvg > 0 ? (hyperAvg / specAvg).toFixed(1) : null;
  const absMax    = Math.max(...data.map(d => d.max));
  const catColor  = (cat: string) => cat === "Hyperscaler" ? "var(--amber)" : cat === "Neocloud" ? "var(--blue)" : "var(--violet)";

  return (
    <div style={{ background: "var(--panel)", border: "1px solid var(--border)", boxShadow: "var(--shadow-sm)", padding: "24px 28px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
        <div>
          <h3 style={{ ...SANS, fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>H100 Pricing by Provider</h3>
          <p style={{ ...SANS, fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>What the headline price hides — spreads and premiums</p>
        </div>
        {premiumX && (
          <div style={{ textAlign: "right" as const, background: "var(--amber-dim)", border: "1px solid rgba(183,121,31,0.25)", padding: "6px 12px" }}>
            <div style={{ ...MONO, fontSize: 18, fontWeight: 500, color: "var(--amber)" }}>{premiumX}×</div>
            <div style={{ ...SANS, fontSize: 9.5, color: "var(--text-muted)" }}>hyperscaler multiple</div>
          </div>
        )}
      </div>
      <Rule my={14} />
      <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 88px", gap: 12, marginBottom: 6 }}>
        <div /><div style={{ display: "flex", justifyContent: "space-between" }}>
          {[0, absMax / 2, absMax].map(v => <span key={v} style={{ ...MONO, fontSize: 9, color: "var(--text-muted)" }}>{fmtP(v)}</span>)}
        </div><div />
      </div>
      <div style={{ display: "flex", flexDirection: "column" as const, gap: 7 }}>
        {data.map(d => {
          const barLeft  = (d.min / absMax) * 100;
          const barWidth = Math.max(((d.max - d.min) / absMax) * 100, 0.8);
          const avgPct   = (d.avg / absMax) * 100;
          const cc = catColor(d.cat);
          const isFirst = d === data[0];
          return (
            <div key={d.name} style={{ display: "grid", gridTemplateColumns: "100px 1fr 88px", gap: 12, alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ width: 2, height: 12, background: cc, flexShrink: 0 }} />
                <span style={{ ...SANS, fontSize: 12, color: isFirst ? "var(--text-primary)" : "var(--text-secondary)", fontWeight: isFirst ? 600 : 400, whiteSpace: "nowrap" as const, overflow: "hidden", textOverflow: "ellipsis" }}>{d.name}</span>
              </div>
              <div style={{ position: "relative" as const, height: 6, background: "var(--elevated)", borderRadius: 1 }}>
                <div style={{ position: "absolute" as const, left: `${barLeft}%`, width: `${barWidth}%`, height: "100%", background: cc, opacity: 0.85, borderRadius: 1 }} />
                <div style={{ position: "absolute" as const, left: `${avgPct}%`, width: 1.5, height: "140%", top: "-20%", background: "rgba(20,20,20,0.3)", transform: "translateX(-0.75px)" }} />
              </div>
              <div style={{ textAlign: "right" as const }}>
                <span style={{ ...MONO, fontSize: 12, fontWeight: isFirst ? 600 : 400, color: isFirst ? "var(--green)" : "var(--text-secondary)" }}>
                  {fmtP(d.min)}{d.max > d.min * 1.1 ? <span style={{ fontSize: 10, color: "var(--text-muted)" }}>–{fmtP(d.max)}</span> : null}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <Rule my={14} />
      <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 14, alignItems: "center" }}>
        {[["Hyperscaler","var(--amber)"],["Neocloud","var(--blue)"],["Marketplace","var(--violet)"]].map(([l,c]) => (
          <div key={l} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <div style={{ width: 8, height: 8, background: c, borderRadius: 1 }} />
            <span style={{ ...SANS, fontSize: 11, color: "var(--text-muted)" }}>{l}</span>
          </div>
        ))}
        {premiumX && <span style={{ ...SANS, fontSize: 11, color: "var(--text-muted)", flex: 1, textAlign: "right" as const }}>Hyperscalers {premiumX}× more than specialists on avg.</span>}
      </div>
    </div>
  );
}

// ── GPU Small Multiples ───────────────────────────────────────────────────────

export function GpuSmallMultiples({ listings }: { listings: GpuListing[] }) {
  const cards = ["H100", "A100", "L40S", "A10G"].map(family => {
    const ls = listings.filter(l => l.gpu_model.includes(family));
    if (!ls.length) return null;
    const prices   = ls.map(l => l.price_per_hour).sort((a, b) => a - b);
    const highLs   = ls.filter(l => l.availability === "high" && l.pricing_type !== "spot");
    const minReliable = highLs.length ? Math.min(...highLs.map(l => l.price_per_hour)) : null;
    const maxReliable = highLs.length ? Math.max(...highLs.map(l => l.price_per_hour)) : null;
    const reliableProviders = new Set(highLs.map(l => l.provider)).size;
    const totalProviders    = new Set(ls.map(l => l.provider)).size;
    const gapPct   = minReliable && prices[0] > 0
      ? Math.round(((minReliable - prices[0]) / prices[0]) * 100) : null;
    return { family, count: ls.length, min: prices[0], minReliable, maxReliable, reliableProviders, totalProviders, gapPct };
  }).filter(Boolean) as { family: string; count: number; min: number; minReliable: number | null; maxReliable: number | null; reliableProviders: number; totalProviders: number; gapPct: number | null }[];

  if (!cards.length) return <div style={{ ...SANS, fontSize: 12, color: "var(--text-muted)", padding: "20px 0" }}>No DC GPU data.</div>;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
      {cards.map(c => {
        const hasGap = c.gapPct !== null && c.gapPct > 0;
        return (
          <div key={c.family} style={{ background: "var(--panel)", border: "1px solid var(--border)", padding: "16px 18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
              <span style={{ ...MONO, fontSize: 12, fontWeight: 600, color: "var(--text-primary)" }}>{c.family}</span>
              <span style={{ ...SANS, fontSize: 10, color: "var(--text-muted)" }}>{c.count} listings</span>
            </div>

            {!c.minReliable ? (
              <div style={{ marginBottom: 12 }}>
                <div style={{ ...MONO, fontSize: 26, fontWeight: 600, color: "var(--amber)", letterSpacing: "-0.02em", lineHeight: 1 }}>No reliable supply</div>
                <div style={{ ...SANS, fontSize: 11.5, color: "var(--amber)", marginTop: 5 }}>Cheapest observed {fmtP(c.min)}/hr is not a production routing target.</div>
              </div>
            ) : hasGap ? (
              <div style={{ marginBottom: 12 }}>
                <div style={{ ...MONO, fontSize: 26, fontWeight: 600, color: "var(--amber)", letterSpacing: "-0.02em", lineHeight: 1 }}>+{c.gapPct}%</div>
                <div style={{ ...SANS, fontSize: 11.5, color: "var(--text-secondary)", marginTop: 5 }}>for confirmed availability — {fmtP(c.min)} observed vs {fmtP(c.minReliable)} reliable</div>
              </div>
            ) : (
              <div style={{ marginBottom: 12 }}>
                <div style={{ ...MONO, fontSize: 26, fontWeight: 600, color: "var(--green)", letterSpacing: "-0.02em", lineHeight: 1 }}>Floor is reliable</div>
                <div style={{ ...SANS, fontSize: 11.5, color: "var(--text-secondary)", marginTop: 5 }}>High-availability supply at {fmtP(c.min)}/hr — no markup needed for confirmed uptime.</div>
              </div>
            )}

            {c.minReliable && (
              <div style={{ display: "flex", gap: 16, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
                <div>
                  <div style={{ ...SANS, fontSize: 9.5, color: "var(--text-muted)", textTransform: "uppercase" as const, letterSpacing: "0.07em", marginBottom: 2 }}>Reliable Range</div>
                  <div style={{ ...MONO, fontSize: 13.5, fontWeight: 500, color: "var(--text-secondary)" }}>
                    {fmtP(c.minReliable)}{c.maxReliable && c.maxReliable > c.minReliable ? `–${fmtP(c.maxReliable)}` : ""}
                  </div>
                </div>
                <div>
                  <div style={{ ...SANS, fontSize: 9.5, color: "var(--text-muted)", textTransform: "uppercase" as const, letterSpacing: "0.07em", marginBottom: 2 }}>Reliable Providers</div>
                  <div style={{ ...MONO, fontSize: 13.5, fontWeight: 500, color: "var(--text-secondary)" }}>{c.reliableProviders} of {c.totalProviders}</div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Freshness Badge ───────────────────────────────────────────────────────────

export function FreshnessBadge({ iso }: { iso?: string }) {
  const mins = iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 60000) : 999;
  const color = mins < 120 ? "var(--green)" : mins < 720 ? "var(--amber)" : "var(--red)";
  return (
    <span style={{
      ...MONO, fontSize: 10, color,
      background: mins < 120 ? "var(--green-dim)" : mins < 720 ? "var(--amber-dim)" : "var(--red-dim)",
      border: `1px solid ${color}30`, padding: "2px 6px", borderRadius: 2, whiteSpace: "nowrap" as const,
    }}>{minsAgo(iso)}</span>
  );
}

// ── Provider Explorer ─────────────────────────────────────────────────────────

export function ProviderExplorer({ listings }: { listings: GpuListing[] }) {
  const getDefaultFamily = () => {
    if (listings.some(l => l.gpu_model.includes("H100"))) return "H100";
    if (listings.some(l => l.gpu_model.includes("A100"))) return "A100";
    return "All";
  };

  const [gpuFamily,   setGpuFamily]   = useState(getDefaultFamily);
  const [search,      setSearch]      = useState("");
  const [catFilter,   setCatFilter]   = useState("all");
  const [typeFilter,  setTypeFilter]  = useState("all");
  const [availFilter, setAvailFilter] = useState("all");
  const [sortKey,     setSortKey]     = useState<"price" | "gpu" | "provider">("price");
  const [sortDir,     setSortDir]     = useState<"asc" | "desc">("asc");
  const [expanded,    setExpanded]    = useState<Set<string>>(new Set());
  const [grouped,     setGrouped]     = useState(true);

  const effectiveFamily = gpuFamily;

  const filtered = useMemo(() => {
    let r = listings;
    if (effectiveFamily !== "All") r = r.filter(l => l.gpu_model.toUpperCase().includes(effectiveFamily.toUpperCase()));
    if (search) {
      const q = search.toLowerCase();
      r = r.filter(l => l.gpu_model.toLowerCase().includes(q) || l.provider.toLowerCase().includes(q) || l.region.toLowerCase().includes(q));
    }
    if (catFilter   !== "all") r = r.filter(l => getMeta(l.provider).cat === catFilter);
    if (typeFilter  !== "all") r = r.filter(l => l.pricing_type === typeFilter);
    if (availFilter !== "all") r = r.filter(l => l.availability === availFilter);
    return [...r].sort((a, b) => {
      const [av, bv] = sortKey === "price" ? [a.price_per_hour, b.price_per_hour]
        : sortKey === "provider" ? [a.provider, b.provider] : [a.gpu_model, b.gpu_model];
      return sortDir === "asc" ? (av < bv ? -1 : av > bv ? 1 : 0) : (av > bv ? -1 : av < bv ? 1 : 0);
    });
  }, [listings, effectiveFamily, search, catFilter, typeFilter, availFilter, sortKey, sortDir]);

  const groupMap = useMemo(() => {
    const m = new Map<string, GpuListing[]>();
    filtered.forEach(l => { if (!m.has(l.gpu_model)) m.set(l.gpu_model, []); m.get(l.gpu_model)!.push(l); });
    return [...m.entries()].sort((a, b) => Math.min(...a[1].map(l => l.price_per_hour)) - Math.min(...b[1].map(l => l.price_per_hour)));
  }, [filtered]);

  const concentrationChip = useMemo(() => {
    if (!filtered.length) return null;
    const counts: Record<string, number> = {};
    filtered.forEach(l => { counts[l.provider] = (counts[l.provider] || 0) + 1; });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return { provider: getMeta(top[0]).short, pct: Math.round((top[1] / filtered.length) * 100) };
  }, [filtered]);

  const toggleSort   = (k: typeof sortKey) => { if (sortKey === k) setSortDir(d => d === "asc" ? "desc" : "asc"); else { setSortKey(k); setSortDir("asc"); } };
  const toggleExpand = (gpu: string) => setExpanded(prev => { const n = new Set(prev); n.has(gpu) ? n.delete(gpu) : n.add(gpu); return n; });

  const SortIcon = ({ k }: { k: typeof sortKey }) => (
    <span style={{ marginLeft: 3, color: sortKey === k ? "var(--blue)" : "var(--text-muted)", fontSize: 8 }}>
      {sortKey === k ? (sortDir === "asc" ? "▲" : "▼") : "⇅"}
    </span>
  );

  const inputSt: React.CSSProperties = {
    ...SANS, background: "var(--panel)", border: "1px solid var(--border-mid)",
    color: "var(--text-primary)", padding: "6px 10px", fontSize: 12.5, outline: "none",
    borderRadius: 3, boxShadow: "var(--shadow-sm)",
  };
  const thSt: React.CSSProperties = {
    ...SANS, fontSize: 10.5, fontWeight: 600, color: "var(--text-muted)",
    textTransform: "uppercase" as const, letterSpacing: "0.06em",
    padding: "9px 12px 9px 0", textAlign: "left" as const,
    borderBottom: "2px solid var(--border-mid)", background: "var(--panel)",
    position: "sticky" as const, top: 0, whiteSpace: "nowrap" as const,
  };

  return (
    <div>
      <div style={{ display: "flex", borderBottom: "1px solid var(--border)", overflowX: "auto" }}>
        {GPU_FAMILIES.map(f => (
          <button key={f} onClick={() => setGpuFamily(f)} style={{
            ...SANS, fontSize: 13, padding: "9px 16px",
            background: "none", border: "none",
            borderBottom: gpuFamily === f ? "2px solid var(--blue)" : "2px solid transparent",
            color: gpuFamily === f ? "var(--blue)" : "var(--text-muted)",
            cursor: "pointer", whiteSpace: "nowrap" as const, marginBottom: -1,
            fontWeight: gpuFamily === f ? 600 : 400,
          }}>{f}</button>
        ))}
        <div style={{ flex: 1 }} />
        <label style={{ display: "flex", alignItems: "center", gap: 5, ...SANS, fontSize: 11.5, color: "var(--text-muted)", cursor: "pointer", padding: "0 14px" }}>
          <input type="checkbox" checked={grouped} onChange={e => setGrouped(e.target.checked)} style={{ accentColor: "var(--blue)" }} />
          Group by GPU
        </label>
      </div>

      <div style={{ display: "flex", gap: 8, padding: "10px 0", flexWrap: "wrap" as const, alignItems: "center", borderBottom: "1px solid var(--border)" }}>
        <input placeholder="Search GPU, provider, region…" value={search} onChange={e => setSearch(e.target.value)} style={{ ...inputSt, width: 200 }} />
        {[
          { v: catFilter,   set: setCatFilter,   opts: [["all","All categories"],["Hyperscaler","Hyperscaler"],["Neocloud","Neocloud"],["Marketplace","Marketplace"]] },
          { v: typeFilter,  set: setTypeFilter,  opts: [["all","All types"],["spot","Spot"],["on-demand","On-demand"],["reserved-1yr","Reserved 1yr"]] },
          { v: availFilter, set: setAvailFilter, opts: [["all","All availability"],["high","High"],["medium","Medium"],["low","Low"]] },
        ].map((s, i) => (
          <select key={i} value={s.v} onChange={e => s.set(e.target.value)} style={{ ...inputSt, cursor: "pointer" }}>
            {s.opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ))}
        <div style={{ flex: 1 }} />
        {concentrationChip && concentrationChip.pct >= 60 && (
          <span style={{ ...SANS, fontSize: 10.5, color: "var(--amber)", background: "var(--amber-dim)", border: "1px solid rgba(183,121,31,0.25)", padding: "3px 9px", borderRadius: 2, fontWeight: 500 }}>
            ⚠ {concentrationChip.pct}% supply: {concentrationChip.provider}
          </span>
        )}
        <span style={{ ...SANS, fontSize: 11, color: "var(--text-muted)" }}>
          Showing {filtered.length.toLocaleString()} of {listings.length.toLocaleString()} listings
          {effectiveFamily !== "All" ? ` · ${effectiveFamily}` : ""}
        </span>
      </div>

      <div style={{ overflowX: "auto", maxHeight: 560, overflowY: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr>
              {grouped && <th style={{ ...thSt, width: 20, padding: "9px 4px 9px 0" }} />}
              <th className="tsort" onClick={() => toggleSort("gpu")} style={{ ...thSt, cursor: "pointer" }}>GPU <SortIcon k="gpu" /></th>
              <th className="tsort" onClick={() => toggleSort("provider")} style={{ ...thSt, cursor: "pointer" }}>Provider <SortIcon k="provider" /></th>
              <th style={thSt}>Region</th>
              <th style={thSt}>Type</th>
              <th className="tsort" onClick={() => toggleSort("price")} style={{ ...thSt, textAlign: "right" as const, cursor: "pointer" }}>$/GPU-hr <SortIcon k="price" /></th>
              <th style={thSt}>Avail.</th>
              <th style={{ ...thSt, paddingRight: 0 }}>Updated</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={grouped ? 8 : 7} style={{ ...SANS, padding: "3rem", color: "var(--text-muted)", textAlign: "center", fontSize: 13 }}>
                  No listings match your filters. <span style={{ color: "var(--blue)", cursor: "pointer" }} onClick={() => { setSearch(""); setCatFilter("all"); setTypeFilter("all"); setAvailFilter("all"); setGpuFamily("All"); }}>Clear all</span>
                </td>
              </tr>
            ) : grouped ? (
              groupMap.flatMap(([gpu, rows]) => {
                const isOpen      = expanded.has(gpu);
                const provSet     = new Set(rows.map(r => r.provider));
                const allPrices   = rows.map(r => r.price_per_hour).sort((a, b) => a - b);
                const highRows    = rows.filter(r => r.availability === "high");
                const cheapestP   = allPrices[0];
                const reliableP   = highRows.length ? Math.min(...highRows.map(r => r.price_per_hour)) : null;
                const hasGap      = reliableP !== null && reliableP > cheapestP * 1.01;
                return [
                  <tr key={`g-${gpu}`} onClick={() => toggleExpand(gpu)} style={{ cursor: "pointer", borderBottom: "1px solid var(--border)", background: isOpen ? "var(--blue-dim)" : "var(--bg)" }}>
                    <td style={{ ...MONO, padding: "12px 4px 12px 0", fontSize: 8, color: "var(--text-muted)" }}>{isOpen ? "▼" : "▶"}</td>
                    <td style={{ ...SANS, padding: "12px 12px 12px 0", fontWeight: 600, color: "var(--text-primary)", fontSize: 13 }}>{gpu}</td>
                    <td style={{ ...SANS, padding: "12px 12px 12px 0", fontSize: 11.5, color: "var(--text-muted)" }}>
                      {[...provSet].slice(0, 3).join(", ")}{provSet.size > 3 ? ` +${provSet.size - 3}` : ""}
                    </td>
                    <td style={{ ...MONO, padding: "12px 12px 12px 0", fontSize: 12, color: hasGap ? "var(--text-muted)" : "var(--green)", textAlign: "right" as const }}>
                      <span style={{ ...SANS, fontSize: 9.5, color: "var(--text-muted)", display: "block", marginBottom: 1 }}>OBSERVED</span>
                      {fmtP(cheapestP)}
                    </td>
                    <td style={{ ...MONO, padding: "12px 12px 12px 0", fontSize: 12, color: reliableP ? "var(--green)" : "var(--amber)", textAlign: "right" as const }}>
                      <span style={{ ...SANS, fontSize: 9.5, color: reliableP ? "var(--green)" : "var(--amber)", display: "block", marginBottom: 1 }}>RELIABLE</span>
                      {reliableP ? fmtP(reliableP) : "none"}
                    </td>
                    <td colSpan={3} />
                  </tr>,
                  ...(isOpen ? rows.map((l, idx) => {
                    const meta = getMeta(l.provider);
                    return (
                      <tr key={`${gpu}-${idx}`} style={{ borderBottom: "1px solid rgba(20,20,20,0.04)", background: "var(--panel)" }}>
                        <td />
                        <td style={{ ...SANS, padding: "8px 12px 8px 16px", fontSize: 11.5, color: "var(--text-muted)" }}>└ {l.gpu_model}</td>
                        <td style={{ padding: "8px 12px 8px 0" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <div style={{ width: 2, height: 11, background: meta.color, flexShrink: 0 }} />
                            <span style={{ ...SANS, fontSize: 11.5, color: "var(--text-secondary)" }}>{l.provider}</span>
                          </div>
                        </td>
                        <td style={{ ...MONO, padding: "8px 12px 8px 0", fontSize: 10.5, color: "var(--text-muted)" }}>{l.region || "—"}</td>
                        <td style={{ padding: "8px 12px 8px 0" }}>
                          <span style={{ ...SANS, fontSize: 10, color: "var(--text-muted)", background: "var(--elevated)", border: "1px solid var(--border)", padding: "2px 6px", borderRadius: 2 }}>{l.pricing_type}</span>
                        </td>
                        <td style={{ ...MONO, padding: "8px 12px 8px 0", textAlign: "right" as const, fontWeight: 600, color: "var(--green)", fontSize: 13.5 }}>
                          {fmtP(l.price_per_hour)}
                        </td>
                        <td style={{ padding: "8px 12px 8px 0" }}>
                          <span style={{ width: 7, height: 7, borderRadius: "50%", background: availColor(l.availability), display: "inline-block", marginRight: 5 }} />
                          <span style={{ ...SANS, fontSize: 10, color: availColor(l.availability) }}>{l.availability || "—"}</span>
                        </td>
                        <td style={{ padding: "8px 0" }}><FreshnessBadge iso={l.fetched_at} /></td>
                      </tr>
                    );
                  }) : []),
                ];
              })
            ) : (
              filtered.map((l, i) => {
                const meta = getMeta(l.provider);
                return (
                  <tr key={i} style={{ borderBottom: "1px solid rgba(20,20,20,0.05)" }}>
                    <td style={{ ...SANS, padding: "10px 12px 10px 0", fontWeight: 500, color: "var(--text-primary)", fontSize: 13 }}>{l.gpu_model}</td>
                    <td style={{ padding: "10px 12px 10px 0" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <div style={{ width: 2, height: 12, background: meta.color, flexShrink: 0 }} />
                        <span style={{ ...SANS, fontSize: 11.5, color: "var(--text-secondary)" }}>{l.provider}</span>
                      </div>
                    </td>
                    <td style={{ ...MONO, padding: "10px 12px 10px 0", fontSize: 10.5, color: "var(--text-muted)" }}>{l.region || "—"}</td>
                    <td style={{ padding: "10px 12px 10px 0" }}>
                      <span style={{ ...SANS, fontSize: 10, color: "var(--text-muted)", background: "var(--elevated)", border: "1px solid var(--border)", padding: "2px 6px", borderRadius: 2 }}>{l.pricing_type}</span>
                    </td>
                    <td style={{ ...MONO, padding: "10px 12px 10px 0", textAlign: "right" as const, fontWeight: 600, color: "var(--green)", fontSize: 13.5 }}>{fmtP(l.price_per_hour)}</td>
                    <td style={{ padding: "10px 12px 10px 0" }}>
                      <span style={{ width: 7, height: 7, borderRadius: "50%", background: availColor(l.availability), display: "inline-block", marginRight: 5 }} />
                      <span style={{ ...SANS, fontSize: 10, color: availColor(l.availability) }}>{l.availability || "—"}</span>
                    </td>
                    <td style={{ padding: "10px 0" }}><FreshnessBadge iso={l.fetched_at} /></td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
