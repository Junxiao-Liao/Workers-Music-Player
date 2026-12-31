import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LibraryRole } from '../../../domain/permissions';
import type { LibraryChoice } from '../../../queries/admin-libraries';
import type { PersonChoice } from '../../../queries/admin-people';
import { useMemberMutation } from '../../../queries/members';
import { Button, Dialog, Select } from '../../../ui';
import { memberErrorKey } from '../../sharing/member-error';
import { Members } from '../../sharing/Members';
import { useAccessOptions } from '../../sharing/useAccessOptions';
import { PersonPicker } from '../PersonPicker';
import styles from './library-people.module.css';

function AddLibraryPerson({ libraryId }: { libraryId: string }) {
	const { t } = useTranslation();
	const access = useAccessOptions();
	const add = useMemberMutation(libraryId);
	const [person, setPerson] = useState<PersonChoice | null>(null);
	const [role, setRole] = useState<LibraryRole>('viewer');
	const submit = () => {
		if (!person || add.isPending) return;
		add.mutate({ kind: 'add', username: person.username, role }, { onSuccess: () => setPerson(null) });
	};
	return (
		<form
			noValidate
			className={styles.add}
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<div className={styles.person}>
				<PersonPicker
					label={t('admin_person')}
					value={person}
					onValueChange={(next) => {
						setPerson(next);
						add.reset();
					}}
					outsideLibraryId={libraryId}
					error={add.isError ? t(memberErrorKey(add.error)) : null}
				/>
			</div>
			<Select label={t('library_access')} options={access} value={role} onValueChange={setRole} />
			<Button type="submit" variant="primary" disabled={!person} pending={add.isPending}>
				{t('share_add')}
			</Button>
		</form>
	);
}

export function LibraryPeopleDialog({ library, onClose }: { library: LibraryChoice; onClose: () => void }) {
	const { t } = useTranslation();
	return (
		<Dialog open onOpenChange={onClose} title={t('admin_people_in', { name: library.name })}>
			<AddLibraryPerson libraryId={library.id} />
			<Members libraryId={library.id} libraryName={library.name} onControlLost={onClose} />
		</Dialog>
	);
}
