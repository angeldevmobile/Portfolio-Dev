import React from "react";
import {
  FaGithub,
  FaLinkedin,
  FaEnvelope,
  FaArrowUp,
  FaMapMarkerAlt,
  FaExternalLinkAlt,
} from "react-icons/fa";
import { footerProjectLinks, profile, SECTIONS } from "../data/profile";
import { useLang } from "../i18n/LanguageContext";
import "./css/Footer.css";

interface FooterProps {
  setCurrentSection: React.Dispatch<React.SetStateAction<string>>;
}

const Footer: React.FC<FooterProps> = ({ setCurrentSection }) => {
  const { ui } = useLang();
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goTo = (section: string) => {
    setCurrentSection(section);
    scrollToTop();
  };

  return (
    <footer className="footer">
      <div className="footer-glow" />

      <div className="footer-inner">
        {/* Top divider */}
        <div className="footer-divider" />

        <div className="footer-content">
          {/* Brand */}
          <div className="footer-brand">
            <span className="footer-logo">
              <span className="footer-bracket">{"<"}</span>
              <span className="footer-logo-text">Angel</span>
              <span className="footer-dot">.</span>
              <span className="footer-logo-accent">dev</span>
              <span className="footer-bracket">{"/>"}</span>
            </span>
            <p className="footer-tagline">
              {ui.footer.tagline}
            </p>
            <div className="footer-meta">
              <span className="footer-status">
                <span className="footer-status-dot" />
                {ui.footer.open}
              </span>
              <span className="footer-location">
                <FaMapMarkerAlt aria-hidden /> {profile.location}
              </span>
            </div>
          </div>

          {/* Navigation */}
          <nav className="footer-col" aria-label={ui.footer.navAria}>
            <h4 className="footer-col-title">{ui.footer.navigate}</h4>
            <ul className="footer-list">
              {SECTIONS.map((id) => (
                <li key={id}>
                  <button className="footer-link" onClick={() => goTo(id)}>
                    {ui.nav[id]}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Projects */}
          <div className="footer-col">
            <h4 className="footer-col-title">{ui.footer.projects}</h4>
            <ul className="footer-list">
              {footerProjectLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-link">
                    {link.label}
                    <FaExternalLinkAlt className="footer-link-ext" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="footer-bottom">
          <p className="footer-copy">
            © {new Date().getFullYear()} {profile.fullName}. {ui.footer.rights}
          </p>

          <div className="footer-bottom-actions">
            <div className="footer-socials">
              <a
                href={profile.links.github}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-link"
                aria-label="GitHub">
                <FaGithub />
              </a>
              <a
                href={profile.links.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-link"
                aria-label="LinkedIn">
                <FaLinkedin />
              </a>
              {/* Goes to the contact form: the address never ships in the bundle */}
              <button
                className="footer-social-link"
                onClick={() => goTo("contact")}
                aria-label={ui.footer.contact}>
                <FaEnvelope />
              </button>
            </div>

            <button className="footer-top-btn" onClick={scrollToTop} aria-label={ui.footer.backToTop}>
              <FaArrowUp />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
