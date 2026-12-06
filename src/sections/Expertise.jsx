import { profile } from "../data/profile";
import { skills } from "../data/skills";
import styles from "./Expertise.module.scss";

export default function Expertise() {
  return (
    <section className="section section--grow" id="expertise" aria-labelledby="expertise-title">
      <div className="card">
        <p className="eyebrow">03 · Expertise</p>
        <h2 id="expertise-title" className="section-title">Tools are useful. Judgment makes them work.</h2>
        <div className={styles.groups}>
          {skills.categories.map((category) => (
            <section key={category.id} aria-labelledby={`${category.id}-title`}>
              <h3 id={`${category.id}-title`} className={styles.groupTitle}>{category.title}</h3>
              <p className={styles.groupNote}>{category.description}</p>
              <ul className={styles.skills}>
                {category.items.map((item) => (
                  <li key={item.name} data-level={item.level}>
                    <span className={styles.skill}>{item.name}</span>
                    <span className={styles.level} data-level={item.level}>{item.level}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <div className="card">
        <h3 className={styles.groupTitle}>Where I add value</h3>
        <ol className={styles.strengths}>
          {profile.bio.strengths.map((strength) => <li key={strength}>{strength}</li>)}
        </ol>
      </div>
    </section>
  );
}
