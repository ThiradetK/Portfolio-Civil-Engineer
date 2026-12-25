import { useEffect, useRef, useState } from "react";
import Heading from "../components/Heading";
import Icon from "../components/Icon";
import { experience } from "../data/experience";
import styles from "./Experience.module.scss";

export default function Experience() {
  const jobs = useRef([]);
  const [current, setCurrent] = useState(experience.items[0].id);

  // The job crossing the middle of the screen lights up in the overview.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setCurrent(entry.target.id)),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    jobs.current.forEach((job) => observer.observe(job));
    return () => observer.disconnect();
  }, []);

  return (
    <section className="section chapter" id="career" aria-labelledby="career-title">
      <div className="panel split" data-stop="career" data-reveal="left">
        <Heading id="career-title">A career built close to the work.</Heading>
        <ol className={styles.index}>
          {experience.items.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`} aria-current={current === item.id ? "true" : undefined}>
                <time>{item.period}</time>
                {item.company}
              </a>
            </li>
          ))}
        </ol>
      </div>

      <ol className={styles.jobs}>
        {experience.items.map((item, index) => (
          <li key={item.id} id={item.id} data-stop={item.id} data-reveal="right" className="panel split" ref={(el) => { jobs.current[index] = el; }}>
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
              <details>
                <summary>
                  Responsibilities and outcomes <Icon name="chevronDown" size={16} />
                </summary>
                <h4>Responsibilities</h4>
                <ul>{item.responsibilities.map((text) => <li key={text}>{text}</li>)}</ul>
                <h4>Achievements</h4>
                <ul>{item.achievements.map((text) => <li key={text}>{text}</li>)}</ul>
              </details>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
