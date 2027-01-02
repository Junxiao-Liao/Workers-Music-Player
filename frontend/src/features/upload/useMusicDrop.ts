import { useEffect } from 'react';
import { refreshUntouchedApp } from './converter-check';
import { useAddMusic } from './useAddMusic';
import { useFileDrop } from './useFileDrop';

export function useMusicDrop(enabled: boolean, libraryId?: string): boolean {
	useEffect(() => (enabled ? refreshUntouchedApp() : undefined), [enabled]);
	return useFileDrop(enabled, useAddMusic(libraryId));
}
