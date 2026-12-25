// Section heading whose words rise into place one by one when its [data-reveal] block arrives.
export default function Heading({ id, children }) {
  return (
    <h2 id={id} className="section-title">
      {children.split(" ").map((word, i) => (
        <span key={i} className="word" style={{ "--w": i }}>
          <span>{word}</span>{" "}
        </span>
      ))}
    </h2>
  );
}
