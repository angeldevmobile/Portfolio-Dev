import React from "react";

/*
 * Small inline SVG icons for the world's HUD (no emoji, no font glyphs):
 * they inherit the text colour and size.
 */

/** Four-pointed sparkle: a constellation */
export const SparkIcon: React.FC<{ className?: string }> = ({ className }) => (
	<svg className={className} viewBox="0 0 24 24" width="1em" height="1em" aria-hidden focusable="false">
		<path fill="currentColor" d="M12 2C12.6 8 16 11.4 22 12 16 12.6 12.6 16 12 22 11.4 16 8 12.6 2 12 8 11.4 11.4 8 12 2Z" />
	</svg>
);

/** Elongated crystal: a data fragment */
export const CrystalIcon: React.FC<{ className?: string }> = ({ className }) => (
	<svg className={className} viewBox="0 0 24 24" width="1em" height="1em" aria-hidden focusable="false">
		<path fill="currentColor" d="M12 1 19 12 12 23 5 12z" opacity="0.45" />
		<path fill="currentColor" d="M12 4.5 16.5 12 12 19.5 7.5 12z" />
	</svg>
);
