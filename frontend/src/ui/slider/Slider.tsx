import { Slider as Base } from '@base-ui/react/slider';
import styles from './slider.module.css';

type SliderProps = {
	label: string;
	value: number;
	min?: number;
	max?: number;
	step?: number;
	disabled?: boolean;
	valueText?: (value: number) => string;
	onValueChange: (value: number) => void;
	onValueCommitted?: (value: number) => void;
};

export function Slider({ label, value, min = 0, max = 100, step = 1, disabled = false, valueText, onValueChange, onValueCommitted }: SliderProps) {
	return (
		<Base.Root
			className={styles.root}
			value={value}
			min={min}
			max={max}
			step={step}
			disabled={disabled}
			onValueChange={(next) => onValueChange(next)}
			onValueCommitted={(next) => onValueCommitted?.(next)}
		>
			<Base.Control className={styles.control}>
				<Base.Track className={styles.track}>
					<Base.Indicator className={styles.indicator} />
					<Base.Thumb
						className={styles.thumb}
						aria-label={label}
						getAriaValueText={valueText ? (_formatted, current) => valueText(current) : undefined}
					/>
				</Base.Track>
			</Base.Control>
		</Base.Root>
	);
}
