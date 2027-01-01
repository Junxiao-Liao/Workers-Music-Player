import { useEffect } from 'react';
import { Toast } from '@base-ui/react/toast';
import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../button/Button';
import { IconButton } from '../button/IconButton';
import { Icon } from '../icon/Icon';
import { CloseGlyph, WarningGlyph } from '../icon/glyphs';
import { presentToasts, toastManager } from './toast-manager';
import styles from './toast.module.css';

function ToastList() {
	const { t } = useTranslation();
	const { toasts } = Toast.useToastManager();
	return toasts.map((item) => (
		<Toast.Root key={item.id} toast={item} className={styles.toast} swipeDirection={['right', 'down']}>
			<Toast.Content className={styles.content}>
				{item.type === 'error' ? <Icon glyph={WarningGlyph} size={18} className={styles.warning} /> : null}
				<Toast.Title className={styles.message} />
				{item.actionProps ? <Toast.Action render={<Button size="small" />} /> : null}
				<Toast.Close render={<IconButton size="small" label={t('ui_dismiss')} icon={CloseGlyph} />} />
			</Toast.Content>
		</Toast.Root>
	));
}

export function Toaster() {
	useEffect(presentToasts, []);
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
