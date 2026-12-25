import styles from "./ChapterIndex.module.scss";

// What a chapter holds, beside its title: when, what and where. Rows with an id lead to their card.
export default function ChapterIndex({ rows }) {
  return (
    <ol className={styles.index}>
      {rows.map(({ id, when, title, note }) => {
        const Row = id ? "a" : "div";
        return (
          <li key={title + when}>
            <Row className={styles.row} href={id && `#${id}`}>
              <time>{when}</time>
              <span>
                <strong>{title}</strong>
                {note}
              </span>
            </Row>
          </li>
        );
      })}
    </ol>
  );
}
