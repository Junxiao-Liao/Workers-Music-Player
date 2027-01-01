import { useEffect, useState } from 'react';
import { Tooltip as Base } from '@base-ui/react/tooltip';
import { followTooltipTarget, type TooltipTarget } from './tooltip-target';
import styles from './tooltip.module.css';

type Shown = { target: TooltipTarget | null; open: boolean };

export function TooltipLayer() {
	const [{ target, open }, setShown] = useState<Shown>({ target: null, open: false });
	useEffect(() => followTooltipTarget((next) => setShown((shown) => ({ target: next ?? shown.target, open: next !== null }))), []);
	return (
		<Base.Root open={open} disableHoverablePopup>
			<Base.Portal>
				<Base.Positioner anchor={target?.element ?? null} sideOffset={6} className={styles.positioner}>
					<Base.Popup className={styles.popup}>{target?.label}</Base.Popup>
				</Base.Positioner>
			</Base.Portal>
		</Base.Root>
	);
}
