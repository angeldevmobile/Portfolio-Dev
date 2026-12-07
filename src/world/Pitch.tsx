import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { BallCollider, CuboidCollider, CylinderCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import type { Followable } from "./CameraRig";
import { PITCH } from "./lib/pitch";
import { PALETTE } from "./palette";
import { useWorld } from "./state";
import { useLang } from "../i18n/LanguageContext";
import { BotBody, blink, useBotRefs } from "./props/Npcs";
import { playSound } from "./audio/sound";
import { say } from "./audio/voice";

/*
 * The football pitch: glowing lines on striped turf, two goals with nets,
 * low boards, a ball with real physics, two goalkeeper robots and a
 * scoreboard. Push the ball (robot or rover) into either goal to score.
 * Lives inside <Physics>.
 */

const { x: CX, z: CZ, y: Y, halfL, halfW, goalHalf, goalH, goalDepth, boardGap, boardH, entryHalf } = PITCH;
const MARGIN = 2;
const BALL_R = 0.36;
const BALL_MASS = 0.45;
const BALL_START: [number, number, number] = [CX, Y + 1.2, CZ];

const darkMat = new THREE.MeshStandardMaterial({ color: "#1f2740", flatShading: true, roughness: 0.7 });
const frameMat = new THREE.MeshStandardMaterial({ color: "#e6edf7", roughness: 0.35, metalness: 0.3 });
const glowMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });
const warmMat = new THREE.MeshBasicMaterial({ color: "#ffe2b0", toneMapped: false });

/* ---------- Turf ---------- */

/** Metres → canvas pixels, for the turf and line textures */
const PX = 32;
const TW = (halfL + MARGIN) * 2;
const TD = (halfW + MARGIN) * 2;

const drawLines = (ctx: CanvasRenderingContext2D) => {
	const m = (v: number) => v * PX;
	// Pitch coordinates: origin at the centre spot, x along the length
	const X = (x: number) => m(x + halfL + MARGIN);
	const Z = (z: number) => m(z + halfW + MARGIN);
	ctx.lineWidth = m(0.12);
	ctx.beginPath();
	ctx.rect(X(-halfL), Z(-halfW), m(halfL * 2), m(halfW * 2));
	ctx.moveTo(X(0), Z(-halfW));
	ctx.lineTo(X(0), Z(halfW));
	ctx.moveTo(X(2.6), Z(0));
	ctx.arc(X(0), Z(0), m(2.6), 0, Math.PI * 2);
	for (const side of [-1, 1]) {
		const gx = side * halfL;
		// Penalty box (4 m deep, 9 m wide) and goal box (1.5 m deep, 5 m wide)
		ctx.rect(Math.min(X(gx), X(gx - side * 4)), Z(-4.5), m(4), m(9));
		ctx.rect(Math.min(X(gx), X(gx - side * 1.5)), Z(-2.5), m(1.5), m(5));
		// Arc outside the penalty box
		ctx.moveTo(X(gx - side * 4), Z(-1.6));
		ctx.arc(X(gx - side * 3), Z(0), m(1.9), side > 0 ? Math.PI - 1.0 : -1.0, side > 0 ? Math.PI + 1.0 : 1.0, side > 0);
	}
	ctx.stroke();
	ctx.fillStyle = ctx.strokeStyle;
	for (const x of [0, -halfL + 3, halfL - 3]) {
		ctx.beginPath();
		ctx.arc(X(x), Z(0), m(0.15), 0, Math.PI * 2);
		ctx.fill();
	}
};

const useTurfMaterial = () =>
	useMemo(() => {
		const canvas = (draw: (ctx: CanvasRenderingContext2D) => void) => {
			const c = document.createElement("canvas");
			c.width = TW * PX;
			c.height = TD * PX;
			draw(c.getContext("2d")!);
			const tex = new THREE.CanvasTexture(c);
			tex.anisotropy = 4;
			return tex;
		};
		// Mown stripes, two greens
		const turf = canvas((ctx) => {
			const stripes = 12;
			for (let i = 0; i < stripes; i++) {
				ctx.fillStyle = i % 2 ? "#1c4a35" : "#22573f";
				ctx.fillRect((i * ctx.canvas.width) / stripes, 0, ctx.canvas.width / stripes + 1, ctx.canvas.height);
			}
			ctx.strokeStyle = "#e9fbff";
			drawLines(ctx);
		});
		turf.colorSpace = THREE.SRGBColorSpace;
		// The lines again, alone: they glow at night
		const lines = canvas((ctx) => {
			ctx.fillStyle = "#000";
			ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
			ctx.strokeStyle = "#fff";
			drawLines(ctx);
		});
		return new THREE.MeshStandardMaterial({
			map: turf,
			emissiveMap: lines,
			emissive: new THREE.Color(PALETTE.accent),
			emissiveIntensity: 0.9,
			roughness: 0.95,
		});
	}, []);

/* ---------- Goals ---------- */

const netTexture = (() => {
	let tex: THREE.CanvasTexture | null = null;
	return () => {
		if (tex) return tex;
		const c = document.createElement("canvas");
		c.width = c.height = 64;
		const ctx = c.getContext("2d")!;
		ctx.strokeStyle = "rgba(230, 245, 255, 0.85)";
		ctx.lineWidth = 3;
		ctx.strokeRect(0, 0, 64, 64);
		tex = new THREE.CanvasTexture(c);
		tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
		return tex;
	};
})();

/** A goal on the line at side ±1, its mouth facing the centre */
const Goal: React.FC<{ side: 1 | -1 }> = ({ side }) => {
	const net = useMemo(() => {
		const make = (w: number, h: number) => {
			const t = netTexture().clone();
			t.needsUpdate = true;
			t.repeat.set(w / 0.25, h / 0.25);
			return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.05 });
		};
		return { back: make(goalHalf * 2, goalH), side: make(goalDepth, goalH), top: make(goalHalf * 2, goalDepth) };
	}, []);
	const post = 0.07;
	return (
		// Local +x points away from the pitch, into the net
		<group position={[CX + side * halfL, Y, CZ]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
			<RigidBody type="fixed" colliders={false}>
				{[-1, 1].map((s) => (
					<React.Fragment key={s}>
						<mesh position={[0, goalH / 2, s * goalHalf]} material={frameMat}>
							<cylinderGeometry args={[post, post, goalH, 10]} />
						</mesh>
						<CylinderCollider args={[goalH / 2, post]} position={[0, goalH / 2, s * goalHalf]} />
						{/* Side nets */}
						<mesh position={[goalDepth / 2, goalH / 2, s * goalHalf]} material={net.side}>
							<planeGeometry args={[goalDepth, goalH]} />
						</mesh>
						<CuboidCollider args={[goalDepth / 2, goalH / 2, 0.03]} position={[goalDepth / 2, goalH / 2, s * (goalHalf + 0.03)]} />
						{/* Back corner bar */}
						<mesh position={[goalDepth, goalH / 2, s * goalHalf]} material={frameMat}>
							<cylinderGeometry args={[0.035, 0.035, goalH, 6]} />
						</mesh>
					</React.Fragment>
				))}
				<mesh position={[0, goalH, 0]} rotation={[Math.PI / 2, 0, 0]} material={frameMat}>
					<cylinderGeometry args={[post, post, goalHalf * 2 + post * 2, 10]} />
				</mesh>
				<CuboidCollider args={[post, post, goalHalf]} position={[0, goalH, 0]} />
				{/* Back and roof nets */}
				<mesh position={[goalDepth, goalH / 2, 0]} rotation={[0, Math.PI / 2, 0]} material={net.back}>
					<planeGeometry args={[goalHalf * 2, goalH]} />
				</mesh>
				<CuboidCollider args={[0.03, goalH / 2, goalHalf]} position={[goalDepth + 0.03, goalH / 2, 0]} />
				<mesh position={[goalDepth / 2, goalH, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} material={net.top}>
					<planeGeometry args={[goalHalf * 2, goalDepth]} />
				</mesh>
				<CuboidCollider args={[goalDepth / 2, 0.03, goalHalf]} position={[goalDepth / 2, goalH + 0.03, 0]} />
			</RigidBody>
			{/* A glowing strip along the goal line */}
			<mesh position={[0.02, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glowMat}>
				<planeGeometry args={[0.14, goalHalf * 2]} />
			</mesh>
		</group>
	);
};

/* ---------- Boards round the pitch ---------- */

interface Board {
	x: number;
	z: number;
	len: number;
	alongX: boolean;
}
const BOARDS: Board[] = (() => {
	const bx = halfL + boardGap + goalDepth;
	const bz = halfW + boardGap;
	const sideLen = bx - entryHalf;
	return [
		// Long sides, each with an opening in the middle
		...[-1, 1].flatMap((s) => [
			{ x: CX - entryHalf - sideLen / 2, z: CZ + s * bz, len: sideLen, alongX: true },
			{ x: CX + entryHalf + sideLen / 2, z: CZ + s * bz, len: sideLen, alongX: true },
		]),
		// Short sides, behind the goals
		...[-1, 1].map((s) => ({ x: CX + s * bx, z: CZ, len: bz * 2, alongX: false })),
	];
})();

const Boards: React.FC = () => (
	<RigidBody type="fixed" colliders={false}>
		{BOARDS.map((b, i) => {
			const size: [number, number, number] = b.alongX ? [b.len, boardH, 0.12] : [0.12, boardH, b.len];
			return (
				<group key={i} position={[b.x, Y, b.z]}>
					<mesh position={[0, boardH / 2, 0]} material={darkMat}>
						<boxGeometry args={size} />
					</mesh>
					<mesh position={[0, boardH + 0.02, 0]} material={glowMat}>
						<boxGeometry args={b.alongX ? [b.len, 0.04, 0.14] : [0.14, 0.04, b.len]} />
					</mesh>
					<CuboidCollider args={[size[0] / 2, boardH / 2 + 0.15, size[2] / 2]} position={[0, boardH / 2 + 0.15, 0]} />
				</group>
			);
		})}
	</RigidBody>
);

/* ---------- Floodlights, scoreboard, bench ---------- */

const Floodlights: React.FC = () => (
	<>
		{[-1, 1].flatMap((sx) =>
			[-1, 1].map((sz) => (
				<group key={`${sx}${sz}`} position={[CX + sx * (halfL + boardGap + 3), Y, CZ + sz * (halfW + boardGap + 1.5)]}>
					<mesh position={[0, 4, 0]} material={darkMat}>
						<cylinderGeometry args={[0.09, 0.14, 8, 6]} />
					</mesh>
					<group position={[0, 8.1, 0]} rotation={[0, Math.atan2(-sx, -sz), 0]}>
						<mesh rotation={[0.5, 0, 0]} material={darkMat}>
							<boxGeometry args={[1.3, 0.7, 0.25]} />
						</mesh>
						<mesh position={[0, -0.12, 0.14]} rotation={[0.5, 0, 0]} material={warmMat}>
							<planeGeometry args={[1.1, 0.5]} />
						</mesh>
					</group>
				</group>
			)),
		)}
	</>
);

const Scoreboard: React.FC = () => {
	const { ui } = useLang();
	const goals = useWorld((s) => s.goals);
	const tex = useMemo(() => {
		const c = document.createElement("canvas");
		c.width = 512;
		c.height = 256;
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		return t;
	}, []);
	// Redrawn only when the score or the language changes
	useEffect(() => {
		const ctx = (tex.image as HTMLCanvasElement).getContext("2d")!;
		ctx.fillStyle = "#050a14";
		ctx.fillRect(0, 0, 512, 256);
		ctx.strokeStyle = PALETTE.accent;
		ctx.lineWidth = 6;
		ctx.strokeRect(8, 8, 496, 240);
		ctx.textAlign = "center";
		ctx.fillStyle = "#67e8f9";
		ctx.font = "600 34px Consolas, Menlo, monospace";
		ctx.fillText(ui.world.pitch.goals.toUpperCase(), 256, 70);
		ctx.fillStyle = "#f0fdff";
		ctx.font = "700 130px Consolas, Menlo, monospace";
		ctx.fillText(String(goals), 256, 205);
		tex.needsUpdate = true;
	}, [goals, ui, tex]);

	return (
		<group position={[CX, Y, CZ - halfW - boardGap - 2.2]}>
			{[-1, 1].map((s) => (
				<mesh key={s} position={[s * 1.4, 1.6, 0]} material={darkMat}>
					<cylinderGeometry args={[0.07, 0.07, 3.2, 6]} />
				</mesh>
			))}
			<mesh position={[0, 3.2, 0]} material={darkMat}>
				<boxGeometry args={[3.3, 1.75, 0.16]} />
			</mesh>
			<mesh position={[0, 3.2, 0.085]}>
				<planeGeometry args={[3.1, 1.55]} />
				<meshBasicMaterial map={tex} toneMapped={false} />
			</mesh>
		</group>
	);
};

/** Three fans on a bench on the south side; they jump when a goal goes in */
const Fan: React.FC<{ x: number; tint: string; seed: number; cheer: React.RefObject<number> }> = ({ x, tint, seed, cheer }) => {
	const refs = useBotRefs();
	useFrame(({ clock }) => {
		const t = clock.elapsedTime;
		const since = t - cheer.current;
		const root = refs.root.current;
		if (since < 3) {
			const hop = Math.abs(Math.sin((t + seed) * 9));
			if (root) root.position.y = 0.38 + hop * 0.25;
			refs.armL.current?.rotation.set(0, 0, -2.6 - hop * 0.3);
			refs.armR.current?.rotation.set(0, 0, 2.6 + hop * 0.3);
		} else {
			if (root) root.position.y = 0.38;
			refs.armL.current?.rotation.set(-0.4, 0, 0);
			refs.armR.current?.rotation.set(-0.4 + Math.max(0, Math.sin(t * 0.9 + seed * 2)) * -0.6, 0, 0);
		}
		blink(refs.eyes.current, t, seed);
	});
	return (
		<group position={[x, 0, 0]} rotation={[0, Math.PI, 0]}>
			<BotBody tint={tint} refs={refs} />
		</group>
	);
};

/* ---------- Goalkeepers ---------- */

const KEEPER_SPEED = 1.9;
/** A goalkeeper bot sliding along its goal line after the ball (it does block it) */
const Keeper: React.FC<{ side: 1 | -1; ball: React.RefObject<RapierRigidBody | null>; cheer: React.RefObject<number> }> = ({ side, ball, cheer }) => {
	const body = useRef<RapierRigidBody>(null);
	const refs = useBotRefs();
	const z = useRef(CZ);
	const x = CX + side * (halfL - 0.5);
	useFrame(({ clock }, delta) => {
		const dt = Math.min(delta, 0.05);
		const t = clock.elapsedTime;
		const b = ball.current?.translation();
		// Follows the ball across the mouth, more keenly as it comes closer
		const target = b ? THREE.MathUtils.clamp(b.z, CZ - goalHalf + 1.4, CZ + goalHalf - 1.4) : CZ;
		const step = THREE.MathUtils.clamp(target - z.current, -KEEPER_SPEED * dt, KEEPER_SPEED * dt);
		z.current += step;
		body.current?.setNextKinematicTranslation({ x, y: Y, z: z.current });
		const moving = Math.abs(step) > 0.001;
		const root = refs.root.current;
		if (root) {
			root.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.05 : 0;
			// Sad slump for a few seconds after conceding
			root.rotation.x = t - cheer.current < 2.5 ? 0.35 : 0;
		}
		// Arms out, ready
		refs.armL.current?.rotation.set(0, 0, -1.1 + Math.sin(t * 3) * 0.1);
		refs.armR.current?.rotation.set(0, 0, 1.1 - Math.sin(t * 3) * 0.1);
		blink(refs.eyes.current, t, side + 3);
	});
	return (
		<RigidBody ref={body} type="kinematicPosition" colliders={false} position={[x, Y, CZ]} rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
			<CuboidCollider args={[0.4, 0.6, 0.25]} position={[0, 0.6, 0]} />
			<BotBody tint={side > 0 ? "#f59e0b" : "#a78bfa"} refs={refs}>
				{/* Gloves */}
				{[-1, 1].map((s) => (
					<mesh key={s} position={[s * 0.62, 0.86, 0]} material={glowMat}>
						<sphereGeometry args={[0.08, 8, 6]} />
					</mesh>
				))}
			</BotBody>
		</RigidBody>
	);
};

/* ---------- Ball ---------- */

/** Low-poly ball: white with dark pentagons round the icosahedron's corners */
const useBallGeometry = () =>
	useMemo(() => {
		const geo = new THREE.IcosahedronGeometry(BALL_R, 1).toNonIndexed();
		const corners = new THREE.IcosahedronGeometry(1, 0);
		const cornerPos = corners.getAttribute("position");
		const tips: THREE.Vector3[] = [];
		for (let i = 0; i < cornerPos.count; i++) {
			const v = new THREE.Vector3().fromBufferAttribute(cornerPos, i).normalize();
			if (!tips.some((t) => t.distanceTo(v) < 0.01)) tips.push(v);
		}
		const pos = geo.getAttribute("position");
		const colors = new Float32Array(pos.count * 3);
		const a = new THREE.Vector3();
		for (let f = 0; f < pos.count; f += 3) {
			a.set(0, 0, 0);
			for (let k = 0; k < 3; k++) a.add(new THREE.Vector3().fromBufferAttribute(pos, f + k));
			a.normalize();
			const dark = tips.some((t) => t.dot(a) > 0.93);
			const c = dark ? [0.08, 0.1, 0.16] : [0.93, 0.95, 0.98];
			for (let k = 0; k < 3; k++) colors.set(c, (f + k) * 3);
		}
		geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
		geo.computeVertexNormals();
		return geo;
	}, []);

const KICK_COOLDOWN = 0.3;

/* ---------- Confetti ---------- */

const CONFETTI = 60;
const Confetti: React.FC<{ burst: React.RefObject<{ t: number; x: number; z: number }> }> = ({ burst }) => {
	const mesh = useRef<THREE.InstancedMesh>(null);
	const parts = useMemo(
		() =>
			Array.from({ length: CONFETTI }, (_, i) => ({
				vx: (Math.random() - 0.5) * 5,
				vy: 4 + Math.random() * 4,
				vz: (Math.random() - 0.5) * 5,
				spin: Math.random() * 10,
				color: new THREE.Color([PALETTE.accent, "#f59e0b", "#a78bfa", "#f0fdff"][i % 4]),
			})),
		[],
	);
	const dummy = useMemo(() => new THREE.Object3D(), []);
	useEffect(() => {
		parts.forEach((p, i) => mesh.current?.setColorAt(i, p.color));
		if (mesh.current?.instanceColor) mesh.current.instanceColor.needsUpdate = true;
	}, [parts]);
	useFrame(({ clock }) => {
		const m = mesh.current;
		if (!m) return;
		const age = clock.elapsedTime - burst.current.t;
		m.visible = age >= 0 && age < 2.6;
		if (!m.visible) return;
		parts.forEach((p, i) => {
			dummy.position.set(burst.current.x + p.vx * age, Y + 1.5 + p.vy * age - 4.9 * age * age * 0.6, burst.current.z + p.vz * age);
			if (dummy.position.y < Y + 0.05) dummy.position.y = Y + 0.05;
			dummy.rotation.set(p.spin * age, p.spin * age * 0.7, 0);
			dummy.scale.setScalar(1 - age / 2.6);
			dummy.updateMatrix();
			m.setMatrixAt(i, dummy.matrix);
		});
		m.instanceMatrix.needsUpdate = true;
	});
	return (
		<instancedMesh ref={mesh} args={[undefined, undefined, CONFETTI]} visible={false} frustumCulled={false}>
			<planeGeometry args={[0.14, 0.09]} />
			<meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
		</instancedMesh>
	);
};

/* ---------- The pitch ---------- */

interface Props {
	follow: React.RefObject<Followable | null>;
	driving: boolean;
}

const Pitch: React.FC<Props> = ({ follow, driving }) => {
	const turf = useTurfMaterial();
	const ballGeo = useBallGeometry();
	const ball = useRef<RapierRigidBody>(null);
	const st = useRef({ cool: 0, scoredAt: -1, last: new THREE.Vector3(), has: false, vx: 0, vz: 0 }).current;
	/** Time of the last goal (keepers slump, fans jump) */
	const cheer = useRef(-100);
	const burst = useRef({ t: -100, x: CX, z: CZ });

	const resetBall = () => {
		const b = ball.current;
		if (!b) return;
		b.setTranslation({ x: BALL_START[0], y: BALL_START[1], z: BALL_START[2] }, true);
		b.setLinvel({ x: 0, y: 0, z: 0 }, true);
		b.setAngvel({ x: 0, y: 0, z: 0 }, true);
	};

	useFrame(({ clock }, delta) => {
		const b = ball.current;
		const p = follow.current?.currPos;
		if (!b || !p) return;
		const dt = Math.min(delta, 0.1);
		const t = clock.elapsedTime;

		// The explorer's horizontal velocity, from its movement
		if (st.has && dt > 0) {
			const k = 1 - Math.exp(-dt * 12);
			st.vx += ((p.x - st.last.x) / dt - st.vx) * k;
			st.vz += ((p.z - st.last.z) / dt - st.vz) * k;
		}
		st.last.copy(p);
		st.has = true;
		// Far from the pitch: nothing to do
		if (Math.abs(p.x - CX) > 60 || Math.abs(p.z - CZ) > 60) return;

		const q = b.translation();
		st.cool -= dt;

		// A kick: walking (or driving) into the ball sends it off, along the push
		const reach = (driving ? 1.7 : 0.75) + BALL_R;
		const dx = q.x - p.x;
		const dz = q.z - p.z;
		const d = Math.hypot(dx, dz);
		const speed = Math.hypot(st.vx, st.vz);
		if (d < reach && Math.abs(q.y - p.y) < 1.6 && speed > 0.6 && st.cool <= 0) {
			st.cool = KICK_COOLDOWN;
			const nx = dx / (d || 1);
			const nz = dz / (d || 1);
			const mx = st.vx / speed;
			const mz = st.vz / speed;
			let kx = nx * 0.55 + mx * 0.45;
			let kz = nz * 0.55 + mz * 0.45;
			const kl = Math.hypot(kx, kz) || 1;
			kx /= kl;
			kz /= kl;
			const power = BALL_MASS * Math.min(16, 2.2 + speed * (driving ? 1.0 : 0.85));
			b.applyImpulse({ x: kx * power, y: BALL_MASS * (0.35 + speed * 0.05), z: kz * power }, true);
		}

		// Goal: the whole ball past the line, inside the mouth
		const lx = q.x - CX;
		if (st.scoredAt < 0 && Math.abs(lx) > halfL + BALL_R && Math.abs(lx) < halfL + goalDepth && Math.abs(q.z - CZ) < goalHalf && q.y < Y + goalH) {
			st.scoredAt = t;
			cheer.current = t;
			burst.current = { t, x: CX + Math.sign(lx) * halfL, z: CZ };
			useWorld.getState().scoreGoal();
		}
		if (st.scoredAt >= 0 && t - st.scoredAt > 2.4) {
			st.scoredAt = -1;
			resetBall();
		}
		// Out of the pitch for good (over the boards, or fallen through): back to the centre
		if (st.scoredAt < 0 && (Math.abs(lx) > halfL + 12 || Math.abs(q.z - CZ) > halfW + 12 || q.y < Y - 4)) resetBall();
	});

	// Dev only: automated checks read and place the ball
	useEffect(() => {
		if (!import.meta.env.DEV) return;
		const w = window as unknown as { __ball?: () => RapierRigidBody | null };
		w.__ball = () => ball.current;
		return () => {
			delete w.__ball;
		};
	}, []);

	// Sound and the guide's voice for goals
	useEffect(
		() =>
			useWorld.subscribe((s, prev) => {
				if (s.goals <= prev.goals) return;
				playSound("goal");
				if (s.goals === 1) say("goal", 900);
			}),
		[],
	);

	return (
		<>
			<mesh position={[CX, Y + 0.03, CZ]} rotation={[-Math.PI / 2, 0, 0]} material={turf}>
				<planeGeometry args={[TW, TD]} />
			</mesh>
			<Goal side={1} />
			<Goal side={-1} />
			<Boards />
			<Floodlights />
			<Scoreboard />
			{/* Fans' bench on the south side */}
			<group position={[CX, Y, CZ + halfW + boardGap + 1.8]}>
				<mesh position={[0, 0.32, 0]} material={darkMat}>
					<boxGeometry args={[4.4, 0.1, 0.7]} />
				</mesh>
				{[-1.5, 0, 1.5].map((x, i) => (
					<Fan key={i} x={x} tint={["#7dd3c0", "#c4b5fd", "#8b9bc0"][i]} seed={i * 1.7} cheer={cheer} />
				))}
			</group>
			<Keeper side={1} ball={ball} cheer={cheer} />
			<Keeper side={-1} ball={ball} cheer={cheer} />
			<RigidBody
				ref={ball}
				position={BALL_START}
				colliders={false}
				ccd
				linearDamping={0.35}
				angularDamping={0.6}
				canSleep>
				<BallCollider args={[BALL_R]} mass={BALL_MASS} restitution={0.55} friction={0.8} />
				<mesh geometry={ballGeo}>
					<meshStandardMaterial vertexColors flatShading roughness={0.5} />
				</mesh>
			</RigidBody>
			<Confetti burst={burst} />
		</>
	);
};

export default Pitch;
