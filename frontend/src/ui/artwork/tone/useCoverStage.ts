import { useEffect, useState } from 'react';
import type { Cover } from '../Artwork';
import { sleevePaper } from '../sleeve/choose-design';
import { knownCoverFacts, readCoverFacts, type CoverFacts } from './cover-facts';
import { toneOfHex, type MountColour, type StageTone } from './stage-tone';

export type CoverStage = {
	tone: StageTone | null;
	mount: MountColour | null;
	sharpEdge: number | null;
	ready: boolean;
};

type Reading = { src: string; facts: CoverFacts | null };

const enlargement = { least: 1.5, most: 2, devicePixels: 3 };

const sharpEdgeOf = (edge: number): number =>
	Math.floor(edge * Math.min(enlargement.most, Math.max(enlargement.least, enlargement.devicePixels / window.devicePixelRatio)));

export function useCoverStage({ src, name }: Cover): CoverStage {
	const [reading, setReading] = useState<Reading | null>(null);
	const known = src ? knownCoverFacts(src) : null;
	const settled = reading !== null && reading.src === src;

	useEffect(() => {
		if (!src || knownCoverFacts(src)) return undefined;
		let current = true;
		void readCoverFacts(src).then((facts) => {
			if (current) setReading({ src, facts });
		});
		return () => {
			current = false;
		};
	}, [src]);

	const facts = known ?? (settled ? reading.facts : null);
	if (facts) return { tone: facts.tones?.stage ?? null, mount: facts.tones?.mount ?? null, sharpEdge: sharpEdgeOf(facts.edge), ready: true };
	return { tone: src && !settled ? null : toneOfHex(sleevePaper(name)), mount: null, sharpEdge: null, ready: !src || settled };
}
