import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QueryState } from '../../../components/QueryState';
import type { LibraryRole } from '../../../domain/permissions';
import { searchLibraries, type LibraryChoice } from '../../../queries/admin-libraries';
import { usePersonLibrariesQuery, type PersonChoice } from '../../../queries/admin-people';
import { useMemberMutation } from '../../../queries/members';
import { Button, Combobox, Dialog, EmptyState, List, Select, SkeletonRows } from '../../../ui';
import { memberErrorKey } from '../../sharing/member-error';
import { MemberRow } from '../../sharing/MemberRow';
import { useAccessOptions } from '../../sharing/useAccessOptions';
import styles from '../libraries/library-people.module.css';

type PersonLibrariesDialogProps = {
	person: PersonChoice;
	own: boolean;
	onClose: () => void;
};

function AddToLibrary({ username, present }: { username: string; present: ReadonlySet<string> }) {
	const { t } = useTranslation();
	const access = useAccessOptions();
	const [library, setLibrary] = useState<LibraryChoice | null>(null);
	const [role, setRole] = useState<LibraryRole>('viewer');
	const add = useMemberMutation(library?.id ?? '');
	const search = async (query: string, signal: AbortSignal) => (await searchLibraries(query, signal)).filter(({ id }) => !present.has(id));
	const submit = () => {
		if (!library || add.isPending) return;
		add.mutate({ kind: 'add', username, role }, { onSuccess: () => setLibrary(null) });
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
				<Combobox
					label={t('library_label')}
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
			</div>
			<Select label={t('library_access')} options={access} value={role} onValueChange={setRole} />
			<Button type="submit" variant="primary" disabled={!library} pending={add.isPending}>
				{t('share_add')}
			</Button>
		</form>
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
