import type { ReactNode } from 'react';
import { QueryState } from '../../components/QueryState';
import { useTranslation } from '../../i18n/useTranslation';
import { Button, PageState, type IconGlyph } from '../../ui';
import { SearchGlyph } from '../../ui/icon/glyphs';
import styles from './admin.module.css';
import { RecordList } from './RecordList';

type PagedQuery<Item> = {
	isPending: boolean;
	isError: boolean;
	data: { pages: readonly { items: readonly Item[] }[] } | undefined;
	hasNextPage: boolean;
	isFetchingNextPage: boolean;
	refetch: () => unknown;
	fetchNextPage: () => unknown;
};

type PagedListProps<Item> = {
	label: string;
	columns: string;
	query: PagedQuery<Item>;
	empty: string;
	mark?: IconGlyph;
	children: (item: Item) => ReactNode;
};

export function PagedList<Item>({ label, columns, query, empty, mark = SearchGlyph, children }: PagedListProps<Item>) {
	const { t } = useTranslation();
	const items = query.data?.pages.flatMap((page) => page.items);
	return (
		<QueryState
			isPending={query.isPending}
			isError={query.isError}
			data={items}
			empty={items?.length === 0}
			failure="page"
			emptyState={<PageState mark={mark} message={empty} />}
			onRetry={() => void query.refetch()}
		>
			{(shown) => (
				<>
					<RecordList label={label} columns={columns}>
						{shown.map(children)}
					</RecordList>
					{query.hasNextPage ? (
						<div className={styles.more}>
							<Button pending={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
								{t('admin_load_more')}
							</Button>
						</div>
					) : null}
				</>
			)}
		</QueryState>
	);
}
