import React, { useRef, useState, useEffect, useCallback } from "react";
import {
  AI_MODEL_COUNT,
  CORE_SKILLS,
  interests,
  skillCategories,
  softSkills,
} from "../data/skills";
import { projects } from "../data/projects";
import type { SoftSkill } from "../data/types";
import { useLang } from "../i18n/LanguageContext";
import "./css/Skills.css";

/* ═══════════════════════════════════════════
   ANIMATED COUNTER HOOK
   ═══════════════════════════════════════════ */

const useCounter = (target: number, isVisible: boolean, duration: number = 1500) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isVisible) return;

    let startTime: number;
    let animId: number;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * target));
      if (progress < 1) {
        animId = requestAnimationFrame(animate);
      }
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [target, isVisible, duration]);

  return count;
};

/* ═══════════════════════════════════════════
   FLOATING PARTICLES COMPONENT
   ═══════════════════════════════════════════ */

interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  color: string;
  duration: number;
  delay: number;
}

const FloatingParticles: React.FC = () => {
  const [particles] = useState<Particle[]>(() => {
    const colors = ['#a855f7', '#3b82f6', '#06b6d4', '#22c55e', '#f59e0b', '#ec4899'];
    return Array.from({ length: 20 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 4 + 1,
      color: colors[Math.floor(Math.random() * colors.length)],
      duration: Math.random() * 10 + 8,
      delay: Math.random() * 5,
    }));
  });

  return (
    <div className="skills-particles">
      {particles.map((p) => (
        <div
          key={p.id}
          className="skills-particle"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
};

/* ═══════════════════════════════════════════
   MAGNETIC HOVER HOOK
   ═══════════════════════════════════════════ */

const useMagneticHover = () => {
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    el.style.transform = `translate(${x * 0.15}px, ${y * 0.15}px) scale(1.05)`;
  }, []);

  const handleMouseLeave = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.currentTarget.style.transform = 'translate(0, 0) scale(1)';
  }, []);

  return { handleMouseMove, handleMouseLeave };
};

/* ═══════════════════════════════════════════
   SOFT SKILL CARD
   ═══════════════════════════════════════════ */

const SoftSkillCard: React.FC<{
  skill: SoftSkill;
  index: number;
  isVisible: boolean;
}> = ({ skill, index, isVisible }) => {
  const magnetic = useMagneticHover();
  const { t } = useLang();
  const Icon = skill.icon;

  return (
    <div
      className={`soft-skill-card ${isVisible ? 'visible' : ''}`}
      style={{
        '--ss-index': index,
        '--ss-color': skill.color,
      } as React.CSSProperties}
      onMouseMove={magnetic.handleMouseMove}
      onMouseLeave={magnetic.handleMouseLeave}
    >
      <div className="soft-skill-inner">
        <div className="soft-skill-icon-ring">
          <div className="soft-skill-icon" style={{ color: skill.color }}>
            <Icon />
          </div>
        </div>
        <h4 className="soft-skill-name">{t(skill.name)}</h4>
        <p className="soft-skill-desc">{t(skill.description)}</p>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════
   MAIN SKILLS COMPONENT
   ═══════════════════════════════════════════ */

const Skills: React.FC = () => {
  const { t, ui } = useLang();
  const usedIn = (list: string[]) => list.map((x) => (x === "*" ? ui.skills.everyProject : x));
  const [headerVisible, setHeaderVisible] = useState(false);
  const [statsVisible, setStatsVisible] = useState(false);
  const [coreVisible, setCoreVisible] = useState(false);
  const [moreVisible, setMoreVisible] = useState(false);
  const [softVisible, setSoftVisible] = useState(false);
  const [interestsVisible, setInterestsVisible] = useState(false);

  const headerRef = useRef<HTMLDivElement>(null);
  const statsRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const softRef = useRef<HTMLDivElement>(null);
  const interestsRef = useRef<HTMLDivElement>(null);

  // Animated counters
  const coreCount = useCounter(CORE_SKILLS.length, statsVisible, 1400);
  const projectCount = useCounter(projects.length, statsVisible, 1500);
  const aiModels = useCounter(AI_MODEL_COUNT, statsVisible, 1200);
  const yearsExp = useCounter(2, statsVisible, 1000);

  useEffect(() => {
    const options = { threshold: 0.15, rootMargin: "0px 0px -50px 0px" };

    // Each block flips its own flag the first time it scrolls into view
    const watch = (
      el: HTMLElement | null,
      setVisible: (v: boolean) => void,
      opts: IntersectionObserverInit = options,
    ) => {
      if (!el) return null;
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) setVisible(true); });
      }, opts);
      obs.observe(el);
      return obs;
    };

    const observers = [
      watch(headerRef.current, setHeaderVisible),
      watch(statsRef.current, setStatsVisible, { threshold: 0.3 }),
      watch(coreRef.current, setCoreVisible),
      watch(moreRef.current, setMoreVisible),
      watch(softRef.current, setSoftVisible),
      watch(interestsRef.current, setInterestsVisible),
    ];

    return () => observers.forEach((o) => o?.disconnect());
  }, []);

  return (
    <section className="skills-section">
      {/* Background effects */}
      <div className="skills-bg-grid" />
      <div className="skills-bg-orb skills-orb-1" />
      <div className="skills-bg-orb skills-orb-2" />
      <div className="skills-bg-orb skills-orb-3" />
      <FloatingParticles />

      {/* ═══ HEADER ═══ */}
      <div ref={headerRef} className={`skills-header ${headerVisible ? "visible" : ""}`}>
        <div className="skills-header-badge">
          <span className="skills-badge-dot" />
          {ui.skills.badge}
        </div>
        <h2 className="skills-title">
          {ui.skills.title.pre} <span className="skills-gradient-text">{ui.skills.title.grad}</span>
        </h2>
        <p className="skills-subtitle">
          {ui.skills.subtitle}
        </p>
      </div>

      {/* ═══ STATS BAR ═══ */}
      <div ref={statsRef} className={`skills-stats ${statsVisible ? 'visible' : ''}`}>
        <div className="skills-stat-item">
          <span className="stat-number">{coreCount}</span>
          <span className="stat-label">{ui.skills.statCore}</span>
        </div>
        <div className="skills-stat-divider" />
        <div className="skills-stat-item">
          <span className="stat-number">{projectCount}+</span>
          <span className="stat-label">{ui.skills.statProjects}</span>
        </div>
        <div className="skills-stat-divider" />
        <div className="skills-stat-item">
          <span className="stat-number">{aiModels}</span>
          <span className="stat-label">{ui.skills.statModels}</span>
        </div>
        <div className="skills-stat-divider" />
        <div className="skills-stat-item">
          <span className="stat-number">{yearsExp}+</span>
          <span className="stat-label">{ui.skills.statYears}</span>
        </div>
      </div>

      {/* ═══ CORE STACK ═══ */}
      <div ref={coreRef} className="skills-core">
        <div className="skills-block-head">
          <h3 className="skills-block-title">{ui.skills.coreTitle}</h3>
          <p className="skills-block-sub">{ui.skills.coreSub}</p>
        </div>

        <ul className="core-grid">
          {CORE_SKILLS.map((skill, idx) => {
            const CoreIcon = skill.core!.icon;
            return (
            <li
              key={skill.name}
              className={`core-tile ${coreVisible ? "visible" : ""}`}
              style={{
                '--skill-color': skill.core?.color,
                '--skill-index': idx,
              } as React.CSSProperties}
            >
              <span className="core-icon" aria-hidden><CoreIcon /></span>
              <span className="core-text">
                <span className="core-name">{skill.name}</span>
                {skill.usedIn && (
                  <span className="core-used" title={usedIn(skill.usedIn).join(" · ")}>
                    {usedIn(skill.usedIn).join(" · ")}
                  </span>
                )}
              </span>
            </li>
            );
          })}
        </ul>
      </div>

      {/* ═══ ALSO WORKED WITH ═══ */}
      <div ref={moreRef} className={`skills-more ${moreVisible ? "visible" : ""}`}>
        <h3 className="skills-block-title">{ui.skills.moreTitle}</h3>
        <dl className="more-list">
          {skillCategories.map((category) => {
            const rest = category.skills.filter((s) => !s.core);
            return (
              <div
                key={category.title.en}
                className="more-row"
                style={{
                  '--cat-color-1': category.gradient[0],
                  '--cat-color-2': category.gradient[1],
                } as React.CSSProperties}
              >
                <dt className="more-cat">{t(category.title)}</dt>
                <dd className="more-items">
                  {rest.map((skill) => (
                    <span
                      key={skill.name}
                      className="more-item"
                      title={skill.usedIn ? `${ui.skills.usedIn} ${usedIn(skill.usedIn).join(", ")}` : undefined}
                    >
                      {skill.name}
                    </span>
                  ))}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>

      {/* ═══ SOFT SKILLS ═══ */}
      <div ref={softRef} className={`soft-skills-section ${softVisible ? 'visible' : ''}`}>
        <div className="soft-skills-header">
          <div className="skills-header-badge">
            <span className="skills-badge-dot" style={{ background: '#ec4899' }} />
            {ui.skills.softBadge}
          </div>
          <h2 className="skills-title">
            {ui.skills.softTitle.pre} <span className="skills-gradient-text-pink">{ui.skills.softTitle.grad}</span>
          </h2>
          <p className="skills-subtitle">
            {ui.skills.softSubtitle}
          </p>
        </div>

        <div className="soft-skills-grid">
          {softSkills.map((skill, idx) => (
            <SoftSkillCard
              key={skill.name.en}
              skill={skill}
              index={idx}
              isVisible={softVisible}
            />
          ))}
        </div>
      </div>

      {/* ═══ INTERESTS & HOBBIES ═══ */}
      <div ref={interestsRef} className={`interests-section ${interestsVisible ? 'visible' : ''}`}>
        <div className="interests-header">
          <h3 className="interests-title">
            <span className="interests-emoji">✨</span>
            {ui.skills.interests}
          </h3>
        </div>

        <div className="interests-grid">
          {interests.map((interest, idx) => {
            const InterestIcon = interest.icon;
            return (
            <div
              key={interest.name.en}
              className={`interest-chip ${interestsVisible ? 'visible' : ''}`}
              style={{
                '--int-index': idx,
                '--int-color': interest.color,
              } as React.CSSProperties}
            >
              <span className="interest-emoji">{interest.emoji}</span>
              <span className="interest-icon" style={{ color: interest.color }}>
                <InterestIcon />
              </span>
              <span className="interest-name">{t(interest.name)}</span>
            </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Skills;
