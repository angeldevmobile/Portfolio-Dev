import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Physics, RigidBody, useRapier } from "@react-three/rapier";
import { useControls } from "leva";
import type { EcctrlHandle } from "ecctrl";
import type { EcctrlVehicleHandle } from "ecctrl/vehicle";
import Terrain from "./Terrain";
import Sky from "./Sky";
import ShootingStars from "./ShootingStars";
import Player, { SPAWN_POSITION } from "./Player";
import Rover, { Headlights } from "./Rover";
import Drone, { type DroneHandle, type Roof } from "./Drone";
import Lighthouses from "./Lighthouses";
import { PAD_R, TOWER_H } from "./lib/lighthouses";
import Buildings from "./props/Buildings";
import Signs from "./props/Signs";
import Npcs from "./props/Npcs";
import { STATION_ZONES, getLayout } from "./layout";
import DataRivers from "./DataRivers";
import Constellations from "./Constellations";
import MapMarkers from "./MapMarkers";
import Effects from "./Effects";
import SoundDirector from "./audio/SoundDirector";
import VoiceDirector from "./audio/VoiceDirector";
import Fragments from "./Fragments";
import Pitch from "./Pitch";
import Track from "./Track";
import Lookout from "./Lookout";
import Garden from "./Garden";
import Path from "./Path";
import Trails from "./Trails";
import Lake, { LakeSolids } from "./Lake";
import AiCore, { CoreSolids } from "./AiCore";
import Grass from "./Grass";
import Fireflies from "./Fireflies";
import CameraRig, { type Followable } from "./CameraRig";
import Barrier from "./Barrier";
import Terminal from "./Terminal";
import { NIGHT, blendColor, blendNumber } from "./palette";
import { dayBlend, useWorld, viewBlend } from "./state";
import { SPAWN, heightAt } from "./lib/terrain";
import type { Quality } from "./lib/quality";

/** Where the moon by night (and the sun by day, and the main light) sits */
const MOON_DIR: [number, number, number] = [-0.82, 0.42, -0.2];

/* First frame: camera behind the explorer, looking up the valley (north, -z) */
const SPAWN_Y = heightAt(SPAWN.x, SPAWN.z);
const CAMERA_FROM: [number, number, number] = [SPAWN.x, SPAWN_Y + 6, SPAWN.z + 11];
const CAMERA_TO: [number, number, number] = [SPAWN.x, SPAWN_Y + 1.5, SPAWN.z - 4];

export type Explorer = "robot" | "rover" | "drone";

/** Longest physics step we allow: below 30 fps the world slows down instead of breaking */
const MAX_STEP = 1 / 30;

/*
 * One physics step per rendered frame. ecctrl applies its impulses once per
 * frame, scaled by the step length, so it needs exactly one step per frame:
 * a fixed 1/60 step runs several steps on slow frames (springs too weak, the
 * rover sinks and won't drive) and "vary" alone allows 0.5 s steps (bodies
 * tunnel through the ground). Must be the last child of <Physics>.
 */
const PhysicsStepper: React.FC = () => {
	const { step, world } = useRapier();
	/*
	 * ecctrl turns spring and drive forces into impulses with world.timestep,
	 * read in its own useFrame, before this frame's step. Left alone that is
	 * the previous frame's length: whenever frame times wobble (16 ms, 33 ms…)
	 * the suspension pushes twice or half as hard as it should and the rover
	 * shakes. Setting it first (priority −1 runs before every default
	 * useFrame) makes the impulses and the step use the same length.
	 */
	useFrame((_, delta) => {
		world.timestep = Math.min(delta, MAX_STEP);
	}, -1);
	useFrame((_, delta) => step(Math.min(delta, MAX_STEP)));
	return null;
};

/** Seconds-ish for night ↔ day to settle */
const DAY_EASE = 1.4;

/*
 * Eases dayBlend towards the chosen mode and applies it to everything that
 * isn't a custom shader: background, fog and the two lights.
 */
const TimeOfDay: React.FC<{ lightPosition: THREE.Vector3 }> = ({ lightPosition }) => {
	const bg = useRef<THREE.Color>(null);
	const fog = useRef<THREE.FogExp2>(null);
	const hemi = useRef<THREE.HemisphereLight>(null);
	const sun = useRef<THREE.DirectionalLight>(null);

	useFrame((_, delta) => {
		const target = useWorld.getState().day ? 1 : 0;
		dayBlend.value += (target - dayBlend.value) * (1 - Math.exp(-delta * DAY_EASE * 2));
		if (Math.abs(target - dayBlend.value) < 0.001) dayBlend.value = target;
		const t = dayBlend.value;
		// Map view thins the fog so the whole range shows from up high
		const view = useWorld.getState().overview ? 1 : 0;
		viewBlend.value += (view - viewBlend.value) * (1 - Math.exp(-delta * 2.5));
		if (Math.abs(view - viewBlend.value) < 0.001) viewBlend.value = view;
		if (bg.current) blendColor("fog", t, bg.current);
		if (fog.current) {
			blendColor("fog", t, fog.current.color);
			fog.current.density = blendNumber("fogDensity", t) * (1 - 0.82 * viewBlend.value);
		}
		if (hemi.current) {
			blendColor("hemiSky", t, hemi.current.color);
			blendColor("hemiGround", t, hemi.current.groundColor);
			hemi.current.intensity = blendNumber("hemiIntensity", t);
		}
		if (sun.current) {
			blendColor("light", t, sun.current.color);
			sun.current.intensity = blendNumber("lightIntensity", t);
		}
	});

	return (
		<>
			<color ref={bg} attach="background" args={[NIGHT.fog]} />
			<fogExp2 ref={fog} attach="fog" args={[NIGHT.fog, NIGHT.fogDensity]} />
			<hemisphereLight ref={hemi} args={[NIGHT.hemiSky, NIGHT.hemiGround, NIGHT.hemiIntensity]} />
			<directionalLight ref={sun} position={lightPosition} color={NIGHT.light} intensity={NIGHT.lightIntensity} />
		</>
	);
};

/** Distances that trigger things around a zone station */
const BARRIER_RANGE = 9;
const TERMINAL_RANGE = 3.2;

/** Opens barriers as the explorer arrives, and flags the terminal it stands next to */
const ZoneTriggers: React.FC<{ follow: React.RefObject<Followable | null>; stations: ReturnType<typeof getLayout>["stations"] }> = ({
	follow,
	stations,
}) => {
	useFrame(() => {
		const p = follow.current?.currPos;
		// Until the body's first step its position reads (0, 0, 0), right next to
		// a barrier near the origin: wait for a real one
		if (!p || (p.x === 0 && p.y === 0 && p.z === 0)) return;
		const world = useWorld.getState();
		let near: string | null = null;
		for (const st of stations) {
			const b = st.barrier;
			if (b && !world.unlocked[st.zoneId] && Math.hypot(p.x - b.x, p.z - b.z) < BARRIER_RANGE) {
				world.unlock(st.zoneId);
			}
			if (Math.hypot(p.x - st.terminal.x, p.z - st.terminal.z) < TERMINAL_RANGE) near = st.zoneId;
		}
		world.setNearTerminal(near);
	});
	return null;
};

/*
 * Tells the loading screen the world is ready once a few frames have been
 * drawn: by then the shaders are compiled and the first-frame hitch is over,
 * hidden behind the loader.
 */
const READY_FRAMES = 10;
const ReadySignal: React.FC = () => {
	const frames = useRef(0);
	useFrame(() => {
		if (++frames.current === READY_FRAMES) useWorld.getState().setReady();
	});
	return null;
};

interface SceneProps {
	quality: Quality;
	explorer: Explorer;
	/** Bloom on (dropped on weak devices or when the frame rate sags) */
	effects: boolean;
}

const Scene: React.FC<SceneProps> = ({ quality, explorer, effects }) => {
	const player = useRef<EcctrlHandle>(null);
	const rover = useRef<EcctrlVehicleHandle>(null);
	const drone = useRef<DroneHandle>(null);
	/** Whichever explorer is active: the camera and the grass follow it */
	const follow = useRef<Followable | null>(null);
	const lastPos = useRef(new THREE.Vector3(...SPAWN_POSITION));
	const camera = useThree((s) => s.camera);
	const layout = getLayout(quality.terrainSegments);

	useFrame(() => {
		follow.current = explorer === "rover" ? rover.current : explorer === "drone" ? drone.current : player.current;
		if (follow.current) lastPos.current.copy(follow.current.currPos);
	});

	// Switching explorer: the new one appears where the old one was, facing where the camera looks
	const firstSwap = useRef(true);
	const swap = useMemo(() => {
		if (firstSwap.current) {
			firstSwap.current = false;
			return { position: SPAWN_POSITION, yaw: Math.PI };
		}
		const dir = camera.getWorldDirection(new THREE.Vector3());
		const p = lastPos.current;
		// Down from the drone: land on the ground (or the roof) under it, not from the sky
		const roof = layout.buildings.find((b) => Math.hypot(p.x - b.x, p.z - b.z) < Math.hypot(b.hw, b.hd) + 0.6);
		const landing = roof ? roof.y + roof.h + 0.5 : layout.surface(p.x, p.z) + 1.2;
		return { position: [p.x, p.y + 1.2 > landing + 4 ? landing : p.y + 1.2, p.z] as [number, number, number], yaw: Math.atan2(dir.x, dir.z) };
		// Only recomputed when the explorer changes
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [explorer]);

	// What the drone flies over (roofs, summit towers) or can settle on (the drone ports)
	const roofs = useMemo<Roof[]>(
		() => [
			...layout.buildings.map((b) => ({ x: b.x, z: b.z, r: Math.hypot(b.hw, b.hd) + 0.6, top: b.y + b.h + 1.4 })),
			...layout.lighthouses.flatMap((lh) => [
				{ x: lh.x, z: lh.z, r: 1.9, top: lh.y + TOWER_H + 1.4 },
				{ x: lh.pad.x, z: lh.pad.z, r: PAD_R, top: lh.pad.y + 0.45 },
			]),
		],
		[layout],
	);

	const scene = useThree((s) => s.scene);
	// Dev only: lets automated checks move the explorer around (window.__world.teleport(x, z))
	useEffect(() => {
		if (!import.meta.env.DEV) return;
		const w = window as unknown as { __world?: unknown };
		w.__world = {
			state: useWorld,
			scene,
			explorer: () => follow.current,
			teleport: (x: number, z: number, y?: number) => {
				const body = (follow.current as { body?: { setTranslation: (v: object, wake: boolean) => void; setLinvel: (v: object, wake: boolean) => void } } | null)?.body;
				body?.setTranslation({ x, y: y ?? layout.surface(x, z) + 0.7, z }, true);
				body?.setLinvel({ x: 0, y: 0, z: 0 }, true);
			},
		};
		return () => {
			delete w.__world;
		};
	}, [layout, scene]);

	// Colours now come from the NIGHT/DAY palettes; Leva keeps the physics debug view
	const c = useControls("Physics", { physicsDebug: false }, { collapsed: true });
	const allStations = useMemo(() => [...layout.stations, ...layout.extraStations], [layout]);
	const shots = useMemo(() => Object.fromEntries(allStations.map((st) => [st.zoneId, st.shot])), [allStations]);

	// The path streams end at Orion's terminal, the last station
	const riversEnd = layout.stations[layout.stations.length - 1].terminal.z;

	const moonDirection = useMemo(() => new THREE.Vector3(...MOON_DIR), []);
	const lightPosition = useMemo(() => moonDirection.clone().multiplyScalar(300), [moonDirection]);

	return (
		<>
			<TimeOfDay lightPosition={lightPosition} />
			<Sky direction={moonDirection} stars={quality.stars} />
			<ShootingStars />
			<Constellations zoneIds={STATION_ZONES} />

			{/* Stepped by hand, see PhysicsStepper */}
			<Physics debug={c.physicsDebug} timeStep="vary" paused>
				{/* The collider is the rendered mesh itself: what you see is what you walk on */}
				<RigidBody type="fixed" colliders="trimesh" friction={1}>
					<Terrain segments={quality.terrainSegments} />
				</RigidBody>

				{explorer === "robot" && <Player key="robot" handle={player} position={swap.position} />}
				{explorer === "rover" && (
					<Rover key="rover" handle={rover} position={[swap.position[0], layout.surface(swap.position[0], swap.position[2]) + 1, swap.position[2]]} yaw={swap.yaw} />
				)}

				<Buildings buildings={layout.buildings} lights={quality.tier === "high"} />
				<Signs signs={layout.signs} />
				{layout.stations.map((st) => (
					<React.Fragment key={st.zoneId}>
						{st.barrier && (
							<Barrier zoneId={st.zoneId} barrier={st.barrier} surface={layout.surface} particles={quality.barrierParticles} />
						)}
						<Terminal station={st} />
					</React.Fragment>
				))}
				{layout.extraStations.map((st) => (
					<Terminal key={st.zoneId} station={st} />
				))}
				<LakeSolids surface={layout.surface} />
				<CoreSolids surface={layout.surface} />
				<Pitch follow={follow} driving={explorer === "rover"} />
				<Track follow={follow} driving={explorer === "rover"} />
				<Lookout />
				<Garden follow={follow} />

				<PhysicsStepper />
			</Physics>

			<Lighthouses lighthouses={layout.lighthouses} full={quality.npcExtras} />
			<Npcs npcs={layout.npcs} surface={layout.surface} follow={follow} full={quality.npcExtras} />
			<Headlights rover={rover} on={explorer === "rover"} />
			{explorer === "drone" && (
				<Drone key="drone" handle={drone} position={swap.position} yaw={swap.yaw} surface={layout.surface} roofs={roofs} />
			)}

			<Path segments={quality.terrainSegments} />
			<Trails segments={quality.terrainSegments} follow={follow} />
			<Lake follow={follow} surface={layout.surface} fish={quality.fish} />
			<AiCore follow={follow} surface={layout.surface} />
			<Fragments fragments={layout.fragments} follow={follow} />
			<Grass segments={quality.terrainSegments} count={quality.grass} player={follow} blocked={layout.blocked} />
			<Fireflies segments={quality.terrainSegments} count={quality.fireflies} />
			<DataRivers stations={layout.stations} surface={layout.surface} endZ={riversEnd} />

			<ZoneTriggers follow={follow} stations={allStations} />
			<CameraRig player={follow} far={explorer !== "robot"} from={CAMERA_FROM} to={CAMERA_TO} shots={shots} />
			<MapMarkers stations={layout.stations} follow={follow} />
			<SoundDirector follow={follow} explorer={explorer} />
			<VoiceDirector follow={follow} stations={allStations} />
			{effects && <Effects />}
			<ReadySignal />
		</>
	);
};

export default Scene;
