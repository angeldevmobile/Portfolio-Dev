import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, SMAA, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode, type BloomEffect } from "postprocessing";
import { dayBlend } from "./state";

/*
 * Bloom: the cyan lights, holograms, data rivers and stars glow. Strong at
 * night, nearly off by day (where a low threshold would make the sky glow).
 * The composer renders into a texture, which skips three's own tone mapping,
 * so it's applied here as the last effect to keep the colours unchanged.
 */
const NIGHT = { intensity: 1.1, threshold: 0.3 };
const DAY = { intensity: 0.35, threshold: 0.9 };

const Effects: React.FC = () => {
	const bloom = useRef<BloomEffect>(null);

	useFrame(() => {
		const b = bloom.current;
		if (!b) return;
		const t = dayBlend.value;
		b.intensity = NIGHT.intensity + (DAY.intensity - NIGHT.intensity) * t;
		b.luminanceMaterial.threshold = NIGHT.threshold + (DAY.threshold - NIGHT.threshold) * t;
	});

	return (
		// No MSAA: multisampled targets rendered black on some GPUs (D3D11/ANGLE). SMAA smooths edges instead
		<EffectComposer multisampling={0}>
			<Bloom ref={bloom} mipmapBlur intensity={NIGHT.intensity} luminanceThreshold={NIGHT.threshold} luminanceSmoothing={0.25} radius={0.7} />
			<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
			<SMAA />
		</EffectComposer>
	);
};

export default Effects;
