import { router } from '../../router';
import { isPlayerEntry } from './player-mark';

export const currentPath = (): string => router.state.location.pathname;

export const openPage = (path: string): void => void router.navigate(path, { replace: isPlayerEntry(router.state.location.state) });
