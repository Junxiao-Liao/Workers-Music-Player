import { useState } from 'react';
import { HeaderSearch } from '../../components/navigation/HeaderSearch';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { QueryState } from '../../components/QueryState';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useTranslation } from '../../i18n/useTranslation';
import { useLibrariesQuery } from '../../queries/libraries';
import { Button, PageState } from '../../ui';
import { SearchGlyph } from '../../ui/icon/glyphs';
import { LibraryTiles } from './LibraryTiles';
import { LibraryTilesSkeleton } from './LibraryTilesSkeleton';
import styles from './libraries-page.module.css';

export function LibrariesPage() {
	const { t } = useTranslation();
	const [filter, setFilter] = useState('');
	const q = useDebouncedValue(filter.trim());
	const query = useLibrariesQuery(q);
	const libraries = query.data?.items ?? [];
	return (
		<div className={styles.page}>
			<ScreenHeader title={t('nav_libraries')}>
				<HeaderSearch label={t('admin_libraries_search')} value={filter} onValueChange={setFilter} />
			</ScreenHeader>
			<QueryState
				{...query}
				loading={<LibraryTilesSkeleton />}
				empty={libraries.length === 0}
				failure="page"
				emptyState={
					q ? (
						<PageState mark={SearchGlyph} message={t('ui_no_matches')} action={<Button onClick={() => setFilter('')}>{t('ui_clear')}</Button>} />
					) : (
						<PageState message={t('library_none')} />
					)
				}
				onRetry={() => void query.refetch()}
			>
				{() => <LibraryTiles libraries={libraries} />}
			</QueryState>
		</div>
	);
}
