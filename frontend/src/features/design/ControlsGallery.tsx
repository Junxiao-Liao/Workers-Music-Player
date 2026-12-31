import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { libraryRoles, type LibraryRole } from '../../domain/permissions';
import { roleLabel } from '../../domain/role-label';
import { formatDuration } from '../../components/player/format';
import { Avatar, Button, Combobox, IconButton, Numeric, SearchField, Select, Slider, Switch, TextArea, TextField } from '../../ui';
import { AddGlyph, NextGlyph, PauseGlyph, PlayGlyph, PreviousGlyph, RepeatGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { GallerySection } from './GallerySection';
import { people, searchPeople, type SamplePerson } from './sample-people';
import styles from './design-gallery.module.css';

const songLengthSeconds = 330;

export function ButtonGallery() {
	const { t } = useTranslation();
	return (
		<GallerySection name="Button">
			<div className={styles.row}>
				<Button variant="primary" icon={PlayGlyph} iconFilled>
					{t('playlist_detail_play')}
				</Button>
				<Button icon={AddGlyph}>{t('playlist_detail_add_music')}</Button>
				<Button variant="ghost">{t('action_cancel')}</Button>
				<Button variant="danger">{t('playlist_edit_delete')}</Button>
				<Button variant="dangerSolid">{t('action_delete')}</Button>
			</div>
			<div className={styles.row}>
				<Button variant="primary" pending>
					{t('auth_sign_in')}
				</Button>
				<Button variant="primary" disabled>
					{t('auth_sign_in')}
				</Button>
				<Button disabled>{t('action_cancel')}</Button>
				<Button size="small">{t('state_retry')}</Button>
			</div>
		</GallerySection>
	);
}

export function TransportGallery() {
	const { t } = useTranslation();
	const [playing, setPlaying] = useState(true);
	const [shuffle, setShuffle] = useState(true);
	const [position, setPosition] = useState(124);
	return (
		<GallerySection name="IconButton, Slider">
			<div className={styles.transport}>
				<IconButton label={t('player_shuffle')} icon={ShuffleGlyph} pressed={shuffle} onClick={() => setShuffle(!shuffle)} />
				<IconButton label={t('player_prev')} icon={PreviousGlyph} filled />
				<IconButton
					size="large"
					variant="primary"
					filled
					label={t(playing ? 'player_pause' : 'player_play')}
					icon={playing ? PauseGlyph : PlayGlyph}
					onClick={() => setPlaying(!playing)}
				/>
				<IconButton label={t('player_next')} icon={NextGlyph} filled />
				<IconButton label={t('player_repeat')} icon={RepeatGlyph} pressed={false} />
			</div>
			<div className={styles.seek}>
				<Numeric>{formatDuration(position * 1000)}</Numeric>
				<Slider
					label={t('player_seek')}
					value={position}
					max={songLengthSeconds}
					valueText={(seconds) => formatDuration(seconds * 1000)}
					onValueChange={setPosition}
				/>
				<Numeric>{formatDuration(songLengthSeconds * 1000)}</Numeric>
			</div>
		</GallerySection>
	);
}

export function FieldGallery() {
	const { t } = useTranslation();
	const [query, setQuery] = useState('');
	const [name, setName] = useState('Family');
	const [password, setPassword] = useState('short');
	const [lyrics, setLyrics] = useState('');
	const [role, setRole] = useState<LibraryRole>('member');
	const [person, setPerson] = useState<SamplePerson | null>(people[1] ?? null);
	const [autoplay, setAutoplay] = useState(true);
	const [synced, setSynced] = useState(false);
	return (
		<>
			<GallerySection name="TextField, Select, Combobox">
				<SearchField label={t('library_search_placeholder')} value={query} onValueChange={setQuery} />
				<div className={styles.fields}>
					<TextField label={t('playlist_field_name')} value={name} onValueChange={setName} />
					<TextField
						label={t('auth_password')}
						type="password"
						value={password}
						onValueChange={setPassword}
						error={password.length < 12 ? t('change_password_error_weak') : null}
					/>
					<Combobox
						label={t('role_owner')}
						value={person}
						onValueChange={setPerson}
						search={searchPeople}
						itemKey={({ id }) => id}
						itemLabel={({ username }) => username}
						itemStart={({ username }) => <Avatar name={username} size={24} />}
					/>
					<Select
						label={t('library_access')}
						value={role}
						onValueChange={setRole}
						options={libraryRoles.map((value) => ({ value, label: roleLabel(t, value) }))}
					/>
				</div>
				<TextArea label={t('lyrics_title')} value={lyrics} onValueChange={setLyrics} />
			</GallerySection>
			<GallerySection name="Switch">
				<div>
					<Switch label={t('settings_auto_play_next')} checked={autoplay} onCheckedChange={setAutoplay} />
					<Switch label={t('settings_prefer_synced_lyrics')} checked={synced} onCheckedChange={setSynced} />
				</div>
			</GallerySection>
		</>
	);
}
