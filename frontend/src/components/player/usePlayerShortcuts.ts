import { useEffect } from 'react';
import { usePlayerStore } from '../../stores/player/player-store';

const typing = 'input, textarea, select, [contenteditable="true"]';
const pressable = 'button, a, [role="menuitem"], [role="option"], [role="checkbox"], [role="switch"]';
const arrowDriven = '[role="tab"], [role="menu"], [role="listbox"], [role="combobox"], [role="slider"]';
const foreignLayer = '[role="dialog"]:not([data-player]), [role="alertdialog"], [role="menu"], [role="listbox"]';

type Shortcut = {
	blockedBy: string;
	run: () => void;
};

const shortcuts: Readonly<Record<string, Shortcut>> = {
	' ': { blockedBy: pressable, run: () => usePlayerStore.getState().togglePlay() },
	ArrowRight: { blockedBy: arrowDriven, run: () => usePlayerStore.getState().next() },
	ArrowLeft: { blockedBy: arrowDriven, run: () => usePlayerStore.getState().previous() }
};

function isBlocked(event: KeyboardEvent, { blockedBy }: Shortcut): boolean {
	if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return true;
	return event.target instanceof Element && event.target.closest(`${typing}, ${blockedBy}, ${foreignLayer}`) !== null;
}

export function usePlayerShortcuts() {
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			const shortcut = shortcuts[event.key];
			if (!shortcut || isBlocked(event, shortcut)) return;
			event.preventDefault();
			shortcut.run();
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, []);
}
