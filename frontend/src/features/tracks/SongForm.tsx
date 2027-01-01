import { useState } from 'react';
import { draftOf, detailsFrom, isValidYear, type SongDetails, type SongDraft } from '../../domain/song-details';
import { useTranslation } from '../../i18n/useTranslation';
import type { CoverChange } from '../../queries/trackMutations';
import { Button, Dialog, ErrorLine, TextField } from '../../ui';
import { CoverField } from './CoverField';
import { LyricsField } from './LyricsField';
import styles from './song-form.module.css';

type SongFormProps = {
	details: SongDetails;
	coverUrl: string | null;
	pending?: boolean;
	error?: string | null;
	onSave: (details: SongDetails, cover: CoverChange) => void;
	onClose: () => void;
};

const digitsOnly = (text: string) => text.replace(/\D/g, '').slice(0, 4);

export function SongForm({ details, coverUrl, pending = false, error = null, onSave, onClose }: SongFormProps) {
	const { t } = useTranslation();
	const [draft, setDraft] = useState(() => draftOf(details));
	const [cover, setCover] = useState<CoverChange>({ kind: 'same' });
	const validYear = isValidYear(draft);
	const complete = draft.title.trim() !== '' && validYear;
	const field = (name: keyof SongDraft) => ({
		value: draft[name],
		onValueChange: (value: string) => setDraft((current) => ({ ...current, [name]: value })),
		autoComplete: 'off'
	});
	const numberField = (name: 'trackNumber' | 'year') => ({
		...field(name),
		inputMode: 'numeric' as const,
		onValueChange: (value: string) => setDraft((current) => ({ ...current, [name]: digitsOnly(value) }))
	});

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			size="large"
			title={t('song_edit_title')}
			onSubmit={() => {
				if (complete && !pending) onSave(detailsFrom(draft, details), cover);
			}}
			footer={
				<>
					<Button onClick={onClose}>{t('action_cancel')}</Button>
					<Button type="submit" variant="primary" disabled={!complete} pending={pending}>
						{t('edit_track_save')}
					</Button>
				</>
			}
		>
			{error ? <ErrorLine message={error} /> : null}
			<div className={styles.main}>
				<CoverField coverUrl={coverUrl} name={draft.album || draft.title} artist={draft.artists.split(',')[0]?.trim() || null} change={cover} onChange={setCover} />
				<div className={styles.fields}>
					<TextField label={t('track_field_title')} {...field('title')} />
					<TextField label={t('track_field_artist')} {...field('artists')} />
					<TextField label={t('track_field_album')} {...field('album')} />
				</div>
			</div>
			<div className={styles.facts}>
				<TextField label={t('track_field_genre')} {...field('genre')} />
				<TextField label={t('track_field_year')} error={validYear ? null : t('song_year_invalid')} {...numberField('year')} />
				<TextField label={t('track_field_track_number')} {...numberField('trackNumber')} />
			</div>
			<LyricsField {...field('lyrics')} />
		</Dialog>
	);
}
