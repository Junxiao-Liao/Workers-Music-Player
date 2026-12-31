import { Fragment, type ReactElement } from 'react';
import { Menu as Base } from '@base-ui/react/menu';
import { Link } from 'react-router';
import { cx } from '../lib/cx';
import { Icon, type IconGlyph } from '../icon/Icon';
import { CheckGlyph } from '../icon/glyphs';
import popup from '../lib/popup.module.css';

type MenuEntryLook = {
	label: string;
	icon?: IconGlyph;
	danger?: boolean;
	disabled?: boolean;
	current?: boolean;
};

export type MenuEntry = MenuEntryLook & ({ onSelect: () => void } | { to: string });

type MenuProps = {
	trigger: ReactElement<Record<string, unknown>>;
	groups: readonly (readonly MenuEntry[])[];
	align?: 'start' | 'end';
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

export function Menu({ trigger, groups, align = 'end' }: MenuProps) {
	const filled = groups.filter((group) => group.length > 0);
	return (
		<Base.Root modal={false}>
			<Base.Trigger render={trigger} />
			<Base.Portal>
				<Base.Positioner className={popup.positioner} align={align} sideOffset={4} collisionPadding={8}>
					<Base.Popup className={popup.popup}>
						{filled.map((group, index) => (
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
