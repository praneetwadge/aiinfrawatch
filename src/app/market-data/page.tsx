import type { Metadata } from "next";
import Link from "next/link";
import { GpuSmallMultiples, H100SpreadChart, ProviderExplorer } from "@/components/DashboardClient";
import { getLatestGpuListings } from "@/lib/db/queries";
import { perGpuListings } from "@/lib/market-helpers";
import styles from "../studio.module.css";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "GPU market prices",
  openGraph: { title: "GPU market prices · AIInfraWatch" },
};

export default async function MarketDataPage() {
  const listings = perGpuListings(await getLatestGpuListings({ limit: 4000 }).catch(() => []));

  return (
    <main className={styles.site}>
      <div className={`${styles.wrap} ${styles.marketPage}`}>
        <div className={styles.links}><Link href="/#planner">← Back to the project planner</Link></div>
        <h1>GPU market prices</h1>
        <div className={styles.marketBody}>
          {listings.length ? <>
            <H100SpreadChart listings={listings} />
            <GpuSmallMultiples listings={listings} />
            <section className={styles.explorer} aria-label="Full provider index">
              <ProviderExplorer listings={listings} />
            </section>
          </> : <p>Current market listings are temporarily unavailable.</p>}
          <div className={styles.links}>
            <Link href="/methodology">Sources &amp; methodology ↗</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
