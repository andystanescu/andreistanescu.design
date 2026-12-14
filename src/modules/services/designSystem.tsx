import type { DesignSystemExample } from "@/platform/extensions/contract";
import { ServiceSectionHeader } from "@/components/services/ServiceSection/ServiceSection";
import { ServiceIndexItem } from "@/components/services/ServiceIndexItem/ServiceIndexItem";
import { LatticeBenefitIcon } from "@/components/services/LatticeBenefitIcon/LatticeBenefitIcon";

export function serviceDesignSystemExamples(section: string): DesignSystemExample[] {
  if (section === "cards") return [{ section, title: "Service index item", rule: "The service index presents the title, description and capabilities as a single link.", code: `import { ServiceIndexItem } from "@/components/services/ServiceIndexItem/ServiceIndexItem";\n\n<ul><ServiceIndexItem slug="design" title="Design" description="Service description" capabilities={[]} index={1} /></ul>`, preview: <ul><ServiceIndexItem slug="example" title="Product architecture" description="Clarify the structure behind a product." capabilities={["Boundaries", "Journeys"]} index={1} /></ul> }];
  if (section === "icons") return [{ section, title: "Service benefit marks", rule: "The live service outcome component uses these four lattice patterns on a deep surface.", code: `import { LatticeBenefitIcon } from "@/components/services/LatticeBenefitIcon/LatticeBenefitIcon";\n\n<LatticeBenefitIcon index={0} />`, preview: <div style={{ display: "flex", gap: "var(--space-200, 16px)" }}>{[0, 1, 2, 3].map((index) => <LatticeBenefitIcon key={index} index={index} />)}</div> }];
  if (section === "layouts") return [{ section, title: "Section anatomy", rule: "This service section header introduces the subject with an eyebrow, a heading and supporting copy.", code: `import { ServiceSection, ServiceSectionHeader } from "@/components/services/ServiceSection/ServiceSection";\n\n<ServiceSection>\n  <ServiceSectionHeader eyebrow="APPROACH" title="A clear, useful heading." description="Supporting context." />\n</ServiceSection>`, preview: <ServiceSectionHeader eyebrow="SECTION EYEBROW" title="A clear, useful heading." description="Supporting copy provides context before the next piece of content." /> }];
  return [];
}
