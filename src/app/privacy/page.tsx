// @ts-nocheck
export const metadata = { title: "Privacy & Data — AIInfraWatch" };

export default function PrivacyPage() {
  const wrap: React.CSSProperties = { maxWidth: 680, margin: "0 auto", padding: "64px 24px", fontFamily: "system-ui", color: "var(--text-primary)", background: "var(--bg)", lineHeight: 1.6 };
  const h: React.CSSProperties = { fontFamily: "system-ui", fontSize: 13, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-muted)", marginTop: 32 };
  const p: React.CSSProperties = { fontSize: 15, color: "var(--text-secondary)", margin: "8px 0" };
  return (
    <main style={wrap}>
      <h1 style={{ fontFamily: "system-ui", fontSize: 24, fontWeight: 700 }}>Privacy & Data</h1>
      <h2 style={h}>Your bill file</h2>
      <p style={p}>When you upload a cloud bill, it is sent to our AI provider (Anthropic) to extract the GPU line items, then discarded. The raw file is never written to our database or stored on our servers.</p>
      <h2 style={h}>What we keep from an audit</h2>
      <p style={p}>We keep the extracted economics — GPU type, GPU count, effective rate, provider, monthly GPU spend and the alternative rate we found — with a random browser-session ID and no name or email. We use them to improve our market data.</p>
      <h2 style={h}>Project inquiries</h2>
      <p style={p}>When you send a project inquiry, we keep your email and the project details you provide so we can respond. If you send it from a bill audit, the audit summary above goes with it.</p>
      <h2 style={h}>Abuse prevention</h2>
      <p style={p}>To limit spam and repeated uploads, we keep a one-way hash of your network address for up to a day. We do not store the address itself.</p>
    </main>
  );
}

