import { useRef } from 'react';
import type { IconGlyph } from '../icon/Icon';
import { IconButton } from './IconButton';
import { Button, type ButtonVariant } from './Button';

type FileButtonProps = {
	label: string;
	accept: string;
	multiple?: boolean;
	variant?: Exclude<ButtonVariant, 'danger' | 'dangerSolid'>;
	size?: 'small' | 'medium';
	icon?: IconGlyph;
	iconOnly?: boolean;
	disabled?: boolean;
	onOpen?: () => void;
	onFiles: (files: readonly File[]) => void;
};

function takeFiles(input: HTMLInputElement, onFiles: FileButtonProps['onFiles']) {
	const files = Array.from(input.files ?? []);
	input.value = '';
	if (files.length > 0) onFiles(files);
}

export function FileButton({ label, accept, multiple = false, variant = 'secondary', size = 'medium', icon, iconOnly = false, disabled = false, onOpen, onFiles }: FileButtonProps) {
	const input = useRef<HTMLInputElement>(null);
	const open = () => {
		onOpen?.();
		input.current?.click();
	};
	const listen = (element: HTMLInputElement | null) => {
		input.current = element;
		if (element) element.onchange = () => takeFiles(element, onFiles);
	};
	return (
		<>
			<input
				ref={listen}
				type="file"
				hidden
				accept={accept}
				multiple={multiple}
				aria-label={label}
			/>
			{iconOnly && icon ? (
				<IconButton label={label} icon={icon} variant={variant} size={size} disabled={disabled} onClick={open} />
			) : (
				<Button variant={variant} size={size} icon={icon} disabled={disabled} onClick={open}>
					{label}
				</Button>
			)}
		</>
	);
}
