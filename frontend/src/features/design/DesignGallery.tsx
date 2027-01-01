import { useTranslation } from '../../i18n/useTranslation';
import { Artwork, Select, UiProvider, useThemeMode } from '../../ui';
import { ButtonGallery, FieldGallery, TransportGallery } from './ControlsGallery';
import { GallerySection } from './GallerySection';
import { SongTable } from './SongTable';
import { ListGallery, OverlayGallery, StateGallery } from './SurfaceGallery';
import { longCollection, shortCollection } from './sample-songs';
import styles from './design-gallery.module.css';

const swatches = ['page', 'panel', 'raised', 'stage', 'key', 'fill', 'groove', 'muted', 'text', 'prime', 'current', 'danger'];

export function DesignGallery() {
	const { t } = useTranslation();
	const { preference, setPreference } = useThemeMode();
	return (
		<UiProvider>
			<main className={styles.page}>
				<header className={styles.header}>
					<h1 className={styles.name}>Workers Music Player</h1>
					<Select
						quiet
						hideLabel
						label={t('settings_appearance')}
						value={preference}
						onValueChange={setPreference}
						options={[
							{ value: 'system', label: t('settings_theme_system') },
							{ value: 'light', label: t('settings_theme_light') },
							{ value: 'dark', label: t('settings_theme_dark') }
						]}
					/>
				</header>
				<GallerySection name="Color">
					<div className={styles.swatches}>
						{swatches.map((name) => (
							<div key={name} title={name} className={styles.swatch} style={{ background: `var(--ui-${name})` }} />
						))}
					</div>
				</GallerySection>
				<TransportGallery />
				<ButtonGallery />
				<FieldGallery />
				<OverlayGallery />
				<ListGallery />
				<GallerySection name="Artwork">
					<div className={styles.sleeves}>
						{shortCollection.map(({ id, album, artist }) => (
							<Artwork key={id} name={album} artist={artist} alt={album} size="fill" />
						))}
					</div>
				</GallerySection>
				<StateGallery />
				<GallerySection name="Table">
					<SongTable songs={longCollection} />
				</GallerySection>
			</main>
		</UiProvider>
	);
}
