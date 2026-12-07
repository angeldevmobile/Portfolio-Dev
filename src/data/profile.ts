import type { L } from "./types";
import { PRODUCT_COUNT } from "./projects";

export const profile = {
	firstName: "Angel",
	lastName: "Zapata",
	fullName: "Angel Zapata",
	location: "Perú",
	links: {
		github: "https://github.com/angeldevmobile",
		linkedin: "https://www.linkedin.com/in/gabriel-zapata-239501287/",
		productHunt: "https://www.producthunt.com/products/seam-4",
		/** CV in Spanish, served from public/cv */
		cv: "/cv/CV_Gabriel_Zapata.pdf",
	},
};

/** Phrases cycled by the typing effect in the hero */
export const typedRoles: L<string[]> = {
	en: [
		"Full Stack Developer",
		"Ops Engineering Associate at BBVA",
		"Creator of Blake",
		"Creator of Orion Language",
		"Building Flux",
	],
	es: [
		"Desarrollador Full Stack",
		"Ops Engineering Associate en BBVA",
		"Creador de Blake",
		"Creador de Orion Language",
		"Construyendo Flux",
	],
};

/** Odd indexes are highlighted */
export const heroBio: L<string[]> = {
	en: [
		"I ship products end to end, from Rust desktop apps to AI agents in production. I lead AI and automation projects at BBVA Perú and build ",
		"Blake",
		", ",
		"Flux",
		" and ",
		"Orion",
		".",
	],
	es: [
		"Construyo productos de punta a punta, desde apps de escritorio en Rust hasta agentes de IA en producción. Lidero proyectos de IA y automatización en BBVA Perú y creo ",
		"Blake",
		", ",
		"Flux",
		" y ",
		"Orion",
		".",
	],
};

export type FactIcon = "briefcase" | "rocket" | "code" | "graduation";

export const heroFacts: { icon: FactIcon; text: L; strong: string }[] = [
	{ icon: "briefcase", text: { en: "Ops Engineering Associate at", es: "Ops Engineering Associate en" }, strong: "BBVA Perú" },
	{ icon: "rocket", text: { en: "Creator of", es: "Creador de" }, strong: "Blake" },
	{ icon: "code", text: { en: "Creator of", es: "Creador de" }, strong: "Orion Language" },
	{ icon: "rocket", text: { en: "Creator of", es: "Creador de" }, strong: "Flux" },
	{ icon: "graduation", text: { en: "Systems & Computer Engineering ·", es: "Ingeniería de Sistemas ·" }, strong: "UTP" },
];

export const heroStats: { value: string; label: L }[] = [
	{ value: "2+", label: { en: "Years shipping software", es: "Años construyendo software" } },
	{ value: String(PRODUCT_COUNT), label: { en: "Products shipped", es: "Productos lanzados" } },
	{ value: "~80%", label: { en: "Adoption of my AI agent at BBVA", es: "Adopción de mi agente de IA en BBVA" } },
];

export const milestones: { year: L; label: L; description: L; color: string }[] = [
	{
		year: { en: "2023", es: "2023" },
		label: { en: "The Beginning", es: "El comienzo" },
		description: { en: "Started my journey as a Full Stack Developer", es: "Empecé mi camino como desarrollador Full Stack" },
		color: "#f59e0b",
	},
	{
		year: { en: "Dec 2023", es: "Dic 2023" },
		label: { en: "BBVA Internship", es: "Prácticas en BBVA" },
		description: {
			en: "Operational Excellence intern, automating banking operations",
			es: "Practicante de Excelencia Operativa, automatizando operaciones bancarias",
		},
		color: "#22c55e",
	},
	{
		year: { en: "Nov 2024", es: "Nov 2024" },
		label: { en: "Analyst Developer", es: "Analyst Developer" },
		description: {
			en: "Built an AI agent at BBVA that scaled to the Holding in Spain",
			es: "Desarrollé en BBVA un agente de IA que escaló al Holding en España",
		},
		color: "#3b82f6",
	},
	{
		year: { en: "2025", es: "2025" },
		label: { en: "Language Design", es: "Diseño de lenguajes" },
		description: {
			en: "Started Orion, a programming language written in Rust",
			es: "Empecé Orion, un lenguaje de programación escrito en Rust",
		},
		color: "#ec4899",
	},
	{
		year: { en: "2026", es: "2026" },
		label: { en: "Shipping Products", es: "Lanzando productos" },
		description: { en: "Launched Flux and Flux Learning", es: "Lancé Flux y Flux Learning" },
		color: "#a855f7",
	},
	{
		year: { en: "Oct 2026", es: "Oct 2026" },
		label: { en: "Ops Engineering Associate", es: "Ops Engineering Associate" },
		description: {
			en: "Promoted at BBVA, now leading the team's development projects",
			es: "Promovido en BBVA, ahora lidero los proyectos de desarrollo del equipo",
		},
		color: "#06b6d4",
	},
	{
		year: { en: "Dec 2026", es: "Dic 2026" },
		label: { en: "Blake launches", es: "Lanzamiento de Blake" },
		description: {
			en: "Shipped Blake, my first paid product, after five weeks of building",
			es: "Lancé Blake, mi primer producto de pago, tras cinco semanas de desarrollo",
		},
		color: "#10b981",
	},
];

export type FlagshipArt = "blake" | "flux" | "orion";

/** Cards in the hero's "What I'm building" panel. Status and title come from projects.ts */
export const flagships: { projectId: string; art: FlagshipArt; role: L; description: L; tech: string[]; colors: [string, string] }[] = [
	{
		projectId: "blake",
		art: "blake",
		role: { en: "Creator & Lead Developer", es: "Creador y desarrollador principal" },
		description: {
			en: "Just launched. A Windows app with a Rust engine on DuckDB that opens, cleans, compares and charts files with millions of rows on your own computer, and returns the result in Excel.",
			es: "Recién lanzado. App para Windows con motor en Rust sobre DuckDB que abre, limpia, compara y grafica archivos de millones de filas en tu computadora, y devuelve el resultado en Excel.",
		},
		tech: ["Rust", "Tauri", "DuckDB", "React", "TypeScript"],
		colors: ["#10b981", "#22d3ee"],
	},
	{
		projectId: "flux",
		art: "flux",
		role: { en: "Creator & Lead Developer", es: "Creador y desarrollador principal" },
		description: {
			en: "Open-source desktop API client built with Tauri and Rust: HTTP, WebSocket, SSE, gRPC and GraphQL, with AI-generated tests, load testing and mock servers in under 30 MB of RAM.",
			es: "Cliente de APIs de escritorio open source hecho con Tauri y Rust: HTTP, WebSocket, SSE, gRPC y GraphQL, con tests generados por IA, pruebas de carga y mock servers en menos de 30 MB de RAM.",
		},
		tech: ["Rust", "Tauri", "React", "TypeScript", "gRPC", "Claude API"],
		colors: ["#8b5cf6", "#6366f1"],
	},
	{
		projectId: "orion",
		art: "orion",
		role: { en: "Language Designer & Core Developer", es: "Diseñador del lenguaje y desarrollador core" },
		description: {
			en: "Backend, automation and HPC language written in Rust: a bytecode VM, a Cranelift JIT and AOT native binaries, 58 built-in modules, plus an LSP and debugger for VS Code.",
			es: "Lenguaje para backend, automatización y HPC escrito en Rust: VM de bytecode, JIT con Cranelift y binarios nativos AOT, 58 módulos integrados, más un LSP y depurador para VS Code.",
		},
		tech: ["Rust", "Cranelift", "Bytecode VM", "LSP", "DAP"],
		colors: ["#ec4899", "#f59e0b"],
	},
];

/** External links in the footer */
export const footerProjectLinks = [
	{ label: "Blake", url: "https://blake.fluxtechsoft.com/" },
	{ label: "Flux", url: "https://fluxapi.dev/" },
	{ label: "Flux Learning", url: "https://www.flux-learning.org/" },
	{ label: "Orion Language", url: "https://docs-orion.onrender.com/" },
	{ label: "Orion Playground", url: "https://docs-orion.onrender.com/playground" },
	{ label: "Orion for VS Code", url: "https://marketplace.visualstudio.com/items?itemName=AngelZapata.oriondev" },
];

export const SECTIONS = ["hero", "skills", "experience", "projects", "education", "contact"] as const;
export type SectionId = (typeof SECTIONS)[number];
