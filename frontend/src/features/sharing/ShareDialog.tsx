import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import type { SessionDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { sessionKeys } from '../../queries/session';
import { Dialog } from '../../ui';
import { AddMember } from './AddMember';
import { Members } from './Members';

export type ShareDialogProps = {
	libraryId: string;
	libraryName: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

export function ShareDialog({ libraryId, libraryName, open, onOpenChange }: ShareDialogProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const finish = () => {
		onOpenChange(false);
		const remains = queryClient.getQueryData<SessionDto>(sessionKeys.session)?.tenants.some(({ tenantId }) => tenantId === libraryId);
		if (!remains) void navigate('/libraries', { replace: true });
	};
	return (
		<Dialog open={open} onOpenChange={onOpenChange} title={t('share_title', { name: libraryName })}>
			<AddMember libraryId={libraryId} />
			<Members libraryId={libraryId} libraryName={libraryName} onControlLost={finish} />
		</Dialog>
	);
}
