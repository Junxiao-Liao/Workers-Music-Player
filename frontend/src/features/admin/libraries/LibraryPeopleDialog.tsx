import { useState } from 'react';
import type { LibraryRole } from '../../../domain/permissions';
import { useTranslation } from '../../../i18n/useTranslation';
import type { LibraryChoice } from '../../../queries/admin-libraries';
import type { PersonChoice } from '../../../queries/admin-people';
import { useMemberMutation } from '../../../queries/members';
import { Dialog } from '../../../ui';
import { AccessForm } from '../../sharing/AccessForm';
import { memberErrorKey } from '../../sharing/member-error';
import { Members } from '../../sharing/Members';
import { PersonPicker } from '../PersonPicker';

function AddLibraryPerson({ libraryId }: { libraryId: string }) {
	const { t } = useTranslation();
	const add = useMemberMutation(libraryId);
	const [person, setPerson] = useState<PersonChoice | null>(null);
	const [role, setRole] = useState<LibraryRole>('viewer');
	const submit = () => {
		if (person) add.mutate({ kind: 'add', username: person.username, role }, { onSuccess: () => setPerson(null) });
	};
	return (
		<AccessForm role={role} onRoleChange={setRole} ready={person !== null} pending={add.isPending} onAdd={submit}>
			<PersonPicker
				label={t('admin_person')}
				hideLabel
				value={person}
				onValueChange={(next) => {
					setPerson(next);
					add.reset();
				}}
				outsideLibraryId={libraryId}
				error={add.isError ? t(memberErrorKey(add.error)) : null}
			/>
		</AccessForm>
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
