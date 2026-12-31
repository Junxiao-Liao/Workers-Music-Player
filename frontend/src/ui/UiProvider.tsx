import type { PropsWithChildren } from 'react';
import { Toaster } from './toast/Toaster';
import { TooltipProvider } from './tooltip/Tooltip';

export function UiProvider({ children }: PropsWithChildren) {
	return (
		<TooltipProvider>
			{children}
			<Toaster />
		</TooltipProvider>
	);
}
