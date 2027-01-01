import process from 'node:process';
import { hashPassword } from '../backend/src/auth/password.ts';
import { createId } from '../backend/src/shared/id.ts';
import { temporaryPassword } from '../frontend/src/domain/password.ts';

const username = process.argv[2]?.trim().toLowerCase() ?? '';

if (!/^[a-z0-9_-]{3,32}$/.test(username)) {
	console.error('Usage: node docs/first-admin.mjs <username>  (3-32 letters, numbers, - or _)');
	process.exit(1);
}

const password = temporaryPassword();
const now = Math.floor(Date.now() / 1000);

console.log(
	`INSERT INTO users (id, username, password_hash, is_admin, is_active, created_at, updated_at) VALUES ('${createId('usr_')}', '${username}', '${await hashPassword(password)}', 1, 1, ${now}, ${now});`
);
console.error(`Username: ${username}\nPassword: ${password}`);
