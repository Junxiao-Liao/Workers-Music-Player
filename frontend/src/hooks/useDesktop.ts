import { useMediaQuery } from '../ui';

const desktopQuery = '(min-width: 900px)';

export function useDesktop(): boolean {
	return useMediaQuery(desktopQuery);
}
