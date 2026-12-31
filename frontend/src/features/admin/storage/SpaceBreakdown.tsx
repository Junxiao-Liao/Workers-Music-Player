import { useTranslation } from 'react-i18next';
import { PageSection } from '../../../components/PageSection';
import { formatBytes } from '../../../domain/byte-size';
import type { StorageSummary } from '../../../queries/admin-storage';
import { EmptyState, List, ListRow, Numeric } from '../../../ui';
import { LargeSongRow } from './LargeSongRow';
import styles from './storage.module.css';

export function SpaceBreakdown({ summary: { libraries, largestSongs, unassignedBytes } }: { summary: StorageSummary }) {
	const { t } = useTranslation();
	return (
		<div className={styles.breakdown}>
			<PageSection title={t('admin_tenants')}>
				<List label={t('admin_tenants')}>
					{libraries.map((library) => (
						<ListRow
							key={library.id}
							title={library.name}
							subtitle={[library.isDeleted ? t('storage_library_deleted') : null, t('songs_count', { count: library.songCount })].filter(Boolean).join(' · ')}
							end={<Numeric>{formatBytes(library.usedBytes)}</Numeric>}
						/>
					))}
					{unassignedBytes > 0 ? <ListRow title={t('storage_unused_files')} end={<Numeric>{formatBytes(unassignedBytes)}</Numeric>} /> : null}
				</List>
			</PageSection>
			<PageSection title={t('storage_largest')}>
				{largestSongs.length > 0 ? (
					<List label={t('storage_largest')}>
						{largestSongs.map((song) => (
							<LargeSongRow key={song.id} song={song} />
						))}
					</List>
				) : (
					<EmptyState message={t('songs_empty')} />
				)}
			</PageSection>
		</div>
	);
}
