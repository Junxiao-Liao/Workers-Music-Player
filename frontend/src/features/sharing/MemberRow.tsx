import { useState, type ReactNode } from 'react';
import { libraryRoles, type LibraryRole } from '../../domain/permissions';
import { roleLabel } from '../../domain/role-label';
import { useTranslation } from '../../i18n/useTranslation';
import { useMemberMutation, type LibraryMember, type MemberChange } from '../../queries/members';
import { Avatar, Button, ConfirmDialog, ListRow, Menu, showToast, useUndoToast } from '../../ui';
import { ChevronDownGlyph } from '../../ui/icon/glyphs';
import { memberErrorKey } from './member-error';
import styles from './sharing.module.css';

type MemberRowProps = {
	title?: string;
	start?: ReactNode;
	member: Pick<LibraryMember, 'userId' | 'username' | 'role'>;
	libraryId: string;
	libraryName: string;
	locked: boolean;
	own: boolean;
	losesControl: boolean;
	onControlLost: () => void;
};

type OwnChange = Exclude<MemberChange, { kind: 'add' }>;

export function MemberRow({ member, title = member.username, start, libraryId, libraryName, locked, own, losesControl, onControlLost }: MemberRowProps) {
	const { t } = useTranslation();
	const undoable = useUndoToast();
	const change = useMemberMutation(libraryId);
	const [ownChange, setOwnChange] = useState<OwnChange | null>(null);
	const [confirming, setConfirming] = useState(false);
	const { userId, username } = member;
	const reportError = (error: unknown) => showToast(t(memberErrorKey(error)), { tone: 'error' });

	const confirm = (next: OwnChange) => {
		setOwnChange(next);
		setConfirming(true);
	};
	const restore = () => change.mutate({ kind: 'add', username, role: member.role }, { onError: reportError });
	const changeAccess = (role: LibraryRole) => {
		if (role === member.role) return;
		const next: OwnChange = { kind: 'access', userId, role };
		if (losesControl) confirm(next);
		else change.mutate(next, { onError: reportError });
	};
	const remove = () => {
		const next: OwnChange = { kind: 'remove', userId };
		if (losesControl) confirm(next);
		else
			change.mutateAsync(next).then(() => {
				undoable(t('share_removed', { name: username }), restore);
			}, reportError);
	};
	const applyOwnChange = () => {
		if (!ownChange) return;
		change.mutateAsync(ownChange).then(onControlLost, reportError);
	};

	const shownRole = change.isPending && change.variables.kind === 'access' ? change.variables.role : member.role;
	const leaving = ownChange?.kind === 'remove';

	return (
		<>
			<ListRow
				start={start ?? <Avatar name={title} size={36} />}
				title={title}
				end={
					locked ? (
						<span className={styles.locked}>{roleLabel(t, shownRole)}</span>
					) : (
						<Menu
							trigger={
								<Button
									size="small"
									variant="ghost"
									iconEnd={ChevronDownGlyph}
									aria-label={t('share_access_of', { name: title, access: roleLabel(t, shownRole) })}
									disabled={change.isPending}
								>
									{roleLabel(t, shownRole)}
								</Button>
							}
							groups={[
								libraryRoles.map((role) => ({ label: roleLabel(t, role), current: role === member.role, onSelect: () => changeAccess(role) })),
								[{ label: t(own ? 'share_leave' : 'share_remove'), danger: true, onSelect: remove }]
							]}
						/>
					)
				}
			/>
			<ConfirmDialog
				open={confirming}
				onOpenChange={setConfirming}
				title={leaving ? t('share_leave_confirm', { name: libraryName }) : t('share_step_down_confirm')}
				confirmLabel={t(leaving ? 'share_leave' : 'share_step_down')}
				pending={change.isPending}
				onConfirm={applyOwnChange}
			/>
		</>
	);
}
