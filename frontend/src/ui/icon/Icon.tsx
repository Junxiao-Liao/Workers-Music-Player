import type { ComponentType, CSSProperties } from 'react';

type GlyphProps = {
	size?: number;
	strokeWidth?: number;
	className?: string | undefined;
	style?: CSSProperties;
	'aria-hidden'?: boolean;
	focusable?: boolean;
};

export type IconGlyph = ComponentType<GlyphProps>;

type IconProps = {
	glyph: IconGlyph;
	size?: number;
	className?: string | undefined;
};

export function Icon({ glyph: Glyph, size = 20, className }: IconProps) {
	return <Glyph aria-hidden focusable={false} size={size} strokeWidth={1.75} className={className} style={{ flexShrink: 0 }} />;
}
