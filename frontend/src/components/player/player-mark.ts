export const playerMark = { player: true } as const;

export const isPlayerEntry = (state: unknown): boolean => typeof state === 'object' && state !== null && 'player' in state;
