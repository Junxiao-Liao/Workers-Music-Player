import { Checkbox as Base } from '@base-ui/react/checkbox';
import { Icon } from '../icon/Icon';
import { CheckGlyph, MinusGlyph } from '../icon/glyphs';
import styles from './checkbox.module.css';

type CheckboxProps = {
	label: string;
	checked: boolean;
	mixed?: boolean;
	onCheckedChange: (checked: boolean) => void;
	disabled?: boolean;
};

export function Checkbox({ label, checked, mixed = false, onCheckedChange, disabled = false }: CheckboxProps) {
	return (
		<label className={styles.target}>
			<Base.Root
				aria-label={label}
				className={styles.box}
				checked={checked}
				indeterminate={mixed}
				disabled={disabled}
				onCheckedChange={(next) => onCheckedChange(next)}
			>
				<Base.Indicator className={styles.mark}>
					<Icon glyph={mixed ? MinusGlyph : CheckGlyph} size={14} />
				</Base.Indicator>
			</Base.Root>
		</label>
	);
}
