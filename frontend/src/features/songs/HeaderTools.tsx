import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext } from 'react-router';

export type HeaderSlot = HTMLElement | null;

export function HeaderTools({ children }: { children: ReactNode }) {
	const slot = useOutletContext<HeaderSlot>();
	return slot ? createPortal(children, slot) : null;
}
