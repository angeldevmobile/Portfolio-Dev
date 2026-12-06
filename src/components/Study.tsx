import React from 'react';
import { FaExternalLinkAlt, FaGraduationCap } from 'react-icons/fa';
import { certifications, degree } from '../data/education';
import { useLang } from '../i18n/LanguageContext';
import './css/Study.css';

const Study = () => {
  const { t, ui } = useLang();

  return (
    <section className="study-section">
      {/* Background */}
      <div className="study-bg-grid" />
      <div className="study-bg-orb study-bg-orb-1" />
      <div className="study-bg-orb study-bg-orb-2" />

      {/* Header */}
      <div className="study-header">
        <div className="study-header-badge">
          <FaGraduationCap size={12} />
          {ui.study.badge}
        </div>
        <h2 className="study-title">
          {ui.study.title.pre} <span className="study-gradient-text">{ui.study.title.grad}</span>
        </h2>
        <p className="study-subtitle">{ui.study.subtitle}</p>
      </div>

      {/* Degree */}
      <article className="edu-degree" style={{ '--edu-color': degree.color } as React.CSSProperties}>
        <div className="edu-logo">
          <img src={degree.logo} alt={degree.school} />
        </div>

        <div className="edu-degree-body">
          <span className="edu-kicker">{t(degree.level)}</span>
          <h3 className="edu-degree-title">{t(degree.title)}</h3>
          <p className="edu-degree-school">
            {degree.school} <span>· {degree.location}</span>
          </p>
          <p className="edu-degree-desc">{t(degree.summary)}</p>
          <div className="edu-skills">
            {t(degree.skills).map((skill) => (
              <span key={skill} className="edu-skill">
                {skill}
              </span>
            ))}
          </div>
        </div>

        <div className="edu-degree-aside">
          <span className="edu-period">{degree.period}</span>
          <span className="edu-status edu-status--done">{t(degree.status)}</span>
          <a href={degree.url} target="_blank" rel="noopener noreferrer" className="edu-link">
            {degree.urlLabel} <FaExternalLinkAlt aria-hidden />
          </a>
        </div>
      </article>

      {/* Certifications */}
      <div className="edu-certs-block">
        <div className="edu-certs-head">
          <h3 className="edu-certs-title">{ui.study.certifications}</h3>
          <span className="edu-certs-count">{certifications.length}</span>
        </div>

        <div className="edu-certs">
          {certifications.map((cert) => {
            const Icon = cert.icon;
            return (
              <article
                key={cert.name}
                className="edu-cert"
                style={{ '--edu-color': cert.color } as React.CSSProperties}
              >
                <div className="edu-cert-top">
                  <div className="edu-logo" role="img" aria-label={cert.issuer}>
                    {cert.logo ? <img src={cert.logo} alt="" /> : Icon && <Icon />}
                  </div>
                </div>

                <h4 className="edu-cert-name">{cert.name}</h4>
                <p className="edu-cert-issuer">{cert.issuer}</p>
                {cert.detail && <p className="edu-cert-detail">{t(cert.detail)}</p>}

                <div className="edu-skills">
                  {cert.skills.map((skill) => (
                    <span key={skill} className="edu-skill">
                      {skill}
                    </span>
                  ))}
                </div>

                {cert.url && (
                  <div className="edu-cert-foot">
                    <a href={cert.url} target="_blank" rel="noopener noreferrer" className="edu-link">
                      {ui.study.verify} <FaExternalLinkAlt aria-hidden />
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Study;
