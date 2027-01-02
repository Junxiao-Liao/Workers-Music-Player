import { useState } from 'react';
import { editableLibraries } from '../../domain/permissions';
import { useSession } from '../../hooks/useSession';
import { useTranslation } from '../../i18n/useTranslation';
import { Button, Dialog, Select } from '../../ui';
import type { ChosenFiles } from './chosen-files';
import { lastUploadLibrary } from './last-upload-library';
import { useStartUpload } from './useStartUpload';

type ChooseUploadLibraryDialogProps = {
	chosen: ChosenFiles;
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

export function ChooseUploadLibraryDialog({ chosen, open, onOpenChange }: ChooseUploadLibraryDialogProps) {
	const { t } = useTranslation();
	const libraries = editableLibraries(useSession());
	const start = useStartUpload();
	const [preferred, setPreferred] = useState(lastUploadLibrary);
	const target = (libraries.find(({ tenantId }) => tenantId === preferred) ?? libraries[0])?.tenantId;
	const submit = () => {
		if (!target) return;
		onOpenChange(false);
		start(target, chosen);
	};
	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}
			title={t('action_add_music')}
			onSubmit={submit}
			footer={
				<>
					<Button onClick={() => onOpenChange(false)}>{t('action_cancel')}</Button>
					<Button type="submit" variant="primary" disabled={!target}>
						{t('share_add')}
					</Button>
				</>
			}
		>
			<Select
				label={t('library_label')}
				options={libraries.map(({ tenantId, tenantName }) => ({ value: tenantId, label: tenantName }))}
				value={target ?? ''}
				onValueChange={setPreferred}
			/>
		</Dialog>
	);
}
