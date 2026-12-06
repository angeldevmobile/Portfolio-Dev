import type { IconType } from "react-icons";

export type Lang = "en" | "es";

/** A value written once per language. */
export type L<T = string> = Record<Lang, T>;

/* ── Projects ── */

export type ProjectFilter = "all" | "products" | "orion" | "oss" | "mobile" | "web";
export type StatusTone = "live" | "beta" | "dev";
export type PreviewKind = "desktop" | "browser" | "phone" | "code";
export type LinkKind = "live" | "github" | "download" | "docs" | "play" | "marketplace" | "package";

export interface ProjectLink {
	label: L;
	url: string;
	kind: LinkKind;
}

export interface ProjectImage {
	src: string;
	alt: L;
}

/** "YYYY-MM" or "YYYY". `to: "present"` = ongoing; no `to` = a single date. */
export interface Period {
	from: string;
	to?: string | "present";
}

export interface Project {
	id: string;
	title: string;
	tagline: L;
	kind: L;
	period: Period;
	status: L;
	tone: StatusTone;
	accent: [string, string];
	size: "md" | "lg" | "xl";
	filters: Exclude<ProjectFilter, "all">[];
	summary: L;
	highlights: L<string[]>;
	metrics?: { value: string; label: L }[];
	stack: string[];
	preview: PreviewKind;
	previewUrl?: string;
	images: ProjectImage[];
	links: ProjectLink[];
	privateRepo?: boolean;
	install?: { label: string; cmd: string }[];
	productHunt?: { url: string; postId: string };
}

/* ── Experience ── */

export type RoleType = "fulltime" | "internship" | "independent";

export interface Role {
	id: string;
	title: L;
	company: string;
	companyUrl?: string;
	type: RoleType;
	start: string; // "YYYY-MM", or "YYYY" when the month isn't known
	end?: string; // omitted = present
	color: string;
	bars: { label: L; start: string; end?: string }[];
	summary: L;
	highlights: L<string[]>;
	skills: string[];
	links?: { label: string; url: string }[];
	toProjects?: L;
}

/* ── Skills ── */

export interface Skill {
	name: string;
	/** Shipped projects or BBVA. "*" = every project. Certificates don't count. */
	usedIn?: string[];
	/** Featured in the core stack */
	core?: { icon: IconType; color: string };
	/** An AI model, counted in the stats bar */
	model?: boolean;
}

export interface SkillCategory {
	title: L;
	gradient: [string, string];
	skills: Skill[];
}

export interface SoftSkill {
	name: L;
	icon: IconType;
	color: string;
	description: L;
}

export interface Interest {
	name: L;
	icon: IconType;
	color: string;
	emoji: string;
}

/* ── Education ── */

export interface Degree {
	level: L;
	title: L;
	school: string;
	location: string;
	period: string;
	status: L;
	summary: L;
	skills: L<string[]>;
	logo: string;
	url: string;
	urlLabel: string;
	color: string;
}

export interface Certification {
	name: string;
	issuer: string;
	detail?: L; // e.g. "Professional Certificate · 8 courses"
	logo?: string; // image asset
	icon?: IconType; // used when there's no image asset for the issuer
	color: string;
	skills: string[];
	url?: string; // public, verifiable credential; omit rather than link to a private page
}
