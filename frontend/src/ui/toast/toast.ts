import { create } from 'zustand';

type ToastAction = { label: string; onAction: () => void };

export type ToastMessage = {
	message: string;
	tone: 'plain' | 'error';
	action: ToastAction | undefined;
};

type ToastOptions = Partial<Pick<ToastMessage, 'tone' | 'action'>>;

export const useWaitingToasts = create<{ waiting: readonly ToastMessage[] }>()(() => ({ waiting: [] }));

export function showToast(message: string, { action, tone = 'plain' }: ToastOptions = {}) {
	useWaitingToasts.setState(({ waiting }) => ({ waiting: [...waiting, { message, tone, action }] }));
}

export function takeWaitingToasts(): readonly ToastMessage[] {
	const { waiting } = useWaitingToasts.getState();
	if (waiting.length > 0) useWaitingToasts.setState({ waiting: [] });
	return waiting;
}
