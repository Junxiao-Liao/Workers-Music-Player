import type { ComponentProps, ReactNode } from 'react';
import { Field } from '@base-ui/react/field';
import { cx } from '../lib/cx';
import { Icon, type IconGlyph } from '../icon/Icon';
import styles from './field.module.css';

type SharedProps = {
	label: string;
	hideLabel?: boolean;
	value: string;
	onValueChange: (value: string) => void;
	error?: string | null | undefined;
};

type TextFieldProps = SharedProps &
	Omit<ComponentProps<'input'>, keyof SharedProps | 'defaultValue' | 'onChange' | 'className' | 'style'> & {
		icon?: IconGlyph | undefined;
		end?: ReactNode;
	};

type TextAreaProps = SharedProps &
	Omit<ComponentProps<'textarea'>, keyof SharedProps | 'defaultValue' | 'onChange' | 'className' | 'style'>;

function FieldFrame({
	label,
	hideLabel = false,
	error,
	disabled = false,
	children
}: Pick<SharedProps, 'label' | 'hideLabel' | 'error'> & { disabled?: boolean | undefined; children: ReactNode }) {
	return (
		<Field.Root className={styles.field} invalid={Boolean(error)} disabled={disabled}>
			<Field.Label className={hideLabel ? styles.hidden : styles.label}>{label}</Field.Label>
			<div className={styles.control}>{children}</div>
			{error ? (
				<Field.Error match className={styles.error}>
					{error}
				</Field.Error>
			) : null}
		</Field.Root>
	);
}

export function TextField({ label, hideLabel, value, onValueChange, error, icon, end, disabled, ...props }: TextFieldProps) {
	return (
		<FieldFrame label={label} hideLabel={hideLabel} error={error} disabled={disabled}>
			{icon ? <Icon glyph={icon} size={18} /> : null}
			<Field.Control {...props} className={styles.input} value={value} onValueChange={onValueChange} />
			{end ? <div className={styles.end}>{end}</div> : null}
		</FieldFrame>
	);
}

export function TextArea({ label, hideLabel, value, onValueChange, error, disabled, rows = 2, ...props }: TextAreaProps) {
	return (
		<FieldFrame label={label} hideLabel={hideLabel} error={error} disabled={disabled}>
			<Field.Control
				className={cx(styles.input, styles.area)}
				value={value}
				onValueChange={onValueChange}
				render={<textarea {...props} rows={rows} style={{ minHeight: `calc(${rows * 1.5}em + 20px)` }} />}
			/>
		</FieldFrame>
	);
}
