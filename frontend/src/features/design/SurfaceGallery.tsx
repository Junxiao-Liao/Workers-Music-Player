import { useState } from 'react';
import { libraryRoles } from '../../domain/permissions';
import { roleLabel } from '../../domain/role-label';
import {
	Avatar,
	Button,
	ConfirmDialog,
	Dialog,
	EmptyState,
	ErrorLine,
	List,
	ListRow,
	Menu,
	Select,
	showToast,
	SkeletonRows,
	Tabs,
	TextField,
	useUndoToast
} from '../../ui';
import { useTranslation } from '../../i18n/useTranslation';
import { AddGlyph, ChevronDownGlyph } from '../../ui/icon/glyphs';
import { GallerySection } from './GallerySection';
import { people } from './sample-people';
import styles from './design-gallery.module.css';

const libraryNames = ['Family', 'Work'];

export function OverlayGallery() {
	const { t } = useTranslation();
	const undoable = useUndoToast();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [confirmOpen, setConfirmOpen] = useState(false);
	const [name, setName] = useState('');
	const [library, setLibrary] = useState('Family');
	const close = () => setDialogOpen(false);
	return (
		<GallerySection name="Menu, Dialog, Toast">
			<div className={styles.row}>
				<Menu
					align="start"
					trigger={<Button iconEnd={ChevronDownGlyph}>{library}</Button>}
					groups={[libraryNames.map((label) => ({ label, current: label === library, onSelect: () => setLibrary(label) }))]}
				/>
				<Button onClick={() => setDialogOpen(true)}>{t('playlists_create')}</Button>
				<Button variant="danger" onClick={() => setConfirmOpen(true)}>
					{t('playlist_edit_delete')}
				</Button>
				<Button onClick={() => undoable(t('queue_added'), () => undefined)}>{t('queue_add_to_end')}</Button>
				<Button onClick={() => showToast(t('edit_track_error_generic'), { tone: 'error' })}>{t('edit_track_save')}</Button>
			</div>
			<Dialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				title={t('playlist_create_title')}
				onSubmit={close}
				footer={
					<>
						<Button onClick={close}>{t('action_cancel')}</Button>
						<Button type="submit" variant="primary" disabled={!name.trim()}>
							{t('playlist_create_save')}
						</Button>
					</>
				}
			>
				<TextField label={t('playlist_field_name')} value={name} onValueChange={setName} />
			</Dialog>
			<ConfirmDialog
				open={confirmOpen}
				onOpenChange={setConfirmOpen}
				title={t('playlist_edit_delete_confirm')}
				confirmLabel={t('action_delete')}
				onConfirm={() => setConfirmOpen(false)}
			/>
		</GallerySection>
	);
}

export function ListGallery() {
	const { t } = useTranslation();
	return (
		<GallerySection name="List">
			<List label={t('admin_members')}>
				{people.slice(1, 4).map(({ id, username }, index) => (
					<ListRow
						key={id}
						start={<Avatar name={username} />}
						title={username}
						end={
							<Select
								quiet
								hideLabel
								label={t('library_access')}
								value={libraryRoles[index] ?? 'viewer'}
								onValueChange={() => undefined}
								options={libraryRoles.map((value) => ({ value, label: roleLabel(t, value) }))}
							/>
						}
					/>
				))}
			</List>
		</GallerySection>
	);
}

export function StateGallery() {
	const { t } = useTranslation();
	const [tab, setTab] = useState<'empty' | 'error' | 'loading'>('empty');
	const tabs = [
		{
			value: 'empty',
			label: 'EmptyState',
			content: <EmptyState message={t('library_empty')} action={<Button icon={AddGlyph}>{t('action_add_music')}</Button>} />
		},
		{
			value: 'error',
			label: 'ErrorLine',
			content: (
				<div className={styles.panel}>
					<ErrorLine message={t('playlists_error')} onRetry={() => undefined} />
				</div>
			)
		},
		{ value: 'loading', label: 'Skeleton', content: <SkeletonRows count={4} /> }
	] as const;
	return (
		<GallerySection name="Tabs">
			<Tabs label="States" value={tab} onValueChange={setTab} tabs={tabs} />
		</GallerySection>
	);
}
