import type { LucideIcon } from 'lucide-react';

export type IconGlyph = LucideIcon;

type IconProps = {
	glyph: IconGlyph;
	size?: number;
	filled?: boolean;
	className?: string | undefined;
};

export function Icon({ glyph: Glyph, size = 18, filled = false, className }: IconProps) {
	return (
		<Glyph
			aria-hidden
			focusable={false}
			size={size}
			strokeWidth={filled ? 1 : 1.5}
			absoluteStrokeWidth
			fill={filled ? 'currentColor' : 'none'}
			className={className}
			style={{ flexShrink: 0 }}
		/>
	);
}
