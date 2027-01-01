import type { ComponentProps, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cx } from '../lib/cx';
import { Icon, type IconGlyph } from '../icon/Icon';
import { PressButton } from './PressButton';
import styles from './button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSolid';

type ButtonLook = {
	variant?: ButtonVariant;
	size?: 'small' | 'medium';
	wide?: boolean;
	icon?: IconGlyph | undefined;
	iconEnd?: IconGlyph | undefined;
};

type ButtonProps = ButtonLook &
	Omit<ComponentProps<'button'>, 'className' | 'style'> & {
		pending?: boolean;
	};

type ButtonLinkProps = ButtonLook & Omit<LinkProps, 'className' | 'style'>;

function lookClass({ variant = 'secondary', size = 'medium', wide = false }: ButtonLook) {
	return cx(styles.button, styles[variant], size === 'small' && styles.small, wide && styles.wide);
}

type ContentProps = Pick<ButtonLook, 'icon' | 'iconEnd'> & { children: ReactNode };

function Content({ icon, iconEnd, children }: ContentProps) {
	return (
		<>
			{icon ? <Icon glyph={icon} size={18} /> : null}
			{children}
			{iconEnd ? <Icon glyph={iconEnd} size={16} /> : null}
		</>
	);
}

export function Button({ variant, size, wide, icon, iconEnd, pending = false, disabled, children, ...props }: ButtonProps) {
	return (
		<PressButton
			{...props}
			className={lookClass({ variant, size, wide })}
			disabled={disabled}
			pending={pending}
			aria-busy={pending || undefined}
			data-pending={pending ? '' : undefined}
		>
			<Content icon={icon} iconEnd={iconEnd}>
				{children}
			</Content>
			{pending ? <span className={styles.spinner} /> : null}
		</PressButton>
	);
}

export function ButtonLink({ variant, size, wide, icon, iconEnd, children, ...props }: ButtonLinkProps) {
	return (
		<Link {...props} className={lookClass({ variant, size, wide })}>
			<Content icon={icon} iconEnd={iconEnd}>
				{children}
			</Content>
		</Link>
	);
}
