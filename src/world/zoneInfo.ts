import type { Lang } from "../data/types";
import { getProject } from "../data/projects";
import { roles } from "../data/experience";
import { certifications, degree } from "../data/education";
import type { UIStrings } from "../i18n/ui";
import { zones } from "./zones";

/*
 * The three lines a zone shows on its floating hologram (and its name in the
 * "zone unlocked" toast). Projects read from projects.ts; the town and the
 * contact tower summarise their own data.
 */
export interface ZoneSummary {
	title: string;
	subtitle: string;
	tagline: string;
}

const firstYear = () => Math.min(...roles.map((r) => Number(r.start.slice(0, 4))));

export const zoneSummary = (zoneId: string, lang: Lang, ui: UIStrings): ZoneSummary | undefined => {
	const zone = zones.find((z) => z.id === zoneId);
	if (!zone) return undefined;
	const w = ui.world.zones;

	switch (zone.kind) {
		case "project": {
			const p = zone.projectId ? getProject(zone.projectId) : undefined;
			if (!p) return undefined;
			return { title: p.title, subtitle: `${p.kind[lang]} · ${p.status[lang]}`, tagline: p.tagline[lang] };
		}
		case "experience":
			return {
				title: ui.nav.experience,
				subtitle: `${roles[0].title[lang]} · ${roles[0].company}`,
				tagline: w.experienceTag(roles.length, firstYear()),
			};
		case "education":
			return {
				title: ui.nav.education,
				subtitle: `${degree.status[lang]} · ${degree.school}`,
				tagline: w.educationTag(certifications.length),
			};
		case "contact":
			return { title: ui.nav.contact, subtitle: w.contactSub, tagline: w.contactTag };
	}
};
