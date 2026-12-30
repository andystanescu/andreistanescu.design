import { AboutSectionShell } from "@/components/about/AboutSectionShell/AboutSectionShell";
import { FourItemPrinciplesLayout } from "@/components/FourItemPrinciplesLayout/FourItemPrinciplesLayout";

import { getPrinciples, getSection } from "@/lib/about";

export function AboutDrivesMe() {
  const section = getSection("drives_me")!;

  return (
    <AboutSectionShell id="drives_me" variant="surface" eyebrow={section.eyebrow} heading={section.headline} intro={section.description} contentWidth="wide">
      <FourItemPrinciplesLayout
        items={getPrinciples().map((item) => ({
          id: item.icon,
          title: item.title,
          description: item.description,
          media: item.icon,
        }))}
      />
    </AboutSectionShell>
  );
}
