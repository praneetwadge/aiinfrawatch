import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getLatestGpuListings } from "@/lib/db/queries";
import { GpuSmallMultiples, H100SpreadChart, ProviderExplorer } from "@/components/DashboardClient";
import StudioServices from "@/components/StudioServices";
import styles from "./studio.module.css";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Compute, by design.",
  description: "Custom AI workstations, cloud and infrastructure for independent creators, studios and technical teams in Silicon Valley.",
};

export default async function Page() {
  const listings = await getLatestGpuListings({ limit: 4000 }).catch(() => []);
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Link href="/" className={styles.wordmark}>AIInfraWatch</Link>
          <nav aria-label="Main navigation">
            <a href="#workstations">Workstations</a>
            <a href="#cloud">Cloud &amp; infrastructure</a>
            <a className={styles.action} href="#inquiry">Discuss your project <span aria-hidden="true">↗</span></a>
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
              <p>Build a machine around the work you do, or get help deciding what to run locally and what to rent. For independent creators, engineers, studios and labs.</p>
              <a className={styles.textAction} href="#workstations">Explore workstations <span aria-hidden="true">↓</span></a>
            </div>
            <figure>
              <Image priority src="/studio-workstation.jpg" width={1536} height={1024} sizes="(min-width: 900px) 56vw, 100vw" alt="Graphite workstation on a stone workbench in a sunlit design studio" />
              <figcaption>Workstation study · Illustrative concept</figcaption>
            </figure>
          </div>
        </section>
        <StudioServices listings={listings}>
          <details id="market" className={styles.market}>
            <summary>Explore GPU pricing</summary>
            <div className={styles.marketBody}>
              {listings.length ? <>
                <H100SpreadChart listings={listings} />
                <GpuSmallMultiples listings={listings} />
                <details className={styles.explorer}>
                  <summary>Explore the full provider index</summary>
                  <ProviderExplorer listings={listings} />
                </details>
              </> : <p>Current market listings are temporarily unavailable.</p>}
              <div className={styles.links}>
                <Link href="/methodology">Sources &amp; methodology ↗</Link>
              </div>
            </div>
          </details>
        </StudioServices>
      </main>
      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <Link href="/" className={styles.wordmark}>AIInfraWatch</Link>
          <div className={styles.links}>
            <Link href="/privacy">Privacy</Link>
            <a href="#market">GPU pricing</a>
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
