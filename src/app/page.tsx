import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getLatestGpuListings } from "@/lib/db/queries";
import { perGpuListings, type GpuListing } from "@/lib/market-helpers";
import { plannerGpuRates } from "@/lib/planner-rates";
import StudioServices from "@/components/StudioServices";
import styles from "./studio.module.css";

export const revalidate = 300;

const description = "Custom AI workstations, cloud infrastructure, and AI tool and agent setup for creators, studios and technical teams.";
export const metadata: Metadata = {
  title: { absolute: "Compute, by design. · AIInfraWatch" },
  description,
  openGraph: { title: "Compute, by design.", description, type: "website" },
  twitter: { card: "summary_large_image", title: "Compute, by design.", description },
};

// The bill audit only needs these fields; dropping raw_data and the rest keeps the page payload small.
function slimListing(listing: GpuListing): GpuListing {
  const { provider, gpu_model, pricing_type, price_per_hour, region, availability } = listing;
  return { provider, gpu_model, pricing_type, price_per_hour, region, availability, gpu_count: 1 } as GpuListing;
}

export default async function Page() {
  const listings = perGpuListings(await getLatestGpuListings({ limit: 4000 }).catch(() => [] as GpuListing[]));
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
        <StudioServices listings={listings.map(slimListing)} gpuRates={plannerGpuRates(listings)} />
      </main>
      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <span className={styles.wordmark}>AIInfraWatch</span>
          <div className={styles.links}>
            <Link href="/market-data">GPU prices</Link>
            <Link href="/methodology">Methodology</Link>
            <Link href="/privacy">Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
