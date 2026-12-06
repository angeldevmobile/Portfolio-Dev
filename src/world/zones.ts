/*
 * The journey: a valley path runs from the camp (south, +z) to the foot of
 * Orion (north, -z). Each zone is a mountain beside the path; Orion is the
 * highest peak and closes the route.
 *
 * Positions are world units. `side` puts the peak left (-1) or right (+1)
 * of the path; the terrain keeps the path itself flat and walkable.
 */

export type ZoneKind = "project" | "experience" | "education" | "contact";

export interface ZoneDef {
	id: string;
	kind: ZoneKind;
	/** Project id in src/data/projects.ts, for project zones */
	projectId?: string;
	/** Distance along the path, measured as world z */
	z: number;
	side: -1 | 0 | 1;
	/** How far from the path centre the peak stands */
	offset: number;
	/** Peak height above the valley floor */
	height: number;
	/** Footprint radius of the mountain */
	radius: number;
}

export const PATH_START_Z = 205;
export const PATH_END_Z = -178;

export const zones: ZoneDef[] = [
	{ id: "experience", kind: "experience", z: 158, side: -1, offset: 46, height: 30, radius: 34 },
	{ id: "education", kind: "education", z: 124, side: 1, offset: 46, height: 28, radius: 32 },
	{ id: "smartremote", kind: "project", projectId: "smartremote", z: 88, side: -1, offset: 48, height: 34, radius: 34 },
	{ id: "seam", kind: "project", projectId: "seam", z: 54, side: 1, offset: 48, height: 36, radius: 34 },
	{ id: "flux-learning", kind: "project", projectId: "flux-learning", z: 18, side: -1, offset: 50, height: 40, radius: 36 },
	{ id: "flux", kind: "project", projectId: "flux", z: -18, side: 1, offset: 52, height: 46, radius: 38 },
	{ id: "blake", kind: "project", projectId: "blake", z: -56, side: -1, offset: 52, height: 50, radius: 40 },
	{ id: "contact", kind: "contact", z: -92, side: 1, offset: 50, height: 38, radius: 34 },
	{ id: "orion-playground", kind: "project", projectId: "orion-playground", z: -128, side: -1, offset: 44, height: 44, radius: 30 },
	{ id: "orion-vscode", kind: "project", projectId: "orion-vscode", z: -134, side: 1, offset: 44, height: 46, radius: 30 },
	{ id: "orion", kind: "project", projectId: "orion", z: -222, side: 0, offset: 0, height: 96, radius: 62 },
];
