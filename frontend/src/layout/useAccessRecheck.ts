import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { queryClient, recheckSession } from '../queries/query-client';
import { sectionOf } from './navigation';

export function useAccessRecheck() {
	const section = sectionOf(useLocation().pathname);
	const shown = useRef(section);
	useEffect(() => {
		if (shown.current === section) return;
		shown.current = section;
		if (queryClient.isMutating() === 0) void recheckSession();
	}, [section]);
}
