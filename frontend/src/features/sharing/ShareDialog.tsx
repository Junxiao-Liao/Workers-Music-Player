import { useActiveLibrary } from '../../hooks/useActiveLibrary';
import { useTranslation } from '../../i18n/useTranslation';
import { Dialog } from '../../ui';
import { AddMember } from './AddMember';
import { Members } from './Members';

export type ShareDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

export function ShareDialog({ open, onOpenChange }: ShareDialogProps) {
	const { t } = useTranslation();
	const { id, name } = useActiveLibrary();
	if (!id) return null;
	const libraryName = name ?? t('library_label');
	return (
		<Dialog open={open} onOpenChange={onOpenChange} title={t('share_title', { name: libraryName })}>
			<AddMember libraryId={id} />
			<Members libraryId={id} libraryName={libraryName} onControlLost={() => onOpenChange(false)} />
		</Dialog>
	);
}
