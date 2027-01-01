import { cloneElement, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactElement } from 'react';
import { chunk } from '../../chunk-recovery';
import { useTranslation } from '../../i18n/useTranslation';
import { Deferred } from '../lib/Deferred';
import { showToast } from '../toast/toast';
import type { MenuAlign, MenuGroups, MenuStart } from './menu-entry';

const loadMenuPopup = chunk(() => import('./MenuPopup').then((module) => module.MenuPopup));

type MenuPhase = 'unopened' | 'open' | 'closed';

type MenuProps = {
	trigger: ReactElement<Record<string, unknown>>;
	groups: MenuGroups;
	align?: MenuAlign;
};

export function Menu({ trigger, groups, align = 'end' }: MenuProps) {
	const { t } = useTranslation();
	const id = useId();
	const triggerId = `${id}trigger`;
	const anchor = useRef<HTMLElement>(null);
	const [phase, setPhase] = useState<MenuPhase>('unopened');
	const [start, setStart] = useState<MenuStart>('popup');
	const open = phase === 'open';
	const openAt = (next: MenuStart) => {
		setStart(next);
		setPhase('open');
	};
	return (
		<>
			{cloneElement(trigger, {
				ref: anchor,
				id: triggerId,
				'aria-haspopup': 'menu',
				'aria-expanded': open,
				'aria-controls': open ? id : undefined,
				'data-popup-open': open ? '' : undefined,
				onClick: ({ detail }: MouseEvent) => (open ? setPhase('closed') : openAt(detail === 0 ? 'first' : 'popup')),
				onKeyDown: (event: KeyboardEvent) => {
					if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
					event.preventDefault();
					openAt(event.key === 'ArrowDown' ? 'first' : 'last');
				}
			})}
			{phase === 'unopened' ? null : (
				<Deferred
					load={loadMenuPopup}
					props={{ id, anchor, labelledBy: triggerId, groups: groups.filter((group) => group.length > 0), align, start, open, onClose: () => setPhase('closed') }}
					onFailed={() => {
						setPhase('unopened');
						showToast(t('state_error'), { tone: 'error' });
					}}
				/>
			)}
		</>
	);
}
