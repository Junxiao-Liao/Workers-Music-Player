import { useSearchParams } from 'react-router';
import { QueryState } from '../../../components/QueryState';
import { useTranslation } from '../../../i18n/useTranslation';
import { useStorageQuery } from '../../../queries/admin-storage';
import { Tabs, type TabOption } from '../../../ui';
import { ActivityList } from './ActivityList';
import { SpaceBreakdown } from './SpaceBreakdown';
import { StorageSkeleton } from './StorageSkeleton';
import styles from './storage.module.css';
import { TrashList } from './TrashList';
import { UsageMeter } from './UsageMeter';

type View = 'space' | 'activity' | 'trash';

const isView = (value: string | null): value is View => value === 'space' || value === 'activity' || value === 'trash';

export function StoragePage() {
	const { t } = useTranslation();
	const [params, setParams] = useSearchParams();
	const requested = params.get('view');
	const query = useStorageQuery();
	return (
		<div className={styles.storage}>
			<QueryState {...query} loading={<StorageSkeleton />} failure="page" onRetry={() => void query.refetch()}>
				{(summary) => {
					const tabs: readonly TabOption<View>[] = [
						{ value: 'space', label: t('storage_space'), content: <SpaceBreakdown summary={summary} /> },
						{ value: 'activity', label: t('storage_activity'), content: <ActivityList /> },
						{
							value: 'trash',
							label: summary.trashCount > 0 ? t('storage_trash_count', { count: summary.trashCount }) : t('storage_trash'),
							content: <TrashList />
						}
					];
					return (
						<>
							<UsageMeter summary={summary} />
							<Tabs<View>
								label={t('admin_storage')}
								value={isView(requested) ? requested : 'space'}
								onValueChange={(view) => setParams({ view }, { replace: true, preventScrollReset: true })}
								tabs={tabs}
							/>
						</>
					);
				}}
			</QueryState>
		</div>
	);
}
