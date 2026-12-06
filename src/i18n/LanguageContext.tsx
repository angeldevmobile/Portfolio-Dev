import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { L, Lang } from "../data/types";
import { UI } from "./ui";

const STORAGE_KEY = "lang";

const initialLang = (): Lang => {
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		if (saved === "en" || saved === "es") return saved;
	} catch {
		/* storage can be blocked */
	}
	return navigator.language?.toLowerCase().startsWith("es") ? "es" : "en";
};

interface LanguageValue {
	lang: Lang;
	setLang: (lang: Lang) => void;
	/** Picks the current language out of a localized value */
	t: <T>(value: L<T>) => T;
	/** UI strings for the current language */
	ui: (typeof UI)[Lang];
}

const LanguageContext = createContext<LanguageValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const [lang, setLangState] = useState<Lang>(initialLang);

	const setLang = useCallback((next: Lang) => {
		setLangState(next);
		try {
			localStorage.setItem(STORAGE_KEY, next);
		} catch {
			/* storage can be blocked */
		}
	}, []);

	useEffect(() => {
		document.documentElement.lang = lang;
	}, [lang]);

	const value = useMemo<LanguageValue>(
		() => ({ lang, setLang, t: (v) => v[lang], ui: UI[lang] }),
		[lang, setLang],
	);

	return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLang = () => {
	const ctx = useContext(LanguageContext);
	if (!ctx) throw new Error("useLang must be used inside <LanguageProvider>");
	return ctx;
};
