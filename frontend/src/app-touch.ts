const touches = ['pointerdown', 'keydown', 'input'] as const;

let touched = false;

touches.forEach((touch) =>
	window.addEventListener(
		touch,
		() => {
			touched = true;
		},
		{ capture: true, passive: true }
	)
);

export const isTouched = () => touched;

export const forgetTouches = () => {
	touched = false;
};
