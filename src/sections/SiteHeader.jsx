import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Icon from "../components/Icon";
import { profile } from "../data/profile";
import styles from "./SiteHeader.module.scss";

const LINKS = [
  ["#career", "Experience"],
  ["#projects", "Projects"],
  ["#expertise", "Expertise"],
  ["#showcase", "BIM model"],
  ["#contact", "Contact"],
];

export default function SiteHeader({ active, inert }) {
  const [open, setOpen] = useState(false);
  const listRef = useRef(null);

  // One gold indicator glides under the current section's link (desktop): measure that link.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const place = () => {
      const link = list.querySelector("a[aria-current]");
      list.dataset.indicator = link ? "on" : "off";
      if (!link) return;
      const box = link.getBoundingClientRect();
      list.style.setProperty("--ind-x", `${box.left - list.getBoundingClientRect().left}px`);
      list.style.setProperty("--ind-w", `${box.width}px`);
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(list);
    return () => resize.disconnect();
  }, [active]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={styles.header} inert={inert}>
      <a className={styles.brand} href="#top" aria-label={`${profile.name}, back to top`}>
        <span className={styles.mark} aria-hidden="true">TK</span>
        <span className={styles.name}>{profile.name}</span>
      </a>
      <nav className={styles.nav} data-open={open || undefined} aria-label="Main">
        <ul id="main-menu" ref={listRef}>
          {LINKS.map(([href, label]) => (
            <li key={href}>
              <a href={href} aria-current={active === href.slice(1) ? "location" : undefined} onClick={() => setOpen(false)}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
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
        <Icon key={open ? "close" : "menu"} name={open ? "close" : "menu"} size={22} />
      </button>
    </header>
  );
}
