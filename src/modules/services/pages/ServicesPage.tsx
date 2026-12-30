import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav/Nav";
import { Footer } from "@/components/Footer/Footer";
import { RichContent } from "@/components/RichContent/RichContent";
import { getPublishedPage } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getServiceCapabilities, getServiceItems } from "@/modules/services/serviceItems";
import { SelectedImpact } from "@/components/home/SelectedImpact/SelectedImpact";
import { ExtensionPublicSection } from "@/platform/extensions/ExtensionPublicSection";
import { ServiceIndexItem } from "@/modules/services/components/ServiceIndexItem/ServiceIndexItem";
import { PageHero } from "@/components/PageHero/PageHero";
import styles from "./services.module.css";

export function generateMetadata(): Metadata {
  const page = getPublishedPage("services");
  return page ? pageMetadata(page, "/services") : {};
}

export default function ServicesPage() {
  const page = getPublishedPage("services");
  if (!page) notFound();
  const services = getServiceItems();

  return (
    <>
      <Nav />
        <main className={styles.main}>
              <PageHero variant="index" subtitleBelowTitle eyebrow={page.eyebrow} title={page.title} standfirst={<RichContent html={page.body} />} />

              <section className={`container ${styles.servicesSection}`}>
                {services.length === 0 ? (
                  <p className="body-default" style={{ color: "var(--text-tertiary)" }}>
                    Services are on their way — check back soon.
                  </p>
                ) : (
                  <ul className={styles.list}>
                    {services.map((service, index) => (
                      <ServiceIndexItem
                        key={service.slug}
                        slug={service.slug}
                        title={service.title}
                        description={service.description}
                        capabilities={getServiceCapabilities(service.slug)}
                        index={index + 1}
                      />
                    ))}
                  </ul>
                )}
              </section>
          <SelectedImpact showResults />
          <ExtensionPublicSection section="latest_insights" />
        </main>
        <Footer />
    </>
  );
}
