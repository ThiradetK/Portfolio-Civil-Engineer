import Icon from "../components/Icon";
import { projects } from "../data/projects";
import styles from "./Projects.module.scss";

export default function Projects() {
  return (
    <section className="section section--grow" id="projects" aria-labelledby="projects-title">
      <div className="card">
        <p className="eyebrow">02 · Selected projects</p>
        <h2 id="projects-title" className="section-title">Work that taught me how to deliver.</h2>
        <p className="lead">Different constraints, same job: understand the site, align people, get it built.</p>
      </div>
      {projects.items.map((project) => (
        <article className={`card ${styles.project}`} key={project.id} aria-labelledby={`${project.id}-title`}>
          <p className={styles.meta}>
            {project.year} · {project.role}
          </p>
          <h3 id={`${project.id}-title`} className={styles.title}>{project.title}</h3>
          <dl className={styles.story}>
            <div>
              <dt>Problem</dt>
              <dd>{project.problem}</dd>
            </div>
            <div>
              <dt>Approach</dt>
              <dd>{project.solution}</dd>
            </div>
            <div>
              <dt>Outcome</dt>
              <dd>{project.result}</dd>
            </div>
          </dl>
          <div className={styles.tags}>
            {project.tech.map((tool) => <span className="tag" key={tool}>{tool}</span>)}
          </div>
          <details className={styles.details}>
            <summary>
              Objective, constraints and lessons <Icon name="chevronDown" size={16} />
            </summary>
            <p><strong>Objective.</strong> {project.goal}</p>
            <p><strong>Project system.</strong> {project.architecture}</p>
            <h4>Constraints</h4>
            <ul>{project.challenges.map((text) => <li key={text}>{text}</li>)}</ul>
            <h4>Lessons</h4>
            <ul>{project.lessons.map((text) => <li key={text}>{text}</li>)}</ul>
          </details>
        </article>
      ))}
    </section>
  );
}
