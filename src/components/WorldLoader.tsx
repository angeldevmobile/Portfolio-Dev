import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowRight, FaHeadphones } from "react-icons/fa";
import { useLang } from "../i18n/LanguageContext";
import "./css/WorldLoader.css";

/*
 * Loading screen for the 3D world. It shows first as the route's fallback
 * (while the world's code downloads) and then from inside the world until
 * the scene has drawn its first frames. Kept free of three.js so the main
 * bundle stays small. "Explore" is a real click, which also lets the
 * browser start the sound.
 */

// Shared across both mounts, so the bar doesn't restart halfway
let startedAt: number | null = null;

/** Eases towards 90% while loading; the last stretch is the real "ready" */
const estimate = () => 0.9 * (1 - Math.exp(-(performance.now() - (startedAt ?? 0)) / 3500));

interface Props {
	ready?: boolean;
	onEnter?: () => void;
	/** Fading out after "Explore" */
	leaving?: boolean;
}

const WorldLoader: React.FC<Props> = ({ ready = false, onEnter, leaving = false }) => {
	const { ui } = useLang();
	const t = ui.world.loading;
	const bar = useRef<HTMLDivElement>(null);
	const fill = useRef<HTMLSpanElement>(null);
	const [stepIndex, setStepIndex] = useState(0);

	/*
	 * The bar is written straight to the DOM. A React state update every
	 * frame would keep interrupting the (heavy, low-priority) first render of
	 * the world behind this screen, delaying it by seconds. React only hears
	 * about the step text, four times in all.
	 */
	useEffect(() => {
		startedAt ??= performance.now();
		let raf = 0;
		const tick = () => {
			const p = ready ? 1 : estimate();
			if (fill.current) fill.current.style.transform = `scaleX(${p})`;
			bar.current?.setAttribute("aria-valuenow", String(Math.round(p * 100)));
			setStepIndex(Math.min(t.steps.length - 1, Math.floor((p / 0.9) * t.steps.length)));
			if (!ready) raf = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(raf);
	}, [ready, t.steps.length]);

	const step = ready ? t.ready : t.steps[stepIndex];

	return (
		<div className={`world-loader${leaving ? " is-leaving" : ""}`} role="dialog" aria-modal="true" aria-labelledby="world-loader-title">
			<svg className="world-loader-range" viewBox="0 0 1200 260" preserveAspectRatio="none" aria-hidden>
				<polygon className="far" points="0,260 0,170 120,120 230,160 340,90 470,150 560,70 700,140 820,60 930,130 1050,95 1200,150 1200,260" />
				<polygon className="near" points="0,260 0,210 150,170 260,200 380,140 500,190 600,30 700,180 830,150 960,200 1080,160 1200,200 1200,260" />
				<polyline className="ridge" points="0,210 150,170 260,200 380,140 500,190 600,30 700,180 830,150 960,200 1080,160 1200,200" />
				<circle className="summit" cx="600" cy="30" r="5" />
			</svg>

			<div className="world-loader-card">
				<header className="world-loader-head">
					<p className="world-loader-kicker">{t.kicker}</p>
					<h1 id="world-loader-title">{t.title}</h1>
					<p className="world-loader-sub">{t.subtitle}</p>
				</header>

				<div className="world-loader-progress">
					<div ref={bar} className="world-loader-bar" role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={100}>
						<span ref={fill} />
					</div>
					<p className={`world-loader-step${ready ? " is-ready" : ""}`} aria-live="polite">
						{step}
					</p>
				</div>

				<button type="button" className="world-loader-enter" onClick={onEnter} disabled={!ready} autoFocus={ready}>
					{ready ? t.enter : t.wait}
				</button>
				<div className="world-loader-foot">
					<span className="world-loader-sound">
						<FaHeadphones aria-hidden /> {t.sound}
					</span>
					<span className="world-loader-dot" aria-hidden />
					<Link to="/simple" className="world-loader-simple">
						{ui.world.viewSimple} <FaArrowRight aria-hidden />
					</Link>
				</div>
			</div>
		</div>
	);
};

export default WorldLoader;
