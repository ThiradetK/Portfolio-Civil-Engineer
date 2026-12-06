import Icon from "../components/Icon";
import { profile } from "../data/profile";
import { socials } from "../data/socials";
import styles from "./Contact.module.scss";

const LABEL = { email: () => profile.email, phone: () => profile.phone };

export default function Contact() {
  return (
    <section className="section" id="contact" aria-labelledby="contact-title">
      <div className="card">
        <p className="eyebrow">06 · Contact</p>
        <h2 id="contact-title" className="section-title">Build something that holds up.</h2>
        <p className="lead">
          <span className={styles.live} aria-hidden="true" />
          Open to project engineering, project controls and civil works roles.
        </p>
        <ul className={styles.links}>
          {socials.map((social) => (
            <li key={social.id}>
              <a
                href={social.url}
                target={social.id === "linkedin" ? "_blank" : undefined}
                rel={social.id === "linkedin" ? "noreferrer" : undefined}
              >
                <Icon name={social.icon} size={20} />
                <span>
                  <small>{social.label}</small>
                  {LABEL[social.id]?.() ?? "View profile"}
                </span>
                <Icon name="arrowUpRight" size={18} />
              </a>
            </li>
          ))}
        </ul>
        <a className="btn btn--primary" href={profile.resumeUrl} target="_blank" rel="noreferrer">
          <Icon name="download" size={18} />
          Download résumé
        </a>
      </div>
      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <a href="#top">Back to top</a>
      </footer>
    </section>
  );
}
