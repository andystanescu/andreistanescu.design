import { Testimonials } from "@/components/Testimonials/Testimonials";
import type { ComponentType } from "react";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav/Nav";
import { Footer } from "@/components/Footer/Footer";
import { AboutHero } from "@/components/about/AboutHero/AboutHero";
import { AboutDrivesMe } from "@/components/about/AboutDrivesMe/AboutDrivesMe";
import { AboutPhilosophy } from "@/components/about/AboutPhilosophy/AboutPhilosophy";
import { AboutHighlights } from "@/components/about/AboutHighlights/AboutHighlights";
import { getExtensionAboutComponents } from "@/platform/extensions/homepageComposition";
import { AboutHowIWork } from "@/components/about/AboutHowIWork/AboutHowIWork";
import { AboutBeforeConScept } from "@/components/about/AboutBeforeConScept/AboutBeforeConScept";
import { getSectionOrder } from "@/lib/about";
import { getPublishedPage } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import styles from "./about.module.css";

// Content (sections, philosophy/highlight items, latest article) comes
// from the database — this can't be statically generated at build time.
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const page = getPublishedPage("about");
  return page ? pageMetadata(page, "/about") : {};
}

const SECTION_COMPONENTS: Record<string, ComponentType> = {
  testimonials: () => <Testimonials page="about" />,
  drives_me: AboutDrivesMe,
  philosophy: AboutPhilosophy,
  highlights: AboutHighlights,
  before_conscept: AboutBeforeConScept,
};

export default function AboutPage() {
  if (!getPublishedPage("about")) notFound();
  const order = getSectionOrder();
  const components = { ...SECTION_COMPONENTS, ...getExtensionAboutComponents() };

  return (
    <>
      <Nav />
        <div className={styles.page}>
          <div className={styles.heroPanel}>
            <AboutHero />
          </div>
          <main>
            {order.map((key) => {
              const Section = components[key];
              return Section ? (
                <Section key={key} />
              ) : null;
            })}
          </main>
        </div>
        <AboutHowIWork />
        <Footer />
    </>
  );
}
