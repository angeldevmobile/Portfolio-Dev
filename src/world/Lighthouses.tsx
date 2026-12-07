import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PALETTE } from "./palette";
import { dayBlend, useWorld } from "./state";
import { heightAt } from "./lib/terrain";
import { LAMP_Y, PAD_R, TOWER_H, type Lighthouse } from "./lib/lighthouses";
import { DroneBody, spinRotors } from "./props/droneModel";

/*
 * Summit lighthouses: one on every zone mountain. Their lamps always turn,
 * sweeping two beams over the range; a zone whose terminal has been opened
 * switches from a warm amber to the cyan of the world, brighter and faster.
 * The beams are additive cones (no real lights: adding lights would mean
 * shader recompiles). Beside each tower, a little drone port; shuttle drones
 * hop between neighbouring summits, landing, resting and taking off again.
 */

const AMBER = new THREE.Color("#f5b942");
const CYAN = new THREE.Color(PALETTE.accent);
const BEAM_LENGTH = 38;
const BEAM_RADIUS = 3.4;
/** Beam strength and turn rate (rad/s), before and after the zone is visited */
const DIM = { beam: 0.32, turn: 0.45 };
const LIT = { beam: 0.75, turn: 0.95 };

const place = (geo: THREE.BufferGeometry, y: number, rot?: [number, number, number]) => {
	const g = geo.index ? geo.toNonIndexed() : geo;
	if (g !== geo) geo.dispose();
	if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
	g.translate(0, y, 0);
	return g;
};
const merge = (parts: THREE.BufferGeometry[]) => {
	const g = mergeGeometries(parts);
	parts.forEach((p) => p.dispose());
	return g;
};

/** The tower's parts, at the origin, one geometry per material */
const useTowerGeometry = () =>
	useMemo(() => {
		const shell = merge([place(new THREE.CylinderGeometry(0.72, 1.02, 4, 8), 2.5)]);
		const trim = merge([
			// Plinth reaching down into the rock
			place(new THREE.CylinderGeometry(1.25, 1.5, 3, 8), -1),
			// Gallery, railing and roof
			place(new THREE.CylinderGeometry(1.1, 1.1, 0.16, 12), 4.6),
			place(new THREE.TorusGeometry(1.02, 0.03, 4, 24), 5.0, [Math.PI / 2, 0, 0]),
			place(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 12), 6.0),
			place(new THREE.ConeGeometry(0.72, 0.6, 12), 6.35),
		]);
		const lamp = merge([
			place(new THREE.TorusGeometry(0.88, 0.05, 4, 16), 1.8, [Math.PI / 2, 0, 0]),
			place(new THREE.TorusGeometry(0.8, 0.05, 4, 16), 3.3, [Math.PI / 2, 0, 0]),
			place(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 12), LAMP_Y),
			place(new THREE.SphereGeometry(0.09, 8, 6), TOWER_H + 0.3),
		]);
		// Two beams back to back, apex at the lamp, tilted a touch upwards
		const beam = (turn: number) => {
			const c = new THREE.ConeGeometry(BEAM_RADIUS, BEAM_LENGTH, 24, 1, true);
			c.translate(0, -BEAM_LENGTH / 2, 0);
			c.rotateZ(Math.PI / 2 + 0.07);
			c.rotateY(turn);
			return c;
		};
		const beams = merge([beam(0), beam(Math.PI)]);
		return { shell, trim, lamp, beams };
	}, []);

const shellMat = new THREE.MeshStandardMaterial({ color: "#cdd6ea", roughness: 0.55, metalness: 0.15, flatShading: true });
const trimMat = new THREE.MeshStandardMaterial({ color: "#26314f", roughness: 0.5, metalness: 0.5, flatShading: true });

const beamMaterial = () =>
	new THREE.ShaderMaterial({
		uniforms: { uColor: { value: AMBER.clone() }, uStrength: { value: DIM.beam } },
		vertexShader: /* glsl */ `
			varying float vAlong;
			varying float vFacing;
			void main() {
				vAlong = clamp(length(position) / ${BEAM_LENGTH.toFixed(1)}, 0.0, 1.0);
				vec4 mv = modelViewMatrix * vec4(position, 1.0);
				vec3 n = normalize(normalMatrix * normal);
				vFacing = abs(dot(n, normalize(-mv.xyz)));
				gl_Position = projectionMatrix * mv;
			}`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor;
			uniform float uStrength;
			varying float vAlong;
			varying float vFacing;
			void main() {
				float fade = pow(1.0 - vAlong, 1.7);
				float core = pow(vFacing, 1.6);
				gl_FragColor = vec4(uColor * uStrength * fade * (0.25 + 0.75 * core), 1.0);
			}`,
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		side: THREE.DoubleSide,
	});

/** Unit cylinder (1 m tall, base at 0) scaled into pylons */
const pylonGeo = new THREE.CylinderGeometry(0.22, 0.3, 1, 6).translate(0, 0.5, 0);
const padGeo = new THREE.CylinderGeometry(PAD_R, PAD_R * 0.92, 0.22, 20);
const padRingGeo = new THREE.TorusGeometry(PAD_R - 0.18, 0.045, 4, 32).rotateX(Math.PI / 2);
const padMarkGeo = new THREE.RingGeometry(0.42, 0.52, 24).rotateX(-Math.PI / 2);

const Tower: React.FC<{ lh: Lighthouse; index: number; geo: ReturnType<typeof useTowerGeometry> }> = ({ lh, index, geo }) => {
	const head = useRef<THREE.Mesh>(null);
	const { lampMat, beamMat, padLightMat } = useMemo(
		() => ({
			lampMat: new THREE.MeshStandardMaterial({ color: "#111", emissive: AMBER.clone(), emissiveIntensity: 2.4, toneMapped: false }),
			beamMat: beamMaterial(),
			padLightMat: new THREE.MeshBasicMaterial({ color: AMBER.clone(), toneMapped: false }),
		}),
		[],
	);
	const st = useMemo(() => ({ lit: 0, angle: index * 1.7 }), [index]);

	// The arm from the tower to the pad, at the pad's height
	const arm = useMemo(() => {
		const dx = lh.pad.x - lh.x;
		const dz = lh.pad.z - lh.z;
		const len = Math.hypot(dx, dz);
		// From the tower's wall to just under the pad's rim
		const start = 0.8;
		const end = len - PAD_R + 0.3;
		const mid = (start + end) / 2 / (len || 1);
		return { length: Math.max(0.2, end - start), yaw: Math.atan2(dx, dz), x: dx * mid, z: dz * mid, y: lh.pad.y - lh.y - 0.15 };
	}, [lh]);

	useFrame(({ clock }, delta) => {
		const target = useWorld.getState().visited[lh.zoneId] ? 1 : 0;
		st.lit += (target - st.lit) * Math.min(1, delta * 1.5);
		const day = dayBlend.value;
		const turn = DIM.turn + (LIT.turn - DIM.turn) * st.lit;
		st.angle += turn * Math.min(delta, 0.1);
		if (head.current) head.current.rotation.y = st.angle;
		lampMat.emissive.copy(AMBER).lerp(CYAN, st.lit);
		lampMat.emissiveIntensity = 2 + st.lit * 1.5 + Math.sin(clock.elapsedTime * 2 + index) * 0.2;
		const u = beamMat.uniforms;
		(u.uColor.value as THREE.Color).copy(AMBER).lerp(CYAN, st.lit);
		u.uStrength.value = (DIM.beam + (LIT.beam - DIM.beam) * st.lit) * (1 - day * 0.75);
		// Pad lights breathe slowly
		padLightMat.color.copy(AMBER).lerp(CYAN, st.lit).multiplyScalar(0.7 + 0.3 * Math.sin(clock.elapsedTime * 1.6 + index));
	});

	useEffect(
		() => () => {
			lampMat.dispose();
			beamMat.dispose();
			padLightMat.dispose();
		},
		[lampMat, beamMat, padLightMat],
	);

	return (
		<group position={[lh.x, lh.y, lh.z]}>
			<mesh geometry={geo.shell} material={shellMat} castShadow />
			<mesh geometry={geo.trim} material={trimMat} />
			<mesh geometry={geo.lamp} material={lampMat} />
			<mesh ref={head} geometry={geo.beams} material={beamMat} position={[0, LAMP_Y, 0]} frustumCulled={false} renderOrder={2} />

			{/* Drone port: an arm out from the tower, a pylon down to the rock, a lit pad */}
			<mesh position={[arm.x, arm.y, arm.z]} rotation={[0, arm.yaw, 0]} material={trimMat}>
				<boxGeometry args={[0.35, 0.22, arm.length]} />
			</mesh>
			<group position={[lh.pad.x - lh.x, 0, lh.pad.z - lh.z]}>
				<mesh geometry={pylonGeo} material={trimMat} position={[0, lh.padFoot - lh.y, 0]} scale={[1, Math.max(0.2, lh.pad.y - lh.padFoot - 0.1), 1]} />
				<mesh geometry={padGeo} material={trimMat} position={[0, lh.pad.y - lh.y - 0.11, 0]} />
				<mesh geometry={padRingGeo} material={padLightMat} position={[0, lh.pad.y - lh.y + 0.01, 0]} />
				<mesh geometry={padMarkGeo} material={padLightMat} position={[0, lh.pad.y - lh.y + 0.02, 0]} />
			</group>
		</group>
	);
};

/* ---------- Shuttle drones between neighbouring summits ---------- */

const REST = 5;
const CRUISE_SPEED = 11;
const DRONE_SCALE = 1.4;
/** Skids under the body: how high the body sits over a pad */
const SIT = 0.32 * DRONE_SCALE;
const TINTS = ["#8b9bc0", "#1f6f78", "#5b4b9e", "#9f3a5a", "#2f7f5f", "#a16207"];

const Shuttle: React.FC<{ a: Lighthouse; b: Lighthouse; index: number }> = ({ a, b, index }) => {
	const group = useRef<THREE.Group>(null);
	const body = useRef<THREE.Group>(null);
	const rotors = useRef<(THREE.Object3D | null)[]>([]);
	const dist = Math.hypot(b.pad.x - a.pad.x, b.pad.z - a.pad.z);
	const cruise = dist / CRUISE_SPEED + 3;
	const cycle = 2 * (REST + cruise);
	const lift = 12 + dist * 0.08;
	const st = useMemo(() => ({ spin: 0, yaw: Math.atan2(b.pad.x - a.pad.x, b.pad.z - a.pad.z), lean: 0, last: new THREE.Vector3(), has: false }), [a, b]);

	useFrame(({ clock }, delta) => {
		const g = group.current;
		if (!g) return;
		const t = (clock.elapsedTime + index * 9.3) % cycle;
		// Rest at a, fly a → b, rest at b, fly b → a
		const leg = t < REST + cruise ? 0 : 1;
		const lt = t - leg * (REST + cruise);
		const from = leg ? b.pad : a.pad;
		const to = leg ? a.pad : b.pad;
		let x = from.x;
		let y = from.y + SIT;
		let z = from.z;
		let flying = false;
		if (lt > REST) {
			flying = true;
			const s = (lt - REST) / cruise;
			// Straight up first, across, then straight down onto the pad
			const u = THREE.MathUtils.smootherstep(s, 0.12, 0.88);
			x = from.x + (to.x - from.x) * u;
			z = from.z + (to.z - from.z) * u;
			y = from.y + (to.y - from.y) * u + SIT + Math.pow(Math.sin(Math.PI * s), 0.6) * lift;
			y = Math.max(y, heightAt(x, z) + 3 * Math.sin(Math.PI * s));
			st.yaw = Math.atan2(to.x - from.x, to.z - from.z);
		}
		g.position.set(x, y, z);
		g.rotation.y = st.yaw;
		// Lean forward while cruising across
		const v = st.has && delta > 0 ? Math.hypot(x - st.last.x, z - st.last.z) / delta : 0;
		st.last.set(x, y, z);
		st.has = true;
		st.lean += (Math.min(0.32, v * 0.025) - st.lean) * Math.min(1, delta * 4);
		body.current?.rotation.set(st.lean, 0, 0);
		st.spin += delta * (flying ? 42 : 6);
		spinRotors(rotors.current, st.spin);
	});

	return (
		<group ref={group} position={[a.pad.x, a.pad.y + SIT, a.pad.z]}>
			<group ref={body} scale={DRONE_SCALE}>
				<DroneBody tint={TINTS[index % TINTS.length]} rotors={rotors} />
			</group>
		</group>
	);
};

/** Which summits the shuttles link (indices into the lighthouse list) */
const ROUTES: [number, number][] = [
	[0, 1],
	[2, 3],
	[4, 5],
	[6, 7],
	[8, 10],
	[9, 10],
];

const Lighthouses: React.FC<{ lighthouses: Lighthouse[]; full: boolean }> = ({ lighthouses, full }) => {
	const geo = useTowerGeometry();
	useEffect(
		() => () => {
			Object.values(geo).forEach((g) => g.dispose());
		},
		[geo],
	);
	const routes = ROUTES.filter(([i, j], k) => lighthouses[i] && lighthouses[j] && (full || k % 2 === 0));
	return (
		<>
			{lighthouses.map((lh, i) => (
				<Tower key={lh.zoneId} lh={lh} index={i} geo={geo} />
			))}
			{routes.map(([i, j], k) => (
				<Shuttle key={`${i}-${j}`} a={lighthouses[i]} b={lighthouses[j]} index={k} />
			))}
		</>
	);
};

export default Lighthouses;
