const minimumLength = 12;
const requiredClasses = 3;
const characterClasses = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/];
const legibleCharacters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const groupLength = 5;
const groupCount = 3;

export const isStrongPassword = (password: string): boolean =>
	password.length >= minimumLength && characterClasses.filter((characters) => characters.test(password)).length >= requiredClasses;

function randomCharacter(): string {
	const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
	const fairLimit = Math.floor(2 ** 32 / legibleCharacters.length) * legibleCharacters.length;
	return value < fairLimit ? legibleCharacters.charAt(value % legibleCharacters.length) : randomCharacter();
}

const randomGroup = () => Array.from({ length: groupLength }, randomCharacter).join('');

export function temporaryPassword(): string {
	const password = Array.from({ length: groupCount }, randomGroup).join('-');
	return isStrongPassword(password) ? password : temporaryPassword();
}
