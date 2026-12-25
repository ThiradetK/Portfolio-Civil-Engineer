import Heading from "../components/Heading";
import { lessons } from "../data/lessons";
import { profile } from "../data/profile";
import styles from "./Lessons.module.scss";

// Drawn as an activity network, the way a construction schedule is: each lesson makes the next possible.
// Column (stage) and row (of two; "both" = as tall as the two) follow `children` in the data.
const PLACE = {
  "site-start": [1, "both"],
  coordination: [2, 1],
  "technical-clarity": [2, 2],
  documentation: [3, 1],
  systems: [3, 2],
  "project-controls": [4, 1],
  leadership: [4, 2], // straight below: its link is drawn in the stylesheet
};
// Links between neighbouring stages in a 100 × 100 box; row centres sit at 25, 50 and 75.
const ROW_Y = { 1: 25, 2: 75, both: 50 };
const LINKS = [1, 2, 3].map((stage) => ({
  stage,
  paths: lessons.nodes
    .filter((node) => PLACE[node.id][0] === stage)
    .flatMap((node) => node.children.map((child) => {
      const from = ROW_Y[PLACE[node.id][1]], to = ROW_Y[PLACE[child][1]];
      return `M0 ${from}H50V${to}H100`;
    })),
}));

export default function Lessons() {
  return (
    <section className="section chapter" id="lessons" data-stop="lessons" aria-labelledby="lessons-title">
      <div className="panel split" data-reveal="left">
        <div>
          <Heading id="lessons-title">{`${lessons.title}.`}</Heading>
          <p className="lead">{lessons.subtitle}</p>
        </div>
        <div className={styles.goals}>
          <h3 className="card-label">What I am working on</h3>
          <p>{profile.bio.shortTermGoal}</p>
          <h3 className="card-label">Where it leads</h3>
          <p>{profile.bio.longTermVision}</p>
        </div>
      </div>
      <div className={styles.network} data-reveal="up">
        <ol>
          {lessons.nodes.map((node) => {
            const [stage, row] = PLACE[node.id];
            return (
              <li key={node.id} style={{ "--stage": stage, "--col": stage * 2 - 1, "--row": row === "both" ? "1 / span 2" : row }}>
                <h3>{node.label}</h3>
                <p>{node.description}</p>
              </li>
            );
          })}
        </ol>
        {LINKS.map(({ stage, paths }) => (
          <svg key={stage} viewBox="0 0 100 100" preserveAspectRatio="none" style={{ "--stage": stage, gridColumn: stage * 2 }} aria-hidden="true">
            {paths.map((d) => <path key={d} d={d} pathLength="1" />)}
          </svg>
        ))}
      </div>
    </section>
  );
}
