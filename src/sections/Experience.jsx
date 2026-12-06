import Icon from "../components/Icon";
import { experience } from "../data/experience";
import styles from "./Experience.module.scss";

export default function Experience() {
  return (
    <section className="section section--grow" id="career" aria-labelledby="career-title">
      <div className="card">
        <p className="eyebrow">01 · Experience</p>
        <h2 id="career-title" className="section-title">A career built close to the work.</h2>
        <ol className={styles.timeline}>
          {experience.items.map((item, index) => (
            <li key={item.id} className={styles.item} style={{ "--i": index }}>
              <p className={styles.period}>
                <time>{item.period}</time> · {item.type}
              </p>
              <h3 className={styles.role}>{item.role}</h3>
              <p className={styles.company}>{item.company}</p>
              <p className={styles.description}>{item.description}</p>
              <details className={styles.details}>
                <summary>
                  Responsibilities and outcomes <Icon name="chevronDown" size={16} />
                </summary>
                <h4>Responsibilities</h4>
                <ul>
                  {item.responsibilities.map((text) => <li key={text}>{text}</li>)}
                </ul>
                <h4>Achievements</h4>
                <ul>
                  {item.achievements.map((text) => <li key={text}>{text}</li>)}
                </ul>
                <div className={styles.tags}>
                  {item.tech.map((tool) => <span className="tag" key={tool}>{tool}</span>)}
                </div>
              </details>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
