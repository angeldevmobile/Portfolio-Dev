// Header.tsx
import React, { useState, useEffect } from "react";
import { FaBars, FaTimes, FaGithub, FaMountain } from "react-icons/fa";
import { Link } from "react-router-dom";
import LanguageToggle from "./LanguageToggle";
import { profile, SECTIONS } from "../data/profile";
import { useLang } from "../i18n/LanguageContext";
import { WORLD_ENABLED } from "../config";
import "./css/header.css";

interface HeaderProps {
  setCurrentSection: (section: string) => void;
}

const Header: React.FC<HeaderProps> = ({ setCurrentSection }) => {
  const { ui } = useLang();
  const navItems = SECTIONS.map((id) => ({ id, label: ui.nav[id] }));
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("hero");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "auto";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [menuOpen]);

  const handleNavClick = (section: string) => {
    setCurrentSection(section);
    setActiveSection(section);
    setMenuOpen(false);
  };

  return (
    <>
      <header className={`header ${scrolled ? "header-scrolled" : ""}`}>
        <div className="header-inner">
          {/* Logo */}
          <button className="header-logo" onClick={() => handleNavClick("hero")}>
            <span className="logo-bracket">{"<"}</span>
            <span className="logo-text">Angel</span>
            <span className="logo-dot">.</span>
            <span className="logo-text-accent">dev</span>
            <span className="logo-bracket">{"/>"}</span>
          </button>

          {/* Desktop Nav */}
          <nav className="header-nav">
            {navItems.map((item) => (
              <button
                key={item.id}
                className={`nav-link ${activeSection === item.id ? "nav-link-active" : ""}`}
                onClick={() => handleNavClick(item.id)}
              >
                {item.label}
                {activeSection === item.id && <span className="nav-indicator" />}
              </button>
            ))}
          </nav>

          {/* Right side */}
          <div className="header-right">
            <LanguageToggle />

            {WORLD_ENABLED && (
              <Link to="/" className="header-github-btn header-world-btn" title={ui.header.explore3d}>
                <FaMountain />
                <span className="github-btn-text">3D</span>
              </Link>
            )}

            <a
              href={profile.links.github}
              target="_blank"
              rel="noopener noreferrer"
              className="header-github-btn"
            >
              <FaGithub />
              <span className="github-btn-text">GitHub</span>
            </a>

            {/* Mobile toggle */}
            <button
              className={`header-mobile-toggle ${menuOpen ? "toggle-active" : ""}`}
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={ui.header.toggleMenu}
            >
              {menuOpen ? <FaTimes /> : <FaBars />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <div
        className={`mobile-overlay ${menuOpen ? "mobile-overlay-visible" : ""}`}
        onClick={() => setMenuOpen(false)}
      />

      {/* Mobile Menu Panel */}
      <nav className={`mobile-menu ${menuOpen ? "mobile-menu-open" : ""}`}>
        <div className="mobile-menu-header">
          <button className="header-logo" onClick={() => handleNavClick("hero")}>
            <span className="logo-bracket">{"<"}</span>
            <span className="logo-text">Angel</span>
            <span className="logo-dot">.</span>
            <span className="logo-text-accent">dev</span>
            <span className="logo-bracket">{"/>"}</span>
          </button>
          <button
            className="mobile-close-btn"
            onClick={() => setMenuOpen(false)}
            aria-label={ui.header.closeMenu}
          >
            <FaTimes />
          </button>
        </div>

        <div className="mobile-menu-links">
          {navItems.map((item, index) => (
            <button
              key={item.id}
              className={`mobile-link ${activeSection === item.id ? "mobile-link-active" : ""}`}
              onClick={() => handleNavClick(item.id)}
              style={{ "--link-index": index } as React.CSSProperties}
            >
              <span className="mobile-link-number">0{index + 1}</span>
              <span className="mobile-link-label">{item.label}</span>
              {activeSection === item.id && <span className="mobile-link-indicator" />}
            </button>
          ))}
        </div>

        <div className="mobile-menu-footer">
          <LanguageToggle className="lang-toggle--wide" />
          {WORLD_ENABLED && (
            <Link to="/" className="mobile-github-btn">
              <FaMountain />
              {ui.header.explore3d}
            </Link>
          )}
          <a
            href={profile.links.github}
            target="_blank"
            rel="noopener noreferrer"
            className="mobile-github-btn"
          >
            <FaGithub />
            {ui.header.viewGithub}
          </a>
          <p className="mobile-footer-text">© {new Date().getFullYear()} {profile.fullName}</p>
        </div>
      </nav>
    </>
  );
};

export default Header;
