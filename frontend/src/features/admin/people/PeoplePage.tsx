import { useState } from 'react';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useTranslation } from '../../../i18n/useTranslation';
import { useAdminPeopleQuery } from '../../../queries/admin-people';
import { useSessionQuery } from '../../../queries/session';
import { AdminTools } from '../AdminTools';
import { PagedList } from '../PagedList';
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
			<AdminTools searchLabel={t('admin_people_search')} search={filter} onSearchChange={setFilter} addLabel={t('admin_add_person')} onAdd={() => setAdding(true)} />
			<PagedList label={t('admin_people')} columns="36px minmax(0, 1fr) minmax(0, 1fr) 36px" query={query} empty={t('ui_no_matches')}>
				{(person) => <PersonRow key={person.id} person={person} own={person.id === ownId} />}
			</PagedList>
			{adding ? <AddPersonDialog onAdded={setFilter} onClose={() => setAdding(false)} /> : null}
		</>
	);
}
