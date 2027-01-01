import { useRef, type FormEvent, type ReactNode } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { useTranslation } from '../../i18n/useTranslation';
import { IconButton } from '../button/IconButton';
import { CloseGlyph } from '../icon/glyphs';
import { cx } from '../lib/cx';
import { phoneQuery, useMediaQuery } from '../lib/useMediaQuery';
import styles from './dialog.module.css';

type DialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	size?: 'medium' | 'large';
	children?: ReactNode;
	footer?: ReactNode;
	onSubmit?: () => void;
};

type SheetProps = Pick<DialogProps, 'open' | 'onOpenChange'> & {
	role?: 'dialog' | 'alertdialog';
	className?: string;
	children: ReactNode;
};

const fieldSelector = 'input:not([type="hidden"], [aria-hidden="true"], :disabled), textarea:not(:disabled)';

export function Sheet({ open, onOpenChange, role = 'dialog', className, children }: SheetProps) {
	const phone = useMediaQuery(phoneQuery);
	const popupRef = useRef<HTMLDivElement>(null);
	const firstField = () => popupRef.current?.querySelector<HTMLElement>(fieldSelector) ?? true;
	return (
		<Drawer.Root open={open} onOpenChange={(next) => onOpenChange(next)} disablePointerDismissal={role === 'alertdialog'}>
			<Drawer.VirtualKeyboardProvider>
				<Drawer.Portal>
					<Drawer.Backdrop className={styles.backdrop} />
					<Drawer.Viewport className={styles.viewport}>
						<Drawer.Popup
							ref={popupRef}
							role={role}
							className={cx(styles.popup, className)}
							data-base-ui-swipe-ignore={phone ? undefined : ''}
							initialFocus={(openedBy) => (openedBy === 'touch' ? true : firstField())}
						>
							{children}
						</Drawer.Popup>
					</Drawer.Viewport>
				</Drawer.Portal>
			</Drawer.VirtualKeyboardProvider>
		</Drawer.Root>
	);
}

function Frame({ onSubmit, children }: Pick<DialogProps, 'onSubmit' | 'children'>) {
	if (!onSubmit) return <div className={styles.frame}>{children}</div>;
	const submit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		event.stopPropagation();
		onSubmit();
	};
	return (
		<form className={styles.frame} noValidate onSubmit={submit}>
			{children}
		</form>
	);
}

export function Dialog({ open, onOpenChange, title, size = 'medium', children, footer, onSubmit }: DialogProps) {
	const { t } = useTranslation();
	return (
		<Sheet open={open} onOpenChange={onOpenChange} className={size === 'large' ? styles.large : undefined}>
			<Frame onSubmit={onSubmit}>
				<div className={styles.header}>
					<Drawer.Title className={styles.title}>{title}</Drawer.Title>
					<Drawer.Close render={<IconButton label={t('ui_close')} icon={CloseGlyph} />} />
				</div>
				<Drawer.Content className={styles.body}>{children}</Drawer.Content>
				{footer ? <div className={styles.footer}>{footer}</div> : null}
			</Frame>
		</Sheet>
	);
}
