import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { TOUR, createTour } from "../building/tour";
import styles from "./TourBar.module.scss";

const { rooms } = createTour(TOUR);
const noteOf = (room) => rooms.find((item) => item.room === room)?.note;

// The walk through the building: where you are, how far along, and walking on by itself or by hand.
export default function TourBar({ stage }) {
  const track = useRef(null);
  const [{ room, playing }, setWalk] = useState({ room: rooms[0].room, playing: true });

  // The stage reports every frame: the slider moves without React, only a new room or a stop re-renders.
  useEffect(() => {
    const view = stage.current;
    view?.watchTour((walk) => {
      track.current.value = walk.t;
      track.current.parentElement.style.setProperty("--fill", walk.t);
      setWalk((before) => (before.room === walk.room && before.playing === walk.playing ? before : { room: walk.room, playing: walk.playing }));
    });
    return () => view?.watchTour(null);
  }, [stage]);

  return (
    <div className={styles.tour}>
      <button type="button" className={`btn ${styles.play}`} aria-label={playing ? "Stop walking" : "Walk on"} onClick={() => stage.current?.playTour(!playing)}>
        <Icon name={playing ? "pause" : "play"} size={20} />
      </button>
      <p className={styles.room} key={room} aria-live="polite">
        <strong>{room}</strong>
        <span>{noteOf(room)}</span>
      </p>
      <div className={styles.track}>
        <input
          ref={track}
          type="range"
          min="0"
          max="1"
          step="0.001"
          defaultValue="0"
          aria-label="Along the walk"
          aria-valuetext={room}
          onInput={(event) => stage.current?.scrubTour(Number(event.target.value))}
        />
        {rooms.slice(1).map((item) => <i key={item.from} style={{ left: `${item.from * 100}%` }} />)}
      </div>
      <p className={styles.hint}>Scroll to walk, drag to look round</p>
    </div>
  );
}
