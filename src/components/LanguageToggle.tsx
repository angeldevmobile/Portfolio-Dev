import React from "react";
import type { Lang } from "../data/types";
import { useLang } from "../i18n/LanguageContext";
import "./css/LanguageToggle.css";

const LANGS: Lang[] = ["en", "es"];

/** EN / ES segmented switch */
const LanguageToggle: React.FC<{ className?: string }> = ({ className = "" }) => {
	const { lang, setLang, ui } = useLang();

	return (
		<div className={`lang-toggle ${className}`} role="group" aria-label={ui.lang.label}>
			{LANGS.map((l) => (
				<button
					key={l}
					type="button"
					className={`lang-toggle-btn ${lang === l ? "active" : ""}`}
					aria-pressed={lang === l}
					title={lang === l ? undefined : ui.lang.switchTo}
					onClick={() => setLang(l)}>
					{l.toUpperCase()}
				</button>
			))}
		</div>
	);
};

export default LanguageToggle;
