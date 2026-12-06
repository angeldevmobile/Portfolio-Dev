import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FaExternalLinkAlt, FaGithub, FaLinkedin, FaLock, FaProductHunt, FaTimes } from "react-icons/fa";
import { useLang } from "../i18n/LanguageContext";
import { PACKAGES_PUBLISHED, getProject, projects } from "../data/projects";
import { AI_MODEL_COUNT } from "../data/skills";
import { roles } from "../data/experience";
import { certifications, degree } from "../data/education";
import { profile } from "../data/profile";
import { formatDate, formatDuration, formatPeriod } from "../data/dates";
import { useWorld } from "./state";
import { LAKE_STATION, STATION_ZONES, type StationKind } from "./layout";
import { zones } from "./zones";
import { firstYear, techCount, zoneSummary } from "./zoneInfo";

/*
 * The terminal's holographic panel (DOM, over the canvas). Content comes
 * straight from src/data, same as the simple site. Also owns the keyboard:
 * E opens the terminal you stand next to, Esc closes it.
 */
export const useTerminalKeys = () => {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			// Typing in the contact form is just typing
			const el = e.target as HTMLElement | null;
			if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) {
				if (e.code === "Escape") el.blur();
				return;
			}
			const { nearTerminal, openTerminal, setOpenTerminal, overview, setOverview, entered } = useWorld.getState();
			if (!entered) return;
			if (e.code === "KeyM") setOverview(!overview);
			else if (e.code === "Escape" && overview) setOverview(false);
			else if (e.code === "KeyE" && nearTerminal && !openTerminal && !overview) setOpenTerminal(nearTerminal);
			else if (e.code === "Escape" && openTerminal) setOpenTerminal(null);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);
};

/* ---------- Project ---------- */

const ProjectBody: React.FC<{ projectId: string }> = ({ projectId }) => {
	const { lang, ui } = useLang();
	const project = getProject(projectId);
	if (!project) return null;
	const t = ui.world.terminal;
	return (
		<>
			{project.images[0] && (
				<figure className="holo-shot">
					<img src={project.images[0].src} alt={project.images[0].alt[lang]} loading="lazy" />
				</figure>
			)}

			<p className="holo-summary">{project.summary[lang]}</p>

			<dl className="holo-meta">
				<div>
					<dt>{t.period}</dt>
					<dd>{formatPeriod(project.period, lang)}</dd>
				</div>
			</dl>

			<h3 className="holo-h">{t.highlights}</h3>
			<ul className="holo-list">
				{project.highlights[lang].map((h) => (
					<li key={h}>{h}</li>
				))}
			</ul>

			<h3 className="holo-h">{t.stack}</h3>
			<ul className="holo-chips">
				{project.stack.map((s) => (
					<li key={s}>{s}</li>
				))}
			</ul>

			{(project.links.length > 0 || project.privateRepo) && (
				<>
					<h3 className="holo-h">{t.links}</h3>
					<div className="holo-links">
						{project.links.map((l) => (
							<a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
								{l.label[lang]} <FaExternalLinkAlt aria-hidden />
							</a>
						))}
						{project.privateRepo && (
							<span className="holo-private" title={ui.projects.privateRepoTitle}>
								<FaLock aria-hidden /> {ui.projects.privateRepo}
							</span>
						)}
					</div>
				</>
			)}
		</>
	);
};

/* ---------- Experience: every role, newest first ---------- */

const ExperienceBody: React.FC = () => {
	const { lang, ui } = useLang();
	return (
		<>
			<h3 className="holo-h">{ui.world.terminal.roles}</h3>
			<ol className="holo-roles">
				{roles.map((r) => {
					const duration = formatDuration(r.start, r.end, lang);
					return (
						<li key={r.id} className="holo-role" style={{ "--role": r.color } as React.CSSProperties}>
							<p className="holo-role-title">{r.title[lang]}</p>
							<p className="holo-role-meta">
								{r.companyUrl ? (
									<a href={r.companyUrl} target="_blank" rel="noopener noreferrer">
										{r.company}
									</a>
								) : (
									r.company
								)}
								{" · "}
								{formatDate(r.start, lang)} – {formatDate(r.end, lang)}
								{duration && ` · ${duration}`}
							</p>
							<p className="holo-summary">{r.summary[lang]}</p>
							<ul className="holo-list">
								{r.highlights[lang].map((h) => (
									<li key={h}>{h}</li>
								))}
							</ul>
							<ul className="holo-chips">
								{r.skills.map((s) => (
									<li key={s}>{s}</li>
								))}
							</ul>
						</li>
					);
				})}
			</ol>
		</>
	);
};

/* ---------- Education: the degree, then certificates you can verify ---------- */

const EducationBody: React.FC = () => {
	const { lang, ui } = useLang();
	const t = ui.world.terminal;
	return (
		<>
			<h3 className="holo-h">{t.degree}</h3>
			<div className="holo-card">
				<img className="holo-logo" src={degree.logo} alt="" loading="lazy" />
				<div>
					<p className="holo-role-title">{degree.title[lang]}</p>
					<p className="holo-role-meta">
						<a href={degree.url} target="_blank" rel="noopener noreferrer">
							{degree.school}
						</a>
						{` · ${degree.location}`}
					</p>
					<p className="holo-role-meta">
						{degree.period} · <span className="holo-accent">{degree.status[lang]}</span>
					</p>
				</div>
			</div>
			<p className="holo-summary">{degree.summary[lang]}</p>
			<ul className="holo-chips">
				{degree.skills[lang].map((s) => (
					<li key={s}>{s}</li>
				))}
			</ul>

			<h3 className="holo-h">{t.certifications}</h3>
			<ul className="holo-certs">
				{certifications.map((c) => {
					const Icon = c.icon;
					return (
						<li key={c.name} className="holo-card">
							{c.logo ? (
								<img className="holo-logo" src={c.logo} alt="" loading="lazy" />
							) : Icon ? (
								<span className="holo-logo holo-logo--icon" aria-hidden>
									<Icon />
								</span>
							) : null}
							<div>
								<p className="holo-cert-name">{c.name}</p>
								<p className="holo-role-meta">
									{c.issuer}
									{c.detail && ` · ${c.detail[lang]}`}
								</p>
								{c.url && (
									<a className="holo-verify" href={c.url} target="_blank" rel="noopener noreferrer">
										{t.verify} <FaExternalLinkAlt aria-hidden />
									</a>
								)}
							</div>
						</li>
					);
				})}
			</ul>
		</>
	);
};

/* ---------- Contact: the same form as the simple site, same endpoint ---------- */

const ContactBody: React.FC = () => {
	const { ui } = useLang();
	const c = ui.contact;
	const [form, setForm] = useState({ name: "", email: "", message: "" });
	const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
	const [sending, setSending] = useState(false);

	const change = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
		setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

	const submit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setSending(true);
		setStatus(null);
		try {
			const res = await fetch("/api/send-email", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(form),
			});
			if (res.ok) {
				setStatus({ type: "success", text: c.success });
				setForm({ name: "", email: "", message: "" });
			} else {
				setStatus({ type: "error", text: c.error });
			}
		} catch {
			setStatus({ type: "error", text: c.serverError });
		} finally {
			setSending(false);
		}
	};

	return (
		<>
			<p className="holo-summary">{c.subtitle}</p>
			<h3 className="holo-h">{ui.world.terminal.sendTitle}</h3>
			<form className="holo-form" onSubmit={submit}>
				<label>
					<span>{c.name}</span>
					<input name="name" value={form.name} onChange={change} placeholder={c.namePh} autoComplete="name" required />
				</label>
				<label>
					<span>{c.email}</span>
					<input
						name="email"
						type="email"
						value={form.email}
						onChange={change}
						placeholder={c.emailPh}
						autoComplete="email"
						required
					/>
				</label>
				<label>
					<span>{c.message}</span>
					<textarea name="message" value={form.message} onChange={change} placeholder={c.messagePh} rows={4} required />
				</label>
				<button type="submit" className="holo-send" disabled={sending}>
					{sending ? c.sending : c.send}
				</button>
				{status && (
					<p className={`holo-status holo-status--${status.type}`} role="status">
						{status.text}
					</p>
				)}
			</form>

			<h3 className="holo-h">{ui.world.terminal.elsewhere}</h3>
			<div className="holo-links">
				<a href={profile.links.github} target="_blank" rel="noopener noreferrer">
					<FaGithub className="holo-brand" aria-hidden /> GitHub
				</a>
				<a href={profile.links.linkedin} target="_blank" rel="noopener noreferrer">
					<FaLinkedin className="holo-brand" aria-hidden /> LinkedIn
				</a>
				<a href={profile.links.productHunt} target="_blank" rel="noopener noreferrer">
					<FaProductHunt className="holo-brand" aria-hidden /> Product Hunt
				</a>
			</div>
		</>
	);
};

/* ---------- Data lake: the numbers, and each project as a stream ---------- */

const LakeBody: React.FC = () => {
	const { lang, ui } = useLang();
	const l = ui.world.lake;
	const stats = [
		{ value: projects.length, label: l.projects },
		{ value: projects.filter((p) => p.tone === "live").length, label: l.live },
		{ value: techCount(), label: l.tech },
		{ value: new Date().getFullYear() - firstYear(), label: l.years },
		{ value: PACKAGES_PUBLISHED, label: l.packages },
		{ value: AI_MODEL_COUNT, label: l.models },
	];
	return (
		<>
			<dl className="holo-stats">
				{stats.map((s) => (
					<div key={s.label}>
						<dd>{s.value}</dd>
						<dt>{s.label}</dt>
					</div>
				))}
			</dl>

			<h3 className="holo-h">{l.streams}</h3>
			<p className="holo-streams-hint">{l.streamsHint}</p>
			<ul className="holo-streams">
				{projects.map((p) => (
					<li key={p.id}>
						<div className="holo-stream-head">
							<span className={`holo-stream-dot holo-stream-dot--${p.tone}`} aria-hidden />
							<strong>{p.title}</strong>
							<span className="holo-stream-status">{p.status[lang]}</span>
						</div>
						{p.metrics?.length ? (
							<p className="holo-stream-metrics">
								{p.metrics.map((m) => (
									<span key={m.label.en}>
										<b>{m.value}</b> {m.label[lang]}
									</span>
								))}
							</p>
						) : (
							<p className="holo-stream-metrics">{p.tagline[lang]}</p>
						)}
					</li>
				))}
			</ul>
		</>
	);
};

/* ---------- The panel ---------- */

const HoloTerminal: React.FC = () => {
	const { lang, ui } = useLang();
	const open = useWorld((s) => s.openTerminal);
	const close = () => useWorld.getState().setOpenTerminal(null);
	const closeBtn = useRef<HTMLButtonElement>(null);
	const zone = open && STATION_ZONES.includes(open) ? zones.find((z) => z.id === open) : undefined;
	const kind: StationKind | undefined = open === LAKE_STATION ? "lake" : zone?.kind;
	const id = open && kind ? open : undefined;
	const info = id ? zoneSummary(id, lang, ui) : undefined;

	useEffect(() => {
		if (open) closeBtn.current?.focus();
	}, [open]);

	return (
		<AnimatePresence>
			{id && info && (
				<motion.aside
					key={id}
					className="holo-terminal"
					role="dialog"
					aria-modal="false"
					aria-labelledby="holo-title"
					initial={{ opacity: 0, x: 40, scale: 0.97 }}
					animate={{ opacity: 1, x: 0, scale: 1 }}
					exit={{ opacity: 0, x: 40, scale: 0.97 }}
					transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}>
					<header className="holo-bar">
						<span className="holo-dot" aria-hidden />
						<span className="holo-path">zone://{id}</span>
						<span className="holo-online">{ui.world.terminal.online}</span>
						<button ref={closeBtn} type="button" className="holo-close" onClick={close} aria-label={ui.world.terminal.close}>
							<FaTimes aria-hidden />
						</button>
					</header>

					<div className="holo-body">
						<p className="holo-kind">{info.subtitle}</p>
						<h2 id="holo-title" className="holo-title">
							{info.title}
						</h2>
						<p className="holo-tagline">{info.tagline}</p>

						{kind === "project" && zone?.projectId && <ProjectBody projectId={zone.projectId} />}
						{kind === "experience" && <ExperienceBody />}
						{kind === "education" && <EducationBody />}
						{kind === "contact" && <ContactBody />}
						{kind === "lake" && <LakeBody />}
					</div>

					<footer className="holo-foot">{ui.world.terminal.escHint}</footer>
				</motion.aside>
			)}
		</AnimatePresence>
	);
};

export default HoloTerminal;
