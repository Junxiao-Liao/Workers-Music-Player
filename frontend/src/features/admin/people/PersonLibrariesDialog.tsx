import { useState } from 'react';
import { QueryState } from '../../../components/QueryState';
import type { LibraryRole } from '../../../domain/permissions';
import { useTranslation } from '../../../i18n/useTranslation';
import { searchLibraries, type LibraryChoice } from '../../../queries/admin-libraries';
import { usePersonLibrariesQuery, type PersonChoice } from '../../../queries/admin-people';
import { useMemberMutation } from '../../../queries/members';
import { Artwork, Combobox, Dialog, EmptyState, List, SkeletonRows } from '../../../ui';
import { AccessForm } from '../../sharing/AccessForm';
import { memberErrorKey } from '../../sharing/member-error';
import { MemberRow } from '../../sharing/MemberRow';

type PersonLibrariesDialogProps = {
	person: PersonChoice;
	own: boolean;
	onClose: () => void;
};

function AddToLibrary({ username, present }: { username: string; present: ReadonlySet<string> }) {
	const { t } = useTranslation();
	const [library, setLibrary] = useState<LibraryChoice | null>(null);
	const [role, setRole] = useState<LibraryRole>('viewer');
	const add = useMemberMutation(library?.id ?? '');
	const search = async (query: string, signal: AbortSignal) => (await searchLibraries(query, signal)).filter(({ id }) => !present.has(id));
	const submit = () => {
		if (library) add.mutate({ kind: 'add', username, role }, { onSuccess: () => setLibrary(null) });
	};
	return (
		<AccessForm role={role} onRoleChange={setRole} ready={library !== null} pending={add.isPending} onAdd={submit}>
			<Combobox
				label={t('library_label')}
				hideLabel
				value={library}
				onValueChange={(next) => {
					setLibrary(next);
					add.reset();
				}}
				search={search}
				itemKey={({ id }) => id}
				itemLabel={({ name }) => name}
				error={add.isError ? t(memberErrorKey(add.error)) : null}
			/>
		</AccessForm>
	);
}

export function PersonLibrariesDialog({ person: { id, username }, own, onClose }: PersonLibrariesDialogProps) {
	const { t } = useTranslation();
	const query = usePersonLibrariesQuery(id);
	const libraries = query.data ?? [];
	return (
		<Dialog open onOpenChange={onClose} title={t('admin_libraries_of', { name: username })}>
			<AddToLibrary username={username} present={new Set(libraries.map(({ tenantId }) => tenantId))} />
			<QueryState
				{...query}
				loading={<SkeletonRows count={2} />}
				empty={libraries.length === 0}
				emptyState={<EmptyState message={t('admin_libraries_empty')} />}
				onRetry={() => void query.refetch()}
			>
				{(shown) => (
					<List label={t('admin_tenants')}>
						{shown.map(({ tenantId, tenantName, role }) => (
							<MemberRow
								key={tenantId}
								title={tenantName}
								start={<Artwork name={tenantName} />}
								member={{ userId: id, username, role }}
								libraryId={tenantId}
								libraryName={tenantName}
								locked={false}
								own={own}
								losesControl={false}
								onControlLost={onClose}
							/>
						))}
					</List>
				)}
			</QueryState>
		</Dialog>
	);
}
