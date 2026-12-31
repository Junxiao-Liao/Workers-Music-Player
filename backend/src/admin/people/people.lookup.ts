import { apiError } from '../../http/api-error';
import type { Id } from '../../shared/shared.type';
import type { UserDto } from '../../users/users.type';
import type { PeopleRepository } from './people.repository';

export const personNotFound = () => apiError(404, 'user_not_found', 'User not found.');

export async function requirePerson(people: PeopleRepository, userId: Id<'user'>): Promise<UserDto> {
	const person = await people.findById(userId);
	if (!person) throw personNotFound();
	return person;
}

export async function requirePeople(people: PeopleRepository, userIds: readonly Id<'user'>[]): Promise<void> {
	const existing = await people.findExistingIds(userIds);
	if (!userIds.every((userId) => existing.has(userId))) throw personNotFound();
}
