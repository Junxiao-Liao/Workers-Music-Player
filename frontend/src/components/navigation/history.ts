export function hasPreviousPage(): boolean {
	const state: unknown = window.history.state;
	return typeof state === 'object' && state !== null && 'idx' in state && typeof state.idx === 'number' && state.idx > 0;
}
