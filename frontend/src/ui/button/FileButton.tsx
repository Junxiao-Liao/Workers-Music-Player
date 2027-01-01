import { useRef } from 'react';
import type { IconGlyph } from '../icon/Icon';
import { IconButton } from './IconButton';
import { Button, type ButtonVariant } from './Button';

type FileButtonProps = {
	label: string;
	accept: string;
	multiple?: boolean;
	variant?: ButtonVariant;
	size?: 'small' | 'medium';
	icon?: IconGlyph;
	iconOnly?: boolean;
	disabled?: boolean;
	onFiles: (files: readonly File[]) => void;
};

export function FileButton({ label, accept, multiple = false, variant = 'secondary', size = 'medium', icon, iconOnly = false, disabled = false, onFiles }: FileButtonProps) {
	const input = useRef<HTMLInputElement>(null);
	const open = () => input.current?.click();
	return (
		<>
			<input
				ref={input}
				type="file"
				hidden
				accept={accept}
				multiple={multiple}
				aria-label={label}
				onChange={({ currentTarget }) => {
					const files = Array.from(currentTarget.files ?? []);
					currentTarget.value = '';
					if (files.length > 0) onFiles(files);
				}}
			/>
			{iconOnly && icon ? (
				<IconButton label={label} icon={icon} variant="secondary" size={size} disabled={disabled} onClick={open} />
			) : (
				<Button variant={variant} size={size} icon={icon} disabled={disabled} onClick={open}>
					{label}
				</Button>
			)}
		</>
	);
}
