import type { ComponentProps, MouseEvent } from 'react';

type PressButtonProps = ComponentProps<'button'> & { pending?: boolean };

const ignore = (event: MouseEvent) => event.preventDefault();

export function PressButton({ pending = false, disabled = false, onClick, ...props }: PressButtonProps) {
	return (
		<button
			type="button"
			{...props}
			disabled={disabled && !pending}
			aria-disabled={pending || undefined}
			data-disabled={disabled || pending ? '' : undefined}
			onClick={pending ? ignore : onClick}
		/>
	);
}
