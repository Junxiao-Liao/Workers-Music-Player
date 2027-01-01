import type { ComponentProps } from 'react';
import { cx } from '../lib/cx';
import { Icon, type IconGlyph } from '../icon/Icon';
import { PressButton } from './PressButton';
import styles from './button.module.css';

type IconButtonProps = Omit<ComponentProps<'button'>, 'className' | 'style' | 'children' | 'aria-label' | 'aria-pressed'> & {
	label: string;
	icon: IconGlyph;
	variant?: 'ghost' | 'bare' | 'secondary' | 'primary';
	size?: 'small' | 'medium' | 'large';
	pressed?: boolean | undefined;
	pressedMark?: 'fill' | 'dot' | 'none';
};

export function IconButton({ label, icon, variant = 'ghost', size = 'medium', pressed, pressedMark = 'fill', ...props }: IconButtonProps) {
	return (
		<PressButton
			{...props}
			aria-label={label}
			aria-pressed={pressed}
			data-tooltip={label}
			data-mark={pressed === undefined ? undefined : pressedMark}
			className={cx(styles.iconButton, styles[variant], size !== 'medium' && styles[size])}
		>
			<Icon glyph={icon} />
		</PressButton>
	);
}
