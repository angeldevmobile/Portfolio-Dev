import type { Project, ProjectFilter } from "./types";

import blakeTabla from "../assets/projects/blake-tabla.webp";
import blakeResultados from "../assets/projects/blake-resultados.webp";
import blakeGraficos from "../assets/projects/blake-graficos.webp";
import fluxApp from "../assets/projects/flux-app.png";
import fluxApp2 from "../assets/projects/flux-app-2.png";
import fluxApp3 from "../assets/projects/flux-app-3.png";
import fluxSite from "../assets/projects/flux-site.png";
import fluxLearning from "../assets/projects/flux-learning.png";
import orionVscode from "../assets/projects/orion-vscode.jpeg";
import orionTerminal from "../assets/projects/orion-terminal.jpeg";
import orionExcel from "../assets/projects/orion-excel.jpeg";
import orionDocs from "../assets/projects/orion-docs.png";
import orionMarketplace from "../assets/projects/orion-marketplace.png";
import orionCli from "../assets/projects/orion-cli.png";
import orionPlayground from "../assets/projects/orion-playground.png";
import smartFeature from "../assets/projects/smartremote-feature.png";
import smartRemote from "../assets/projects/smartremote-remote.png";
import smartVoice from "../assets/projects/smartremote-voice.png";
import portfolioShot from "../assets/web.png";

export const PROJECT_FILTERS: ProjectFilter[] = ["all", "products", "orion", "oss", "mobile", "web"];

const SOURCE = { en: "Source", es: "Código" };
const ORION_DOCS_ALT = { en: "Orion documentation site", es: "Sitio de documentación de Orion" };

/*
 * Order matters: the grid has 3 columns (md = 1, lg = 2, xl = 3).
 * Keep each row adding up to 3 so the "All" view has no holes.
 */
export const projects: Project[] = [
	{
		id: "blake",
		title: "Blake",
		tagline: {
			en: "The smart alternative when Excel isn't enough",
			es: "La alternativa inteligente cuando Excel ya no alcanza",
		},
		kind: { en: "Desktop App", es: "App de escritorio" },
		period: { from: "2026-11", to: "present" },
		status: { en: "Just launched · v0.4.5", es: "Recién lanzado · v0.4.5" },
		tone: "live",
		accent: ["#10b981", "#22d3ee"],
		size: "xl",
		filters: ["products"],
		summary: {
			en: "A lightweight Windows app that opens, cleans, compares and charts files with millions of rows on your own computer, then hands the result back as Excel. A Rust engine on DuckDB inside a Tauri shell; your data never leaves your machine. Built in five weeks and launched in December 2026.",
			es: "Una app ligera para Windows que abre, limpia, compara y grafica archivos de millones de filas en tu propia computadora, y te devuelve el resultado en Excel. Motor en Rust sobre DuckDB dentro de Tauri; tus datos no salen de tu equipo. Construida en cinco semanas y lanzada en diciembre de 2026.",
		},
		highlights: {
			en: [
				"Opens CSV, Excel and TXT files with millions of rows, past Excel's 1,048,576-row limit, in seconds",
				"Cleaning that detects separators, dates and amounts in both 1.234,56 and 1,234.56 formats, without touching the original file",
				"Compares two files and shows matches and differences, such as a bank reconciliation",
				"Built-in checks: balances, duplicates, outliers, Benford's law and finding which rows add up to an amount",
				"Bar, column, line, donut, histogram and waterfall charts, plus pivots and formulas",
				"Saved steps that replay on new files; no telemetry, internet only to activate the license and update",
				"Rust engine on embedded DuckDB, reading Excel with calamine and writing it in constant memory with rust_xlsxwriter",
				"Offline licenses signed with Ed25519, Paddle checkout and in-app auto-updates through the Tauri updater",
			],
			es: [
				"Abre archivos CSV, Excel y TXT de millones de filas, más allá del límite de 1.048.576 filas de Excel, en segundos",
				"Limpieza que detecta separadores, fechas y montos en formato 1.234,56 y 1,234.56, sin modificar el archivo original",
				"Compara dos archivos y muestra coincidencias y diferencias, como en una conciliación bancaria",
				"Controles integrados: saldos, duplicados, valores atípicos, ley de Benford y búsqueda de filas que suman un monto",
				"Gráficos de barras, columnas, líneas, dona, histograma y cascada, además de tablas dinámicas y fórmulas",
				"Pasos guardados que se repiten sobre archivos nuevos; sin telemetría, internet solo para activar la licencia y actualizar",
				"Motor en Rust sobre DuckDB embebido, que lee Excel con calamine y lo escribe en memoria constante con rust_xlsxwriter",
				"Licencias offline firmadas con Ed25519, pagos con Paddle y actualizaciones automáticas con el updater de Tauri",
			],
		},
		metrics: [
			{ value: "1M+", label: { en: "rows per file", es: "filas por archivo" } },
			{ value: "0", label: { en: "data sent anywhere", es: "datos enviados fuera" } },
			{ value: "6", label: { en: "chart types", es: "tipos de gráfico" } },
		],
		stack: ["Rust", "Tauri", "DuckDB", "React", "TypeScript", "Vite", "calamine", "rust_xlsxwriter", "Ed25519", "Paddle"],
		preview: "desktop",
		previewUrl: "Blake",
		images: [
			{
				src: blakeTabla,
				alt: { en: "Blake table view with 842,600 sales rows", es: "Vista de tabla de Blake con 842.600 filas de ventas" },
			},
			{
				src: blakeResultados,
				alt: { en: "Blake comparing two files", es: "Blake comparando dos archivos" },
			},
			{
				src: blakeGraficos,
				alt: { en: "Charts suggested by Blake", es: "Gráficos sugeridos por Blake" },
			},
		],
		links: [
			{ label: { en: "blake.fluxtechsoft.com", es: "blake.fluxtechsoft.com" }, url: "https://blake.fluxtechsoft.com/", kind: "live" },
			{ label: { en: "Download for Windows", es: "Descargar para Windows" }, url: "https://blake.fluxtechsoft.com/descargar/windows", kind: "download" },
			{ label: { en: "Guides", es: "Guías" }, url: "https://blake.fluxtechsoft.com/ayuda", kind: "docs" },
		],
		privateRepo: true,
	},
	{
		id: "flux",
		title: "Flux",
		tagline: {
			en: "Open-source desktop API client, a lightweight Postman alternative",
			es: "Cliente de APIs de escritorio open source, una alternativa ligera a Postman",
		},
		kind: { en: "Desktop App", es: "App de escritorio" },
		period: { from: "2026-05", to: "present" },
		status: { en: "Public Beta · v0.3.0", es: "Beta pública · v0.3.0" },
		tone: "beta",
		accent: ["#8b5cf6", "#6366f1"],
		size: "lg",
		filters: ["products", "oss"],
		summary: {
			en: "Native API client built with Tauri and Rust. HTTP, WebSocket, SSE, gRPC and GraphQL in one app, with AI-generated tests, load testing and local mock servers, all in under 30 MB of RAM.",
			es: "Cliente de APIs nativo hecho con Tauri y Rust. HTTP, WebSocket, SSE, gRPC y GraphQL en una sola app, con tests generados por IA, pruebas de carga y mock servers locales, todo en menos de 30 MB de RAM.",
		},
		highlights: {
			en: [
				"Test HTTP, WebSocket, Server-Sent Events, gRPC and GraphQL from a single workspace",
				"AI test generation, error debugging and failing-test fixes powered by Claude",
				"Built-in load testing with P95 / P99 latency reports",
				"Zero-config local mock server with AI-generated response bodies",
				"Collections, environments and optional Supabase cloud sync with row-level security",
				"CLI runner for GitHub Actions and Jenkins pipelines",
			],
			es: [
				"Prueba HTTP, WebSocket, Server-Sent Events, gRPC y GraphQL desde un mismo espacio de trabajo",
				"Generación de tests, depuración de errores y corrección de tests fallidos con Claude",
				"Pruebas de carga integradas con reportes de latencia P95 / P99",
				"Mock server local sin configuración, con respuestas generadas por IA",
				"Colecciones, entornos y sincronización opcional en la nube con Supabase y row-level security",
				"Runner por CLI para pipelines de GitHub Actions y Jenkins",
			],
		},
		metrics: [
			{ value: "<30 MB", label: { en: "RAM usage", es: "de RAM" } },
			{ value: "5", label: { en: "protocols", es: "protocolos" } },
			{ value: "3", label: { en: "desktop OSes", es: "sistemas operativos" } },
		],
		stack: [
			"Rust", "Tauri", "React", "TypeScript", "Tokio", "gRPC", "Axum", "SQLite",
			"Supabase", "Monaco Editor", "Claude API", "Zustand", "Radix UI", "Tailwind CSS",
		],
		preview: "desktop",
		previewUrl: "Flux",
		images: [
			{
				src: fluxApp,
				alt: {
					en: "Flux request editor with collections and the AI test generator",
					es: "Editor de peticiones de Flux con colecciones y el generador de tests con IA",
				},
			},
			{ src: fluxApp2, alt: { en: "Flux desktop app", es: "App de escritorio de Flux" } },
			{ src: fluxApp3, alt: { en: "Flux desktop app", es: "App de escritorio de Flux" } },
			{ src: fluxSite, alt: { en: "fluxapi.dev landing page", es: "Landing de fluxapi.dev" } },
		],
		productHunt: {
			url: "https://www.producthunt.com/products/flux-modern-api-client?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-flux-modern-api-client-2",
			postId: "1227262",
		},
		links: [
			{ label: { en: "fluxapi.dev", es: "fluxapi.dev" }, url: "https://fluxapi.dev/", kind: "live" },
			{ label: { en: "Download", es: "Descargar" }, url: "https://github.com/angeldevmobile/Flux-Post/releases/latest", kind: "download" },
			{ label: SOURCE, url: "https://github.com/angeldevmobile/Flux-Post", kind: "github" },
		],
	},
	{
		id: "flux-learning",
		title: "Flux Learning",
		tagline: {
			en: "AI flashcards with spaced repetition",
			es: "Flashcards con IA y repetición espaciada",
		},
		kind: { en: "Web & Mobile", es: "Web y móvil" },
		period: { from: "2026-04", to: "present" },
		status: { en: "In Production", es: "En producción" },
		tone: "live",
		accent: ["#a855f7", "#ec4899"],
		size: "md",
		filters: ["products", "web", "mobile"],
		summary: {
			en: "Upload a PDF, paste text or drop a YouTube link and the AI builds a deck in seconds. SM-2 spaced repetition, real-time duels, weekly leagues and a deck marketplace.",
			es: "Sube un PDF, pega texto o deja un enlace de YouTube y la IA arma un mazo en segundos. Repetición espaciada SM-2, duelos en tiempo real, ligas semanales y un marketplace de mazos.",
		},
		highlights: {
			en: [
				"Deck generation from PDFs, YouTube transcripts, web pages and plain text",
				"SM-2 spaced repetition with adaptive study sessions",
				"AI explanations when you miss a card, plus contextual hints",
				"Real-time 1v1 duels, XP levels, weekly leagues and global leaderboards",
				"Deck marketplace and an institutional dashboard for groups",
				"Free, Pro and Institutional plans",
			],
			es: [
				"Generación de mazos desde PDFs, transcripciones de YouTube, páginas web y texto",
				"Repetición espaciada SM-2 con sesiones de estudio adaptativas",
				"Explicaciones con IA cuando fallas una tarjeta, más pistas contextuales",
				"Duelos 1v1 en tiempo real, niveles de XP, ligas semanales y rankings globales",
				"Marketplace de mazos y un panel institucional para grupos",
				"Planes Free, Pro e Institucional",
			],
		},
		metrics: [
			{ value: "SM-2", label: { en: "spaced repetition", es: "repetición espaciada" } },
			{ value: "Live", label: { en: "on Vercel", es: "en Vercel" } },
			{ value: "2", label: { en: "apps, one monorepo", es: "apps, un monorepo" } },
		],
		stack: [
			"Next.js", "React", "TypeScript", "Flux API Client", "Expo", "React Native", "Supabase",
			"Claude API", "Zustand", "Tailwind CSS", "Turborepo", "Jest", "Vercel",
		],
		preview: "browser",
		previewUrl: "www.flux-learning.org",
		images: [
			{
				src: fluxLearning,
				alt: {
					en: "Flux Learning landing page with the deck generator",
					es: "Landing de Flux Learning con el generador de mazos",
				},
			},
		],
		links: [{ label: { en: "Open the app", es: "Abrir la app" }, url: "https://www.flux-learning.org/", kind: "live" }],
		privateRepo: true,
	},
	{
		id: "orion",
		title: "Orion Language",
		tagline: {
			en: "A language for backend, automation and HPC, written in Rust end to end",
			es: "Un lenguaje para backend, automatización y HPC, escrito en Rust de punta a punta",
		},
		kind: { en: "Programming Language", es: "Lenguaje de programación" },
		period: { from: "2025", to: "present" },
		status: { en: "Public Beta · v0.4.0", es: "Beta pública · v0.4.0" },
		tone: "beta",
		accent: ["#3b82f6", "#06b6d4"],
		size: "xl",
		filters: ["orion", "oss"],
		summary: {
			en: "Compiles to bytecode and runs on three backends that share one frontend: a bytecode VM, a Cranelift JIT and AOT native binaries. One executable, 58 built-in modules, no runtime to install.",
			es: "Compila a bytecode y corre en tres backends que comparten un mismo frontend: una VM de bytecode, un JIT con Cranelift y binarios nativos AOT. Un solo ejecutable, 58 módulos integrados, sin runtime que instalar.",
		},
		highlights: {
			en: [
				"Three execution backends: bytecode VM (no GIL), Cranelift JIT with VM fallback, and AOT to a native binary",
				"58 standard library modules: HTTP server and client, WebSockets, CSV / Excel, data frames, crypto, S3, SSH, Docker, LLMs and embeddings",
				"HPC data engine: a columnar frame loads and aggregates 500k CSV rows ~2× faster than Python's csv module (~6× with the binary .odf format), with rayon-parallel aggregations",
				"Streams 1M CSV rows into Postgres via COPY in ~1.2 s with a 13 MB RAM peak",
				"Linear algebra on nalgebra (BLAS-style multiply, LU, solve, eigen, SVD) and a quantum circuit simulator up to 24 qubits",
				"Optional typing, native OOP, async / await and structured error handling",
				"Built-in tooling: REPL, watch mode, test runner, benchmarks and project scaffolding",
				"Package manager backed by a GitHub-based registry (orion --add / --publish)",
				"Language server and debugger (LSP + DAP) shipped through the VS Code extension",
			],
			es: [
				"Tres backends de ejecución: VM de bytecode (sin GIL), JIT con Cranelift con respaldo en la VM, y AOT a binario nativo",
				"58 módulos en la librería estándar: servidor y cliente HTTP, WebSockets, CSV / Excel, data frames, criptografía, S3, SSH, Docker, LLMs y embeddings",
				"Motor de datos HPC: un frame columnar carga y agrega 500k filas de CSV ~2× más rápido que el módulo csv de Python (~6× con el formato binario .odf), con agregaciones paralelas con rayon",
				"Carga 1M de filas de CSV en Postgres vía COPY en ~1,2 s con un pico de 13 MB de RAM",
				"Álgebra lineal sobre nalgebra (multiplicación estilo BLAS, LU, solve, eigen, SVD) y un simulador de circuitos cuánticos de hasta 24 qubits",
				"Tipado opcional, POO nativa, async / await y manejo estructurado de errores",
				"Herramientas integradas: REPL, modo watch, test runner, benchmarks y scaffolding de proyectos",
				"Gestor de paquetes con un registro basado en GitHub (orion --add / --publish)",
				"Language server y depurador (LSP + DAP) incluidos en la extensión de VS Code",
			],
		},
		metrics: [
			{ value: "3", label: { en: "execution backends", es: "backends de ejecución" } },
			{ value: "58", label: { en: "stdlib modules", es: "módulos stdlib" } },
			{ value: "~6×", label: { en: "vs Python, columnar data", es: "vs Python, datos columnares" } },
		],
		stack: ["Rust", "Cranelift", "Bytecode VM", "AOT Compilation", "Compiler Design", "Rayon", "nalgebra", "LSP", "DAP"],
		preview: "desktop",
		previewUrl: "ORION-LANGUAGE · VS Code",
		images: [
			{
				src: orionVscode,
				alt: {
					en: "Orion code generating an Excel report, running in VS Code",
					es: "Código Orion generando un reporte de Excel, ejecutándose en VS Code",
				},
			},
			{ src: orionTerminal, alt: { en: "Orion script output in the terminal", es: "Salida de un script Orion en la terminal" } },
			{ src: orionExcel, alt: { en: "Excel report produced by an Orion script", es: "Reporte de Excel generado por un script Orion" } },
			{ src: orionDocs, alt: ORION_DOCS_ALT },
		],
		productHunt: {
			url: "https://www.producthunt.com/products/orion-language?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-orion-language",
			postId: "1210278",
		},
		links: [
			{ label: { en: "Documentation", es: "Documentación" }, url: "https://docs-orion.onrender.com/", kind: "docs" },
			{ label: { en: "Playground", es: "Playground" }, url: "https://docs-orion.onrender.com/playground", kind: "play" },
			{ label: SOURCE, url: "https://github.com/angeldevmobile/Orion", kind: "github" },
		],
	},
	{
		id: "seam",
		title: "Seam",
		tagline: {
			en: "One schema. Every language. No drift.",
			es: "Un schema. Todos los lenguajes. Sin desfases.",
		},
		kind: { en: "Open-source Library", es: "Librería open source" },
		period: { from: "2026-08", to: "present" },
		status: { en: "Published · v0.1.3", es: "Publicado · v0.1.3" },
		tone: "live",
		accent: ["#f97316", "#eab308"],
		size: "md",
		filters: ["oss"],
		summary: {
			en: "A cross-language data contract with a Rust core. Write validation once in a .seam file, and Python, Node and the browser enforce identical rules, including dates, 64-bit integers and absent vs null.",
			es: "Un contrato de datos multilenguaje con núcleo en Rust. Escribes la validación una vez en un archivo .seam, y Python, Node y el navegador aplican las mismas reglas, incluidas fechas, enteros de 64 bits y ausente vs null.",
		},
		highlights: {
			en: [
				"Hand-written Rust core with zero dependencies; schemas are loaded and compiled at runtime",
				"Bindings: PyO3 for Python, napi-rs for Node, wasm-bindgen for the browser (55 KiB brotli)",
				"Custom JSON parser keeps 64-bit integers exact, surfaced as bigint in JavaScript",
				"Tells absent apart from null in every language",
				"Generates Python TypedDicts and TypeScript interfaces",
				"95-case conformance suite that runs identically against every binding",
			],
			es: [
				"Núcleo en Rust escrito a mano y sin dependencias; los schemas se cargan y compilan en tiempo de ejecución",
				"Bindings: PyO3 para Python, napi-rs para Node, wasm-bindgen para el navegador (55 KiB con brotli)",
				"Parser JSON propio que conserva exactos los enteros de 64 bits, expuestos como bigint en JavaScript",
				"Distingue ausente de null en todos los lenguajes",
				"Genera TypedDicts de Python e interfaces de TypeScript",
				"Suite de conformidad de 95 casos que corre igual contra cada binding",
			],
		},
		metrics: [
			{ value: "3", label: { en: "registries", es: "registros" } },
			{ value: "95", label: { en: "conformance tests", es: "tests de conformidad" } },
			{ value: "55 KiB", label: { en: "WASM build", es: "build WASM" } },
		],
		stack: ["Rust", "PyO3", "napi-rs", "wasm-bindgen", "WebAssembly", "Python", "TypeScript", "Node.js"],
		preview: "code",
		images: [],
		install: [
			{ label: "Rust", cmd: "cargo add seam-core" },
			{ label: "Python", cmd: "pip install seam-schema" },
			{ label: "Node", cmd: "npm install seam-schema" },
			{ label: "Browser", cmd: "npm install seam-schema-wasm" },
		],
		productHunt: {
			url: "https://www.producthunt.com/products/seam-4?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-seam-4",
			postId: "1242240",
		},
		links: [
			{ label: SOURCE, url: "https://github.com/angeldevmobile/Seam", kind: "github" },
			{ label: { en: "crates.io", es: "crates.io" }, url: "https://crates.io/crates/seam-core", kind: "package" },
			{ label: { en: "PyPI", es: "PyPI" }, url: "https://pypi.org/project/seam-schema/", kind: "package" },
			{ label: { en: "npm", es: "npm" }, url: "https://www.npmjs.com/package/seam-schema", kind: "package" },
		],
	},
	{
		id: "orion-vscode",
		title: "Orion for VS Code",
		tagline: {
			en: "The official Orion extension on the VS Code Marketplace",
			es: "La extensión oficial de Orion en el VS Code Marketplace",
		},
		kind: { en: "Developer Tooling", es: "Herramientas para desarrolladores" },
		period: { from: "2026-07", to: "present" },
		status: { en: "On Marketplace", es: "En el Marketplace" },
		tone: "live",
		accent: ["#0ea5e9", "#6366f1"],
		size: "md",
		filters: ["orion", "oss"],
		summary: {
			en: "Syntax highlighting, IntelliSense, real compiler diagnostics, a REPL, watch mode, a test explorer and an HTTP route explorer for Orion projects.",
			es: "Resaltado de sintaxis, IntelliSense, diagnósticos reales del compilador, un REPL, modo watch, un explorador de tests y un explorador de rutas HTTP para proyectos Orion.",
		},
		highlights: {
			en: [
				"Token-level highlighting for every Orion construct, including string interpolation",
				"IntelliSense with cross-file symbol resolution, hover docs and inlay type hints",
				"Real compiler diagnostics in the Problems panel",
				"Interactive REPL, watch mode and a test explorer that discovers test_*.orx files",
				"Visual tools: UML shape diagrams, HTTP route explorer and import graphs",
				"Documentation generator and a package manager UI",
			],
			es: [
				"Resaltado a nivel de token para cada construcción de Orion, incluida la interpolación de strings",
				"IntelliSense con resolución de símbolos entre archivos, documentación al pasar el cursor y pistas de tipos en línea",
				"Diagnósticos reales del compilador en el panel de Problemas",
				"REPL interactivo, modo watch y un explorador de tests que detecta archivos test_*.orx",
				"Herramientas visuales: diagramas UML, explorador de rutas HTTP y grafos de imports",
				"Generador de documentación y una interfaz para el gestor de paquetes",
			],
		},
		stack: ["JavaScript", "Node.js", "VS Code API", "LSP", "DAP"],
		preview: "browser",
		previewUrl: "marketplace.visualstudio.com",
		images: [
			{
				src: orionMarketplace,
				alt: { en: "Orion Language listing on the VS Code Marketplace", es: "Orion Language en el VS Code Marketplace" },
			},
			{ src: orionCli, alt: { en: "Orion REPL launched from the terminal", es: "REPL de Orion abierto desde la terminal" } },
		],
		links: [
			{ label: { en: "Marketplace", es: "Marketplace" }, url: "https://marketplace.visualstudio.com/items?itemName=AngelZapata.oriondev", kind: "marketplace" },
			{ label: SOURCE, url: "https://github.com/angeldevmobile/Extension-lenguaje-orion", kind: "github" },
		],
	},
	{
		id: "orion-playground",
		title: "Orion Playground API",
		tagline: {
			en: "Sandboxed code execution behind the Orion web playground",
			es: "Ejecución de código aislada detrás del playground web de Orion",
		},
		kind: { en: "Backend Service", es: "Servicio backend" },
		period: { from: "2026-07" },
		status: { en: "Deployed", es: "Desplegado" },
		tone: "live",
		accent: ["#10b981", "#06b6d4"],
		size: "md",
		filters: ["orion", "oss"],
		summary: {
			en: "Receives Orion code over HTTP, runs it inside an isolated distroless container and returns the output as JSON. It powers the in-browser playground in the docs.",
			es: "Recibe código Orion por HTTP, lo ejecuta dentro de un contenedor distroless aislado y devuelve la salida en JSON. Es lo que hace funcionar el playground de la documentación.",
		},
		highlights: {
			en: [
				"POST /run executes snippets and reports execution time",
				"10-second timeout and 10 KB code limit per request",
				"Sliding-window rate limit of 10 requests per minute per IP",
				"Multi-stage Docker build on a distroless image to keep the attack surface small",
				"Health and version endpoints for monitoring",
			],
			es: [
				"POST /run ejecuta fragmentos de código y reporta el tiempo de ejecución",
				"Timeout de 10 segundos y límite de 10 KB de código por petición",
				"Rate limit de ventana deslizante: 10 peticiones por minuto por IP",
				"Build de Docker multi-etapa sobre una imagen distroless para reducir la superficie de ataque",
				"Endpoints de health y versión para monitoreo",
			],
		},
		stack: ["Rust", "Axum", "Tokio", "Docker", "Render"],
		preview: "browser",
		previewUrl: "docs-orion.onrender.com/playground",
		images: [
			{ src: orionPlayground, alt: { en: "Orion web playground editor", es: "Editor del playground web de Orion" } },
			{ src: orionDocs, alt: ORION_DOCS_ALT },
		],
		links: [
			{ label: { en: "Try it", es: "Probarlo" }, url: "https://docs-orion.onrender.com/playground", kind: "play" },
			{ label: SOURCE, url: "https://github.com/angeldevmobile/PlayGround---API", kind: "github" },
		],
	},
	{
		id: "smartremote",
		title: "SmartRemote",
		tagline: { en: "Your phone is your TV remote", es: "Tu celular es el control de tu TV" },
		kind: { en: "Mobile App", es: "App móvil" },
		period: { from: "2026-07", to: "present" },
		status: { en: "Beta", es: "Beta" },
		tone: "beta",
		accent: ["#06b6d4", "#22d3ee"],
		size: "lg",
		filters: ["mobile", "oss"],
		summary: {
			en: "Flutter remote control for Smart TVs over local Wi-Fi. No ads, no accounts, no cloud: the phone talks directly to the TV.",
			es: "Control remoto en Flutter para Smart TVs por Wi-Fi local. Sin anuncios, sin cuentas, sin nube: el celular habla directamente con la TV.",
		},
		highlights: {
			en: [
				"LG webOS (WebSocket SSAP), Roku (ECP over HTTP) and Android / Google TV (Remote v2 over TLS + protobuf)",
				"Automatic TV discovery with SSDP and mDNS, following the TV when its IP changes",
				"One-time PIN pairing that is remembered across sessions",
				"D-pad and touchpad modes, volume, channels, number pad and app shortcuts",
				"Voice dictation to type on the TV",
				"Wake-on-LAN power on for webOS TVs",
			],
			es: [
				"LG webOS (WebSocket SSAP), Roku (ECP sobre HTTP) y Android / Google TV (Remote v2 sobre TLS + protobuf)",
				"Descubrimiento automático de TVs con SSDP y mDNS, que sigue a la TV cuando cambia su IP",
				"Emparejamiento con PIN una sola vez, recordado entre sesiones",
				"Modos D-pad y touchpad, volumen, canales, teclado numérico y accesos a apps",
				"Dictado por voz para escribir en la TV",
				"Encendido por Wake-on-LAN en TVs webOS",
			],
		},
		metrics: [
			{ value: "3", label: { en: "TV platforms", es: "plataformas de TV" } },
			{ value: "0", label: { en: "servers or accounts", es: "servidores o cuentas" } },
			{ value: "2", label: { en: "targets: Android, iOS", es: "destinos: Android, iOS" } },
		],
		stack: ["Flutter", "Dart", "Riverpod", "WebSocket", "Protobuf", "TLS", "mDNS / SSDP", "Speech-to-Text"],
		preview: "phone",
		images: [
			{
				src: smartRemote,
				alt: {
					en: "SmartRemote remote screen with D-pad, volume and channel controls",
					es: "Pantalla de control de SmartRemote con D-pad, volumen y canales",
				},
			},
			{ src: smartVoice, alt: { en: "SmartRemote voice dictation screen", es: "Pantalla de dictado por voz de SmartRemote" } },
			{
				src: smartFeature,
				alt: {
					en: "SmartRemote feature graphic: LG webOS, Android TV and Roku",
					es: "Gráfico de SmartRemote: LG webOS, Android TV y Roku",
				},
			},
		],
		links: [{ label: SOURCE, url: "https://github.com/angeldevmobile/SmartController", kind: "github" }],
	},
	{
		id: "portfolio",
		title: "Portfolio & E-commerce",
		tagline: { en: "This site, plus a full-stack store", es: "Este sitio, más una tienda full stack" },
		kind: { en: "Web", es: "Web" },
		period: { from: "2025", to: "present" },
		status: { en: "Active", es: "Activo" },
		tone: "live",
		accent: ["#6366f1", "#a855f7"],
		size: "md",
		filters: ["web", "oss"],
		summary: {
			en: "Full-stack eCommerce platform with admin & user portals, secure payment processing and product management, alongside the developer portfolio you are looking at.",
			es: "Plataforma de eCommerce full stack con portales de administración y de cliente, pagos seguros y gestión de productos, junto con el portafolio que estás viendo.",
		},
		highlights: {
			en: [
				"Admin and customer portals",
				"Secure payment processing and product management",
				"Animated, responsive developer portfolio",
			],
			es: [
				"Portales de administración y de cliente",
				"Pagos seguros y gestión de productos",
				"Portafolio animado y responsive",
			],
		},
		stack: ["React", "TypeScript", "Spring Boot", "Node.js", "Tailwind CSS", "Vite"],
		preview: "browser",
		previewUrl: "angelzapata.dev",
		images: [{ src: portfolioShot, alt: { en: "Developer portfolio home page", es: "Página de inicio del portafolio" } }],
		links: [
			{ label: { en: "Live site", es: "Sitio en vivo" }, url: "https://angelzapata.dev/", kind: "live" },
			{ label: SOURCE, url: "https://github.com/angeldevmobile/Portfolio-Dev", kind: "github" },
		],
	},
];

/** Shipped products (Blake, Flux, Flux Learning) */
export const PRODUCT_COUNT = projects.filter((p) => p.filters.includes("products")).length;

/** Packages on crates.io, PyPI and npm (Seam) */
export const PACKAGES_PUBLISHED = 4;

/** Orion standard library modules */
export const ORION_STDLIB_MODULES = 58;

export const getProject = (id: string) => {
	const p = projects.find((x) => x.id === id);
	if (!p) throw new Error(`Unknown project: ${id}`);
	return p;
};
