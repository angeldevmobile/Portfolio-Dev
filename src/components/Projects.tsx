import React, { useEffect, useMemo, useRef, useState } from "react";
import {
	AnimatePresence,
	LayoutGroup,
	animate,
	motion,
	useInView,
	useMotionTemplate,
	useMotionValue,
	useReducedMotion,
	useSpring,
	useTransform,
} from "motion/react";
import type { IconType } from "react-icons";
import {
	FaArrowRight,
	FaBook,
	FaCheck,
	FaChevronLeft,
	FaChevronRight,
	FaCopy,
	FaDownload,
	FaExternalLinkAlt,
	FaGithub,
	FaLock,
	FaPlay,
	FaTimes,
} from "react-icons/fa";
import {
	SiAnthropic,
	SiDart,
	SiDocker,
	SiDuckdb,
	SiExpo,
	SiFlutter,
	SiJavascript,
	SiJest,
	SiNextdotjs,
	SiNodedotjs,
	SiNpm,
	SiProducthunt,
	SiPypi,
	SiPython,
	SiRadixui,
	SiReact,
	SiRender,
	SiRust,
	SiSpringboot,
	SiSqlite,
	SiSupabase,
	SiTailwindcss,
	SiTauri,
	SiTurborepo,
	SiTypescript,
	SiVercel,
	SiVite,
	SiWebassembly,
} from "react-icons/si";
import { VscVscode } from "react-icons/vsc";
import "./css/Projects.css";

import fluxLogo from "../assets/projects/flux-logo.png";
import { useLang } from "../i18n/LanguageContext";
import { formatPeriod } from "../data/dates";
import {
	ORION_STDLIB_MODULES,
	PACKAGES_PUBLISHED,
	PRODUCT_COUNT,
	PROJECT_FILTERS,
	projects,
} from "../data/projects";
import type {
	LinkKind,
	Project,
	ProjectFilter,
	ProjectImage,
	StatusTone,
} from "../data/types";

const phBadgeSrc = (postId: string) =>
	`https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=${postId}&theme=dark`;

// Logos propios que no existen en react-icons
const TECH_IMG: Record<string, string> = {
	"Flux API Client": fluxLogo,
};

const TECH: Record<string, { icon: IconType; color: string }> = {
	Rust: { icon: SiRust, color: "#f46623" },
	Tauri: { icon: SiTauri, color: "#ffc131" },
	React: { icon: SiReact, color: "#61dafb" },
	"React Native": { icon: SiReact, color: "#61dafb" },
	TypeScript: { icon: SiTypescript, color: "#3178c6" },
	JavaScript: { icon: SiJavascript, color: "#f7df1e" },
	"Next.js": { icon: SiNextdotjs, color: "#ffffff" },
	Supabase: { icon: SiSupabase, color: "#3fcf8e" },
	Expo: { icon: SiExpo, color: "#ffffff" },
	Flutter: { icon: SiFlutter, color: "#54c5f8" },
	Dart: { icon: SiDart, color: "#29b6f6" },
	Docker: { icon: SiDocker, color: "#2496ed" },
	DuckDB: { icon: SiDuckdb, color: "#fff000" },
	Python: { icon: SiPython, color: "#ffd43b" },
	PyO3: { icon: SiPython, color: "#ffd43b" },
	WebAssembly: { icon: SiWebassembly, color: "#8b7cf6" },
	"wasm-bindgen": { icon: SiWebassembly, color: "#8b7cf6" },
	"Node.js": { icon: SiNodedotjs, color: "#5fa04e" },
	"napi-rs": { icon: SiNodedotjs, color: "#5fa04e" },
	"Spring Boot": { icon: SiSpringboot, color: "#6db33f" },
	Render: { icon: SiRender, color: "#46e3b7" },
	Turborepo: { icon: SiTurborepo, color: "#ef4444" },
	SQLite: { icon: SiSqlite, color: "#74c3f0" },
	"Radix UI": { icon: SiRadixui, color: "#ffffff" },
	Jest: { icon: SiJest, color: "#c21325" },
	Vite: { icon: SiVite, color: "#8a8fff" },
	"Tailwind CSS": { icon: SiTailwindcss, color: "#38bdf8" },
	"Claude API": { icon: SiAnthropic, color: "#d97757" },
	Vercel: { icon: SiVercel, color: "#ffffff" },
	"VS Code API": { icon: VscVscode, color: "#3ea6f0" },
	"Monaco Editor": { icon: VscVscode, color: "#3ea6f0" },
};

const SHIPPED_ON: { label: string; icon: IconType; color: string }[] = [
	{ label: "GitHub Releases", icon: FaGithub, color: "#ffffff" },
	{ label: "Vercel", icon: SiVercel, color: "#ffffff" },
	{ label: "VS Code Marketplace", icon: VscVscode, color: "#3ea6f0" },
	{ label: "crates.io", icon: SiRust, color: "#f46623" },
	{ label: "PyPI", icon: SiPypi, color: "#6aa5e8" },
	{ label: "npm", icon: SiNpm, color: "#cb3837" },
];

const LINK_ICON: Record<LinkKind, IconType> = {
	live: FaExternalLinkAlt,
	github: FaGithub,
	download: FaDownload,
	docs: FaBook,
	play: FaPlay,
	marketplace: VscVscode,
	package: FaExternalLinkAlt,
};

const EASE = [0.16, 1, 0.3, 1] as const;

/* ═══════════════════════════════════════════
   SMALL PIECES
   ═══════════════════════════════════════════ */

const StatusBadge: React.FC<{ status: string; tone: StatusTone }> = ({
	status,
	tone,
}) => (
	<span className={`pj-status pj-status--${tone}`}>
		<span className="pj-status-dot" />
		{status}
	</span>
);

const TechChip: React.FC<{ name: string; large?: boolean }> = ({
	name,
	large,
}) => {
	const tech = TECH[name];
	const Icon = tech?.icon;
	const img = TECH_IMG[name];
	return (
		<span className={`pj-chip ${large ? "pj-chip--lg" : ""}`}>
			{img ? (
				<img src={img} alt="" className="pj-chip-img" aria-hidden />
			) : Icon ? (
				<Icon style={{ color: tech.color }} aria-hidden />
			) : (
				<span className="pj-chip-dot" aria-hidden />
			)}
			{name}
		</span>
	);
};

const CountUp: React.FC<{ to: number; suffix?: string }> = ({
	to,
	suffix = "",
}) => {
	const ref = useRef<HTMLSpanElement>(null);
	const inView = useInView(ref, { once: true });
	const [value, setValue] = useState(0);

	useEffect(() => {
		if (!inView) return;
		const controls = animate(0, to, {
			duration: 1.4,
			ease: EASE,
			onUpdate: (v) => setValue(Math.round(v)),
		});
		return () => controls.stop();
	}, [inView, to]);

	return (
		<span ref={ref}>
			{value}
			{suffix}
		</span>
	);
};

/* Seam no tiene capturas: se muestra un schema .seam real del README */
const SEAM_FIELDS: {
	name: string;
	type: string;
	note?: string;
	comment?: boolean;
}[] = [
	{ name: "id", type: "u64" },
	{ name: "name", type: "String", note: "@min_len(3)" },
	{ name: "contact", type: "String", note: "@format(email)" },
	{ name: "plan", type: "enum { free, pro }" },
	{ name: "nickname", type: "String?", note: "// may be null", comment: true },
	{
		name: "bio",
		type: "optional String",
		note: "// may be absent",
		comment: true,
	},
];

const CodePreview: React.FC<{ large?: boolean }> = ({ large }) => (
	<div className={`pj-code ${large ? "pj-code--lg" : ""}`}>
		<div className="pj-window-bar">
			<span className="pj-dots">
				<i />
				<i />
				<i />
			</span>
			<span className="pj-window-title">user.seam</span>
		</div>
		<pre className="pj-code-body">
			<motion.span
				className="pj-code-line"
				initial={{ opacity: 0, x: -8 }}
				whileInView={{ opacity: 1, x: 0 }}
				viewport={{ once: true }}
				transition={{ duration: 0.4, ease: EASE }}>
				<span className="tk-kw">schema</span>{" "}
				<span className="tk-ty">User</span> {"{"}
			</motion.span>
			{SEAM_FIELDS.map((f, i) => (
				<motion.span
					key={f.name}
					className="pj-code-line"
					initial={{ opacity: 0, x: -8 }}
					whileInView={{ opacity: 1, x: 0 }}
					viewport={{ once: true }}
					transition={{ duration: 0.4, delay: 0.08 * (i + 1), ease: EASE }}>
					{"  "}
					<span className="tk-id">{`${f.name}:`.padEnd(10)}</span>
					<span className="tk-ty">{f.type.padEnd(16)}</span>
					{f.note && (
						<span className={f.comment ? "tk-cm" : "tk-at"}>{f.note}</span>
					)}
				</motion.span>
			))}
			<motion.span
				className="pj-code-line"
				initial={{ opacity: 0 }}
				whileInView={{ opacity: 1 }}
				viewport={{ once: true }}
				transition={{ duration: 0.4, delay: 0.08 * (SEAM_FIELDS.length + 1) }}>
				{"}"}
				<span className="pj-code-caret" />
			</motion.span>
		</pre>
		<div className="pj-code-registries">
			<span>
				<SiRust style={{ color: "#f46623" }} /> crates.io
			</span>
			<span>
				<SiPypi style={{ color: "#6aa5e8" }} /> PyPI
			</span>
			<span>
				<SiNpm style={{ color: "#cb3837" }} /> npm
			</span>
		</div>
	</div>
);

const Crossfade: React.FC<{
	images: ProjectImage[];
	index: number;
	className?: string;
}> = ({ images, index, className = "" }) => {
	const { t } = useLang();
	const img = images[index % images.length];
	return (
		<AnimatePresence initial={false}>
			<motion.img
				key={img.src}
				src={img.src}
				alt={t(img.alt)}
				className={`pj-shot ${className}`}
				loading="lazy"
				draggable={false}
				initial={{ opacity: 0, scale: 1.04 }}
				animate={{ opacity: 1, scale: 1 }}
				exit={{ opacity: 0 }}
				transition={{ duration: 0.7, ease: EASE }}
			/>
		</AnimatePresence>
	);
};

const Preview: React.FC<{ project: Project; frame: number }> = ({
	project,
	frame,
}) => {
	const { t } = useLang();
	if (project.preview === "code") {
		return (
			<div className="pj-preview pj-preview--code">
				<CodePreview />
			</div>
		);
	}

	if (project.preview === "phone") {
		const [main, second, feature] = project.images;
		return (
			<div className="pj-preview pj-preview--phone">
				{feature && (
					<img
						src={feature.src}
						alt=""
						className="pj-phone-feature"
						aria-hidden
						draggable={false}
					/>
				)}
				<div className="pj-phones">
					{second && (
						<div className="pj-phone pj-phone--back">
							<img
								src={second.src}
								alt={t(second.alt)}
								loading="lazy"
								draggable={false}
							/>
						</div>
					)}
					<div className="pj-phone pj-phone--front">
						<img
							src={main.src}
							alt={t(main.alt)}
							loading="lazy"
							draggable={false}
						/>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className={`pj-preview pj-preview--${project.preview}`}>
			<div className="pj-window">
				<div className="pj-window-bar">
					<span className="pj-dots">
						<i />
						<i />
						<i />
					</span>
					{project.preview === "browser" ? (
						<span className="pj-url">
							<FaLock aria-hidden /> {project.previewUrl}
						</span>
					) : (
						<span className="pj-window-title">{project.previewUrl}</span>
					)}
				</div>
				<div className="pj-window-screen">
					<Crossfade images={project.images} index={frame} />
				</div>
			</div>
		</div>
	);
};

/* ═══════════════════════════════════════════
   CARD
   ═══════════════════════════════════════════ */

interface CardProps {
	project: Project;
	size: Project["size"];
	order: number;
	onOpen: (p: Project) => void;
}

const ProjectCard = React.forwardRef<HTMLElement, CardProps>(
	({ project, size, order, onOpen }, ref) => {
		const { t, lang, ui } = useLang();
		const reduceMotion = useReducedMotion();
		const [hovered, setHovered] = useState(false);
		const [frame, setFrame] = useState(0);

		const px = useMotionValue(-600);
		const py = useMotionValue(-600);
		const nx = useMotionValue(0.5);
		const ny = useMotionValue(0.5);
		const rotateX = useSpring(useTransform(ny, [0, 1], [5, -5]), {
			stiffness: 180,
			damping: 18,
		});
		const rotateY = useSpring(useTransform(nx, [0, 1], [-5, 5]), {
			stiffness: 180,
			damping: 18,
		});
		const spotlight = useMotionTemplate`radial-gradient(520px circle at ${px}px ${py}px, var(--pj-spot), transparent 65%)`;

		// En hover, las capturas rotan solas
		useEffect(() => {
			if (!hovered || project.images.length < 2 || reduceMotion) return;
			const id = window.setInterval(() => setFrame((f) => f + 1), 1900);
			return () => window.clearInterval(id);
		}, [hovered, project.images.length, reduceMotion]);

		const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
			const rect = e.currentTarget.getBoundingClientRect();
			px.set(e.clientX - rect.left);
			py.set(e.clientY - rect.top);
			if (!reduceMotion) {
				nx.set((e.clientX - rect.left) / rect.width);
				ny.set((e.clientY - rect.top) / rect.height);
			}
		};

		const handleLeave = () => {
			setHovered(false);
			nx.set(0.5);
			ny.set(0.5);
			px.set(-600);
			py.set(-600);
		};

		const quickLinks = project.links
			.filter(
				(l) =>
					l.kind === "github" ||
					l.kind === "live" ||
					l.kind === "play" ||
					l.kind === "marketplace",
			)
			.slice(0, 2);

		return (
			<motion.article
				ref={ref}
				layout
				className={`pj-card pj-card--${size}`}
				style={
					{
						"--pj-a1": project.accent[0],
						"--pj-a2": project.accent[1],
						"--pj-spot": `${project.accent[0]}24`,
					} as React.CSSProperties
				}
				initial={{ opacity: 0, y: 48 }}
				whileInView={{ opacity: 1, y: 0 }}
				viewport={{ once: true, amount: 0.15 }}
				exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.25 } }}
				transition={{
					duration: 0.8,
					delay: (order % 3) * 0.1,
					ease: EASE,
					layout: { duration: 0.5, ease: EASE },
				}}>
				<motion.div
					className="pj-card-tilt"
					style={{ rotateX, rotateY, transformPerspective: 1400 }}
					onMouseEnter={() => setHovered(true)}
					onMouseMove={handleMove}
					onMouseLeave={handleLeave}
					onClick={() => onOpen(project)}>
					<span className="pj-card-border" aria-hidden />
					<motion.span
						className="pj-card-spot"
						style={{ background: spotlight }}
						aria-hidden
					/>

					<Preview project={project} frame={frame} />

					<div className="pj-card-body">
						<div className="pj-card-meta">
							<StatusBadge status={t(project.status)} tone={project.tone} />
							<span className="pj-kind">{t(project.kind)}</span>
						</div>

						<h3 className="pj-card-title">{project.title}</h3>
						<p className="pj-card-tagline">{t(project.tagline)}</p>
						<p className="pj-card-summary">{t(project.summary)}</p>

						{project.metrics && size !== "md" && (
							<div className="pj-metrics">
								{project.metrics.map((m) => (
									<div key={m.value + m.label.en} className="pj-metric">
										<span className="pj-metric-value">{m.value}</span>
										<span className="pj-metric-label">{t(m.label)}</span>
									</div>
								))}
							</div>
						)}

						<div className="pj-chip-row">
							{project.stack.slice(0, size === "md" ? 4 : 6).map((t) => (
								<TechChip key={t} name={t} />
							))}
							{project.stack.length > (size === "md" ? 4 : 6) && (
								<span className="pj-chip pj-chip--more">
									+{project.stack.length - (size === "md" ? 4 : 6)}
								</span>
							)}
						</div>

						<div className="pj-card-foot">
							<div className="pj-card-foot-left">
								<span className="pj-period">{formatPeriod(project.period, lang)}</span>
								<div className="pj-quick-links">
									{quickLinks.map((l) => {
										const Icon = LINK_ICON[l.kind];
										return (
											<a
												key={l.url}
												href={l.url}
												target="_blank"
												rel="noopener noreferrer"
												className="pj-quick-link"
												aria-label={`${project.title}: ${t(l.label)}`}
												title={t(l.label)}
												onClick={(e) => e.stopPropagation()}>
												<Icon />
											</a>
										);
									})}
									{project.privateRepo && (
										<span
											className="pj-quick-link pj-quick-link--muted"
											title={ui.projects.privateRepo}>
											<FaLock />
										</span>
									)}
									{project.productHunt && (
										<a
											href={project.productHunt.url}
											target="_blank"
											rel="noopener noreferrer"
											className="pj-quick-link pj-quick-link--ph"
											aria-label={`${project.title} ${ui.projects.onPH}`}
											title={ui.projects.featuredPH}
											onClick={(e) => e.stopPropagation()}>
											<SiProducthunt />
										</a>
									)}
								</div>
							</div>
							<button
								type="button"
								className="pj-open-btn"
								onClick={(e) => {
									e.stopPropagation();
									onOpen(project);
								}}>
								{ui.projects.details} <FaArrowRight aria-hidden />
							</button>
						</div>
					</div>
				</motion.div>
			</motion.article>
		);
	},
);

ProjectCard.displayName = "ProjectCard";

/* ═══════════════════════════════════════════
   MODAL
   ═══════════════════════════════════════════ */

const InstallBlock: React.FC<{ items: { label: string; cmd: string }[] }> = ({
	items,
}) => {
	const { ui } = useLang();
	const [copied, setCopied] = useState<string | null>(null);

	const copy = async (cmd: string) => {
		try {
			await navigator.clipboard.writeText(cmd);
			setCopied(cmd);
			window.setTimeout(() => setCopied(null), 1500);
		} catch {
			/* el portapapeles puede no estar disponible */
		}
	};

	return (
		<div className="pj-install">
			{items.map((it) => (
				<div key={it.cmd} className="pj-install-row">
					<span className="pj-install-label">{it.label}</span>
					<code>{it.cmd}</code>
					<button
						type="button"
						onClick={() => copy(it.cmd)}
						aria-label={`${ui.projects.copy} ${it.cmd}`}>
						{copied === it.cmd ? <FaCheck /> : <FaCopy />}
					</button>
				</div>
			))}
		</div>
	);
};

const ProjectModal: React.FC<{ project: Project; onClose: () => void }> = ({
	project,
	onClose,
}) => {
	const { t, lang, ui } = useLang();
	const [index, setIndex] = useState(0);
	const closeRef = useRef<HTMLButtonElement>(null);
	const count = project.images.length;

	useEffect(() => {
		closeRef.current?.focus();
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
			if (count > 1 && e.key === "ArrowRight") setIndex((i) => (i + 1) % count);
			if (count > 1 && e.key === "ArrowLeft")
				setIndex((i) => (i - 1 + count) % count);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [count, onClose]);

	const current = project.images[index];

	return (
		<motion.div
			className="pj-modal-root"
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.25 }}>
			<div className="pj-modal-overlay" onClick={onClose} />
			<motion.div
				className="pj-modal"
				role="dialog"
				aria-modal="true"
				aria-labelledby="pj-modal-title"
				style={
					{
						"--pj-a1": project.accent[0],
						"--pj-a2": project.accent[1],
					} as React.CSSProperties
				}
				initial={{ opacity: 0, y: 60, scale: 0.96 }}
				animate={{ opacity: 1, y: 0, scale: 1 }}
				exit={{ opacity: 0, y: 40, scale: 0.97 }}
				transition={{ type: "spring", stiffness: 260, damping: 28 }}>
				<button
					ref={closeRef}
					type="button"
					className="pj-modal-close"
					onClick={onClose}
					aria-label={ui.projects.close}>
					<FaTimes />
				</button>

				{/* Galería */}
				<div
					className={`pj-gallery ${
						project.preview === "phone" ? "pj-gallery--phone" : ""
					}`}>
					{count > 0 ? (
						<>
							<div className="pj-gallery-stage">
								<AnimatePresence initial={false} mode="wait">
									<motion.img
										key={current.src}
										src={current.src}
										alt={t(current.alt)}
										className="pj-gallery-img"
										initial={{ opacity: 0, x: 24 }}
										animate={{ opacity: 1, x: 0 }}
										exit={{ opacity: 0, x: -24 }}
										transition={{ duration: 0.35, ease: EASE }}
									/>
								</AnimatePresence>
								{count > 1 && (
									<>
										<button
											type="button"
											className="pj-gallery-nav pj-gallery-nav--prev"
											onClick={() => setIndex((i) => (i - 1 + count) % count)}
											aria-label={ui.projects.prevImage}>
											<FaChevronLeft />
										</button>
										<button
											type="button"
											className="pj-gallery-nav pj-gallery-nav--next"
											onClick={() => setIndex((i) => (i + 1) % count)}
											aria-label={ui.projects.nextImage}>
											<FaChevronRight />
										</button>
									</>
								)}
							</div>
							{count > 1 && (
								<div className="pj-thumbs">
									{project.images.map((img, i) => (
										<button
											type="button"
											key={img.src}
											className={`pj-thumb ${i === index ? "active" : ""}`}
											onClick={() => setIndex(i)}
											aria-label={`${ui.projects.showImage} ${i + 1}`}>
											<img src={img.src} alt="" />
										</button>
									))}
								</div>
							)}
						</>
					) : (
						<div className="pj-gallery-code">
							<CodePreview large />
						</div>
					)}
				</div>

				<div className="pj-modal-body">
					<div className="pj-modal-head">
						<div className="pj-card-meta">
							<StatusBadge status={t(project.status)} tone={project.tone} />
							<span className="pj-kind">{t(project.kind)}</span>
							<span className="pj-kind">{formatPeriod(project.period, lang)}</span>
						</div>
						<h2 id="pj-modal-title" className="pj-modal-title">
							{project.title}
						</h2>
						<p className="pj-modal-tagline">{t(project.tagline)}</p>
					</div>

					<div className="pj-modal-links">
						{project.links.map((l, i) => {
							const Icon = LINK_ICON[l.kind];
							return (
								<a
									key={l.url}
									href={l.url}
									target="_blank"
									rel="noopener noreferrer"
									className={`pj-btn ${i === 0 ? "pj-btn--primary" : ""}`}>
									<Icon aria-hidden /> {t(l.label)}
								</a>
							);
						})}
						{project.privateRepo && (
							<span
								className="pj-btn pj-btn--ghost"
								title={ui.projects.privateRepoTitle}>
								<FaLock aria-hidden /> {ui.projects.privateRepo}
							</span>
						)}
						{project.productHunt && (
							<a
								href={project.productHunt.url}
								target="_blank"
								rel="noopener noreferrer"
								className="pj-ph-badge">
								<img
									src={phBadgeSrc(project.productHunt.postId)}
									alt={`${project.title} ${ui.projects.onPH}`}
									width={200}
									height={43}
									loading="lazy"
								/>
							</a>
						)}
					</div>

					<div className="pj-modal-grid">
						<div>
							<p className="pj-modal-summary">{t(project.summary)}</p>
							<h4 className="pj-modal-section">{ui.projects.whatItDoes}</h4>
							<ul className="pj-highlights">
								{t(project.highlights).map((h, i) => (
									<motion.li
										key={h}
										initial={{ opacity: 0, y: 10 }}
										animate={{ opacity: 1, y: 0 }}
										transition={{
											delay: 0.15 + i * 0.06,
											duration: 0.4,
											ease: EASE,
										}}>
										<span className="pj-highlight-icon">
											<FaCheck />
										</span>
										{h}
									</motion.li>
								))}
							</ul>
						</div>

						<div>
							{project.metrics && (
								<div className="pj-metrics pj-metrics--modal">
									{project.metrics.map((m) => (
										<div key={m.value + m.label.en} className="pj-metric">
											<span className="pj-metric-value">{m.value}</span>
											<span className="pj-metric-label">{t(m.label)}</span>
										</div>
									))}
								</div>
							)}

							<h4 className="pj-modal-section">{ui.projects.builtWith}</h4>
							<div className="pj-chip-row">
								{project.stack.map((t) => (
									<TechChip key={t} name={t} large />
								))}
							</div>

							{project.install && (
								<>
									<h4 className="pj-modal-section">{ui.projects.install}</h4>
									<InstallBlock items={project.install} />
								</>
							)}
						</div>
					</div>
				</div>
			</motion.div>
		</motion.div>
	);
};

/* ═══════════════════════════════════════════
   SECTION
   ═══════════════════════════════════════════ */

const Projects: React.FC = () => {
	const { ui } = useLang();
	const [filter, setFilter] = useState<ProjectFilter>("all");
	const [selected, setSelected] = useState<Project | null>(null);

	const visible = useMemo(
		() =>
			filter === "all"
				? projects
				: projects.filter((p) => p.filters.includes(filter)),
		[filter],
	);

	useEffect(() => {
		document.body.style.overflow = selected ? "hidden" : "auto";
		return () => {
			document.body.style.overflow = "auto";
		};
	}, [selected]);

	const countFor = (f: ProjectFilter) =>
		f === "all"
			? projects.length
			: projects.filter((p) => p.filters.includes(f)).length;

	return (
		<section className="pj-section" id="projects">
			<div className="pj-bg" aria-hidden>
				<div className="pj-bg-grid" />
				<div className="pj-orb pj-orb--1" />
				<div className="pj-orb pj-orb--2" />
				<div className="pj-orb pj-orb--3" />
			</div>

			<div className="pj-container">
				<motion.header
					className="pj-header"
					initial={{ opacity: 0, y: 32 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.8, ease: EASE }}>
					<span className="pj-eyebrow">
						<span className="pj-eyebrow-dot" />
						{ui.projects.eyebrow}
					</span>
					<h2 className="pj-title">
						{ui.projects.title.pre}{" "}
						<span className="pj-title-gradient">{ui.projects.title.grad}</span>
					</h2>
					<p className="pj-subtitle">
						{ui.projects.subtitle}
					</p>
				</motion.header>

				<motion.div
					className="pj-stats"
					initial={{ opacity: 0, y: 24 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.8, delay: 0.15, ease: EASE }}>
					<div className="pj-stat">
						<span className="pj-stat-value">
							<CountUp to={projects.length} />
						</span>
						<span className="pj-stat-label">{ui.projects.statProjects}</span>
					</div>
					<div className="pj-stat">
						<span className="pj-stat-value">
							<CountUp to={PRODUCT_COUNT} />
						</span>
						<span className="pj-stat-label">{ui.projects.statProducts}</span>
					</div>
					<div className="pj-stat">
						<span className="pj-stat-value">
							<CountUp to={PACKAGES_PUBLISHED} />
						</span>
						<span className="pj-stat-label">{ui.projects.statPackages}</span>
					</div>
					<div className="pj-stat">
						<span className="pj-stat-value">
							<CountUp to={ORION_STDLIB_MODULES} />
						</span>
						<span className="pj-stat-label">{ui.projects.statModules}</span>
					</div>
				</motion.div>

				<motion.div
					className="pj-shipped"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					transition={{ duration: 0.8, delay: 0.3 }}>
					<span className="pj-shipped-label">{ui.projects.shippedOn}</span>
					{SHIPPED_ON.map(({ label, icon: Icon, color }) => (
						<span key={label} className="pj-shipped-item">
							<Icon style={{ color }} aria-hidden /> {label}
						</span>
					))}
				</motion.div>

				<LayoutGroup>
					<div
						className="pj-filters"
						role="tablist"
						aria-label={ui.projects.filterAria}>
						{PROJECT_FILTERS.map((f) => (
							<button
								key={f}
								type="button"
								role="tab"
								aria-selected={filter === f}
								className={`pj-filter ${filter === f ? "active" : ""}`}
								onClick={() => setFilter(f)}>
								{filter === f && (
									<motion.span
										layoutId="pj-filter-pill"
										className="pj-filter-pill"
										transition={{ type: "spring", stiffness: 380, damping: 32 }}
									/>
								)}
								<span className="pj-filter-label">{ui.projects.filters[f]}</span>
								<span className="pj-filter-count">{countFor(f)}</span>
							</button>
						))}
					</div>

					<motion.div layout className="pj-grid">
						<AnimatePresence mode="popLayout">
							{visible.map((p, i) => (
								<ProjectCard
									key={p.id}
									project={p}
									size={filter === "all" ? p.size : "md"}
									order={i}
									onOpen={setSelected}
								/>
							))}
						</AnimatePresence>
					</motion.div>
				</LayoutGroup>
			</div>

			<AnimatePresence>
				{selected && (
					<ProjectModal
						key={selected.id}
						project={selected}
						onClose={() => setSelected(null)}
					/>
				)}
			</AnimatePresence>
		</section>
	);
};

export default Projects;
