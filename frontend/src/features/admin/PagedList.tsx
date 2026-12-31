import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { QueryState } from '../../components/QueryState';
import { Button, EmptyState, List } from '../../ui';
import styles from './admin.module.css';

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
	query: PagedQuery<Item>;
	empty: string;
	children: (item: Item) => ReactNode;
};

export function PagedList<Item>({ label, query, empty, children }: PagedListProps<Item>) {
	const { t } = useTranslation();
	const items = query.data?.pages.flatMap((page) => page.items);
	return (
		<QueryState
			isPending={query.isPending}
			isError={query.isError}
			data={items}
			empty={items?.length === 0}
			emptyState={<EmptyState message={empty} />}
			onRetry={() => void query.refetch()}
		>
			{(shown) => (
				<>
					<List label={label}>{shown.map(children)}</List>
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
