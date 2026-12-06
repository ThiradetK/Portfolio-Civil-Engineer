import Icon from "../components/Icon";
import { experience } from "../data/experience";
import { profile } from "../data/profile";
import { projects } from "../data/projects";
import styles from "./Hero.module.scss";

export default function Hero() {
  const years = new Date().getFullYear() - profile.careerStartYear;
  const stats = [
    [`${years}+`, "years on site and in project controls"],
    [experience.items.length, "companies"],
    [projects.items.length, "featured projects"],
  ];

  return (
    <section className="section" id="top" aria-labelledby="hero-title">
      <div className={`card ${styles.card}`}>
        <p className="eyebrow">Project Engineer · Project Control · {profile.location}</p>
        <h1 id="hero-title" className={styles.title}>{profile.name}</h1>
        <p className={styles.role}>{profile.title.replaceAll(" | ", " / ")}</p>
        <p className="lead">{profile.tagline}</p>

        <dl className={styles.stats}>
          {stats.map(([value, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <ul className={styles.highlights}>
          {profile.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <div className={styles.actions}>
          <a className="btn btn--primary" href={profile.resumeUrl} target="_blank" rel="noreferrer">
            <Icon name="download" size={18} />
            Download résumé
          </a>
          <a className="btn" href={`mailto:${profile.email}`}>
            <Icon name="mail" size={18} />
            Email me
          </a>
        </div>
      </div>
      <p className={styles.hint}>
        <Icon name="chevronDown" size={16} /> Scroll — the model follows each section
      </p>
    </section>
  );
}
