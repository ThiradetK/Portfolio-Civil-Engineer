import { useEffect, useState } from "react";
import Icon from "../components/Icon";
import { experience } from "../data/experience";
import { profile } from "../data/profile";
import { projects } from "../data/projects";
import styles from "./Hero.module.scss";

// Counts 0 → value once the hero card has landed. Screen readers get the final value only.
function CountUp({ value, delay = 700, duration = 1400 }) {
  const [, target, suffix] = String(value).match(/^(\d+)(.*)$/) ?? [null, 0, String(value)];
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(Number(target));
    let frame = 0;
    const start = performance.now() + delay;
    const tick = (now) => {
      const t = Math.min(Math.max((now - start) / duration, 0), 1);
      setShown(Math.round(Number(target) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delay, duration]);

  return (
    <>
      <span aria-hidden="true">{shown}{suffix}</span>
      <span className="sr-only">{value}</span>
    </>
  );
}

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
          {stats.map(([value, label], index) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd><CountUp value={value} delay={700 + index * 150} /></dd>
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
