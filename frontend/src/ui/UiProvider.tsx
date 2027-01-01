import { useEffect, useState, type PropsWithChildren } from 'react';
import { chunk, whenIdle } from '../chunk-recovery';
import { Deferred } from './lib/Deferred';
import { useWaitingToasts } from './toast/toast';

const loadOverlays = chunk(() => import('./Overlays').then((module) => module.Overlays));
const retryAfterMs = 5_000;
const retryLater = (retry: () => void) => void window.setTimeout(retry, retryAfterMs);

export function UiProvider({ children }: PropsWithChildren) {
	const [idle, setIdle] = useState(false);
	const toastWaiting = useWaitingToasts(({ waiting }) => waiting.length > 0);
	useEffect(() => whenIdle(() => setIdle(true)), []);
	return (
		<>
			{children}
			{idle || toastWaiting ? <Deferred load={loadOverlays} props={{}} onFailed={retryLater} /> : null}
		</>
	);
}
