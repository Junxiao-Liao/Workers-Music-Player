import { Select, type SelectOption } from '../../ui';
import { SettingRow } from './SettingRow';
import styles from './settings.module.css';

type ChoiceRowProps<Value extends string> = {
	label: string;
	options: readonly SelectOption<Value>[];
	value: Value;
	onValueChange: (value: Value) => void;
	error: string | null;
};

export function ChoiceRow<Value extends string>({ label, options, value, onValueChange, error }: ChoiceRowProps<Value>) {
	return (
		<SettingRow error={error}>
			<div className={styles.choice}>
				<span aria-hidden>{label}</span>
				<div className={styles.select}>
					<Select label={label} hideLabel quiet options={options} value={value} onValueChange={onValueChange} />
				</div>
			</div>
		</SettingRow>
	);
}
