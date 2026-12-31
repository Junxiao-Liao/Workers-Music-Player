import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useAdminLibrariesQuery } from '../../../queries/admin-libraries';
import { Button, SearchField } from '../../../ui';
import { AddGlyph } from '../../../ui/icon/glyphs';
import { PagedList } from '../PagedList';
import styles from '../admin.module.css';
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
			<div className={styles.toolbar}>
				<div className={styles.search}>
					<SearchField label={t('admin_libraries_search')} value={filter} onValueChange={setFilter} />
				</div>
				<Button icon={AddGlyph} onClick={() => setCreating(true)}>
					{t('admin_create_tenant')}
				</Button>
			</div>
			<PagedList label={t('admin_tenants')} query={query} empty={t(q ? 'ui_no_matches' : 'admin_libraries_empty')}>
				{(library) => <LibraryRow key={library.id} library={library} />}
			</PagedList>
			{creating ? <CreateLibraryDialog onClose={() => setCreating(false)} /> : null}
		</>
	);
}
