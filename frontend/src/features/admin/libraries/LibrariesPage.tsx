import { useState } from 'react';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useTranslation } from '../../../i18n/useTranslation';
import { useAdminLibrariesQuery } from '../../../queries/admin-libraries';
import { AdminTools } from '../AdminTools';
import { PagedList } from '../PagedList';
import { CreateLibraryDialog } from './CreateLibraryDialog';
import { LibraryRow } from './LibraryRow';

export function LibrariesPage() {
	const { t } = useTranslation();
	const [filter, setFilter] = useState('');
	const [creating, setCreating] = useState(false);
	const q = useDebouncedValue(filter.trim());
	const query = useAdminLibrariesQuery(q);
	return (
		<>
			<AdminTools searchLabel={t('admin_libraries_search')} search={filter} onSearchChange={setFilter} addLabel={t('admin_create_tenant')} onAdd={() => setCreating(true)} />
			<PagedList label={t('admin_tenants')} columns="40px minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 36px" query={query} empty={t(q ? 'ui_no_matches' : 'admin_libraries_empty')}>
				{(library) => <LibraryRow key={library.id} library={library} />}
			</PagedList>
			{creating ? <CreateLibraryDialog onClose={() => setCreating(false)} /> : null}
		</>
	);
}
