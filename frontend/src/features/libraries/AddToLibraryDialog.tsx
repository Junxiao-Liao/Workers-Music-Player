import type { TenantMembershipDto, TrackDto } from '../../api/client';
import { librariesToAddTo } from '../../domain/permissions';
import { useSession } from '../../hooks/useSession';
import { useTranslation } from '../../i18n/useTranslation';
import { useAddSongsToLibraryMutation, useLibrariesQuery } from '../../queries/libraries';
import { Artwork, Dialog, ErrorLine, List, ListRow, showToast } from '../../ui';

type AddToLibraryDialogProps = {
	songs: readonly TrackDto[];
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

const outcomeKey = (added: number, alreadyPresent: number) => {
	if (added === 0) return 'library_songs_present';
	return alreadyPresent === 0 ? 'library_songs_added' : 'library_songs_added_some';
};

export function AddToLibraryDialog({ songs, open, onOpenChange }: AddToLibraryDialogProps) {
	const { t } = useTranslation();
	const targets = librariesToAddTo(useSession(), songs);
	const listed = useLibrariesQuery().data?.items ?? [];
	const add = useAddSongsToLibraryMutation();

	const addTo = ({ tenantId, tenantName }: TenantMembershipDto) => {
		if (add.isPending) return;
		add.mutate(
			{ libraryId: tenantId, songIds: songs.map(({ id }) => id) },
			{
				onSuccess: ({ added, alreadyPresent }) => {
					onOpenChange(false);
					showToast(t(outcomeKey(added, alreadyPresent), { name: tenantName, count: added, present: alreadyPresent }));
				}
			}
		);
	};
	const songCountOf = ({ tenantId }: TenantMembershipDto) => {
		const count = listed.find(({ id }) => id === tenantId)?.trackCount;
		return count === undefined ? null : t('songs_count', { count });
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange} title={t('library_add_songs')}>
			{add.isError ? <ErrorLine message={t('edit_track_error_generic')} /> : null}
			<List label={t('nav_libraries')}>
				{targets.map((library) => (
					<ListRow
						key={library.tenantId}
						start={<Artwork name={library.tenantName} />}
						title={library.tenantName}
						subtitle={songCountOf(library)}
						onSelect={() => addTo(library)}
					/>
				))}
			</List>
		</Dialog>
	);
}
