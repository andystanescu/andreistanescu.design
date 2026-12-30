import { getPrinciples } from "@/lib/about";
import styles from "@/app/admin/(dashboard)/admin.module.css";

export function PrincipleFields() {
  return getPrinciples().map(({ title, description, icon }, index) => (
    <div key={icon} data-section-copy="principle" className={styles.field}>
      <label className={styles.field}>
        <span className="label-small">Principle {index + 1} title</span>
        <input className={styles.input} name={`principle_${index}_title`} defaultValue={title} />
      </label>
      <label className={styles.field}>
        <span className="label-small">Principle {index + 1} description</span>
        <textarea className={styles.textarea} name={`principle_${index}_description`} defaultValue={description} />
      </label>
    </div>
  ));
}
