const firstDelayMs = 500;
const warmForMs = 400;

export type TooltipTarget = { element: HTMLElement; label: string };

type Show = (target: TooltipTarget | null) => void;

const labelled = (node: EventTarget | null) => (node instanceof Element ? node.closest<HTMLElement>('[data-tooltip]') : null);

const targetOf = (element: HTMLElement): TooltipTarget => ({ element, label: element.dataset.tooltip ?? '' });

export function followTooltipTarget(show: Show): () => void {
	const controller = new AbortController();
	const options = { capture: true, passive: true, signal: controller.signal };
	let hovered: HTMLElement | null = null;
	let visible = false;
	let hiddenAt = 0;
	let timer: number | undefined;

	const reveal = (element: HTMLElement) => {
		if (!element.isConnected) return;
		visible = true;
		show(targetOf(element));
	};
	const hide = () => {
		window.clearTimeout(timer);
		if (!visible) return;
		visible = false;
		hiddenAt = Date.now();
		show(null);
	};
	const hover = (element: HTMLElement | null) => {
		if (element === hovered) return;
		hovered = element;
		const warm = visible || Date.now() - hiddenAt < warmForMs;
		hide();
		if (element) timer = window.setTimeout(reveal, warm ? 0 : firstDelayMs, element);
	};

	document.addEventListener('pointerover', ({ pointerType, target }) => hover(pointerType === 'touch' ? null : labelled(target)), options);
	document.documentElement.addEventListener('pointerleave', () => hover(null), { signal: controller.signal });
	document.addEventListener('pointerdown', hide, options);
	document.addEventListener('keydown', hide, options);
	document.addEventListener('scroll', hide, options);
	document.addEventListener('focusout', hide, options);
	document.addEventListener(
		'focusin',
		({ target }) => {
			const element = labelled(target);
			if (element?.matches(':focus-visible')) reveal(element);
		},
		options
	);
	return () => {
		window.clearTimeout(timer);
		controller.abort();
	};
}
