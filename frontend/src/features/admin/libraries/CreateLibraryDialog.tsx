import { useState } from 'react';
import { isApiError } from '../../../api/client';
import { errorKeyOf } from '../../../domain/error-key';
import type { LibraryRole } from '../../../domain/permissions';
import { useTranslation } from '../../../i18n/useTranslation';
import { useCreateLibraryMutation } from '../../../queries/admin-libraries';
import type { PersonChoice } from '../../../queries/admin-people';
import { useSessionQuery } from '../../../queries/session';
import { Button, Dialog, ErrorLine, List, TextField } from '../../../ui';
import { PersonPicker } from '../PersonPicker';
import { InvitedRow, type Invited } from './InvitedRow';

export function CreateLibraryDialog({ onClose }: { onClose: () => void }) {
	const { t } = useTranslation();
	const create = useCreateLibraryMutation();
	const me = useSessionQuery().data?.user;
	const [name, setName] = useState('');
	const [owner, setOwner] = useState<PersonChoice | null>(me ?? null);
	const [invited, setInvited] = useState<readonly Invited[]>([]);
	const nameTaken = isApiError(create.error) && create.error.code === 'tenant_name_conflict';

	const chooseOwner = (person: PersonChoice | null) => {
		setOwner(person);
		setInvited((current) => current.filter(({ id }) => id !== person?.id));
	};
	const invite = (person: PersonChoice | null) => {
		if (person) setInvited((current) => [...current, { id: person.id, username: person.username, role: 'viewer' }]);
	};
	const changeRole = (id: string, role: LibraryRole) =>
		setInvited((current) => current.map((person) => (person.id === id ? { ...person, role } : person)));
	const withdraw = (id: string) => setInvited((current) => current.filter((person) => person.id !== id));
	const submit = () => {
		if (!name.trim() || !owner || create.isPending) return;
		create.mutate(
			{ name: name.trim(), ownerUserId: owner.id, members: invited.map(({ id, role }) => ({ userId: id, role })) },
			{ onSuccess: onClose }
		);
	};

	return (
		<Dialog
			open
			onOpenChange={onClose}
			title={t('admin_create_tenant')}
			onSubmit={submit}
			footer={
				<>
					<Button onClick={onClose}>{t('action_cancel')}</Button>
					<Button type="submit" variant="primary" disabled={!name.trim() || !owner} pending={create.isPending}>
						{t('admin_create')}
					</Button>
				</>
			}
		>
			{create.isError && !nameTaken ? <ErrorLine message={t(errorKeyOf(create.error))} /> : null}
			<TextField
				label={t('playlist_field_name')}
				value={name}
				onValueChange={(value) => {
					setName(value);
					create.reset();
				}}
				error={nameTaken ? t('admin_error_library_name') : null}
				maxLength={120}
				autoComplete="off"
			/>
			<PersonPicker label={t('role_owner')} value={owner} onValueChange={chooseOwner} />
			<PersonPicker label={t('admin_add_people')} value={null} onValueChange={invite} without={owner ? [owner, ...invited] : invited} />
			{invited.length > 0 ? (
				<List label={t('admin_people')}>
					{invited.map((person) => (
						<InvitedRow key={person.id} person={person} onRoleChange={(role) => changeRole(person.id, role)} onWithdraw={() => withdraw(person.id)} />
					))}
				</List>
			) : null}
		</Dialog>
	);
}
