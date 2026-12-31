import type { ComponentProps, ReactNode } from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import { Link, type LinkProps } from 'react-router';
import { cx } from '../lib/cx';
import { Icon, type IconGlyph } from '../icon/Icon';
import styles from './button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSolid';

type ButtonLook = {
	variant?: ButtonVariant;
	size?: 'small' | 'medium';
	wide?: boolean;
	icon?: IconGlyph | undefined;
	iconFilled?: boolean;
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

type ContentProps = Pick<ButtonLook, 'icon' | 'iconFilled' | 'iconEnd'> & { children: ReactNode };

function Content({ icon, iconFilled = false, iconEnd, children }: ContentProps) {
	return (
		<>
			{icon ? <Icon glyph={icon} size={16} filled={iconFilled} /> : null}
			{children}
			{iconEnd ? <Icon glyph={iconEnd} size={16} /> : null}
		</>
	);
}

export function Button({ variant, size, wide, icon, iconFilled, iconEnd, pending = false, disabled, children, ...props }: ButtonProps) {
	return (
		<BaseButton
			{...props}
			className={lookClass({ variant, size, wide })}
			disabled={Boolean(disabled) || pending}
			focusableWhenDisabled={pending}
			aria-busy={pending || undefined}
			data-pending={pending ? '' : undefined}
		>
			<Content icon={icon} iconFilled={iconFilled} iconEnd={iconEnd}>{children}</Content>
			{pending ? <span className={styles.spinner} /> : null}
		</BaseButton>
	);
}

export function ButtonLink({ variant, size, wide, icon, iconFilled, iconEnd, children, ...props }: ButtonLinkProps) {
	return (
		<Link {...props} className={lookClass({ variant, size, wide })}>
			<Content icon={icon} iconFilled={iconFilled} iconEnd={iconEnd}>{children}</Content>
		</Link>
	);
}
