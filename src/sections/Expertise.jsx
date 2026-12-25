import Heading from "../components/Heading";
import { profile } from "../data/profile";
import { skills } from "../data/skills";
import styles from "./Expertise.module.scss";

export default function Expertise() {
  return (
    <section className="section chapter" id="expertise" data-stop="expertise" aria-labelledby="expertise-title">
      <div className="panel split" data-reveal="left">
        <div>
          <Heading id="expertise-title">Tools are useful. Judgment makes them work.</Heading>
          <div className={styles.traits}>
            {profile.bio.personality.map((trait) => <span className="tag" key={trait}>{trait}</span>)}
          </div>
        </div>
        <div>
          <h3 className={styles.groupTitle}>Where I add value</h3>
          <ul className={styles.strengths}>
            {profile.bio.strengths.map((strength) => <li key={strength}>{strength}</li>)}
          </ul>
        </div>
      </div>
      <div className={styles.groups}>
        {skills.categories.map((category) => (
          <section key={category.id} className="panel" data-reveal="left" aria-labelledby={`${category.id}-title`}>
            <h3 id={`${category.id}-title`} className={styles.groupTitle}>{category.title}</h3>
            <p className={styles.groupNote}>{category.description}</p>
            <ul className={styles.skills}>
              {category.items.map((item) => (
                <li key={item.name} data-level={item.level}>
                  <span className={styles.skill}>{item.name}</span>
                  <span className={styles.level}>{item.level}</span>
                  <span className={styles.note}>{item.note}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
