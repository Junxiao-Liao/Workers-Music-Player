import type { ReactNode } from 'react';
import { Tabs as Base } from '@base-ui/react/tabs';
import { cx } from '../lib/cx';
import styles from './tabs.module.css';

export type TabOption<Value extends string> = {
	value: Value;
	label: string;
	content: ReactNode;
};

type TabsProps<Value extends string> = {
	label: string;
	value: Value;
	onValueChange: (value: Value) => void;
	tabs: readonly TabOption<Value>[];
	size?: 'medium' | 'heading';
	end?: ReactNode;
	banner?: ReactNode;
	sticky?: boolean;
};

export function Tabs<Value extends string>({ label, value, onValueChange, tabs, size = 'medium', end, banner, sticky = false }: TabsProps<Value>) {
	return (
		<Base.Root value={value} onValueChange={(next: Value) => onValueChange(next)}>
			<div className={cx(styles.bar, size === 'heading' && styles.heading, sticky && styles.sticky)}>
				<Base.List className={styles.list} aria-label={label}>
					{tabs.map((tab) => (
						<Base.Tab key={tab.value} value={tab.value} className={styles.tab}>
							{tab.label}
						</Base.Tab>
					))}
				</Base.List>
				{end}
			</div>
			{banner}
			{tabs.map((tab) => (
				<Base.Panel key={tab.value} value={tab.value} className={styles.panel}>
					{tab.content}
				</Base.Panel>
			))}
		</Base.Root>
	);
}
