import React, { Suspense, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls, PerformanceMonitor } from "@react-three/drei";
import { Joystick, VirtualButton } from "ecctrl/input";
import { Leva } from "leva";
import { FaArrowRight, FaCarSide, FaFileDownload, FaFutbol, FaLock, FaMapMarkedAlt, FaMoon, FaRobot, FaSun, FaTimes, FaVolumeMute, FaVolumeUp } from "react-icons/fa";
import { PiDroneBold } from "react-icons/pi";
import LanguageToggle from "../components/LanguageToggle";
import WorldLoader from "../components/WorldLoader";
import { useLang } from "../i18n/LanguageContext";
import { profile } from "../data/profile";
import Scene, { type Explorer } from "./Scene";
import { SPAWN, heightAt } from "./lib/terrain";
import { detectQuality, hasWebGL } from "./lib/quality";
import { DOWN_BUTTON_ID, JOYSTICK_ID, JUMP_BUTTON_ID, KEYBOARD_MAP } from "./controls";
import HoloTerminal, { useTerminalKeys } from "./HoloTerminal";
import VoiceCaption from "./audio/VoiceCaption";
import LapPanel from "./LapPanel";
import { FRAGMENT_COUNT, useWorld } from "./state";
import { zoneSummary } from "./zoneInfo";
import { STATION_ZONES } from "./layout";
import { CrystalIcon, SparkIcon } from "./icons";
import "./world.css";

const LEVA_VISIBLE = import.meta.env.DEV && new URLSearchParams(window.location.search).has("debug");

const World: React.FC = () => {
	const { lang, ui } = useLang();
	const quality = useMemo(detectQuality, []);
	const webgl = useMemo(hasWebGL, []);
	const droneUnlocked = useWorld((s) => s.droneUnlocked);
	const [explorer, setExplorer] = useState<Explorer>(() => {
		const saved = localStorage.getItem("explorer");
		if (saved === "drone" && useWorld.getState().droneUnlocked) return "drone";
		return saved === "rover" ? "rover" : "robot";
	});
	useEffect(() => localStorage.setItem("explorer", explorer), [explorer]);
	const driving = explorer === "rover";
	const flying = explorer === "drone";

	// Tapping the locked drone says how to earn it
	const [lockedNote, setLockedNote] = useState(0);
	useEffect(() => {
		if (!lockedNote) return;
		const t = window.setTimeout(() => setLockedNote(0), 3200);
		return () => window.clearTimeout(t);
	}, [lockedNote]);

	const day = useWorld((s) => s.day);
	const setDay = useWorld((s) => s.setDay);
	const nearTerminal = useWorld((s) => s.nearTerminal);
	const openTerminal = useWorld((s) => s.openTerminal);
	const visitedCount = useWorld((s) => STATION_ZONES.filter((id) => s.visited[id]).length);
	const fragmentCount = useWorld((s) => Object.keys(s.fragments).length);
	const sound = useWorld((s) => s.sound);
	const setSound = useWorld((s) => s.setSound);
	const ready = useWorld((s) => s.ready);
	const entered = useWorld((s) => s.entered);
	const overview = useWorld((s) => s.overview);
	const setOverview = useWorld((s) => s.setOverview);

	// Leaving the world (e.g. to /simple): coming back starts fresh, loader included
	useEffect(
		() => () => useWorld.setState({ ready: false, entered: false, nearTerminal: null, openTerminal: null }),
		[],
	);

	// Loading screen: fades out after "Explore", then unmounts
	const [loaderGone, setLoaderGone] = useState(false);
	useEffect(() => {
		if (!entered) return;
		const t = window.setTimeout(() => setLoaderGone(true), 950);
		return () => window.clearTimeout(t);
	}, [entered]);

	/*
	 * Adaptive quality: if the frame rate sags, drop bloom first, then the
	 * pixel ratio. Level 0 = everything, 1 = no bloom, 2 = no bloom at 1x.
	 */
	const [level, setLevel] = useState(quality.tier === "high" ? 0 : 1);
	const effects = level === 0;
	const dpr: [number, number] = level === 2 ? [1, 1] : quality.dpr;
	useTerminalKeys();

	// "Zone unlocked" notice for a few seconds after a barrier dissolves
	const [unlockedNote, setUnlockedNote] = useState<string | null>(null);
	useEffect(
		() =>
			useWorld.subscribe((s, prev) => {
				const fresh = Object.keys(s.unlocked).find((id) => !prev.unlocked[id]);
				if (!fresh) return;
				setUnlockedNote(fresh);
			}),
		[],
	);
	useEffect(() => {
		if (!unlockedNote) return;
		const t = window.setTimeout(() => setUnlockedNote(null), 3200);
		return () => window.clearTimeout(t);
	}, [unlockedNote]);

	// "Data fragment 3 / 10" for a moment after each pickup
	const [fragmentNote, setFragmentNote] = useState<number | null>(null);
	useEffect(
		() =>
			useWorld.subscribe((s, prev) => {
				const n = Object.keys(s.fragments).length;
				if (n > Object.keys(prev.fragments).length) setFragmentNote(n);
			}),
		[],
	);
	useEffect(() => {
		if (fragmentNote === null) return;
		const t = window.setTimeout(() => setFragmentNote(null), fragmentNote === FRAGMENT_COUNT ? 4500 : 2600);
		return () => window.clearTimeout(t);
	}, [fragmentNote]);

	// "Goal!" for a moment after each goal on the pitch
	const goals = useWorld((s) => s.goals);
	const [goalNote, setGoalNote] = useState(false);
	useEffect(() => {
		if (!goals) return;
		setGoalNote(true);
		const t = window.setTimeout(() => setGoalNote(false), 2400);
		return () => window.clearTimeout(t);
	}, [goals]);

	// Placeholder until the camera rig takes over on the first frame
	const cameraPosition = useMemo<[number, number, number]>(
		() => [SPAWN.x, heightAt(SPAWN.x, SPAWN.z) + 6, SPAWN.z + 11],
		[],
	);

	return (
		<main className="world-root">
			{webgl ? (
				<KeyboardControls map={KEYBOARD_MAP}>
					<Canvas
						className="world-canvas"
						dpr={dpr}
						gl={{ antialias: quality.antialias, powerPreference: "high-performance" }}
						camera={{ fov: 50, near: 0.3, far: 2000, position: cameraPosition }}>
						<PerformanceMonitor
							flipflops={3}
							onDecline={() => setLevel((l) => Math.min(2, l + 1))}
							onIncline={() => setLevel((l) => Math.max(quality.tier === "high" ? 0 : 1, l - 1))}
							onFallback={() => setLevel(2)}>
							<Suspense fallback={null}>
								<Scene quality={quality} explorer={explorer} effects={effects} />
							</Suspense>
						</PerformanceMonitor>
					</Canvas>
				</KeyboardControls>
			) : (
				<section className="world-coming">
					<span className="world-coming-dot" aria-hidden />
					<h1>{ui.world.noWebglTitle}</h1>
					<p>{ui.world.noWebglBody}</p>
					<Link to="/simple" className="world-simple-btn world-simple-btn--lg">
						{ui.world.viewSimple} <FaArrowRight aria-hidden />
					</Link>
				</section>
			)}

			{webgl && (
				<div className="world-hud-left">
					<div className="world-progress" aria-live="polite">
						<SparkIcon className="world-progress-star" />
						<strong>
							{visitedCount} / {STATION_ZONES.length}
						</strong>
						<span className="world-progress-label">{ui.world.constellations}</span>
					</div>
					<div className="world-progress world-progress--fragments" aria-live="polite" aria-label={`${ui.world.fragments}: ${fragmentCount} / ${FRAGMENT_COUNT}`} title={ui.world.fragments}>
						<CrystalIcon className="world-progress-star" />
						<strong>
							{fragmentCount} / {FRAGMENT_COUNT}
						</strong>
					</div>
					<button
						type="button"
						className={`world-map-btn${overview ? " is-active" : ""}`}
						aria-pressed={overview}
						aria-label={overview ? ui.world.map.close : ui.world.map.openLabel}
						title={overview ? ui.world.map.close : `${ui.world.map.openLabel} (M)`}
						onClick={(e) => {
							setOverview(!overview);
							e.currentTarget.blur();
						}}>
						{overview ? <FaTimes aria-hidden /> : <FaMapMarkedAlt aria-hidden />}
						<span>{overview ? ui.world.map.close : ui.world.map.open}</span>
					</button>
				</div>
			)}

			{webgl && overview && (
				<div className="world-map-banner" role="status">
					<strong>{ui.world.map.title}</strong>
					<span>{quality.touch ? ui.world.map.hintTouch : ui.world.map.hint}</span>
				</div>
			)}

			<div className="world-topbar">
				{webgl && (
					<div className="world-explorer" role="radiogroup" aria-label={ui.world.explorer}>
						{(
							[
								["robot", FaRobot, ui.world.robot],
								["rover", FaCarSide, ui.world.rover],
								["drone", PiDroneBold, ui.world.drone],
							] as const
						).map(([id, Icon, label]) => {
							const locked = id === "drone" && !droneUnlocked;
							return (
								<button
									key={id}
									type="button"
									role="radio"
									aria-checked={explorer === id}
									aria-disabled={locked || undefined}
									title={locked ? ui.world.droneLocked : undefined}
									className={`${explorer === id ? "is-active" : ""}${locked ? " is-locked" : ""}`}
									onClick={(e) => {
										if (locked) setLockedNote((n) => n + 1);
										else setExplorer(id);
										// Give the keys back to the world
										e.currentTarget.blur();
									}}>
									<Icon aria-hidden /> <span>{label}</span>
									{locked && <FaLock className="world-explorer-lock" aria-hidden />}
								</button>
							);
						})}
					</div>
				)}
				{webgl && (
					<button
						type="button"
						className="world-time-btn"
						aria-label={day ? ui.world.toNight : ui.world.toDay}
						title={day ? ui.world.toNight : ui.world.toDay}
						onClick={(e) => {
							setDay(!day);
							e.currentTarget.blur();
						}}>
						{day ? <FaMoon aria-hidden /> : <FaSun aria-hidden />}
					</button>
				)}
				{webgl && (
					<button
						type="button"
						className="world-time-btn"
						aria-pressed={sound}
						aria-label={sound ? ui.world.soundOff : ui.world.soundOn}
						title={sound ? ui.world.soundOff : ui.world.soundOn}
						onClick={(e) => {
							setSound(!sound);
							e.currentTarget.blur();
						}}>
						{sound ? <FaVolumeUp aria-hidden /> : <FaVolumeMute aria-hidden />}
					</button>
				)}
				<a href={profile.links.cv} download className="world-time-btn world-cv-btn" aria-label={ui.world.cvLabel} title={ui.world.cvLabel}>
					<FaFileDownload aria-hidden />
					<span>{ui.world.cv}</span>
				</a>
				<LanguageToggle />
				<Link to="/simple" className="world-simple-btn" aria-label={ui.world.viewSimple}>
					<span className="world-simple-long">{ui.world.viewSimple}</span>
					<span className="world-simple-short" aria-hidden>
						{ui.world.viewSimpleShort}
					</span>
					<FaArrowRight aria-hidden />
				</Link>
			</div>

			{webgl && quality.touch && !overview && (
				<>
					<Joystick
						id={JOYSTICK_ID}
						joystickWrapperStyle={{
							left: "max(8px, env(safe-area-inset-left))",
							bottom: "max(8px, env(safe-area-inset-bottom))",
						}}
						joystickBaseStyle={{ background: "rgba(3, 5, 15, 0.35)", border: "2px solid rgba(34, 211, 238, 0.6)" }}
						joystickKnobStyle={{ background: "rgba(34, 211, 238, 0.75)" }}
					/>
					<VirtualButton
						id={JUMP_BUTTON_ID}
						label={driving ? ui.world.brake : flying ? ui.world.up : ui.world.jump}
						buttonWrapperStyle={{
							right: "max(28px, env(safe-area-inset-right))",
							bottom: "max(56px, env(safe-area-inset-bottom))",
							width: "72px",
							height: "72px",
							background: "rgba(3, 5, 15, 0.35)",
							border: "2px solid rgba(34, 211, 238, 0.6)",
						}}
						buttonCapStyle={{ width: "54px", height: "54px", background: "rgba(34, 211, 238, 0.25)", color: "#e6fbff" }}
					/>
					{flying && (
						<VirtualButton
							id={DOWN_BUTTON_ID}
							label={ui.world.down}
							buttonWrapperStyle={{
								right: "max(112px, calc(env(safe-area-inset-right) + 84px))",
								bottom: "max(24px, env(safe-area-inset-bottom))",
								width: "64px",
								height: "64px",
								background: "rgba(3, 5, 15, 0.35)",
								border: "2px solid rgba(34, 211, 238, 0.6)",
							}}
							buttonCapStyle={{ width: "48px", height: "48px", background: "rgba(34, 211, 238, 0.25)", color: "#e6fbff" }}
						/>
					)}
				</>
			)}

			{webgl && nearTerminal && !openTerminal && !overview && (
				<div className="world-prompt" role="status">
					{quality.touch ? (
						<button type="button" onClick={() => useWorld.getState().setOpenTerminal(nearTerminal)}>
							{ui.world.openTerminal}
						</button>
					) : (
						<span>
							<kbd>E</kbd> {ui.world.pressE}
						</span>
					)}
				</div>
			)}

			{unlockedNote && (
				<div className="world-toast" role="status" key={unlockedNote}>
					<span>{ui.world.zoneUnlocked}</span>
					<strong>{zoneSummary(unlockedNote, lang, ui)?.title ?? unlockedNote}</strong>
				</div>
			)}

			{fragmentNote !== null && !unlockedNote && (
				<div className={`world-toast${fragmentNote === FRAGMENT_COUNT ? " world-toast--gold" : ""}`} role="status" key={`f${fragmentNote}`}>
					<span className="world-toast-line">
						<CrystalIcon /> {ui.world.fragmentFound} · {fragmentNote} / {FRAGMENT_COUNT}
					</span>
					{fragmentNote === FRAGMENT_COUNT && <strong>{ui.world.goldUnlocked}</strong>}
					{fragmentNote === FRAGMENT_COUNT && (
						<span className="world-toast-line">
							<PiDroneBold aria-hidden /> {ui.world.droneUnlocked}
						</span>
					)}
				</div>
			)}

			{lockedNote > 0 && !unlockedNote && fragmentNote === null && (
				<div className="world-toast" role="status" key={`l${lockedNote}`}>
					<span className="world-toast-line">
						<FaLock aria-hidden /> {ui.world.drone}
					</span>
					<strong>{ui.world.droneLocked}</strong>
					<span className="world-toast-line">
						<CrystalIcon /> {fragmentCount} / {FRAGMENT_COUNT}
					</span>
				</div>
			)}

			{goalNote && (
				<div className="world-toast world-toast--goal" role="status" key={`g${goals}`}>
					<span>
						<FaFutbol aria-hidden /> {ui.world.pitch.goals} · {goals}
					</span>
					<strong>{ui.world.pitch.goal}</strong>
				</div>
			)}

			{webgl && <LapPanel driving={driving} />}

			<HoloTerminal />
			{webgl && <VoiceCaption />}

			{webgl && !overview && (
				<p className={`world-hint${quality.touch ? " world-hint--touch" : ""}`}>
					{
						{
							robot: quality.touch ? ui.world.hintTouch : ui.world.hintControls,
							rover: quality.touch ? ui.world.hintCarTouch : ui.world.hintCar,
							drone: quality.touch ? ui.world.hintDroneTouch : ui.world.hintDrone,
						}[explorer]
					}
				</p>
			)}

			{webgl && !loaderGone && <WorldLoader ready={ready} leaving={entered} onEnter={() => useWorld.getState().enter()} />}

			{/* Physics debug panel: development only, and only with ?debug in the URL */}
			<Leva hidden={!LEVA_VISIBLE} collapsed titleBar={{ position: { x: 0, y: 64 } }} />
		</main>
	);
};

export default World;
