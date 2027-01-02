import { useEffect, useEffectEvent, useState } from 'react';
import type { ChosenFiles } from './chosen-files';
import { droppedFiles } from './dropped-files';

const carriesFiles = ({ dataTransfer }: DragEvent) => dataTransfer?.types.includes('Files') ?? false;

export function useFileDrop(enabled: boolean, onDrop: (chosen: ChosenFiles) => void): boolean {
	const [dragging, setDragging] = useState(false);
	const receive = useEffectEvent(onDrop);

	useEffect(() => {
		if (!enabled) return undefined;
		const controller = new AbortController();
		const { signal } = controller;
		const over = (event: DragEvent) => {
			if (!carriesFiles(event)) return;
			event.preventDefault();
			setDragging(true);
		};
		const leave = (event: DragEvent) => {
			if (event.relatedTarget === null) setDragging(false);
		};
		const drop = (event: DragEvent) => {
			if (!event.dataTransfer || !carriesFiles(event)) return;
			event.preventDefault();
			setDragging(false);
			void droppedFiles(event.dataTransfer).then(receive);
		};
		window.addEventListener('dragover', over, { signal });
		window.addEventListener('dragleave', leave, { signal });
		window.addEventListener('drop', drop, { signal });
		return () => controller.abort();
	}, [enabled]);

	return dragging;
}
