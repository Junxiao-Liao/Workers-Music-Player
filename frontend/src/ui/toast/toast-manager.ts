import { Toast } from '@base-ui/react/toast';
import { takeWaitingToasts, useWaitingToasts, type ToastMessage } from './toast';

const shownMs = { plain: 4_000, actionable: 8_000 };

export const toastManager = Toast.createToastManager();

function present({ message, tone, action }: ToastMessage) {
	const id = toastManager.add({
		title: message,
		type: tone,
		priority: tone === 'error' ? 'high' : 'low',
		timeout: action ? shownMs.actionable : shownMs.plain,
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
}

const presentWaiting = () => takeWaitingToasts().forEach(present);

export function presentToasts(): () => void {
	presentWaiting();
	return useWaitingToasts.subscribe(presentWaiting);
}
