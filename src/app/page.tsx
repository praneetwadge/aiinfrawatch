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
  description: "Custom AI workstations, cloud infrastructure, and AI tool and agent setup for creators, studios and technical teams.",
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
            <a href="#ai-tools">Tools &amp; agents</a>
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
              <p className={styles.lead}>Custom AI workstations, cloud infrastructure, and setup for AI tools and agents.</p>
              <p>For independent creators, engineers, studios and labs. Tell us what you want to run or automate.</p>
            </div>
            <figure>
              <Image priority src="/studio-workstation.jpg" width={1536} height={1024} sizes="(min-width: 900px) 56vw, 100vw" alt="Graphite workstation on a stone workbench in a sunlit design studio" />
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
          <span className={styles.wordmark}>AIInfraWatch</span>
          <div className={styles.links}>
            <Link href="/privacy">Privacy</Link>
            <a href="/api/gpu-prices">GPU data API</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
