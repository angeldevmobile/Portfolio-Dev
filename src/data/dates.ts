import type { Lang, Period } from "./types";

const MONTHS: Record<Lang, string[]> = {
	en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
	es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
};

const PRESENT: Record<Lang, string> = { en: "Present", es: "Actualidad" };

const now = new Date();
/** Current absolute month index */
export const NOW = now.getFullYear() * 12 + now.getMonth();

/** Absolute month index; a year-only date counts from January */
export const toMonth = (ym: string) => {
	const [y, m] = ym.split("-").map(Number);
	return y * 12 + ((m || 1) - 1);
};

/** "2024-11" → "Nov 2024"; undefined → "Present" */
export const formatDate = (ym: string | undefined, lang: Lang) => {
	if (!ym || ym === "present") return PRESENT[lang];
	const [y, m] = ym.split("-").map(Number);
	return m ? `${MONTHS[lang][m - 1]} ${y}` : `${y}`;
};

export const formatPeriod = (p: Period, lang: Lang) =>
	p.to ? `${formatDate(p.from, lang)} – ${formatDate(p.to, lang)}` : formatDate(p.from, lang);

/** Inclusive month count, like LinkedIn. Empty when the start has no month. */
export const formatDuration = (start: string, end: string | undefined, lang: Lang) => {
	if (!start.includes("-")) return "";
	const months = (end ? toMonth(end) : NOW) - toMonth(start) + 1;
	const y = Math.floor(months / 12);
	const m = months % 12;
	const parts: string[] = [];
	if (lang === "es") {
		if (y) parts.push(`${y} ${y > 1 ? "años" : "año"}`);
		if (m) parts.push(`${m} ${m > 1 ? "meses" : "mes"}`);
	} else {
		if (y) parts.push(`${y} yr${y > 1 ? "s" : ""}`);
		if (m) parts.push(`${m} mo${m > 1 ? "s" : ""}`);
	}
	return parts.join(" ");
};
