import { Select as Base } from '@base-ui/react/select';
import { cx } from '../lib/cx';
import { Icon } from '../icon/Icon';
import { CheckGlyph, ChevronDownGlyph } from '../icon/glyphs';
import field from '../field/field.module.css';
import popup from '../lib/popup.module.css';
import styles from './select.module.css';

export type SelectOption<Value extends string> = { value: Value; label: string };

type SelectProps<Value extends string> = {
	label: string;
	hideLabel?: boolean;
	quiet?: boolean;
	disabled?: boolean;
	options: readonly SelectOption<Value>[];
	value: Value;
	onValueChange: (value: Value) => void;
};

export function Select<Value extends string>({
	label,
	hideLabel = false,
	quiet = false,
	disabled = false,
	options,
	value,
	onValueChange
}: SelectProps<Value>) {
	return (
		<Base.Root
			items={options}
			value={value}
			disabled={disabled}
			modal={false}
			onValueChange={(next) => {
				if (next !== null) onValueChange(next);
			}}
		>
			<div className={field.field}>
				<Base.Label className={hideLabel ? field.hidden : field.label}>{label}</Base.Label>
				<Base.Trigger className={cx(field.control, styles.trigger, quiet && styles.quiet)}>
					<Base.Value className={styles.value} />
					<Base.Icon className={styles.icon}>
						<Icon glyph={ChevronDownGlyph} size={16} />
					</Base.Icon>
				</Base.Trigger>
			</div>
			<Base.Portal>
				<Base.Positioner className={popup.positioner} sideOffset={4} alignItemWithTrigger={false}>
					<Base.Popup className={popup.popup}>
						<Base.List>
							{options.map((option) => (
								<Base.Item key={option.value} value={option.value} className={popup.item}>
									<Base.ItemText className={popup.text}>{option.label}</Base.ItemText>
									<span className={popup.check}>
										<Base.ItemIndicator>
											<Icon glyph={CheckGlyph} size={16} />
										</Base.ItemIndicator>
									</span>
								</Base.Item>
							))}
						</Base.List>
					</Base.Popup>
				</Base.Positioner>
			</Base.Portal>
		</Base.Root>
	);
}
