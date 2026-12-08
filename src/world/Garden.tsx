import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { Followable } from "./CameraRig";
import { GARDEN, dayPosition } from "./lib/garden";
import { heightAt } from "./lib/terrain";
import { PALETTE } from "./palette";
import { useLang } from "../i18n/LanguageContext";
import data from "./data/contributions.json";

/*
 * The commits garden: a year of real GitHub contributions (fetched at build
 * time by scripts/fetch-contributions.mjs) as a half ring of glowing blocks,
 * one per day, taller and brighter the busier the day. The busiest days grow
 * a crystal on top. The blocks sprout in a wave, oldest to newest, the first
 * time the explorer comes near; a board in the middle sums the year up.
 */

type Day = [week: number, weekday: number, level: number, count: number];
const DAYS = data.days as Day[];

const HEIGHT = [0.06, 0.5, 1, 1.6, 2.4];
/** Empty days a dim slate, then teal to bright aqua: readable at night and by day */
const COLOR = ["#334166", "#0f8f84", "#14c4b0", "#3ee6d2", "#9ffcef"];
const SIZE = 0.62;
/** Seconds for the sprouting wave to sweep the whole year */
const SWEEP = 3.2;
const GROW = 0.6;
const WAKE_DISTANCE = 34;

const blockGeo = new THREE.BoxGeometry(SIZE, 1, SIZE * 1.3).translate(0, 0.5, 0);
const crystalGeo = new THREE.OctahedronGeometry(0.22, 0);

/** Standard material whose glow follows each instance's colour */
const makeBlockMaterial = () => {
	const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1, flatShading: true });
	mat.onBeforeCompile = (shader) => {
		// USE_INSTANCING_COLOR only reaches the vertex shader; the fragment side sees USE_COLOR
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <emissivemap_fragment>",
			"#include <emissivemap_fragment>\n#ifdef USE_COLOR\n\ttotalEmissiveRadiance += vColor.rgb * 0.55;\n#endif",
		);
	};
	return mat;
};

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

const Blocks: React.FC<{ follow: React.RefObject<Followable | null> }> = ({ follow }) => {
	const blocks = useRef<THREE.InstancedMesh>(null);
	const crystals = useRef<THREE.InstancedMesh>(null);
	const material = useMemo(makeBlockMaterial, []);
	const crystalMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#a7fff3", toneMapped: false }), []);

	const placed = useMemo(
		() =>
			DAYS.map(([week, weekday, level, count]) => {
				const p = dayPosition(week, weekday, data.weeks);
				return { ...p, y: heightAt(p.x, p.z) - 0.25, level, count, week, weekday };
			}),
		[],
	);
	const tops = useMemo(() => placed.filter((d) => d.level >= 4), [placed]);
	const wake = useRef<number | null>(null);
	const done = useRef(false);

	const m = useMemo(() => new THREE.Matrix4(), []);
	const q = useMemo(() => new THREE.Quaternion(), []);
	const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
	const pos = useMemo(() => new THREE.Vector3(), []);
	const scale = useMemo(() => new THREE.Vector3(), []);

	// Colours once; heights start flat
	useEffect(() => {
		const mesh = blocks.current;
		if (!mesh) return;
		const col = new THREE.Color();
		placed.forEach((d, i) => {
			// The instance colour drives both the surface and the glow
			col.set(COLOR[d.level]);
			mesh.setColorAt(i, col);
		});
		if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
	}, [placed]);

	useFrame(({ clock }) => {
		const mesh = blocks.current;
		const top = crystals.current;
		if (!mesh || !top) return;
		const t = clock.elapsedTime;
		if (wake.current === null) {
			const p = follow.current?.currPos;
			if (p && Math.hypot(p.x - GARDEN.x, p.z - GARDEN.z) < WAKE_DISTANCE) wake.current = t;
		}
		const since = wake.current === null ? -1 : t - wake.current;
		const growing = since >= 0 && since < SWEEP + GROW + 0.1;
		if (done.current && !growing) {
			// Grown: only the crystals keep turning
			tops.forEach((d, i) => {
				q.setFromAxisAngle(up, t * 0.8 + i);
				pos.set(d.x, d.y + HEIGHT[d.level] + 0.32 + Math.sin(t * 1.6 + i) * 0.05, d.z);
				m.compose(pos, q, scale.set(1, 1.4, 1));
				top.setMatrixAt(i, m);
			});
			top.instanceMatrix.needsUpdate = true;
			return;
		}
		placed.forEach((d, i) => {
			// Each day sprouts in turn, oldest first
			const order = (d.week * 7 + d.weekday) / DAYS.length;
			const k = since < 0 ? 0 : ease((since - order * SWEEP) / GROW);
			// Long side pointing at the centre of the ring
			q.setFromAxisAngle(up, Math.PI / 2 - d.angle);
			pos.set(d.x, d.y, d.z);
			scale.set(1, Math.max(0.001, HEIGHT[d.level] * k + 0.25), 1);
			m.compose(pos, q, scale);
			mesh.setMatrixAt(i, m);
		});
		mesh.instanceMatrix.needsUpdate = true;
		tops.forEach((d, i) => {
			const order = (d.week * 7 + d.weekday) / DAYS.length;
			const k = since < 0 ? 0 : ease((since - order * SWEEP - GROW) / 0.4);
			pos.set(d.x, d.y + HEIGHT[d.level] + 0.32, d.z);
			m.compose(pos, q.identity(), scale.set(k, k * 1.4, k));
			top.setMatrixAt(i, m);
		});
		top.instanceMatrix.needsUpdate = true;
		if (since > SWEEP + GROW) done.current = true;
	});

	return (
		<>
			<instancedMesh ref={blocks} args={[blockGeo, material, placed.length]} frustumCulled={false} />
			<instancedMesh ref={crystals} args={[crystalGeo, crystalMat, Math.max(1, tops.length)]} frustumCulled={false} />
		</>
	);
};

/** The year in numbers, on a board in the middle facing the trail */
const Board: React.FC = () => {
	const { lang, ui } = useLang();
	const g = ui.world.garden;
	const tex = useMemo(() => {
		const c = document.createElement("canvas");
		c.width = 768;
		c.height = 432;
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = 4;
		return t;
	}, []);

	useEffect(() => {
		const ctx = (tex.image as HTMLCanvasElement).getContext("2d")!;
		const W = 768;
		const H = 432;
		ctx.fillStyle = "#050c18";
		ctx.fillRect(0, 0, W, H);
		ctx.strokeStyle = PALETTE.accent;
		ctx.lineWidth = 6;
		ctx.strokeRect(8, 8, W - 16, H - 16);
		ctx.textAlign = "center";
		ctx.fillStyle = "#67e8f9";
		ctx.font = "600 30px Consolas, Menlo, monospace";
		ctx.fillText(g.title.toUpperCase(), W / 2, 66);
		ctx.fillStyle = "#f0fdff";
		ctx.font = "700 110px Consolas, Menlo, monospace";
		ctx.fillText(String(data.total), W / 2, 182);
		ctx.fillStyle = "#c7f9ff";
		ctx.font = "500 30px system-ui, sans-serif";
		ctx.fillText(g.total, W / 2, 224);
		const best = new Date(`${data.best.date}T12:00:00`).toLocaleDateString(lang === "es" ? "es-PE" : "en-US", { day: "numeric", month: "short", year: "numeric" });
		ctx.font = "500 28px system-ui, sans-serif";
		ctx.fillStyle = "#e2e8f0";
		ctx.fillText(g.streak(data.streak), W / 2, 288);
		ctx.fillText(g.best(best, data.best.count), W / 2, 330);
		// The level scale, as on GitHub
		const sx = W / 2 - 150;
		ctx.font = "500 22px system-ui, sans-serif";
		ctx.fillStyle = "#94a3b8";
		ctx.textAlign = "right";
		ctx.fillText(g.less, sx - 14, 388);
		COLOR.forEach((c, i) => {
			ctx.fillStyle = c;
			ctx.fillRect(sx + i * 60, 366, 44, 28);
		});
		ctx.textAlign = "left";
		ctx.fillStyle = "#94a3b8";
		ctx.fillText(g.more, sx + 5 * 60 - 2, 388);
		tex.needsUpdate = true;
	}, [g, lang, tex]);

	const bx = GARDEN.x + 7;
	const y = heightAt(bx, GARDEN.z);
	return (
		// At the open side of the ring, its face towards the trail (east)
		<group position={[bx, y, GARDEN.z]} rotation={[0, Math.PI / 2, 0]}>
			{[-1, 1].map((s) => (
				<mesh key={s} position={[s * 1.25, 1.1, -0.05]}>
					<boxGeometry args={[0.12, 2.2, 0.12]} />
					<meshStandardMaterial color="#1f2740" flatShading />
				</mesh>
			))}
			<mesh position={[0, 2.05, -0.06]}>
				<boxGeometry args={[2.8, 1.65, 0.08]} />
				<meshStandardMaterial color="#1f2740" flatShading />
			</mesh>
			<mesh position={[0, 2.05, 0]}>
				<planeGeometry args={[2.66, 1.5]} />
				<meshBasicMaterial map={tex} toneMapped={false} />
			</mesh>
		</group>
	);
};

const Garden: React.FC<{ follow: React.RefObject<Followable | null> }> = ({ follow }) => (
	<>
		<Blocks follow={follow} />
		<Board />
	</>
);

export default Garden;
