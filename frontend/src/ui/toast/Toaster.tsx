import { Toast } from '@base-ui/react/toast';
import { useTranslation } from 'react-i18next';
import { Button } from '../button/Button';
import { IconButton } from '../button/IconButton';
import { CloseGlyph } from '../icon/glyphs';
import { toastManager } from './toast';
import styles from './toast.module.css';

function ToastList() {
	const { t } = useTranslation();
	const { toasts } = Toast.useToastManager();
	return toasts.map((item) => (
		<Toast.Root key={item.id} toast={item} className={styles.toast} swipeDirection={['right', 'down']}>
			<Toast.Content className={styles.content}>
				<Toast.Title className={styles.message} />
				{item.actionProps ? <Toast.Action render={<Button size="small" variant="ghost" />} /> : null}
				<Toast.Close render={<IconButton size="small" label={t('ui_dismiss')} icon={CloseGlyph} />} />
			</Toast.Content>
		</Toast.Root>
	));
}

export function Toaster() {
	return (
		<Toast.Provider toastManager={toastManager} limit={3}>
			<Toast.Portal>
				<Toast.Viewport className={styles.viewport}>
					<ToastList />
				</Toast.Viewport>
			</Toast.Portal>
		</Toast.Provider>
	);
}
