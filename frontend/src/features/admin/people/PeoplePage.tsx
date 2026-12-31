import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useAdminPeopleQuery } from '../../../queries/admin-people';
import { useSessionQuery } from '../../../queries/session';
import { Button, SearchField } from '../../../ui';
import { AddGlyph } from '../../../ui/icon/glyphs';
import { PagedList } from '../PagedList';
import styles from '../admin.module.css';
import { AddPersonDialog } from './AddPersonDialog';
import { PersonRow } from './PersonRow';

export function PeoplePage() {
	const { t } = useTranslation();
	const [filter, setFilter] = useState('');
	const [adding, setAdding] = useState(false);
	const query = useAdminPeopleQuery(useDebouncedValue(filter.trim()));
	const ownId = useSessionQuery().data?.user.id;
	return (
		<>
			<div className={styles.toolbar}>
				<div className={styles.search}>
					<SearchField label={t('admin_people_search')} value={filter} onValueChange={setFilter} />
				</div>
				<Button icon={AddGlyph} onClick={() => setAdding(true)}>
					{t('admin_add_person')}
				</Button>
			</div>
			<PagedList label={t('admin_people')} query={query} empty={t('ui_no_matches')}>
				{(person) => <PersonRow key={person.id} person={person} own={person.id === ownId} />}
			</PagedList>
			{adding ? <AddPersonDialog onAdded={setFilter} onClose={() => setAdding(false)} /> : null}
		</>
	);
}
