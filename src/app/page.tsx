import { Testimonials } from "@/components/Testimonials/Testimonials";
import type { ComponentType } from "react";
import { Nav } from "@/components/Nav/Nav";
import { Hero } from "@/components/home/Hero/Hero";
import { getExtensionHomepageComponents } from "@/platform/extensions/homepageComposition";
import { arrangeHomepageSections, homepageSectionGroups } from "@/platform/extensions/homepageSections";
import { installedExtensions } from "@/platform/extensions/installed";
import { Approach } from "@/components/home/Approach/Approach";
import { SelectedImpact } from "@/components/home/SelectedImpact/SelectedImpact";
import { Value } from "@/components/home/Value/Value";
import { Footer } from "@/components/Footer/Footer";
import { getSectionOrder } from "@/lib/homepage";
import styles from "./page.module.css";
import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { contentMetadata } from "@/lib/seo";

// Case studies and insights now come from the database (editable via
// /admin), so this can't be statically generated at build time.
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const settings = getSettings();
  return contentMetadata({ title: settings.site_meta_title, description: settings.site_meta_description, path: "/", keywords: settings.homepage_meta_keywords, canonicalUrl: settings.homepage_canonical_url || undefined, noIndex: settings.homepage_no_index === "1" });
}

const SECTION_COMPONENTS: Record<string, ComponentType> = {
  testimonials: () => <Testimonials page="homepage" />,
  value: Value,
  approach: Approach,
  selected_impact: SelectedImpact,
};

export default function Home() {
  const order = arrangeHomepageSections(getSectionOrder(), homepageSectionGroups(installedExtensions));
  const components = { ...SECTION_COMPONENTS, ...getExtensionHomepageComponents() };

  return (
    <>
      <Nav />
      <div className={styles.heroWrap}>
        <Hero />
        </div>
        <main>
          {order.map((key) => {
            const Section = components[key];
            return Section ? (
              <Section key={key} />
            ) : null;
          })}
        </main>
      <Footer />
    </>
  );
}
