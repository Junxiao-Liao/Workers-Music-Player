import { useId, useMemo, useState, type ReactNode } from 'react';
import { Combobox as Base } from '@base-ui/react/combobox';
import { useTranslation } from '../../i18n/useTranslation';
import { Icon } from '../icon/Icon';
import { CheckGlyph, ChevronDownGlyph, CloseGlyph, SearchGlyph } from '../icon/glyphs';
import { cx } from '../lib/cx';
import field from '../field/field.module.css';
import popup from '../lib/popup.module.css';
import styles from './combobox.module.css';
import { useAsyncSearch, type SearchItems } from './useAsyncSearch';

type ComboboxProps<Item> = {
	label: string;
	hideLabel?: boolean;
	value: Item | null;
	onValueChange: (value: Item | null) => void;
	search: SearchItems<Item>;
	itemKey: (item: Item) => string;
	itemLabel: (item: Item) => string;
	itemStart?: (item: Item) => ReactNode;
	error?: string | null | undefined;
	disabled?: boolean;
};

export function Combobox<Item>({
	label,
	hideLabel = false,
	value,
	onValueChange,
	search,
	itemKey,
	itemLabel,
	itemStart,
	error,
	disabled = false
}: ComboboxProps<Item>) {
	const { t } = useTranslation();
	const inputId = useId();
	const errorId = useId();
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState('');
	const found = useAsyncSearch(search, query, open);
	const message = found.status === 'failed' ? t('ui_search_failed') : found.status === 'ready' && found.items.length === 0 ? t('ui_no_matches') : null;
	const items = useMemo(
		() => (value && !found.items.some((item) => itemKey(item) === itemKey(value)) && !query ? [value, ...found.items] : [...found.items]),
		[found.items, itemKey, query, value]
	);

	return (
		<Base.Root<Item>
			items={items}
			filter={null}
			value={value}
			open={open}
			disabled={disabled}
			autoHighlight={query !== ''}
			itemToStringLabel={itemLabel}
			isItemEqualToValue={(left, right) => itemKey(left) === itemKey(right)}
			onOpenChange={setOpen}
			onValueChange={onValueChange}
			onInputValueChange={(next, { reason }) => setQuery(reason === 'input-change' ? next : '')}
		>
			<div className={field.field}>
				<label htmlFor={inputId} className={hideLabel ? field.hidden : field.label}>
					{label}
				</label>
				<Base.InputGroup className={cx(field.control, error && styles.invalid)}>
					{value && itemStart ? itemStart(value) : <Icon glyph={SearchGlyph} size={16} />}
					<Base.Input
						id={inputId}
						className={field.input}
						placeholder={hideLabel ? label : undefined}
						autoComplete="off"
						aria-invalid={Boolean(error) || undefined}
						aria-describedby={error ? errorId : undefined}
					/>
					<Base.Clear className={styles.tool} aria-label={t('ui_clear')}>
						<Icon glyph={CloseGlyph} size={16} />
					</Base.Clear>
					<Base.Trigger className={cx(styles.tool, styles.toggle)} aria-label={t('ui_open_options')}>
						<Icon glyph={ChevronDownGlyph} size={16} />
					</Base.Trigger>
				</Base.InputGroup>
				{error ? (
					<span id={errorId} className={field.error}>
						{error}
					</span>
				) : null}
			</div>
			<Base.Portal>
				<Base.Positioner className={popup.positioner} sideOffset={4}>
					<Base.Popup className={popup.popup} aria-busy={found.status === 'pending' || undefined}>
						<Base.Status className={popup.note}>{message ?? (found.status === 'pending' && items.length === 0 ? t('state_loading') : null)}</Base.Status>
						<Base.List>
							{(item: Item) => (
								<Base.Item key={itemKey(item)} value={item} className={popup.item}>
									{itemStart?.(item)}
									<span className={popup.text}>{itemLabel(item)}</span>
									<span className={popup.check}>
										<Base.ItemIndicator>
											<Icon glyph={CheckGlyph} size={16} />
										</Base.ItemIndicator>
									</span>
								</Base.Item>
							)}
						</Base.List>
					</Base.Popup>
				</Base.Positioner>
			</Base.Portal>
		</Base.Root>
	);
}
