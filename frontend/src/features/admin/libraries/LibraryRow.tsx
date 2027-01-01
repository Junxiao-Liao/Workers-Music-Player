import { useState } from 'react';
import { errorKeyOf } from '../../../domain/error-key';
import { useTranslation } from '../../../i18n/useTranslation';
import { useDeleteLibraryMutation, type AdminLibrary } from '../../../queries/admin-libraries';
import { Artwork, ConfirmDialog, IconButton, Menu, showToast } from '../../../ui';
import { MoreGlyph } from '../../../ui/icon/glyphs';
import { RecordRow } from '../RecordRow';
import { LibraryPeopleDialog } from './LibraryPeopleDialog';
import { RenameLibraryDialog } from './RenameLibraryDialog';

type Task = 'people' | 'rename';

export function LibraryRow({ library }: { library: AdminLibrary }) {
	const { t } = useTranslation();
	const remove = useDeleteLibraryMutation();
	const [task, setTask] = useState<Task | null>(null);
	const [confirming, setConfirming] = useState(false);
	const close = () => setTask(null);
	const confirmDeletion = () =>
		remove.mutate(library.id, {
			onSuccess: () => setConfirming(false),
			onError: (error) => {
				setConfirming(false);
				showToast(t(errorKeyOf(error)), { tone: 'error' });
			}
		});
	return (
		<>
			<RecordRow
				start={<Artwork name={library.name} />}
				title={library.name}
				facts={[t('admin_people_count', { count: library.memberCount }), t('songs_count', { count: library.trackCount })]}
				endOnHover
				onSelect={() => setTask('people')}
				end={
					<Menu
						trigger={<IconButton label={t('admin_actions_for', { name: library.name })} icon={MoreGlyph} />}
						groups={[
							[
								{ label: t('admin_members'), onSelect: () => setTask('people') },
								{ label: t('admin_rename'), onSelect: () => setTask('rename') }
							],
							[{ label: t('action_delete'), danger: true, onSelect: () => setConfirming(true) }]
						]}
					/>
				}
			/>
			{task === 'people' ? <LibraryPeopleDialog library={library} onClose={close} /> : null}
			{task === 'rename' ? <RenameLibraryDialog library={library} onClose={close} /> : null}
			<ConfirmDialog
				open={confirming}
				onOpenChange={setConfirming}
				title={
					library.trackCount > 0
						? t('admin_delete_library_confirm', { name: library.name, songs: t('songs_count', { count: library.trackCount }) })
						: t('admin_delete_confirm', { name: library.name })
				}
				confirmLabel={t('admin_delete_tenant')}
				pending={remove.isPending}
				onConfirm={confirmDeletion}
			/>
		</>
	);
}
