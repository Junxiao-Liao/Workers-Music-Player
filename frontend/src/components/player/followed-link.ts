import type { MouseEvent } from 'react';

export function followedLink({ target, button, metaKey, ctrlKey, shiftKey, altKey }: MouseEvent): string | null {
	if (button !== 0 || metaKey || ctrlKey || shiftKey || altKey || !(target instanceof Element)) return null;
	const link = target.closest('a');
	if (!link || link.origin !== window.location.origin) return null;
	return link.pathname + link.search + link.hash;
}
