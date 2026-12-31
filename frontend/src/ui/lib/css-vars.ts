import type { CSSProperties } from 'react';

export type CssVars = Record<`--${string}`, string | number>;

export function withVars(vars: CssVars, style: CSSProperties = {}): CSSProperties {
	return { ...style, ...vars };
}
