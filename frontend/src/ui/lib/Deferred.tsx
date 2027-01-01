import { useEffect, useEffectEvent, useState, type ComponentType } from 'react';

type DeferredProps<Props extends object> = {
	load: () => Promise<ComponentType<Props>>;
	props: Props;
	onFailed: (retry: () => void) => void;
};

export function Deferred<Props extends object>({ load, props, onFailed }: DeferredProps<Props>) {
	const [Loaded, setLoaded] = useState<ComponentType<Props> | null>(null);
	const reportFailure = useEffectEvent(onFailed);

	useEffect(() => {
		let mounted = true;
		const attempt = () =>
			void load().then(
				(component) => {
					if (mounted) setLoaded(() => component);
				},
				() => {
					if (mounted) reportFailure(attempt);
				}
			);
		attempt();
		return () => {
			mounted = false;
		};
	}, [load]);

	return Loaded ? <Loaded {...props} /> : null;
}
