import type { ComponentProps, KeyboardEvent } from 'react';
import { Icon } from '../icon/Icon';
import { DragGlyph } from '../icon/glyphs';
import styles from './reorder-handle.module.css';

type ReorderHandleProps = Omit<ComponentProps<'button'>, 'className' | 'style' | 'children' | 'aria-label' | 'onKeyDown'> & {
	label: string;
	onStep: (step: 1 | -1) => void;
};

const keySteps: Readonly<Record<string, 1 | -1>> = { ArrowUp: -1, ArrowDown: 1 };

export function ReorderHandle({ label, onStep, ...props }: ReorderHandleProps) {
	const stepWithKeys = (event: KeyboardEvent<HTMLButtonElement>) => {
		const step = keySteps[event.key];
		if (!step) return;
		event.preventDefault();
		event.stopPropagation();
		onStep(step);
		const handle = event.currentTarget;
		requestAnimationFrame(() => handle.focus());
	};
	return (
		<button {...props} type="button" className={styles.handle} aria-label={label} data-base-ui-swipe-ignore="" onKeyDown={stepWithKeys}>
			<Icon glyph={DragGlyph} size={16} />
		</button>
	);
}
