import { useState } from 'react';
import { errorKeyOf } from '../../domain/error-key';
import { useTranslation } from '../../i18n/useTranslation';
import { Button, Dialog, TextField } from '../../ui';

type RenameDialogProps = {
	title: string;
	label: string;
	current: string;
	errorKeyFor?: (name: string) => string | null;
	change: { error: unknown; isPending: boolean; reset: () => void };
	onSave: (name: string) => void;
	onClose: () => void;
};

export function RenameDialog({ title, label, current, errorKeyFor, change, onSave, onClose }: RenameDialogProps) {
	const { t } = useTranslation();
	const [value, setValue] = useState(current);
	const [checked, setChecked] = useState(false);
	const name = value.trim();
	const invalid = errorKeyFor?.(name) ?? null;
	const errorKey = (checked ? invalid : null) ?? (change.error ? errorKeyOf(change.error) : null);

	const submit = () => {
		if (!name || change.isPending) return;
		if (name === current) return onClose();
		setChecked(true);
		if (!invalid) onSave(name);
	};

	return (
		<Dialog
			open
			onOpenChange={onClose}
			title={title}
			onSubmit={submit}
			footer={
				<>
					<Button onClick={onClose}>{t('action_cancel')}</Button>
					<Button type="submit" variant="primary" disabled={!name} pending={change.isPending}>
						{t('admin_save')}
					</Button>
				</>
			}
		>
			<TextField
				label={label}
				value={value}
				onValueChange={(next) => {
					setValue(next);
					setChecked(false);
					change.reset();
				}}
				error={errorKey ? t(errorKey) : null}
				maxLength={120}
				autoComplete="off"
				spellCheck={false}
			/>
		</Dialog>
	);
}
