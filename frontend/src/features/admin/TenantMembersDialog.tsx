import { useMemo, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, IconButton, InputLabel, List, ListItem, ListItemText, MenuItem, Select, Stack, Typography } from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import { useTranslation } from 'react-i18next';
import { errorKeyOf } from '../../domain/error-key';
import type { InferResponseType } from 'hono/client';
import { api } from '../../api/client';
import { QueryState } from '../../components/QueryState';
import { TrackListSkeleton } from '../../components/skeletons';
import { useAdminCreateMembershipMutation, useAdminDeleteMembershipMutation, useAdminTenantMembersQuery, useAdminUpdateMembershipMutation, useAdminUsersQuery } from '../../queries/admin';

type Tenant = InferResponseType<typeof api.admin.tenants.$get, 200>['items'][number];
type TenantRole = 'owner' | 'member' | 'viewer';

export function TenantMembersDialog({ tenant, open, onClose }: { tenant: Tenant | null; open: boolean; onClose: () => void }) {
	const { t } = useTranslation();
	const tenantId = tenant?.id ?? '';
	const members = useAdminTenantMembersQuery(open ? tenantId : '');
	const users = useAdminUsersQuery('');
	const createMembership = useAdminCreateMembershipMutation();
	const updateMembership = useAdminUpdateMembershipMutation();
	const deleteMembership = useAdminDeleteMembershipMutation();
	const [newUserId, setNewUserId] = useState('');
	const [newRole, setNewRole] = useState<TenantRole>('member');
	const memberItems = useMemo(() => members.data?.pages.flatMap((page) => page.items) ?? [], [members.data]);
	const userItems = useMemo(() => users.data?.pages.flatMap((page) => page.items) ?? [], [users.data]);
	const memberIds = useMemo(() => new Set(memberItems.map((member) => member.user.id)), [memberItems]);
	const availableUsers = userItems.filter((user) => user.isActive && !memberIds.has(user.id));
	const error = createMembership.error ?? updateMembership.error ?? deleteMembership.error;

	return (
		<Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
			<DialogTitle>{tenant ? `${tenant.name} · ${t('admin_members')}` : t('admin_members')}</DialogTitle>
			<DialogContent>
				<Stack spacing={2} sx={{ pt: 1 }}>
					{error ? <Alert severity="error">{t(errorKeyOf(error))}</Alert> : null}
					<Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
						<FormControl sx={{ minWidth: { xs: 130, sm: 180 }, flex: 1 }} size="small">
							<InputLabel id="admin-add-member-label">{t('admin_add_member')}</InputLabel>
							<Select labelId="admin-add-member-label" id="admin-add-member" label={t('admin_add_member')} value={newUserId} onChange={(event) => setNewUserId(event.target.value)}>
								{availableUsers.map((user) => <MenuItem key={user.id} value={user.id}>{user.username}</MenuItem>)}
							</Select>
						</FormControl>
						<FormControl sx={{ minWidth: { xs: 104, sm: 120 } }} size="small">
							<InputLabel id="admin-new-role-label">{t('library_access')}</InputLabel>
							<Select labelId="admin-new-role-label" id="admin-new-role" label={t('library_access')} value={newRole} onChange={(event) => setNewRole(event.target.value as TenantRole)}>
								<MenuItem value="owner">{t('role_owner')}</MenuItem>
								<MenuItem value="member">{t('role_member')}</MenuItem>
								<MenuItem value="viewer">{t('role_viewer')}</MenuItem>
							</Select>
						</FormControl>
						<Button
							variant="contained"
							disabled={!newUserId || createMembership.isPending || !tenant}
							onClick={() => {
								if (!tenant || !newUserId) return;
								void createMembership.mutateAsync({ tenantId: tenant.id, userId: newUserId, role: newRole }).then(() => setNewUserId(''));
							}}
						>
							{t('admin_add')}
						</Button>
					</Box>
					<QueryState isPending={members.isPending} isError={members.isError} data={memberItems} loading={<TrackListSkeleton rows={3} />} empty={memberItems.length === 0} emptyState={<Typography color="text.secondary">{t('ui_no_matches')}</Typography>} onRetry={() => void members.refetch()}>
						{(items) => (
							<List disablePadding>
								{items.map((member) => (
									<ListItem key={member.user.id} sx={{ flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: 1, py: 1.5 }}>
										<Box sx={{ flex: 1, minWidth: 0 }}>
											<ListItemText primary={member.user.username} secondary={member.user.isActive ? null : t('admin_user_disabled')} />
										</Box>
										<Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0 }}>
											<FormControl size="small" sx={{ minWidth: 112 }}>
												<Select
													value={member.role}
													disabled={updateMembership.isPending || !tenant}
													onChange={(event) => {
														if (tenant) updateMembership.mutate({ tenantId: tenant.id, userId: member.user.id, role: event.target.value as TenantRole });
													}}
												>
													<MenuItem value="owner">{t('role_owner')}</MenuItem>
													<MenuItem value="member">{t('role_member')}</MenuItem>
													<MenuItem value="viewer">{t('role_viewer')}</MenuItem>
												</Select>
											</FormControl>
											<IconButton
												aria-label={t('admin_remove_member')}
												color="error"
												disabled={deleteMembership.isPending || !tenant}
												onClick={() => {
													if (tenant) deleteMembership.mutate({ tenantId: tenant.id, userId: member.user.id });
												}}
											>
												<DeleteOutlineRoundedIcon />
											</IconButton>
										</Stack>
									</ListItem>
								))}
							</List>
						)}
					</QueryState>
				</Stack>
			</DialogContent>
			<DialogActions>
				<Button onClick={onClose}>{t('action_cancel')}</Button>
			</DialogActions>
		</Dialog>
	);
}
