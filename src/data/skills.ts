import {
	FaReact,
	FaNodeJs,
	FaGithub,
	FaFutbol,
	FaBrain,
	FaUsers,
	FaLightbulb,
	FaComments,
	FaRocket,
	FaHeart,
	FaGamepad,
	FaMicrochip,
} from "react-icons/fa";
import {
	SiRust,
	SiTypescript,
	SiPython,
	SiTauri,
	SiFlutter,
	SiPostgresql,
	SiAnthropic,
	SiGooglegemini,
	SiDocker,
} from "react-icons/si";
import type { Interest, SkillCategory, SoftSkill } from "./types";

export const skillCategories: SkillCategory[] = [
	{
		title: { en: "Languages", es: "Lenguajes" },
		gradient: ["#f97316", "#facc15"],
		skills: [
			{ name: "Rust", usedIn: ["Blake", "Orion", "Flux", "Seam"], core: { icon: SiRust, color: "#f46623" } },
			{ name: "TypeScript", usedIn: ["Blake", "Flux", "Flux Learning", "Seam"], core: { icon: SiTypescript, color: "#3178c6" } },
			{ name: "Python", usedIn: ["BBVA", "Seam"], core: { icon: SiPython, color: "#3776ab" } },
			{ name: "JavaScript", usedIn: ["Orion for VS Code", "Portfolio"] },
			{ name: "Java", usedIn: ["E-commerce"] },
			{ name: "Dart", usedIn: ["SmartRemote"] },
			{ name: "VBA", usedIn: ["BBVA"] },
			{ name: "SQL" },
			{ name: "R" },
			{ name: "COBOL" },
		],
	},
	{
		title: { en: "Systems & Compilers", es: "Sistemas y compiladores" },
		gradient: ["#ec4899", "#f97316"],
		skills: [
			{ name: "Cranelift", usedIn: ["Orion"], core: { icon: FaMicrochip, color: "#fb923c" } },
			{ name: "Tauri", usedIn: ["Blake", "Flux"], core: { icon: SiTauri, color: "#ffc131" } },
			{ name: "Bytecode VM", usedIn: ["Orion"] },
			{ name: "Rayon", usedIn: ["Orion"] },
			{ name: "Tokio", usedIn: ["Flux", "Orion Playground"] },
			{ name: "gRPC", usedIn: ["Flux"] },
			{ name: "WebAssembly", usedIn: ["Seam"] },
			{ name: "PyO3 / napi-rs", usedIn: ["Seam"] },
			{ name: "LSP / DAP", usedIn: ["Orion for VS Code"] },
		],
	},
	{
		title: { en: "Frontend & Mobile", es: "Frontend y móvil" },
		gradient: ["#06b6d4", "#3b82f6"],
		skills: [
			{ name: "React", usedIn: ["Blake", "Flux", "Flux Learning", "Portfolio"], core: { icon: FaReact, color: "#61dafb" } },
			{ name: "Flutter", usedIn: ["SmartRemote"], core: { icon: SiFlutter, color: "#54c5f8" } },
			{ name: "Next.js", usedIn: ["Flux Learning"] },
			{ name: "React Native", usedIn: ["Flux Learning"] },
			{ name: "Expo", usedIn: ["Flux Learning"] },
			{ name: "Tailwind CSS", usedIn: ["Flux", "Flux Learning", "Portfolio"] },
			{ name: "HTML5" },
			{ name: "CSS3" },
			{ name: "Bootstrap" },
		],
	},
	{
		title: { en: "Backend & Data", es: "Backend y datos" },
		gradient: ["#22c55e", "#06b6d4"],
		skills: [
			{ name: "Node.js", usedIn: ["Seam", "Portfolio"], core: { icon: FaNodeJs, color: "#5fa04e" } },
			{ name: "PostgreSQL", usedIn: ["Orion"], core: { icon: SiPostgresql, color: "#6b8cff" } },
			{ name: "Express", usedIn: ["Portfolio"] },
			{ name: "Axum", usedIn: ["Flux", "Orion Playground"] },
			{ name: "Flask", usedIn: ["BBVA"] },
			{ name: "Spring Boot", usedIn: ["E-commerce"] },
			{ name: "SQLite", usedIn: ["Flux", "Orion"] },
			{ name: "Supabase", usedIn: ["Flux", "Flux Learning"] },
			{ name: "DuckDB", usedIn: ["Blake"] },
			{ name: "Polars", usedIn: ["BBVA"] },
			{ name: "FastAPI" },
			{ name: "MySQL" },
			{ name: "MongoDB" },
			{ name: "Redis" },
			{ name: "Firebase" },
			{ name: "Pandas" },
			{ name: "Tableau" },
		],
	},
	{
		title: { en: "AI Models & Tools", es: "Modelos y herramientas de IA" },
		gradient: ["#a855f7", "#ec4899"],
		skills: [
			{ name: "Claude", model: true, usedIn: ["Flux", "Flux Learning"], core: { icon: SiAnthropic, color: "#d97757" } },
			{ name: "Google Gemini", model: true, usedIn: ["BBVA"], core: { icon: SiGooglegemini, color: "#8e75ff" } },
			{ name: "OpenAI GPT", model: true },
			{ name: "GitHub Copilot", model: true },
			{ name: "Llama", model: true, usedIn: ["BBVA"] },
			{ name: "Google Document AI", usedIn: ["BBVA"] },
			{ name: "Vertex AI", usedIn: ["BBVA"] },
			{ name: "LLM Agents", usedIn: ["BBVA"] },
			{ name: "LoRA fine-tuning", usedIn: ["BBVA"] },
			{ name: "RAG" },
			{ name: "Prompt Engineering" },
			{ name: "LangChain" },
			{ name: "Hugging Face" },
			{ name: "TensorFlow" },
		],
	},
	{
		title: { en: "Automation & RPA", es: "Automatización y RPA" },
		gradient: ["#14b8a6", "#22c55e"],
		skills: [
			{ name: "AutoHotkey", usedIn: ["BBVA"] },
			{ name: "Apps Script", usedIn: ["BBVA"] },
			{ name: "IBM HOST 3270", usedIn: ["BBVA"] },
		],
	},
	{
		title: { en: "Cloud & Tools", es: "Cloud y herramientas" },
		gradient: ["#f59e0b", "#ef4444"],
		skills: [
			{ name: "Docker", usedIn: ["Orion Playground"], core: { icon: SiDocker, color: "#2496ed" } },
			{ name: "Git & GitHub", usedIn: ["*"] },
			{ name: "Render", usedIn: ["Portfolio", "Orion Playground"] },
			{ name: "Vercel", usedIn: ["Flux Learning"] },
			{ name: "Google Cloud", usedIn: ["BBVA"] },
			{ name: "VS Code API", usedIn: ["Orion for VS Code"] },
			{ name: "Jest", usedIn: ["Flux Learning"] },
			{ name: "Turborepo", usedIn: ["Flux Learning"] },
			{ name: "Oracle Cloud" },
			{ name: "Linux" },
			{ name: "Flux Api Client" },
			{ name: "Figma" },
		],
	},
];

// Derived from the lists above, so the stats and the grid can't drift apart
export const ALL_SKILLS = skillCategories.flatMap((c) => c.skills);
export const CORE_SKILLS = ALL_SKILLS.filter((s) => s.core);
export const AI_MODEL_COUNT = ALL_SKILLS.filter((s) => s.model).length;

export const softSkills: SoftSkill[] = [
	{
		name: { en: "Leadership", es: "Liderazgo" },
		icon: FaRocket,
		color: "#a855f7",
		description: {
			en: "Leading a team of analysts and interns at BBVA, and taking my own products from 0 to 1",
			es: "Lidero un equipo de analistas y practicantes en BBVA, y llevo mis propios productos de 0 a 1",
		},
	},
	{
		name: { en: "Teamwork", es: "Trabajo en equipo" },
		icon: FaUsers,
		color: "#3b82f6",
		description: {
			en: "Collaborative spirit, Agile/Scrum experience in cross-functional teams",
			es: "Espíritu colaborativo y experiencia Agile/Scrum en equipos multidisciplinarios",
		},
	},
	{
		name: { en: "Problem Solving", es: "Resolución de problemas" },
		icon: FaBrain,
		color: "#06b6d4",
		description: {
			en: "Analytical thinking to break down complex problems into elegant solutions",
			es: "Pensamiento analítico para descomponer problemas complejos en soluciones simples",
		},
	},
	{
		name: { en: "Communication", es: "Comunicación" },
		icon: FaComments,
		color: "#22c55e",
		description: {
			en: "Clear technical communication with business areas and stakeholders",
			es: "Comunicación técnica clara con áreas usuarias y stakeholders",
		},
	},
	{
		name: { en: "Fast Learner", es: "Aprendizaje rápido" },
		icon: FaLightbulb,
		color: "#f59e0b",
		description: {
			en: "Quickly adapting to new technologies, frameworks, and paradigms",
			es: "Me adapto rápido a nuevas tecnologías, frameworks y paradigmas",
		},
	},
	{
		name: { en: "Creativity", es: "Creatividad" },
		icon: FaHeart,
		color: "#ec4899",
		description: {
			en: "Designing unique user experiences and innovative product features",
			es: "Diseño experiencias de usuario únicas y funcionalidades de producto innovadoras",
		},
	},
];

export const interests: Interest[] = [
	{ name: { en: "Football", es: "Fútbol" }, icon: FaFutbol, color: "#22c55e", emoji: "⚽" },
	{ name: { en: "AI Models", es: "Modelos de IA" }, icon: FaBrain, color: "#a855f7", emoji: "🤖" },
	{ name: { en: "Gaming", es: "Videojuegos" }, icon: FaGamepad, color: "#3b82f6", emoji: "🎮" },
	{ name: { en: "Open Source", es: "Open Source" }, icon: FaGithub, color: "#ffffff", emoji: "💻" },
	{ name: { en: "Language Design", es: "Diseño de lenguajes" }, icon: FaRocket, color: "#ec4899", emoji: "🚀" },
	{ name: { en: "Tech News", es: "Noticias tech" }, icon: FaLightbulb, color: "#f59e0b", emoji: "📰" },
];
