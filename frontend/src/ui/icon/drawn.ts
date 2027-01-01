import { createElement, type ReactElement } from 'react';
import type { IconGlyph } from './Icon';

type Mark = ReactElement;

export const line = (d: string, strokeWidth = 1.75): Mark =>
	createElement('path', { d, fill: 'none', stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round' });

export const shape = (d: string, transform?: string): Mark => createElement('path', { d, transform });

export const bar = (x: number, y: number, width: number, height: number, rx: number): Mark => createElement('rect', { x, y, width, height, rx });

export const dot = (cx: number, cy: number, r: number): Mark => createElement('circle', { cx, cy, r });

export const drawn = (...marks: readonly Mark[]): IconGlyph =>
	function DrawnGlyph({ size, className, style }) {
		return createElement(
			'svg',
			{ 'aria-hidden': true, focusable: false, width: size, height: size, viewBox: '0 0 24 24', fill: 'currentColor', className, style },
			...marks
		);
	};
