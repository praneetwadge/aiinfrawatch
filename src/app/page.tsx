import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getLatestGpuListings } from "@/lib/db/queries";
import { H100SpreadChart, ProviderExplorer } from "@/components/DashboardClient";
import StudioServices from "@/components/StudioServices";
import { fmtP, getMeta } from "@/lib/market-helpers";
import styles from "./studio.module.css";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Compute, by design.",
  description: "Custom AI workstations, cloud and infrastructure for independent creators, studios and technical teams in Silicon Valley.",
};

export default async function Page() {
  const listings = await getLatestGpuListings({ limit: 4000 }).catch(() => []);
  const h100 = listings.filter(row =>
    row.gpu_count === 1 && /^H100(?:[ -]|$)/i.test(row.gpu_model) &&
    row.availability === "high" && row.pricing_type === "on-demand" &&
    Number.isFinite(row.price_per_hour) && row.price_per_hour > 0
  );
  const first = h100[0];
  const alternative = first && h100.find(row =>
    row.gpu_model === first.gpu_model && row.provider !== first.provider && row.price_per_hour > first.price_per_hour
  );

  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Link href="/" className={styles.wordmark}>AIInfraWatch</Link>
          <nav aria-label="Main navigation">
            <a href="#services">Services</a>
            <a href="#market">Market data</a>
            <a className={styles.action} href="#inquiry">Get a quote <span aria-hidden="true">↗</span></a>
          </nav>
        </div>
      </header>
      <main>
        <section className={styles.hero}>
          <div className={styles.wrap}>
            <div className={styles.heroText}>
              <p className={styles.eyebrow}>Independent compute studio · Silicon Valley</p>
              <h1>Compute, <em>by design.</em></h1>
              <p className={styles.lead}>Custom AI workstations, cloud and infrastructure.</p>
              <p>For engineers, artists, musicians and designers building independently, and for studios, robotics labs and technical businesses building together.</p>
              <a className={styles.action} href="#inquiry">Discuss your project <span aria-hidden="true">↗</span></a>
            </div>
            <figure>
              <Image priority src="/studio-workstation.jpg" width={1536} height={1024} sizes="(min-width: 900px) 56vw, 100vw" alt="Graphite workstation on a stone workbench in a sunlit design studio" />
              <figcaption>Workstation study · Illustrative concept</figcaption>
            </figure>
          </div>
        </section>
        <StudioServices listings={listings}>
          <section id="market" className={styles.market}>
            <div className={styles.wrap}>
              <p className={styles.eyebrow}>Market intelligence</p>
              <h2>More compute. Less spend.</h2>
              <p className={styles.lead}>We use observed GPU rates to price alternatives, then check memory, region and availability against your workload.</p>
              {first && alternative ? (
                <p className={styles.proof}>Observed single-GPU {first.gpu_model} on-demand rates include <strong>{fmtP(first.price_per_hour)}/hr</strong> at {getMeta(first.provider).short} and <strong>{fmtP(alternative.price_per_hour)}/hr</strong> at {getMeta(alternative.provider).short}. At 160 billable hours, the lower listing would cost about <strong>${Math.round((alternative.price_per_hour - first.price_per_hour) * 160)} less</strong> in compute alone. Verify region, capacity and fees before switching.</p>
              ) : (
                <p className={styles.proof}>{listings.length ? "Compare observed rates below. Savings depend on runtime, minimum commitments and migration costs." : "Current market listings are temporarily unavailable. See how we compare rates and qualify a savings estimate in the methodology."}</p>
              )}
              {listings.length > 0 && <>
                <H100SpreadChart listings={listings} />
                <details className={styles.explorer}>
                  <summary>Explore the full provider index</summary>
                  <ProviderExplorer listings={listings} />
                </details>
              </>}
              <div className={styles.links}>
                <a href="#cloud">Compare GPU rates ↗</a>
                <Link href="/methodology">Sources &amp; methodology ↗</Link>
              </div>
            </div>
          </section>
        </StudioServices>
      </main>
      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <Link href="/" className={styles.wordmark}>AIInfraWatch</Link>
          <div className={styles.links}>
            <Link href="/privacy">Privacy</Link>
            <Link href="/methodology">Methodology</Link>
            <a href="/api/gpu-prices">GPU data API</a>
            <a href="/llms.txt">llms.txt</a>
            <a href="/openapi.json">OpenAPI</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
