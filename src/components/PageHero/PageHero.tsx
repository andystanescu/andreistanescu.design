import type { ReactNode } from "react";
import styles from "./PageHero.module.css";

type IndexHeroProps = { variant: "index"; eyebrow?: string; title: string; standfirst?: ReactNode; tools?: ReactNode; subtitleBelowTitle?: boolean };
type LandingHeroProps = { variant: "landing"; copy: ReactNode; visual: ReactNode; className?: string; innerClassName?: string; before?: ReactNode; after?: ReactNode; heroStyle?: string };

export function PageHero(props: IndexHeroProps | LandingHeroProps) {
  if (props.variant === "landing") return <section className={`${styles.landing} ${props.className ?? ""}`} data-hero-style={props.heroStyle}>
    {props.before}
    <div className={`container ${styles.landingInner} ${props.innerClassName ?? ""}`}>
      {props.copy}
      {props.visual}
    </div>
    {props.after}
  </section>;

  return <section className={styles.index}>
    <div className={`container ${styles.indexInner}`}>
      <div className={styles.titleRow} data-scroll-group>
        <div className={styles.title}>
          {!props.subtitleBelowTitle && props.eyebrow && <p className="label-eyebrow">{props.eyebrow}</p>}
          <h1 className="display-small">{props.title}</h1>
          {props.subtitleBelowTitle && props.eyebrow && <p className="label-eyebrow section-subtitle">{props.eyebrow}</p>}
        </div>
        {props.standfirst && <div className={styles.standfirst}>{props.standfirst}</div>}
      </div>
      {props.tools && <div className={styles.tools}>{props.tools}</div>}
      <div className={styles.rule} aria-hidden="true" />
    </div>
  </section>;
}
