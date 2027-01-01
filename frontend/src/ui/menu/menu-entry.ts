import type { IconGlyph } from '../icon/Icon';

export type MenuEntryLook = {
	label: string;
	icon?: IconGlyph;
	danger?: boolean;
	disabled?: boolean;
	current?: boolean;
};

export type MenuEntry = MenuEntryLook & ({ onSelect: () => void } | { to: string });

export type MenuGroups = readonly (readonly MenuEntry[])[];

export type MenuStart = 'popup' | 'first' | 'last';

export type MenuAlign = 'start' | 'end';
