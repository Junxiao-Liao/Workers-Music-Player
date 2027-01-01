import type { TrackDto } from '../../api/client';
import { formatDuration } from '../../components/player/format';
import { formatBytes } from '../../domain/byte-size';
import { useTranslation } from '../../i18n/useTranslation';
import { addedDate } from '../songs/song-text';
import styles from './song-details.module.css';

const formatNames: Readonly<Record<string, string>> = {
	'audio/mp4': 'M4A',
	'audio/x-m4a': 'M4A',
	'audio/mpeg': 'MP3',
	'audio/mp3': 'MP3',
	'audio/aac': 'AAC'
};

const formatName = (contentType: string) => formatNames[contentType] ?? contentType.replace(/^audio\/(x-)*(pn-)?/, '').toUpperCase();

export function SongFacts({ song }: { song: TrackDto }) {
	const { t, language } = useTranslation();
	const facts = [
		[t('song_duration'), formatDuration(song.durationMs)],
		[t('track_field_genre'), song.genre],
		[t('track_field_year'), song.year],
		[t('track_field_track_number'), song.trackNumber],
		[t('song_added'), addedDate(song.createdAt, language)],
		[t('track_field_format'), formatName(song.contentType)],
		[t('track_field_size'), formatBytes(song.sizeBytes)]
	] as const;
	return (
		<dl aria-label={t('track_details_title')} className={styles.facts}>
			{facts.map(([label, value]) =>
				value === null ? null : (
					<div key={label} className={styles.fact}>
						<dt>{label}</dt>
						<dd>{value}</dd>
					</div>
				)
			)}
		</dl>
	);
}
