import { lessons } from "../data/lessons";
import styles from "./Lessons.module.scss";

export default function Lessons() {
  return (
    <section className="section" id="lessons" aria-labelledby="lessons-title">
      <div className="card">
        <p className="eyebrow">05 · Field lessons</p>
        <h2 id="lessons-title" className="section-title">{lessons.title}.</h2>
        <p className="lead">{lessons.subtitle}</p>
        <ol className={styles.steps}>
          {lessons.nodes.map((node) => (
            <li key={node.id}>
              <h3>{node.label}</h3>
              <p>{node.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
