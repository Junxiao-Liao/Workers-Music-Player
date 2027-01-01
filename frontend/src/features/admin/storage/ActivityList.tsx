import { formatBytes } from '../../../domain/byte-size';
import { formatMoment } from '../../../domain/moment';
import { useTranslation } from '../../../i18n/useTranslation';
import { useStorageActivityQuery, type StorageActivity } from '../../../queries/admin-storage';
import { Icon, type IconGlyph } from '../../../ui';
import { DeleteGlyph, PurgeGlyph, RestoreGlyph, UploadGlyph, WarningGlyph } from '../../../ui/icon/glyphs';
import { PagedList } from '../PagedList';
import { RecordRow } from '../RecordRow';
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
	const { t, language } = useTranslation();
	const outcome = activityLabelKeys(entry).map((key) => t(key));
	return (
		<RecordRow
			start={
				<span className={styles.kind} data-failed={entry.kind === 'failure' || undefined}>
					<Icon glyph={glyphs[entry.kind]} size={18} />
				</span>
			}
			title={entry.title ?? t(activityTitleKey(entry))}
			facts={[outcome.join(' · '), entry.username, entry.library?.name ?? null]}
			end={
				<span className={styles.record}>
					<span>{entry.sizeBytes === null ? null : formatBytes(entry.sizeBytes)}</span>
					<time dateTime={entry.createdAt}>{formatMoment(entry.createdAt, language)}</time>
				</span>
			}
		/>
	);
}

export function ActivityList() {
	const { t } = useTranslation();
	const query = useStorageActivityQuery();
	return (
		<PagedList
			label={t('storage_activity')}
			columns="40px minmax(0, 1.5fr) minmax(0, 1.2fr) minmax(0, 0.7fr) minmax(0, 0.7fr) auto"
			query={query}
			empty={t('storage_activity_empty')}
			mark={UploadGlyph}
		>
			{(entry) => <ActivityRow key={entry.id} entry={entry} />}
		</PagedList>
	);
}
