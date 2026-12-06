import { useEffect, useState } from "react";
import Icon from "../components/Icon";
import { profile } from "../data/profile";
import { motionReduced, onMotionChange, setMotionReduced } from "../motion";
import styles from "./SiteHeader.module.scss";

const LINKS = [
  ["#career", "Experience"],
  ["#projects", "Projects"],
  ["#expertise", "Expertise"],
  ["#showcase", "BIM model"],
  ["#contact", "Contact"],
];

export default function SiteHeader({ active }) {
  const [open, setOpen] = useState(false);
  const [reduced, setReduced] = useState(motionReduced);

  useEffect(() => onMotionChange(setReduced), []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={styles.header}>
      <a className={styles.brand} href="#top" aria-label={`${profile.name}, back to top`}>
        <span className={styles.mark} aria-hidden="true">TK</span>
        <span className={styles.name}>{profile.name}</span>
      </a>
      <nav className={styles.nav} data-open={open || undefined} aria-label="Main">
        <ul id="main-menu">
          {LINKS.map(([href, label]) => (
            <li key={href}>
              <a href={href} aria-current={active === href.slice(1) ? "location" : undefined} onClick={() => setOpen(false)}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <button
        type="button"
        className={styles.motionToggle}
        aria-pressed={!reduced}
        title={reduced ? "Turn animations on" : "Turn animations off"}
        onClick={() => setMotionReduced(!reduced)}
      >
        <Icon name="motion" size={18} />
        <span className={styles.motionLabel}>Motion</span>
        <span className="sr-only">{reduced ? "off" : "on"}</span>
      </button>
      <a className={`btn btn--primary ${styles.resume}`} href={profile.resumeUrl} target="_blank" rel="noreferrer">
        <Icon name="download" size={18} />
        Résumé
      </a>
      <button
        className={styles.menuButton}
        type="button"
        aria-expanded={open}
        aria-controls="main-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name={open ? "close" : "menu"} size={22} />
      </button>
    </header>
  );
}
