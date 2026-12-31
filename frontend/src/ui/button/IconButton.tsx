import type { ComponentProps } from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import { cx } from '../lib/cx';
import { Icon, type IconGlyph } from '../icon/Icon';
import { Tooltip } from '../tooltip/Tooltip';
import styles from './button.module.css';

type IconButtonProps = Omit<ComponentProps<'button'>, 'className' | 'style' | 'children' | 'aria-label' | 'aria-pressed'> & {
	label: string;
	icon: IconGlyph;
	variant?: 'ghost' | 'secondary' | 'primary';
	size?: 'small' | 'medium' | 'large';
	filled?: boolean;
	pressed?: boolean | undefined;
};

const iconSizes = { small: 16, medium: 18, large: 24 } as const;

export function IconButton({ label, icon, variant = 'ghost', size = 'medium', filled = false, pressed, ...props }: IconButtonProps) {
	return (
		<Tooltip label={label}>
			<BaseButton
				{...props}
				aria-label={label}
				aria-pressed={pressed}
				className={cx(styles.iconButton, variant !== 'ghost' && styles[variant], size !== 'medium' && styles[size])}
			>
				<Icon glyph={icon} size={iconSizes[size]} filled={filled} />
			</BaseButton>
		</Tooltip>
	);
}
