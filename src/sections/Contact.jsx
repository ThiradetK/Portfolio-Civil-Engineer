import Heading from "../components/Heading";
import Icon from "../components/Icon";
import { profile } from "../data/profile";
import { socials } from "../data/socials";
import styles from "./Contact.module.scss";

const LABEL = { email: () => profile.email, phone: () => profile.phone };

export default function Contact() {
  return (
    <section className={`section ${styles.contact}`} id="contact" data-stop="contact" aria-labelledby="contact-title">
      <div className="panel side-left" data-reveal="left">
        <Heading id="contact-title">Build something that holds up.</Heading>
        <p className="lead">
          <span className={styles.live} aria-hidden="true" />
          Open to project engineering, project controls and civil works roles.
        </p>
        <a className="btn btn--primary" href={profile.resumeUrl} target="_blank" rel="noreferrer">
          <Icon name="download" size={18} />
          Download résumé
        </a>
      </div>
      <ul className={`panel side-right ${styles.links}`} data-reveal="right">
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
      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <a href="#top">Back to top</a>
      </footer>
    </section>
  );
}
