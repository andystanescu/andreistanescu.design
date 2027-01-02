import { PageHero } from "@/components/PageHero/PageHero";
import { AccentText } from "@/components/AccentText/AccentText";
import { getSection, getVisibleSection } from "@/lib/about";
import { publishedCv } from "@/lib/cvPublication";
import { CvChooser } from "@/app/about/cv/CvPurposeSelect";
import { getSettings } from "@/lib/settings";
import { Button } from "@/components/Button/Button";
import { PersonalLogoMark } from "@/components/Logo/PersonalLogoMark";
import styles from "./AboutHero.module.css";

export function AboutHero({ preview = false }: { preview?: boolean } = {}) {
  const section = preview ? getSection("hero") : getVisibleSection("hero");
  if (!section) return null;
  const settings = getSettings();
  const personal = settings.logo_identity === "personal";
  const heroImage = settings.about_hero_image;
  const publication = preview ? null : publishedCv();
  const standard = settings.about_cv ? "/api/cv-download" : publication ? "/api/cv/pdf" : "";
  const purposes = publication?.purposes.map(({ id, name }) => ({ id, name })) ?? [];

  return (
    <PageHero variant="landing" innerClassName={`${styles.hero} ${personal ? styles.personal : styles.business}`}
      copy={<div className={styles.copy}>
        <h1 className={`display-large ${styles.headline}`}>
          <AccentText text={section.headline} />
        </h1>
        <p className="label-eyebrow section-subtitle" style={{ color: "var(--text-accent)" }}>
          {section.eyebrow}
        </p>
        <p className="body-large" style={{ color: "var(--text-secondary)" }}>
          {section.description}
        </p>
        {purposes.length > 0 ? (
          <div className={styles.chooser}>
            <CvChooser purposes={purposes} standard={standard} label={section.cta_label || "Download CV"} />
          </div>
        ) : standard && (
          <div className={styles.actions}>
            <Button href={standard} download>{section.cta_label || "Download CV"}</Button>
            {publication && <Button href="/about/cv" variant="secondary">View CV</Button>}
          </div>
        )}
      </div>}
      visual={(
        <div className={styles.personalMark}>
          {heroImage ? (
            <img className={styles.personalPhoto} src={heroImage} alt={settings.author_name} />
          ) : (
            <PersonalLogoMark className={styles.personalLogoPlaceholder} size={120} />
          )}
        </div>
      )}
    />
  );
}
