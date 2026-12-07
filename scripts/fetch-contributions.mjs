/*
 * Fetches the public GitHub contributions calendar (the green squares on a
 * profile) and writes it to src/world/data/contributions.json for the
 * commits garden. Public page, no token needed; run it before a deploy to
 * refresh the garden:
 *
 *   node scripts/fetch-contributions.mjs [login]
 *
 * The login defaults to the owner of this repository's origin remote.
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "src/world/data/contributions.json");

const login =
	process.argv[2] ??
	(() => {
		const url = execSync("git remote get-url origin", { cwd: root }).toString().trim();
		const m = url.match(/github\.com[/:]([^/]+)\//);
		if (!m) throw new Error(`Can't tell the GitHub login from ${url}; pass it as an argument`);
		return m[1];
	})();

const res = await fetch(`https://github.com/users/${login}/contributions`, { headers: { "User-Agent": "portfolio-build-script" } });
if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
const html = await res.text();

// Each day: <td … data-date="YYYY-MM-DD" id="contribution-day-component-D-W" data-level="L">
const days = new Map();
for (const m of html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})" id="contribution-day-component-(\d+)-(\d+)" data-level="(\d)"/g)) {
	days.set(`contribution-day-component-${m[2]}-${m[3]}`, { date: m[1], weekday: +m[2], week: +m[3], level: +m[4], count: 0 });
}
// …and its tooltip: "3 contributions on May 4th." / "No contributions on …"
for (const m of html.matchAll(/for="(contribution-day-component-\d+-\d+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
	const day = days.get(m[1]);
	const n = m[2].match(/^(\d[\d,]*) contribution/);
	if (day) day.count = n ? Number(n[1].replace(/,/g, "")) : 0;
}
if (days.size < 300) throw new Error(`Only found ${days.size} days: has the page changed?`);

const list = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
const weeks = Math.max(...list.map((d) => d.week)) + 1;
const total = list.reduce((s, d) => s + d.count, 0);
// Longest run of days with at least one contribution
let streak = 0;
let run = 0;
for (const d of list) {
	run = d.count > 0 ? run + 1 : 0;
	streak = Math.max(streak, run);
}
const best = list.reduce((b, d) => (d.count > b.count ? d : b), list[0]);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(
	out,
	JSON.stringify(
		{
			login,
			fetched: new Date().toISOString().slice(0, 10),
			total,
			streak,
			best: { date: best.date, count: best.count },
			weeks,
			// [week, weekday, level, count] per day, oldest first
			days: list.map((d) => [d.week, d.weekday, d.level, d.count]),
		},
		null,
		0,
	) + "\n",
);
console.log(`${login}: ${total} contributions in ${list.length} days, ${weeks} weeks, longest streak ${streak}, best day ${best.date} (${best.count})`);
