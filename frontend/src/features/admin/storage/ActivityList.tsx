import { useTranslation } from 'react-i18next';
import { formatBytes } from '../../../domain/byte-size';
import { formatMoment } from '../../../domain/moment';
import { useStorageActivityQuery, type StorageActivity } from '../../../queries/admin-storage';
import { Icon, ListRow, type IconGlyph } from '../../../ui';
import { DeleteGlyph, PurgeGlyph, RestoreGlyph, UploadGlyph, WarningGlyph } from '../../../ui/icon/glyphs';
import { PagedList } from '../PagedList';
import { activityLabelKeys, activityTitleKey } from './activity-label';
import styles from './storage.module.css';

const glyphs: Record<StorageActivity['kind'], IconGlyph> = {
	upload: UploadGlyph,
	delete: DeleteGlyph,
	restore: RestoreGlyph,
	purge: PurgeGlyph,
	failure: WarningGlyph
};

function ActivityRow({ entry }: { entry: StorageActivity }) {
	const { t, i18n } = useTranslation();
	const outcome = activityLabelKeys(entry).map((key) => t(key));
	return (
		<ListRow
			start={<Icon glyph={glyphs[entry.kind]} className={entry.kind === 'failure' ? styles.failed : styles.kind} />}
			title={entry.title ?? t(activityTitleKey(entry))}
			subtitle={[...outcome, entry.username, entry.library?.name].filter(Boolean).join(' · ')}
			end={
				<span className={styles.record}>
					<time dateTime={entry.createdAt}>{formatMoment(entry.createdAt, i18n.language)}</time>
					{entry.sizeBytes === null ? null : <span>{formatBytes(entry.sizeBytes)}</span>}
				</span>
			}
		/>
	);
}

export function ActivityList() {
	const { t } = useTranslation();
	const query = useStorageActivityQuery();
	return (
		<PagedList label={t('storage_activity')} query={query} empty={t('storage_activity_empty')}>
			{(entry) => <ActivityRow key={entry.id} entry={entry} />}
		</PagedList>
	);
}
