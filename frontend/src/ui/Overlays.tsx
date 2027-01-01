import { Toaster } from './toast/Toaster';
import { TooltipLayer } from './tooltip/TooltipLayer';

export function Overlays() {
	return (
		<>
			<Toaster />
			<TooltipLayer />
		</>
	);
}
