import type { Role } from "./types";

const BBVA = { company: "BBVA Perú", companyUrl: "https://www.bbva.pe/" };

export const roles: Role[] = [
	{
		id: "bbva-associate",
		title: { en: "Ops Engineering Associate I", es: "Ops Engineering Associate I" },
		...BBVA,
		type: "fulltime",
		start: "2026-10",
		color: "#06b6d4",
		bars: [{ label: { en: "Associate", es: "Associate" }, start: "2026-10" }],
		summary: {
			en: "Promoted from Analyst Developer within the Transformation & Planning team. I keep designing and building AI and automation solutions, now with technical leadership of the team's projects.",
			es: "Promovido desde Analyst Developer dentro del equipo de Transformación y Planeamiento. Sigo diseñando y desarrollando soluciones de IA y automatización, ahora con el liderazgo técnico de los proyectos del equipo.",
		},
		highlights: {
			en: [
				"Lead development projects end to end with a team of analysts and interns",
				"Gather requirements with business areas, then plan and distribute the work",
				"Give technical guidance and follow every deliverable through to production",
				"Coordinate with the other teams involved in each release",
				"Keep building the team's AI and automation solutions hands-on",
			],
			es: [
				"Lidero proyectos de desarrollo de punta a punta con un equipo de analistas y practicantes",
				"Levanto requerimientos con las áreas usuarias, y planifico y distribuyo las tareas",
				"Doy acompañamiento técnico y hago seguimiento de cada entregable hasta producción",
				"Coordino con los demás equipos involucrados en cada puesta en producción",
				"Sigo desarrollando en primera persona las soluciones de IA y automatización del equipo",
			],
		},
		skills: ["Technical leadership", "Project management", "Agile / Scrum", "Code review", "Python", "GCP", "LLM Agents"],
	},
	{
		id: "bbva-analyst",
		title: { en: "Analyst Developer", es: "Analyst Developer" },
		...BBVA,
		type: "fulltime",
		start: "2024-11",
		end: "2026-09",
		color: "#3b82f6",
		bars: [{ label: { en: "Analyst Developer", es: "Analyst Developer" }, start: "2024-11", end: "2026-09" }],
		summary: {
			en: "AI agents, automation and internal platforms for BBVA Perú operations, in the Transformation & Planning team.",
			es: "Agentes de IA, automatización y plataformas internas para las operaciones de BBVA Perú, en el equipo de Transformación y Planeamiento.",
		},
		highlights: {
			en: [
				"Built an AI agent (layered architecture on GCP, Document AI and Python) that won an internal competition and scaled to BBVA Holding Spain as per-area specialised agents plus a central orchestrator, with a Cells front end rolled out to the whole branch network: ~80% adoption, 7,000+ queries a month and 75% faster operational lookups",
				"Prototyped LoRA fine-tuning on LLaMA 2 (7B) to evaluate open-weight models as an alternative to API-based generative AI",
				"Built an automation robot (AutoHotkey + HOST 3270) for an SBS regulatory audit that extracted 3,000+ operations in the background, cutting delivery from 4+ days with 3 FTEs to 2 days; it is still in use",
				"Shipped a web platform for the whole branch network that centralises Business Banking operations with 100% end-to-end traceability and SLA tracking, cutting rework from 80% to 30%",
				"Built a Python desktop app for the mortgage team that merged 3 scripts and 2 macros, processing HOST/TXT files of up to 3 GB with Polars and Rust threads: 3 hours down to 1",
				"Automated traceability, handling-time tracking and vendor report reconciliation, bringing outsourced processes in-house and removing their cost",
				"Named “AI Wizard Engineering” by the bank's engineering community for leading AI initiatives",
			],
			es: [
				"Desarrollé un agente de IA (arquitectura por capas con GCP, Document AI y Python) que ganó una competencia interna y escaló al Holding BBVA España como agentes especializados por área más un orquestador central, con un front en Cells desplegado a toda la red de oficinas: ~80% de adopción, +7.000 consultas al mes y 75% menos tiempo en consultas operativas",
				"Prototipé fine-tuning con LoRA sobre LLaMA 2 (7B) para evaluar modelos open-weight como alternativa a la IA generativa basada en API",
				"Desarrollé un robot de automatización (AutoHotkey + HOST 3270) para una auditoría regulatoria de la SBS que extrajo más de 3.000 operaciones en segundo plano, reduciendo la entrega de 4+ días con 3 FTEs a 2 días; sigue en uso",
				"Lancé una plataforma web para toda la red de oficinas que centraliza las operaciones de Banca Empresas con 100% de trazabilidad end-to-end y medición de ANS, bajando los reprocesos de 80% a 30%",
				"Construí una app de escritorio en Python para el equipo de hipotecarios que unificó 3 scripts y 2 macros, procesando archivos HOST/TXT de hasta 3 GB con Polars e hilos en Rust: de 3 horas a 1",
				"Automaticé trazabilidad, medición de TMO y cruce de reportes con proveedores, internalizando procesos tercerizados y eliminando su costo",
				"Reconocido como “AI Wizard Engineering” por la comunidad técnica del banco por liderar iniciativas de IA",
			],
		},
		skills: ["Python", "GCP", "Document AI", "LLM Agents", "LoRA", "LLaMA 2", "AutoHotkey", "HOST 3270", "Polars", "Rust", "Apps Script"],
	},
	{
		id: "bbva-intern",
		title: { en: "Operational Excellence Intern", es: "Practicante de Excelencia Operativa" },
		...BBVA,
		type: "internship",
		start: "2023-12",
		end: "2024-10",
		color: "#22c55e",
		bars: [{ label: { en: "Internship", es: "Prácticas" }, start: "2023-12", end: "2024-10" }],
		summary: {
			en: "Automation for banking operations in the Operational Excellence team.",
			es: "Automatización de operaciones bancarias en el equipo de Excelencia Operativa.",
		},
		highlights: {
			en: [
				"Automated NetCash onboarding (company codes, signatories, amounts): daily run time from 3 hours to 1",
				"Built AutoHotkey + HOST 3270 automations that cut the manual extraction of thousands of control records from hours to minutes",
				"Started an Apps Script traceability tool for operation control and handling time, later scaled to the whole team",
				"Built an internal Apps Script chatbot for questions about international transfers",
				"Documented AS-IS processes and delivered TO-BE solutions, finding the bottlenecks and automating them",
			],
			es: [
				"Automaticé el alta de NetCash (códigos de empresa, firmantes, importes): de 3 horas diarias a 1",
				"Desarrollé automatizaciones con AutoHotkey + HOST 3270 que redujeron de horas a minutos la extracción manual de miles de registros de control",
				"Inicié una herramienta de trazabilidad en Apps Script para control de operaciones y TMO, luego escalada a todo el equipo",
				"Desarrollé un chatbot interno en Apps Script para consultas de transferencias al exterior",
				"Documenté procesos AS-IS e implementé soluciones TO-BE, identificando cuellos de botella y automatizándolos",
			],
		},
		skills: ["AutoHotkey", "HOST 3270", "Apps Script", "Python", "VBA", "Process mapping"],
	},
	{
		id: "independent",
		title: { en: "Creator", es: "Creador" },
		company: "Blake · Flux · Orion",
		type: "independent",
		start: "2025",
		color: "#a855f7",
		bars: [
			{ label: { en: "Orion", es: "Orion" }, start: "2025" },
			{ label: { en: "Flux", es: "Flux" }, start: "2026-05" },
			{ label: { en: "Blake", es: "Blake" }, start: "2026-11" },
		],
		summary: {
			en: "Products and open-source developer tools I design and build end to end. Blake and Flux Learning are live; Flux and Orion are in public beta and launched on Product Hunt.",
			es: "Productos y herramientas open source para desarrolladores que diseño y construyo de punta a punta. Blake y Flux Learning están lanzados; Flux y Orion están en beta pública y salieron en Product Hunt.",
		},
		highlights: {
			en: [
				"Blake (launched Dec 2026): a Windows desktop app with a Rust + DuckDB engine and a Tauri shell that opens, cleans, compares and charts files with millions of rows, fully offline, with Free and Pro plans",
				"Orion: a Rust language for backend, automation and HPC, with a bytecode VM, Cranelift JIT and AOT native binaries",
				"Orion's columnar data engine loads and aggregates 500k CSV rows ~2× faster than Python (~6× with its binary .odf format)",
				"Flux: a native API client for HTTP, WebSocket, SSE, gRPC and GraphQL in under 30 MB of RAM, with AI tests powered by Claude",
				"Flux Learning: AI flashcards with SM-2 spaced repetition, real-time duels and leagues, on web and mobile",
			],
			es: [
				"Blake (lanzado en dic 2026): app de escritorio para Windows con motor en Rust + DuckDB y Tauri que abre, limpia, compara y grafica archivos de millones de filas, sin conexión, con planes Free y Pro",
				"Orion: un lenguaje en Rust para backend, automatización y HPC, con VM de bytecode, JIT con Cranelift y binarios nativos AOT",
				"El motor de datos columnar de Orion carga y agrega 500k filas de CSV ~2× más rápido que Python (~6× con su formato binario .odf)",
				"Flux: cliente de APIs nativo para HTTP, WebSocket, SSE, gRPC y GraphQL en menos de 30 MB de RAM, con tests generados por Claude",
				"Flux Learning: flashcards con IA, repetición espaciada SM-2, duelos en tiempo real y ligas, en web y móvil",
			],
		},
		skills: ["Rust", "DuckDB", "Cranelift", "Rayon", "Tauri", "React", "TypeScript", "Next.js", "Claude API"],
		links: [
			{ label: "blake.fluxtechsoft.com", url: "https://blake.fluxtechsoft.com/" },
			{ label: "fluxapi.dev", url: "https://fluxapi.dev/" },
			{ label: "Orion docs", url: "https://docs-orion.onrender.com/" },
		],
		toProjects: { en: "See them in Projects", es: "Verlos en Proyectos" },
	},
];
