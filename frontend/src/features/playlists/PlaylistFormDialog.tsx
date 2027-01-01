import { useState } from 'react';
import { isApiError, type PlaylistDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { useCreatePlaylistMutation, useUpdatePlaylistMutation } from '../../queries/playlists';
import { Button, Dialog, ErrorLine, TextArea, TextField } from '../../ui';

type PlaylistFormProps = {
	playlist?: PlaylistDto | undefined;
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

export function PlaylistFormDialog({ playlist, open, onOpenChange }: PlaylistFormProps) {
	return open ? <PlaylistForm playlist={playlist} open onOpenChange={onOpenChange} /> : null;
}

function PlaylistForm({ playlist, open, onOpenChange }: PlaylistFormProps) {
	const { t } = useTranslation();
	const create = useCreatePlaylistMutation();
	const update = useUpdatePlaylistMutation(playlist?.id ?? '');
	const save = playlist ? update : create;
	const [name, setName] = useState(playlist?.name ?? '');
	const [description, setDescription] = useState(playlist?.description ?? '');
	const nameTaken = isApiError(save.error) && save.error.code === 'playlist_name_conflict';

	const submit = () => {
		if (!name.trim() || save.isPending) return;
		save.mutate({ name: name.trim(), description: description.trim() || null }, { onSuccess: () => onOpenChange(false) });
	};

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}
			title={t(playlist ? 'playlist_edit_title' : 'playlist_create_title')}
			onSubmit={submit}
			footer={
				<>
					<Button onClick={() => onOpenChange(false)}>{t('action_cancel')}</Button>
					<Button type="submit" variant="primary" disabled={!name.trim()} pending={save.isPending}>
						{t(playlist ? 'playlist_edit_save' : 'playlist_create_save')}
					</Button>
				</>
			}
		>
			{save.isError && !nameTaken ? <ErrorLine message={t('edit_track_error_generic')} /> : null}
			<TextField
				label={t('playlist_field_name')}
				value={name}
				onValueChange={(value) => {
					setName(value);
					save.reset();
				}}
				error={nameTaken ? t('playlist_name_conflict') : null}
				autoComplete="off"
			/>
			<TextArea label={t('playlist_field_description_optional')} value={description} onValueChange={setDescription} />
		</Dialog>
	);
}
