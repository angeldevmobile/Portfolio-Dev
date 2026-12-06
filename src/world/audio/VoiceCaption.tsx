import React, { useEffect } from "react";
import { FaRobot } from "react-icons/fa";
import { useLang } from "../../i18n/LanguageContext";
import { setVoiceLang, useVoice, voiceText } from "./voice";

/** Subtitle for the robot guide's voice: shown even with the sound off */
const VoiceCaption: React.FC = () => {
	const { lang } = useLang();
	const caption = useVoice((s) => s.caption);
	useEffect(() => {
		setVoiceLang(lang);
	}, [lang]);
	if (!caption) return null;
	return (
		<div className="world-caption" role="status" aria-live="polite" key={caption.n}>
			<FaRobot aria-hidden className="world-caption-icon" />
			<span>{voiceText(caption.id, lang)}</span>
		</div>
	);
};

export default VoiceCaption;
