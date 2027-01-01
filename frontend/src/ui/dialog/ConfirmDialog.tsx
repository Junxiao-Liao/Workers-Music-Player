import { Drawer } from '@base-ui/react/drawer';
import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../button/Button';
import { Sheet } from './Dialog';
import styles from './dialog.module.css';

type ConfirmDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	confirmLabel: string;
	pending?: boolean;
	onConfirm: () => void;
};

export function ConfirmDialog({ open, onOpenChange, title, confirmLabel, pending = false, onConfirm }: ConfirmDialogProps) {
	const { t } = useTranslation();
	return (
		<Sheet open={open} onOpenChange={onOpenChange} role="alertdialog" className={styles.confirm}>
			<div className={styles.header}>
				<Drawer.Title className={styles.title}>{title}</Drawer.Title>
			</div>
			<div className={styles.footer}>
				<Drawer.Close render={<Button />}>{t('action_cancel')}</Drawer.Close>
				<Button variant="dangerSolid" pending={pending} onClick={onConfirm}>
					{confirmLabel}
				</Button>
			</div>
		</Sheet>
	);
}
