import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLayoutPage } from "@/lib/layoutDraft";
import { getLayoutConfiguration } from "@/lib/layoutConfiguration";
import { PreviewCanvas } from "@/components/admin/LayoutEditor/PreviewCanvas";
import { Nav } from "@/components/Nav/Nav";
import { Footer } from "@/components/Footer/Footer";
import { Hero } from "@/components/home/Hero/Hero";
import { getExtensionAboutComponents, getExtensionHomepageComponents } from "@/platform/extensions/homepageComposition";
import { homepageSectionGroups } from "@/platform/extensions/homepageSections";
import { installedExtensions } from "@/platform/extensions/installed";
import { Value } from "@/components/home/Value/Value";
import { Testimonials } from "@/components/Testimonials/Testimonials";
import { Approach } from "@/components/home/Approach/Approach";
import { SelectedImpact } from "@/components/home/SelectedImpact/SelectedImpact";
import { AboutHero } from "@/components/about/AboutHero/AboutHero";
import { AboutDrivesMe } from "@/components/about/AboutDrivesMe/AboutDrivesMe";
import { AboutPhilosophy } from "@/components/about/AboutPhilosophy/AboutPhilosophy";
import { AboutHighlights } from "@/components/about/AboutHighlights/AboutHighlights";
import { AboutBeforeConScept } from "@/components/about/AboutBeforeConScept/AboutBeforeConScept";
import { AboutHowIWork } from "@/components/about/AboutHowIWork/AboutHowIWork";
import homeStyles from "@/app/page.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Layout preview", robots: { index: false, follow: false } };

export default async function LayoutPreview({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!isLayoutPage(page)) notFound();
  const { sections } = getLayoutConfiguration(page);
  const extensionComponents = page === "homepage" ? getExtensionHomepageComponents() : getExtensionAboutComponents();
  const slots = page === "homepage" ? [
    ...Object.entries(extensionComponents).map(([key, Component]) => ({ key, content: <Component /> })),
    { key: "testimonials", content: <Testimonials page="homepage" preview /> }, { key: "value", content: <Value /> }, { key: "approach", content: <Approach /> },
    { key: "selected_impact", content: <SelectedImpact /> },
  ] : [
    ...Object.entries(extensionComponents).map(([key, Component]) => ({ key, content: <Component /> })),
    { key: "drives_me", content: <AboutDrivesMe /> }, { key: "philosophy", content: <AboutPhilosophy /> },
    { key: "highlights", content: <AboutHighlights /> },
    { key: "before_conscept", content: <AboutBeforeConScept preview /> },
  ];
  return <PreviewCanvas page={page} initial={sections} slots={slots.filter((slot) => sections.some((section) => section.key === slot.key))}
    hero={page === "homepage" ? <div className={homeStyles.heroWrap}><Hero /></div> : <AboutHero />}
    closing={page === "about" ? <AboutHowIWork /> : undefined} navigation={<Nav />} footer={<Footer />} homepageGroups={homepageSectionGroups(installedExtensions)} />;
}
