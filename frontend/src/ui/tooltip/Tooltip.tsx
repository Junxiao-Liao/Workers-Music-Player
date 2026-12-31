import type { PropsWithChildren, ReactElement } from 'react';
import { Tooltip as Base } from '@base-ui/react/tooltip';
import styles from './tooltip.module.css';

const letEscapeReachTheLayerBelow = (_open: boolean, change: Base.Root.ChangeEventDetails) => {
	if (change.reason === 'escape-key') change.allowPropagation();
};

export function TooltipProvider({ children }: PropsWithChildren) {
	return <Base.Provider delay={500}>{children}</Base.Provider>;
}

export function Tooltip({ label, children }: { label: string; children: ReactElement<Record<string, unknown>> }) {
	return (
		<Base.Root disableHoverablePopup onOpenChange={letEscapeReachTheLayerBelow}>
			<Base.Trigger render={children} />
			<Base.Portal>
				<Base.Positioner sideOffset={6} className={styles.positioner}>
					<Base.Popup className={styles.popup}>{label}</Base.Popup>
				</Base.Positioner>
			</Base.Portal>
		</Base.Root>
	);
}
