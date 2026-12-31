import { Switch as Base } from '@base-ui/react/switch';
import styles from './switch.module.css';

type SwitchProps = {
	label: string;
	checked: boolean;
	onCheckedChange: (checked: boolean) => void;
	disabled?: boolean;
};

export function Switch({ label, checked, onCheckedChange, disabled = false }: SwitchProps) {
	return (
		<label className={styles.row}>
			<span>{label}</span>
			<Base.Root className={styles.track} checked={checked} disabled={disabled} onCheckedChange={(next) => onCheckedChange(next)}>
				<Base.Thumb className={styles.thumb} />
			</Base.Root>
		</label>
	);
}
