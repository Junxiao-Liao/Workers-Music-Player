import { Toast } from '@base-ui/react/toast';

export const toastManager = Toast.createToastManager();

type ToastAction = { label: string; onAction: () => void };

type ToastOptions = {
	action?: ToastAction;
	tone?: 'plain' | 'error';
};

export function showToast(message: string, { action, tone = 'plain' }: ToastOptions = {}): string {
	const id = toastManager.add({
		title: message,
		type: tone,
		priority: tone === 'error' ? 'high' : 'low',
		timeout: action ? 8000 : 4000,
		...(action && {
			actionProps: {
				children: action.label,
				onClick: () => {
					toastManager.close(id);
					action.onAction();
				}
			}
		})
	});
	return id;
}
