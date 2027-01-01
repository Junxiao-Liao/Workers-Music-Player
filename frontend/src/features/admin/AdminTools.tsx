import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext } from 'react-router';
import { Button, SearchField } from '../../ui';
import { AddGlyph } from '../../ui/icon/glyphs';
import styles from './admin.module.css';

export type ToolsPlace = HTMLElement | null;

type AdminToolsProps = {
	searchLabel: string;
	search: string;
	onSearchChange: (search: string) => void;
	addLabel: string;
	onAdd: () => void;
};

const placed = (tools: ReactNode, place: ToolsPlace) => (place ? createPortal(tools, place) : tools);

export function AdminTools({ searchLabel, search, onSearchChange, addLabel, onAdd }: AdminToolsProps) {
	const place = useOutletContext<ToolsPlace>();
	return placed(
		<div className={styles.tools}>
			<div className={styles.search}>
				<SearchField label={searchLabel} value={search} onValueChange={onSearchChange} />
			</div>
			<Button icon={AddGlyph} onClick={onAdd}>
				{addLabel}
			</Button>
		</div>,
		place
	);
}
