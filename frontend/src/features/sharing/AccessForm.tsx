import type { ReactNode } from 'react';
import type { LibraryRole } from '../../domain/permissions';
import { useTranslation } from '../../i18n/useTranslation';
import { Button, Select } from '../../ui';
import styles from './sharing.module.css';
import { useAccessOptions } from './useAccessOptions';

type AccessFormProps = {
	role: LibraryRole;
	onRoleChange: (role: LibraryRole) => void;
	ready: boolean;
	pending: boolean;
	onAdd: () => void;
	children: ReactNode;
};

export function AccessForm({ role, onRoleChange, ready, pending, onAdd, children }: AccessFormProps) {
	const { t } = useTranslation();
	const options = useAccessOptions();
	return (
		<form
			noValidate
			className={styles.add}
			onSubmit={(event) => {
				event.preventDefault();
				if (ready && !pending) onAdd();
			}}
		>
			<div className={styles.subject}>{children}</div>
			<Select label={t('library_access')} hideLabel options={options} value={role} onValueChange={onRoleChange} />
			<Button type="submit" variant="primary" disabled={!ready} pending={pending}>
				{t('share_add')}
			</Button>
		</form>
	);
}
