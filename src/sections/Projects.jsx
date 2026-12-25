import ChapterIndex from "../components/ChapterIndex";
import Heading from "../components/Heading";
import Icon from "../components/Icon";
import { projects } from "../data/projects";
import styles from "./Projects.module.scss";

const STORY = [["Problem", "problem"], ["Approach", "solution"], ["Outcome", "result"]];
const ROWS = projects.items.map(({ id, year, title, role }) => ({ id, when: year, title, note: role }));

export default function Projects() {
  return (
    <section className="section chapter" id="projects" aria-labelledby="projects-title">
      <header className="panel split" data-stop="projects" data-reveal="left">
        <div>
          <Heading id="projects-title">Work that taught me how to deliver.</Heading>
          <p className="lead">Different constraints, same job: understand the site, align people, get it built.</p>
        </div>
        <ChapterIndex rows={ROWS} />
      </header>

      {projects.items.map((project) => (
        <article className={styles.project} key={project.id} data-stop={project.id} aria-labelledby={`${project.id}-title`}>
          <div className="panel split" data-reveal="left">
            <div>
              <p className={styles.meta}>{project.year}</p>
              <h3 id={`${project.id}-title`} className={styles.title}>{project.title}</h3>
              <p className={styles.meta}>{project.role}</p>
            </div>
            <div>
              <h4 className="card-label">Objective</h4>
              <p>{project.goal}</p>
              <div className={styles.tags}>
                {project.tech.map((tool) => <span className="tag" key={tool}>{tool}</span>)}
              </div>
            </div>
          </div>
          <div className="panel" data-reveal="right">
            <dl className={styles.story}>
              {STORY.map(([label, key]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{project[key]}</dd>
                </div>
              ))}
            </dl>
            <details>
              <summary>
                Project system, constraints and lessons <Icon name="chevronDown" size={16} />
              </summary>
              <p><strong>Project system.</strong> {project.architecture}</p>
              <h4>Constraints</h4>
              <ul>{project.challenges.map((text) => <li key={text}>{text}</li>)}</ul>
              <h4>Lessons</h4>
              <ul>{project.lessons.map((text) => <li key={text}>{text}</li>)}</ul>
            </details>
          </div>
        </article>
      ))}
    </section>
  );
}
