import { Tabs } from '@base-ui/react/tabs';
import { useTranslation } from '../../i18n/useTranslation';
import styles from './stage-tabs.module.css';

export function StageTabs({ withLyrics }: { withLyrics: boolean }) {
	const { t } = useTranslation();
	return (
		<Tabs.List activateOnFocus className={styles.list}>
			<Tabs.Tab value="lyrics" disabled={!withLyrics} className={styles.tab}>
				{t('lyrics_title')}
			</Tabs.Tab>
			<Tabs.Tab value="cover" className={styles.tab}>
				{t('cover_label')}
			</Tabs.Tab>
		</Tabs.List>
	);
}
