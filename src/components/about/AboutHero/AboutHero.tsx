import { PageHero } from "@/components/PageHero/PageHero";
import { AccentText } from "@/components/AccentText/AccentText";
import { getSection, getVisibleSection } from "@/lib/about";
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
        {personal && settings.about_cv && (
          <div>
            <Button href="/api/cv-download" download>
              {section.cta_label || "Download CV"}
            </Button>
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
