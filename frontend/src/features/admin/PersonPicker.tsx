import { searchPeople, type PersonChoice } from '../../queries/admin-people';
import { Avatar, Combobox } from '../../ui';

type PersonPickerProps = {
	label: string;
	hideLabel?: boolean;
	value: PersonChoice | null;
	onValueChange: (person: PersonChoice | null) => void;
	outsideLibraryId?: string;
	without?: readonly PersonChoice[];
	error?: string | null;
};

export function PersonPicker({ label, hideLabel = false, value, onValueChange, outsideLibraryId, without = [], error }: PersonPickerProps) {
	const search = async (query: string, signal: AbortSignal) =>
		(await searchPeople(query, signal, outsideLibraryId)).filter(({ id }) => !without.some((person) => person.id === id));
	return (
		<Combobox
			label={label}
			hideLabel={hideLabel}
			value={value}
			onValueChange={onValueChange}
			search={search}
			itemKey={({ id }) => id}
			itemLabel={({ username }) => username}
			itemStart={({ username }) => <Avatar name={username} size={24} />}
			error={error}
		/>
	);
}
