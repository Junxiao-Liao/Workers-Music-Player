const handheldQuery = '(pointer: coarse), (hover: none)';

const mostConversions = () => (window.matchMedia(handheldQuery).matches ? 2 : 4);

export const laneLimits = {
	identify: 2,
	convert: Math.max(1, Math.min(mostConversions(), navigator.hardwareConcurrency - 1)),
	send: 3
};
