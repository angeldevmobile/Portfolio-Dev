import React, { useEffect, useRef, useState } from "react";
import { FaFlagCheckered, FaStopwatch } from "react-icons/fa";
import { useLang } from "../i18n/LanguageContext";
import { useWorld } from "./state";
import { formatLap } from "./lib/track";

/*
 * Rover track overlay: the lap clock while on the track (a hint when on
 * foot) and a toast at the end of every lap. The running time is written
 * straight into the DOM each frame, never through React state.
 */

const LapClock: React.FC<{ start: number }> = ({ start }) => {
	const ref = useRef<HTMLElement>(null);
	useEffect(() => {
		let raf = 0;
		const tick = () => {
			if (ref.current) ref.current.textContent = formatLap((performance.now() - start) / 1000);
			raf = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(raf);
	}, [start]);
	return <strong ref={ref} className="world-lap-time" />;
};

const LapPanel: React.FC<{ driving: boolean }> = ({ driving }) => {
	const { ui } = useLang();
	const onTrack = useWorld((s) => s.onTrack);
	const lapStart = useWorld((s) => s.lapStart);
	const bestLap = useWorld((s) => s.bestLap);
	const lastLap = useWorld((s) => s.lastLap);
	const laps = useWorld((s) => s.laps);
	const overview = useWorld((s) => s.overview);
	const t = ui.world.track;

	// A toast for a moment after each lap
	const [note, setNote] = useState(false);
	useEffect(() => {
		if (!laps) return;
		setNote(true);
		const id = window.setTimeout(() => setNote(false), 2800);
		return () => window.clearTimeout(id);
	}, [laps]);

	return (
		<>
			{onTrack && !overview && (
				<div className="world-lap" role="status" aria-live="off">
					{driving ? (
						<>
							<span className="world-lap-row">
								<FaStopwatch aria-hidden className="world-lap-icon" />
								<span className="world-lap-label">{t.lap}</span>
								{lapStart !== null ? <LapClock start={lapStart} /> : <span className="world-lap-go">{t.go}</span>}
							</span>
							<span className="world-lap-row world-lap-row--small">
								<span className="world-lap-label">{t.best}</span>
								<strong>{bestLap === null ? "-:--.-" : formatLap(bestLap)}</strong>
							</span>
						</>
					) : (
						<span className="world-lap-row">
							<FaFlagCheckered aria-hidden className="world-lap-icon" />
							<span className="world-lap-go">{t.onFoot}</span>
						</span>
					)}
				</div>
			)}
			{note && lastLap !== null && (
				<div className={`world-toast${lastLap === bestLap ? " world-toast--gold" : ""}`} role="status" key={`l${laps}`}>
					<span className="world-toast-line">
						<FaFlagCheckered aria-hidden /> {t.lapDone}
						{lastLap === bestLap && ` · ${formatLap(lastLap)}`}
					</span>
					<strong>{lastLap === bestLap ? t.newBest : formatLap(lastLap)}</strong>
				</div>
			)}
		</>
	);
};

export default LapPanel;
