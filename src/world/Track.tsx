import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { ConeCollider, ConvexHullCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import type { Followable } from "./CameraRig";
import { LAP_LENGTH, TRACK, formatLap, trackCoord, trackPoint } from "./lib/track";
import { PALETTE } from "./palette";
import { useWorld } from "./state";
import { useLang } from "../i18n/LanguageContext";
import { playSound } from "./audio/sound";

/*
 * The rover track: an asphalt loop with glowing edges, kerbs in the turns,
 * a tabletop jump and two rollers, cones to knock over and a start gantry.
 * Driving over the line starts the lap clock; a full loop through all four
 * sectors stops it, keeps the best lap and starts the next one.
 * Lives inside <Physics>.
 */

const { x: CX, z: CZ, y: Y, straight: S, radius: R, halfWidth: W, startX } = TRACK;
const LINE_X = CX + startX;
const SOUTH_Z = CZ + R;

const darkMat = new THREE.MeshStandardMaterial({ color: "#1f2740", flatShading: true, roughness: 0.7 });
const rampMat = new THREE.MeshStandardMaterial({ color: "#2c3756", flatShading: true, roughness: 0.6, metalness: 0.2 });
const glowMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });
const warmMat = new THREE.MeshBasicMaterial({ color: "#ffe2b0", toneMapped: false });
const coneMat = new THREE.MeshStandardMaterial({ color: "#fb923c", roughness: 0.5, emissive: "#7c2d12", emissiveIntensity: 0.4 });
const stripeMat = new THREE.MeshBasicMaterial({ color: "#f8fafc", toneMapped: false });

/* ---------- Asphalt ---------- */

/** Dash period along the loop: a whole number of them fits one lap */
const PERIODS = Math.round(LAP_LENGTH / 8);
const SEGMENTS = 180;

const useAsphalt = () =>
	useMemo(() => {
		// Ribbon along the centre line, inner edge to outer edge
		const pos: number[] = [];
		const uv: number[] = [];
		const index: number[] = [];
		for (let i = 0; i <= SEGMENTS; i++) {
			const s = (i / SEGMENTS) * LAP_LENGTH;
			const p = trackPoint(s);
			// Outwards is to the right of travel
			const nx = -p.dz;
			const nz = p.dx;
			for (const side of [-1, 1]) {
				pos.push(p.x + nx * W * side - CX, 0, p.z + nz * W * side - CZ);
				uv.push(side < 0 ? 0 : 1, (s / LAP_LENGTH) * PERIODS);
			}
			if (i < SEGMENTS) {
				const a = i * 2;
				index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
			}
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
		geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
		geo.setIndex(index);
		geo.computeVertexNormals();

		// Texture: across (x) × one dash period along (y)
		const canvas = (draw: (ctx: CanvasRenderingContext2D) => void) => {
			const c = document.createElement("canvas");
			c.width = 128;
			c.height = 256;
			draw(c.getContext("2d")!);
			const tex = new THREE.CanvasTexture(c);
			tex.wrapS = THREE.ClampToEdgeWrapping;
			tex.wrapT = THREE.RepeatWrapping;
			tex.anisotropy = 4;
			return tex;
		};
		const lines = (ctx: CanvasRenderingContext2D) => {
			ctx.fillRect(5, 0, 5, 256);
			ctx.fillRect(118, 0, 5, 256);
			ctx.fillRect(62, 0, 4, 120);
		};
		const map = canvas((ctx) => {
			ctx.fillStyle = "#1a2030";
			ctx.fillRect(0, 0, 128, 256);
			// Speckled grit
			for (let i = 0; i < 900; i++) {
				const v = 30 + Math.floor(Math.random() * 30);
				ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 14})`;
				ctx.fillRect(Math.random() * 128, Math.random() * 256, 1.5, 1.5);
			}
			ctx.fillStyle = "#e9fbff";
			lines(ctx);
		});
		map.colorSpace = THREE.SRGBColorSpace;
		const glow = canvas((ctx) => {
			ctx.fillStyle = "#000";
			ctx.fillRect(0, 0, 128, 256);
			ctx.fillStyle = "#fff";
			lines(ctx);
		});
		const mat = new THREE.MeshStandardMaterial({
			map,
			emissiveMap: glow,
			emissive: new THREE.Color(PALETTE.accent),
			emissiveIntensity: 0.9,
			roughness: 0.9,
			polygonOffset: true,
			polygonOffsetFactor: -2,
		});
		return { geo, mat };
	}, []);

/** Chequered start/finish strip across the south straight */
const useChequer = () =>
	useMemo(() => {
		const c = document.createElement("canvas");
		c.width = 32;
		c.height = 256;
		const ctx = c.getContext("2d")!;
		for (let i = 0; i < 2; i++)
			for (let j = 0; j < 16; j++) {
				ctx.fillStyle = (i + j) % 2 ? "#0b1020" : "#f1f5f9";
				ctx.fillRect(i * 16, j * 16, 16, 16);
			}
		const tex = new THREE.CanvasTexture(c);
		tex.colorSpace = THREE.SRGBColorSpace;
		tex.magFilter = THREE.NearestFilter;
		return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 });
	}, []);

/* ---------- Kerbs in the turns ---------- */

const KERBS = (() => {
	const out: { x: number; z: number; rot: number; red: boolean }[] = [];
	const turn = Math.PI * R;
	for (const start of [2 * S, 4 * S + turn]) {
		for (let k = 0, s = start + 0.5; s < start + turn; s += 1.1, k++) {
			const p = trackPoint(s);
			for (const side of [-1, 1]) {
				const off = side * (W + 0.3);
				out.push({ x: p.x - p.dz * off, z: p.z + p.dx * off, rot: Math.atan2(p.dx, p.dz), red: k % 2 === 0 });
			}
		}
	}
	return out;
})();

const Kerbs: React.FC = () => {
	const ref = useRef<THREE.InstancedMesh>(null);
	useEffect(() => {
		const mesh = ref.current;
		if (!mesh) return;
		const m = new THREE.Matrix4();
		const q = new THREE.Quaternion();
		const up = new THREE.Vector3(0, 1, 0);
		const red = new THREE.Color("#f43f5e");
		const white = new THREE.Color("#e2e8f0");
		KERBS.forEach((k, i) => {
			q.setFromAxisAngle(up, k.rot);
			m.compose(new THREE.Vector3(k.x, Y + 0.03, k.z), q, new THREE.Vector3(1, 1, 1));
			mesh.setMatrixAt(i, m);
			mesh.setColorAt(i, k.red ? red : white);
		});
		mesh.instanceMatrix.needsUpdate = true;
		if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
	}, []);
	return (
		<instancedMesh ref={ref} args={[undefined, undefined, KERBS.length]} frustumCulled={false}>
			<boxGeometry args={[0.6, 0.06, 1]} />
			<meshStandardMaterial roughness={0.6} />
		</instancedMesh>
	);
};

/* ---------- Ramps ---------- */

interface Ramp {
	/** Centre on the ground */
	x: number;
	z: number;
	/** Length of each slope, half the flat top, height, width across the track */
	run: number;
	top: number;
	h: number;
	w: number;
}

const RAMPS: Ramp[] = [
	// A tabletop jump on the north straight, on its outer side (the inner lane goes round it)
	{ x: CX, z: CZ - R - 1.5, run: 4, top: 1.5, h: 0.8, w: 4.4 },
	// Two rollers on the south straight, past the line
	{ x: CX + 5, z: SOUTH_Z, run: 1.3, top: 0.3, h: 0.28, w: W * 2 },
	{ x: CX + 8.6, z: SOUTH_Z, run: 1.3, top: 0.3, h: 0.28, w: W * 2 },
];

const rampProfile = (r: Ramp): [number, number][] => [
	[-r.run - r.top, 0],
	[-r.top, r.h],
	[r.top, r.h],
	[r.run + r.top, 0],
];

const RampMesh: React.FC<{ ramp: Ramp }> = ({ ramp }) => {
	const { geo, hull } = useMemo(() => {
		const shape = new THREE.Shape();
		const prof = rampProfile(ramp);
		shape.moveTo(prof[0][0], prof[0][1]);
		for (const [x, y] of prof.slice(1)) shape.lineTo(x, y);
		shape.closePath();
		const g = new THREE.ExtrudeGeometry(shape, { depth: ramp.w, bevelEnabled: false });
		g.translate(0, 0, -ramp.w / 2);
		g.computeVertexNormals();
		const pts: number[] = [];
		for (const [x, y] of prof) for (const z of [-ramp.w / 2, ramp.w / 2]) pts.push(x, y, z);
		return { geo: g, hull: new Float32Array(pts) };
	}, [ramp]);
	return (
		<group position={[ramp.x, Y - 0.02, ramp.z]}>
			<mesh geometry={geo} material={rampMat} />
			{/* Glowing lips where the slopes meet the top */}
			{[-1, 1].map((s) => (
				<mesh key={s} position={[s * ramp.top, ramp.h + 0.01, 0]} material={glowMat}>
					<boxGeometry args={[0.08, 0.03, ramp.w]} />
				</mesh>
			))}
			<ConvexHullCollider args={[hull]} friction={0.9} />
		</group>
	);
};

const Ramps: React.FC = () => (
	<RigidBody type="fixed" colliders={false}>
		{RAMPS.map((r, i) => (
			<RampMesh key={i} ramp={r} />
		))}
	</RigidBody>
);

/* ---------- Cones ---------- */

const CONE_H = 0.62;
const CONE_R = 0.22;
/** On the inner edge of both turns, round the apex */
const CONES = (() => {
	const out: { x: number; z: number }[] = [];
	const turn = Math.PI * R;
	for (const start of [2 * S, 4 * S + turn]) {
		for (let k = 1; k <= 5; k++) {
			const p = trackPoint(start + (turn * k) / 6);
			const off = -(W + 0.9);
			out.push({ x: p.x - p.dz * off, z: p.z + p.dx * off });
		}
	}
	return out;
})();

const coneGeo = new THREE.ConeGeometry(CONE_R, CONE_H, 10);
const coneBase = new THREE.BoxGeometry(0.5, 0.05, 0.5);
const coneStripe = new THREE.CylinderGeometry(CONE_R * 0.52, CONE_R * 0.64, 0.09, 10, 1, true);

/** Light cones that topple; they stand up again while nobody is near */
const Cones: React.FC<{ follow: React.RefObject<Followable | null> }> = ({ follow }) => {
	const bodies = useRef<(RapierRigidBody | null)[]>([]);
	const tidy = useRef(true);
	useFrame(() => {
		const p = follow.current?.currPos;
		if (!p) return;
		const far = Math.abs(p.x - CX) > S + R + 60 || Math.abs(p.z - CZ) > R + 60;
		if (!far) {
			tidy.current = false;
			return;
		}
		if (tidy.current) return;
		tidy.current = true;
		CONES.forEach((c, i) => {
			const b = bodies.current[i];
			if (!b) return;
			b.setTranslation({ x: c.x, y: Y + CONE_H / 2 + 0.03, z: c.z }, false);
			b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, false);
			b.setLinvel({ x: 0, y: 0, z: 0 }, false);
			b.setAngvel({ x: 0, y: 0, z: 0 }, false);
			b.sleep();
		});
	});
	return (
		<>
			{CONES.map((c, i) => (
				<RigidBody
					key={i}
					ref={(b) => {
						bodies.current[i] = b;
					}}
					position={[c.x, Y + CONE_H / 2 + 0.03, c.z]}
					colliders={false}
					canSleep
					linearDamping={0.4}
					angularDamping={0.5}>
					<ConeCollider args={[CONE_H / 2, CONE_R + 0.03]} mass={0.25} friction={0.7} restitution={0.2} />
					<mesh geometry={coneGeo} material={coneMat} />
					<mesh geometry={coneBase} material={darkMat} position={[0, -CONE_H / 2 + 0.025, 0]} />
					<mesh geometry={coneStripe} material={stripeMat} position={[0, 0.02, 0]} />
				</RigidBody>
			))}
		</>
	);
};

/* ---------- Gantry and lamps ---------- */

const Gantry: React.FC = () => {
	const { ui } = useLang();
	const best = useWorld((s) => s.bestLap);
	const last = useWorld((s) => s.lastLap);
	const tex = useMemo(() => {
		const c = document.createElement("canvas");
		c.width = 512;
		c.height = 160;
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		return t;
	}, []);
	// Redrawn only when a lap ends or the language changes
	useEffect(() => {
		const ctx = (tex.image as HTMLCanvasElement).getContext("2d")!;
		ctx.fillStyle = "#050a14";
		ctx.fillRect(0, 0, 512, 160);
		ctx.strokeStyle = PALETTE.accent;
		ctx.lineWidth = 5;
		ctx.strokeRect(6, 6, 500, 148);
		ctx.textAlign = "center";
		const col = (x: number, label: string, value: number | null) => {
			ctx.fillStyle = "#67e8f9";
			ctx.font = "600 28px Consolas, Menlo, monospace";
			ctx.fillText(label.toUpperCase(), x, 58);
			ctx.fillStyle = "#f0fdff";
			ctx.font = "700 56px Consolas, Menlo, monospace";
			ctx.fillText(value === null ? "-:--.-" : formatLap(value), x, 122);
		};
		col(132, ui.world.track.best, best);
		col(380, ui.world.track.last, last);
		tex.needsUpdate = true;
	}, [best, last, ui, tex]);

	const span = W + 0.8;
	return (
		<group position={[LINE_X, Y, SOUTH_Z]}>
			{[-1, 1].map((s) => (
				<mesh key={s} position={[0, 2.3, s * span]} material={darkMat}>
					<boxGeometry args={[0.28, 4.6, 0.28]} />
				</mesh>
			))}
			<mesh position={[0, 4.75, 0]} material={darkMat}>
				<boxGeometry args={[0.5, 0.5, span * 2 + 0.3]} />
			</mesh>
			<mesh position={[0, 4.48, 0]} material={glowMat}>
				<boxGeometry args={[0.52, 0.05, span * 2 + 0.3]} />
			</mesh>
			{/* The board, readable from both directions */}
			<mesh position={[0, 5.75, 0]} material={darkMat}>
				<boxGeometry args={[0.16, 1.35, 4.2]} />
			</mesh>
			{[-1, 1].map((s) => (
				<mesh key={s} position={[s * 0.085, 5.75, 0]} rotation={[0, (s * Math.PI) / 2, 0]}>
					<planeGeometry args={[4, 1.25]} />
					<meshBasicMaterial map={tex} toneMapped={false} />
				</mesh>
			))}
		</group>
	);
};

const LAMPS: [number, number][] = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => [CX + sx * S * 0.9, CZ + sz * (R + W + 3.5)] as [number, number]));

const Lamps: React.FC = () => (
	<>
		{LAMPS.map(([x, z], i) => (
			<group key={i} position={[x, Y, z]}>
				<mesh position={[0, 3.5, 0]} material={darkMat}>
					<cylinderGeometry args={[0.08, 0.13, 7, 6]} />
				</mesh>
				<group position={[0, 7.1, 0]} rotation={[0, z < CZ ? 0 : Math.PI, 0]}>
					<mesh rotation={[0.5, 0, 0]} material={darkMat}>
						<boxGeometry args={[1.1, 0.6, 0.22]} />
					</mesh>
					<mesh position={[0, -0.1, 0.12]} rotation={[0.5, 0, 0]} material={warmMat}>
						<planeGeometry args={[0.95, 0.42]} />
					</mesh>
				</group>
			</group>
		))}
	</>
);

/* ---------- The track ---------- */

interface Props {
	follow: React.RefObject<Followable | null>;
	driving: boolean;
}

const Track: React.FC<Props> = ({ follow, driving }) => {
	const asphalt = useAsphalt();
	const chequer = useChequer();
	const run = useRef({ sectors: 0, prevX: NaN, prevZ: NaN, on: false });

	useFrame(() => {
		const p = follow.current?.currPos;
		if (!p) return;
		const st = run.current;
		const store = useWorld.getState();
		const near = Math.abs(p.x - CX) < S + R + 40 && Math.abs(p.z - CZ) < R + 40;
		const c = near ? trackCoord(p.x, p.z) : null;

		// On the track (asphalt or infield), with some slack before leaving
		const on = c !== null && c.d < (st.on ? W + 10 : W + 4);
		if (on !== st.on) {
			st.on = on;
			store.setOnTrack(on);
		}
		if (!on || !driving) {
			if (store.lapStart !== null) store.stopLap();
			st.sectors = 0;
			st.prevX = NaN;
			return;
		}

		// Sectors passed on the asphalt since the line
		if (c && Math.abs(c.d) < W + 1.5) st.sectors |= 1 << Math.min(3, Math.floor((c.s / LAP_LENGTH) * 4));

		// Crossing the line (either way), on the south straight
		const crossed =
			!Number.isNaN(st.prevX) &&
			Math.abs(p.z - SOUTH_Z) < W + 1 &&
			Math.sign(st.prevX - LINE_X) !== Math.sign(p.x - LINE_X) &&
			Math.hypot(p.x - st.prevX, p.z - st.prevZ) < 3;
		st.prevX = p.x;
		st.prevZ = p.z;
		if (!crossed) return;

		const now = performance.now();
		if (store.lapStart !== null && st.sectors === 0b1111) {
			const prevBest = store.bestLap;
			const time = (now - store.lapStart) / 1000;
			store.finishLap(now);
			playSound(prevBest !== null && time < prevBest ? "fanfare" : "lap");
		} else {
			// First crossing, or back over the line without a full loop: the clock starts again
			store.startLap(now);
			playSound("lapGo");
		}
		st.sectors = 0;
	});

	return (
		<>
			<mesh geometry={asphalt.geo} material={asphalt.mat} position={[CX, Y + 0.035, CZ]} />
			<mesh position={[LINE_X, Y + 0.045, SOUTH_Z]} rotation={[-Math.PI / 2, 0, 0]} material={chequer}>
				<planeGeometry args={[1, W * 2]} />
			</mesh>
			<Kerbs />
			<Ramps />
			<Cones follow={follow} />
			<Gantry />
			<Lamps />
		</>
	);
};

export default Track;
