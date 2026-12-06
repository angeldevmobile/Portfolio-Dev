import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { CameraControlsImpl } from "@react-three/drei";
import { EcctrlCameraControls, type EcctrlCameraControlsHandle } from "ecctrl/camera";
import { WORLD_SIZE, heightAt } from "./lib/terrain";
import { useWorld } from "./state";

/** Anything the camera can follow: the robot or the rover */
export interface Followable {
	currPos: THREE.Vector3;
}

interface CameraRigProps {
	player: React.RefObject<Followable | null>;
	/** Pull back further (driving needs more view ahead) */
	far?: boolean;
	/** Where the camera starts, looking at the explorer */
	from: [number, number, number];
	to: [number, number, number];
	/** Cinematic shot per terminal (zone id) */
	shots: Record<string, { from: [number, number, number]; to: [number, number, number] }>;
}

/** Low-res copy of the terrain so the camera can't sink into slopes (cheap to raycast) */
const useCameraCollider = () =>
	useMemo(() => {
		const seg = 90;
		const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
		geo.rotateX(-Math.PI / 2);
		const pos = geo.attributes.position as THREE.BufferAttribute;
		// Lifted a little so the camera keeps some air above the ground
		for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)) + 0.8);
		geo.computeBoundingSphere();
		const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
		mesh.updateMatrixWorld();
		return mesh;
	}, []);

/*
 * Map view: from the south, high above, looking up the valley so the path
 * runs bottom → top from the camp to Orion. Portrait screens back off further.
 */
const OVERVIEW_MAX_DISTANCE = 720;
const OVERVIEW_MIN_DISTANCE = 60;
/** Aim point along the valley: a little south of centre so the camp clears the banner */
const OVERVIEW_Z = 35;
/** Keeps the map camera well above the peaks when turning it */
const OVERVIEW_MAX_POLAR = 0.95;
const overviewShot = (aspect: number) => {
	const k = aspect < 1 ? 1.55 : aspect < 1.4 ? 1.3 : 1.2;
	return {
		from: [-30 * k, 25 + 290 * k, OVERVIEW_Z + 270 * k] as [number, number, number],
		// Aim above the valley floor: a target under the camera collider makes it
		// pull the camera right down onto the target
		to: [0, 25, OVERVIEW_Z] as [number, number, number],
	};
};

/** Third-person camera: orbits the explorer with mouse / touch and follows it */
const CameraRig: React.FC<CameraRigProps> = ({ player, far = false, from, to, shots }) => {
	const controls = useRef<EcctrlCameraControlsHandle>(null);
	const collider = useCameraCollider();

	useEffect(() => {
		const c = controls.current;
		if (!c) return;
		c.setLookAt(...from, ...to, false);
		c.colliderMeshes = [collider];
		// Left drag orbits, wheel / pinch zooms; no panning away from the explorer
		c.mouseButtons.right = CameraControlsImpl.ACTION.NONE;
		c.touches.two = CameraControlsImpl.ACTION.TOUCH_DOLLY;
		return () => {
			collider.geometry.dispose();
			(collider.material as THREE.Material).dispose();
		};
		// from/to only seed the first frame
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [collider]);

	// Switching explorer: ease the zoom to suit it
	useEffect(() => {
		controls.current?.dollyTo(far ? 13 : 9, true);
	}, [far]);

	/*
	 * Shots: a terminal's close-up, or the map view over the whole range. Going
	 * into one remembers where the camera was; leaving the last one flies back.
	 */
	const openTerminal = useWorld((s) => s.openTerminal);
	const overview = useWorld((s) => s.overview);
	const aspect = useThree((s) => s.size.width / s.size.height);
	const saved = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
	const maxDistance = far ? 28 : 20;
	useEffect(() => {
		const c = controls.current;
		if (!c) return;
		const shot = overview ? overviewShot(aspect) : openTerminal ? shots[openTerminal] : undefined;
		if (shot) {
			if (!saved.current) saved.current = { pos: c.getPosition(new THREE.Vector3()), target: c.getTarget(new THREE.Vector3()) };
			c.enabled = false;
			c.smoothTime = overview ? 1.1 : 0.7;
			// The map is far away: lift the follow camera's distance limit meanwhile
			c.maxDistance = overview ? OVERVIEW_MAX_DISTANCE : maxDistance;
			c.minPolarAngle = overview ? 0.05 : 0.35;
			// High above everything: no need to keep the camera out of the slopes
			c.colliderMeshes = overview ? [] : [collider];
			c.setLookAt(...shot.from, ...shot.to, true);
			if (!overview) return;
			// Once there, the map can be turned and zoomed
			const free = window.setTimeout(() => {
				c.enabled = true;
				c.smoothTime = 0.25;
			}, 1600);
			return () => window.clearTimeout(free);
		}
		if (saved.current) {
			const { pos, target } = saved.current;
			c.enabled = false;
			c.smoothTime = 0.7;
			c.setLookAt(pos.x, pos.y, pos.z, target.x, target.y, target.z, true);
			saved.current = null;
			// Hand control back once the flight home has mostly finished
			const restore = window.setTimeout(() => {
				c.maxDistance = maxDistance;
				c.minPolarAngle = 0.35;
				c.colliderMeshes = [collider];
				c.enabled = true;
				c.smoothTime = 0.18;
			}, 1100);
			return () => window.clearTimeout(restore);
		}
		// Only shot changes move the camera, not resizes mid-shot
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [openTerminal, overview, shots, collider]);

	useFrame(() => {
		if (saved.current || !controls.current?.enabled) return;
		const p = player.current?.currPos;
		const c = controls.current;
		if (!p || !c) return;
		c.moveTo(p.x, p.y + 1.1, p.z, true);
	});

	return (
		<EcctrlCameraControls
			ref={controls}
			makeDefault
			maxDistance={overview ? OVERVIEW_MAX_DISTANCE : maxDistance}
			minDistance={overview ? OVERVIEW_MIN_DISTANCE : 4}
			minPolarAngle={overview ? 0.05 : 0.35}
			maxPolarAngle={overview ? OVERVIEW_MAX_POLAR : 1.5}
			smoothTime={0.18}
			draggingSmoothTime={0.08}
		/>
	);
};

export default CameraRig;
