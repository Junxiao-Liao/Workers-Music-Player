import { useEffect, useState } from 'react';
import { createPath, useLocation, useNavigate } from 'react-router';
import { hasPreviousPage } from '../navigation/history';
import { router } from '../../router';
import { isPlayerEntry, playerMark } from './player-mark';

export function useOpenPlayer(): () => void {
	const navigate = useNavigate();
	return () => {
		const { location } = router.state;
		if (isPlayerEntry(location.state)) return;
		const state: unknown = { ...location.state, ...playerMark };
		void navigate(location, { state, preventScrollReset: true });
	};
}

export function usePlayerEntry() {
	const navigate = useNavigate();
	const location = useLocation();
	const [leavingKey, setLeavingKey] = useState<string | null>(null);
	const open = isPlayerEntry(location.state) && leavingKey !== location.key;

	useEffect(() => setLeavingKey(null), [location.key]);

	const close = () => {
		if (!open) return;
		setLeavingKey(location.key);
		if (hasPreviousPage()) void navigate(-1);
		else void navigate(location, { replace: true, state: null, preventScrollReset: true });
	};

	const leaveFor = (path: string) => {
		if (path === createPath(location)) close();
		else void navigate(path, { replace: true });
	};

	return { open, close, leaveFor };
}
