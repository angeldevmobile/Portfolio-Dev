import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useLang } from "../../i18n/LanguageContext";
import { getProject } from "../../data/projects";
import { roles } from "../../data/experience";
import { profile } from "../../data/profile";
import type { Sign } from "../layout";
import { PALETTE } from "../palette";
import { FONT, MONO, useCanvasTexture, useHoloMaterial } from "./holo";


const postMat = new THREE.MeshStandardMaterial({ color: "#1a2134", flatShading: true, roughness: 0.6, metalness: 0.3 });
const boardMat = new THREE.MeshStandardMaterial({ color: "#0d1324", roughness: 0.5, metalness: 0.4 });

/* ---------- Welcome hologram at the start ---------- */

const Welcome: React.FC = () => {
	const { lang, ui } = useLang();
	const panel = useRef<THREE.Group>(null);
	const role = roles[0].title[lang];

	const texture = useCanvasTexture(
		1024,
		512,
		(ctx) => {
			ctx.clearRect(0, 0, 1024, 512);
			ctx.fillStyle = "rgba(10, 40, 60, 0.35)";
			ctx.fillRect(16, 16, 992, 480);
			// Corner brackets
			ctx.strokeStyle = PALETTE.accent;
			ctx.lineWidth = 6;
			for (const [x, y, dx, dy] of [
				[20, 20, 1, 1],
				[1004, 20, -1, 1],
				[20, 492, 1, -1],
				[1004, 492, -1, -1],
			]) {
				ctx.beginPath();
				ctx.moveTo(x + dx * 70, y);
				ctx.lineTo(x, y);
				ctx.lineTo(x, y + dy * 70);
				ctx.stroke();
			}
			ctx.textAlign = "center";
			ctx.fillStyle = "#a5f3fc";
			ctx.font = `600 34px ${MONO}`;
			ctx.fillText(`// ${profile.location.toUpperCase()} · 2026`, 512, 110);
			ctx.fillStyle = "#e6fbff";
			ctx.font = `800 104px ${FONT}`;
			ctx.fillText(profile.fullName.toUpperCase(), 512, 232);
			ctx.fillStyle = PALETTE.accent;
			ctx.font = `500 44px ${FONT}`;
			ctx.fillText(`${role} · BBVA`, 512, 312);
			ctx.fillStyle = "#e6fbff";
			ctx.font = `700 46px ${FONT}`;
			ctx.fillText(ui.world.welcomeCta, 512, 420);
		},
		[lang],
	);
	const material = useHoloMaterial(texture);

	useFrame(({ clock }) => {
		if (panel.current) panel.current.position.y = 2.9 + Math.sin(clock.elapsedTime * 1.2) * 0.08;
	});

	return (
		<group>
			{/* Projector base with a cyan lens */}
			<mesh position={[0, 0.25, 0]} material={postMat}>
				<cylinderGeometry args={[0.6, 0.8, 0.5, 8]} />
			</mesh>
			<mesh position={[0, 0.52, 0]}>
				<cylinderGeometry args={[0.35, 0.35, 0.05, 16]} />
				<meshBasicMaterial color={PALETTE.accent} toneMapped={false} />
			</mesh>
			{/* Light cone from the projector to the panel */}
			<mesh position={[0, 1.55, 0]}>
				<cylinderGeometry args={[1.6, 0.34, 2.1, 16, 1, true]} />
				<meshBasicMaterial color={PALETTE.accent} transparent opacity={0.06} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
			</mesh>
			<group ref={panel} position={[0, 2.9, 0]}>
				<mesh material={material}>
					<planeGeometry args={[4.4, 2.2]} />
				</mesh>
			</group>
		</group>
	);
};

/* ---------- LED ticker with the latest news, scrolling ---------- */

const TICKER_IDS = ["blake", "flux", "orion", "seam", "smartremote"];
const TICKER_H = 128;
const TICKER_FONT = 64;
const TICKER_MAX_W = 16000; // stays under every GPU's max texture size
const TICKER_SPEED = 170; // canvas px per second
const BOARD_W = 6.1;
const BOARD_H = 0.75;

const Ticker: React.FC = () => {
	const { lang, ui } = useLang();
	const text = useMemo(() => {
		const items = TICKER_IDS.map((id) => getProject(id))
			.filter((p): p is NonNullable<typeof p> => !!p)
			.map((p) => `${p.title.toUpperCase()} · ${p.status[lang]} — ${p.tagline[lang]}`);
		return `${ui.world.news.toUpperCase()}  ✦  ${items.join("   ✦   ")}   ✦   `;
	}, [lang, ui]);

	// Size the strip to the text itself, so letters keep their real proportions
	const { width, fontPx } = useMemo(() => {
		const ctx = document.createElement("canvas").getContext("2d")!;
		ctx.font = `700 ${TICKER_FONT}px ${MONO}`;
		const w = ctx.measureText(text).width + 40;
		// Very long news shrinks the font (both axes), never just the width
		const k = Math.min(1, TICKER_MAX_W / w);
		return { width: Math.ceil(w * k), fontPx: Math.floor(TICKER_FONT * k) };
	}, [text]);

	const texture = useCanvasTexture(
		width,
		TICKER_H,
		(ctx) => {
			ctx.fillStyle = "#050a14";
			ctx.fillRect(0, 0, width, TICKER_H);
			ctx.font = `700 ${fontPx}px ${MONO}`;
			ctx.textBaseline = "middle";
			ctx.fillStyle = PALETTE.accent;
			ctx.fillText(text, 20, TICKER_H / 2 + 4);
			// LED dot grid
			ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
			for (let x = 0; x < width; x += 6) ctx.fillRect(x, 0, 2, TICKER_H);
			for (let y = 0; y < TICKER_H; y += 6) ctx.fillRect(0, y, width, 2);
		},
		[text, width, fontPx],
	);
	texture.wrapS = THREE.RepeatWrapping;
	// Show exactly as many canvas pixels as fit the board's aspect ratio
	texture.repeat.set((TICKER_H * (BOARD_W / BOARD_H)) / width, 1);

	useFrame((_, delta) => {
		texture.offset.x = (texture.offset.x + (delta * TICKER_SPEED) / width) % 1;
	});

	return (
		<group>
			{[-1, 1].map((s) => (
				<mesh key={s} position={[s * 3, 1.3, 0]} material={postMat}>
					<boxGeometry args={[0.16, 2.6, 0.16]} />
				</mesh>
			))}
			<mesh position={[0, 2.25, -0.06]} material={boardMat}>
				<boxGeometry args={[6.4, 1, 0.1]} />
			</mesh>
			<mesh position={[0, 2.25, 0.01]}>
				<planeGeometry args={[BOARD_W, BOARD_H]} />
				<meshBasicMaterial map={texture} toneMapped={false} />
			</mesh>
			<mesh position={[0, 2.79, 0]}>
				<boxGeometry args={[6.4, 0.04, 0.12]} />
				<meshBasicMaterial color={PALETTE.accent} toneMapped={false} />
			</mesh>
		</group>
	);
};

/* ---------- Signpost: where everything is ---------- */

const Signpost: React.FC = () => {
	const { lang, ui } = useLang();
	const lines = [
		`↑  ${ui.nav.experience}`,
		`↑  ${ui.nav.education}`,
		`↑  ${ui.nav.projects}`,
		`↑  ${ui.nav.contact}`,
		`▲  ${ui.world.orionPeak}`,
	];

	const texture = useCanvasTexture(
		512,
		640,
		(ctx) => {
			ctx.fillStyle = "#0b1120";
			ctx.fillRect(0, 0, 512, 640);
			ctx.strokeStyle = "rgba(34, 211, 238, 0.5)";
			ctx.lineWidth = 4;
			ctx.strokeRect(10, 10, 492, 620);
			ctx.fillStyle = "#94a3b8";
			ctx.font = `700 30px ${MONO}`;
			ctx.textAlign = "center";
			ctx.fillText(ui.world.signpostTitle, 256, 70);
			ctx.textAlign = "left";
			lines.forEach((line, i) => {
				const last = i === lines.length - 1;
				ctx.fillStyle = last ? PALETTE.accent : "#e2e8f0";
				ctx.font = `${last ? 800 : 600} 46px ${FONT}`;
				ctx.fillText(line, 44, 160 + i * 98);
			});
		},
		[lang],
	);

	return (
		<group>
			<mesh position={[0, 1.4, 0]} material={postMat}>
				<boxGeometry args={[0.14, 2.8, 0.14]} />
			</mesh>
			<mesh position={[0, 2.05, 0.09]}>
				<planeGeometry args={[1.25, 1.56]} />
				<meshBasicMaterial map={texture} toneMapped={false} />
			</mesh>
			<mesh position={[0, 2.05, 0.03]} material={boardMat}>
				<boxGeometry args={[1.35, 1.66, 0.08]} />
			</mesh>
		</group>
	);
};

/* ---------- Junction: where a trail leaves the main path ---------- */

const Junction: React.FC<{ sign: Sign }> = ({ sign }) => {
	const { lang, ui } = useLang();
	const lines = sign.lines ?? [];

	const texture = useCanvasTexture(
		640,
		360,
		(ctx) => {
			ctx.clearRect(0, 0, 640, 360);
			ctx.fillStyle = "rgba(8, 20, 36, 0.72)";
			ctx.fillRect(0, 0, 640, 360);
			ctx.strokeStyle = "rgba(34, 211, 238, 0.7)";
			ctx.lineWidth = 5;
			ctx.strokeRect(8, 8, 624, 344);
			ctx.textBaseline = "middle";
			const rowH = 360 / lines.length;
			lines.forEach((line, i) => {
				const y = rowH * (i + 0.5);
				if (i > 0) {
					ctx.fillStyle = "rgba(34, 211, 238, 0.25)";
					ctx.fillRect(30, rowH * i, 580, 2);
				}
				const main = line.label !== "orion";
				ctx.fillStyle = main ? PALETTE.accent : "#94a3b8";
				ctx.font = `800 76px ${FONT}`;
				ctx.textAlign = "center";
				ctx.fillText(line.arrow, 74, y);
				ctx.textAlign = "left";
				ctx.fillStyle = main ? "#e6fbff" : "#cbd5e1";
				ctx.font = `${main ? 800 : 600} ${line.note ? 50 : 54}px ${FONT}`;
				ctx.fillText(ui.world.trails[line.label], 140, line.note ? y - 22 : y);
				if (line.note) {
					ctx.fillStyle = "#a5f3fc";
					ctx.font = `600 34px ${MONO}`;
					ctx.fillText(`→ ${ui.world.trails[line.note]}`, 142, y + 32);
				}
			});
		},
		[lang, sign],
	);
	const material = useHoloMaterial(texture);

	return (
		<group>
			<mesh position={[0, 1.5, 0]} material={postMat}>
				<boxGeometry args={[0.13, 3, 0.13]} />
			</mesh>
			<mesh position={[0, 3.05, 0]}>
				<octahedronGeometry args={[0.12, 0]} />
				<meshBasicMaterial color={PALETTE.accent} toneMapped={false} />
			</mesh>
			<mesh position={[0, 2.2, 0.1]} material={material}>
				<planeGeometry args={[2.2, 1.24]} />
			</mesh>
		</group>
	);
};

const KIND: Record<Sign["kind"], React.FC<{ sign: Sign }>> = { welcome: Welcome, ticker: Ticker, signpost: Signpost, junction: Junction };

const Signs: React.FC<{ signs: Sign[] }> = ({ signs }) => (
	<>
		{signs.map((s, i) => {
			const Model = KIND[s.kind];
			return (
				<RigidBody key={i} type="fixed" colliders={false} position={[s.x, s.y, s.z]} rotation={[0, s.rotY, 0]}>
					{/* Only the solid parts block: posts / projector base */}
					{s.kind === "ticker" ? (
						<>
							<CuboidCollider args={[0.12, 1.3, 0.12]} position={[-3, 1.3, 0]} />
							<CuboidCollider args={[0.12, 1.3, 0.12]} position={[3, 1.3, 0]} />
						</>
					) : (
						<CuboidCollider args={s.kind === "junction" ? [0.1, 0.6, 0.1] : [0.5, 0.6, 0.5]} position={[0, 0.6, 0]} />
					)}
					<Model sign={s} />
				</RigidBody>
			);
		})}
	</>
);

export default Signs;
