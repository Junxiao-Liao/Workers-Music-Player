import { Fragment, type FocusEvent, type RefObject } from 'react';
import { Menu as Base } from '@base-ui/react/menu';
import { Link } from 'react-router';
import { Icon } from '../icon/Icon';
import { CheckGlyph } from '../icon/glyphs';
import { cx } from '../lib/cx';
import popup from '../lib/popup.module.css';
import type { MenuAlign, MenuEntry, MenuEntryLook, MenuGroups, MenuStart } from './menu-entry';

type MenuPopupProps = {
	id: string;
	anchor: RefObject<HTMLElement | null>;
	labelledBy: string;
	groups: MenuGroups;
	align: MenuAlign;
	start: MenuStart;
	open: boolean;
	onClose: () => void;
};

function EntryContent({ icon, label, current }: MenuEntryLook) {
	return (
		<>
			{icon ? <Icon glyph={icon} size={16} /> : null}
			<span className={popup.text}>{label}</span>
			{current === undefined ? null : <span className={popup.check}>{current ? <Icon glyph={CheckGlyph} size={16} /> : null}</span>}
		</>
	);
}

function Entry(entry: MenuEntry) {
	const shared = {
		label: entry.label,
		className: cx(popup.item, entry.danger && popup.danger),
		'aria-current': entry.current || undefined,
		children: <EntryContent {...entry} />
	};
	if ('to' in entry) return <Base.LinkItem {...shared} closeOnClick render={<Link to={entry.to} />} />;
	return <Base.Item {...shared} disabled={entry.disabled} onClick={entry.onSelect} />;
}

const pressedOn = (element: HTMLElement | null, { reason, event }: Base.Root.ChangeEventDetails) =>
	reason === 'outside-press' && event.target instanceof Node && Boolean(element?.contains(event.target));

const enterAt = (start: MenuStart, anchor: HTMLElement | null) => (event: FocusEvent<HTMLElement>) => {
	if (start === 'popup' || event.target !== event.currentTarget || event.relatedTarget !== anchor) return;
	const entries = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
	entries.at(start === 'first' ? 0 : -1)?.focus();
};

export function MenuPopup({ id, anchor, labelledBy, groups, align, start, open, onClose }: MenuPopupProps) {
	return (
		<Base.Root
			modal={false}
			open={open}
			onOpenChange={(next, change) => {
				if (!next && !pressedOn(anchor.current, change)) onClose();
			}}
		>
			<Base.Portal>
				<Base.Positioner className={popup.positioner} anchor={anchor} align={align} sideOffset={4} collisionPadding={8}>
					<Base.Popup
						id={id}
						aria-labelledby={labelledBy}
						className={popup.popup}
						finalFocus={anchor}
						onFocus={(event) => enterAt(start, anchor.current)(event)}
					>
						{groups.map((group, index) => (
							<Fragment key={group.map((entry) => entry.label).join()}>
								{index > 0 ? <Base.Separator className={popup.separator} /> : null}
								{group.map((entry) => (
									<Entry key={entry.label} {...entry} />
								))}
							</Fragment>
						))}
					</Base.Popup>
				</Base.Positioner>
			</Base.Portal>
		</Base.Root>
	);
}
