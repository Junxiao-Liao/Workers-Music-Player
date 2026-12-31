import { useRef } from 'react';
import type { IconGlyph } from '../icon/Icon';
import { Button, type ButtonVariant } from './Button';

type FileButtonProps = {
	label: string;
	accept: string;
	multiple?: boolean;
	variant?: ButtonVariant;
	size?: 'small' | 'medium';
	icon?: IconGlyph;
	disabled?: boolean;
	onFiles: (files: readonly File[]) => void;
};

export function FileButton({ label, accept, multiple = false, variant = 'secondary', size = 'medium', icon, disabled = false, onFiles }: FileButtonProps) {
	const input = useRef<HTMLInputElement>(null);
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
			<Button variant={variant} size={size} icon={icon} disabled={disabled} onClick={() => input.current?.click()}>
				{label}
			</Button>
		</>
	);
}
