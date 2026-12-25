import ChapterIndex from "../components/ChapterIndex";
import Heading from "../components/Heading";
import Icon from "../components/Icon";
import { experience } from "../data/experience";
import { profile } from "../data/profile";
import styles from "./Experience.module.scss";

const { opening, transition, education } = profile.bio;
const ROWS = [
  ...experience.items.map((item) => ({ id: item.id, when: item.period, title: item.role, note: item.company })),
  { when: education.period, title: education.degree, note: education.university },
];

export default function Experience() {
  return (
    <section className="section chapter" id="career" aria-labelledby="career-title">
      <div className="panel split" data-stop="career" data-reveal="left">
        <div>
          <Heading id="career-title">A career built close to the work.</Heading>
          <p className="lead">{opening}</p>
          <p className={styles.bio}>{transition}</p>
        </div>
        <ChapterIndex rows={ROWS} />
      </div>

      <ol className={styles.jobs}>
        {experience.items.map((item) => (
          <li key={item.id} id={item.id} data-stop={item.id} data-reveal="right" className="panel split">
            <div>
              <p className={styles.period}>
                <time>{item.period}</time>, {item.type.toLowerCase()}
              </p>
              <h3 className={styles.role}>{item.role}</h3>
              <p className={styles.company}>{item.company}</p>
              <div className={styles.tags}>
                {item.tech.map((tool) => <span className="tag" key={tool}>{tool}</span>)}
              </div>
            </div>
            <div>
              <p className={styles.description}>{item.description}</p>
              <h4 className={`card-label ${styles.outcomes}`}>Achievements</h4>
              <ul>{item.achievements.map((text) => <li key={text}>{text}</li>)}</ul>
              <details>
                <summary>
                  Responsibilities <Icon name="chevronDown" size={16} />
                </summary>
                <ul>{item.responsibilities.map((text) => <li key={text}>{text}</li>)}</ul>
              </details>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
