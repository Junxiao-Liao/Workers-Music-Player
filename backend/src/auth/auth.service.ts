import type { AuthRepository } from './auth.repository';
import { createAuthRepository } from './auth.repository';
import type { Db } from '../db';
import { apiError } from '../http/api-error';
import type { PrefsService } from '../prefs/prefs.service';
import { createPrefsService } from '../prefs/prefs.service';
import { createPrefsRepository } from '../prefs/prefs.repository';
import type { TenantsRepository } from '../tenants/tenants.repository';
import { createTenantsRepository } from '../tenants/tenants.repository';
import type { UsersRepository } from '../users/users.repository';
import { createUsersRepository } from '../users/users.repository';
import type { UserDto } from '../users/users.type';
import { DEMO_USERNAME } from '../users/demo-user';
import type { TenantMembershipDto } from '../tenants/tenants.type';
import { toIso8601 } from '../shared/time';
import { hashPassword as defaultHashPassword, verifyPassword as defaultVerifyPassword } from './password';
import type {
	ChangePasswordInput,
	CurrentSessionDto,
	CurrentSessionInput,
	DemoSigninInput,
	DemoSigninResult,
	SigninInput,
	SigninResult
} from './auth.type';

export type AuthService = {
	signIn(input: SigninInput): Promise<SigninResult>;
	demoSignIn(input: DemoSigninInput): Promise<DemoSigninResult>;
	getCurrentSession(input: CurrentSessionInput): Promise<CurrentSessionDto>;
	signOut(input: { sessionTokenHash: string }): Promise<void>;
	changePassword(input: ChangePasswordInput): Promise<void>;
};

export type AuthServiceDependencies = {
	authRepository: AuthRepository;
	usersRepository: UsersRepository;
	tenantsRepository: TenantsRepository;
	prefsService: PrefsService;
	verifyPassword?: (password: string, hash: string) => Promise<boolean>;
	hashPassword?: (password: string) => Promise<string>;
	now?: () => Date;
};

export function createAuthService(deps: AuthServiceDependencies): AuthService {
	const verifyPassword = deps.verifyPassword ?? defaultVerifyPassword;
	const hashPassword = deps.hashPassword ?? defaultHashPassword;
	const now = deps.now ?? (() => new Date());

	const openSession = async (
		user: UserDto,
		tenants: TenantMembershipDto[],
		client: DemoSigninInput
	): Promise<SigninResult> => {
		const [session, preferences] = await Promise.all([
			deps.authRepository.createSession({
				userId: user.id,
				now: now(),
				ip: client.ip,
				userAgent: client.userAgent
			}),
			deps.prefsService.getPreferences(user.id)
		]);
		return {
			user: toPublicUser(user),
			tenants,
			preferences,
			sessionToken: session.token,
			sessionExpiresAt: toIso8601(session.expiresAt)
		};
	};

	return {
		signIn: async (input) => {
			const user = await deps.usersRepository.findByUsername(input.username);
			if (!user) {
				throw invalidCredentials();
			}
			if (!user.isActive) {
				throw apiError(403, 'account_disabled', 'Account is disabled.');
			}
			if (!(await verifyPassword(input.password, user.passwordHash))) {
				throw invalidCredentials();
			}

			const tenants = await deps.tenantsRepository.listAccessibleLibrariesForUser(user);
			return openSession(user, tenants, input);
		},
		demoSignIn: async (input) => {
			const demoUser = await deps.usersRepository.findByUsername(DEMO_USERNAME);
			if (!demoUser) {
				throw apiError(404, 'not_found', 'Demo account is not configured.');
			}
			if (!demoUser.isActive) {
				throw apiError(403, 'account_disabled', 'Account is disabled.');
			}

			const tenants = await deps.tenantsRepository.listAccessibleLibrariesForUser(demoUser);
			const hasElevatedRole = tenants.some((t) => t.role !== 'viewer');
			if (hasElevatedRole) {
				throw apiError(403, 'insufficient_role', 'Demo account must be viewer-only.');
			}

			return openSession(demoUser, tenants, input);
		},
		getCurrentSession: async ({ session }) => {
			const [tenants, preferences] = await Promise.all([
				deps.tenantsRepository.listAccessibleLibrariesForUser(session.user),
				deps.prefsService.getPreferences(session.user.id)
			]);
			return {
				user: toPublicUser(session.user),
				tenants,
				preferences,
				sessionExpiresAt: session.sessionExpiresAt as CurrentSessionDto['sessionExpiresAt']
			};
		},
		signOut: async ({ sessionTokenHash }) => {
			await deps.authRepository.deleteSession(sessionTokenHash);
		},
		changePassword: async ({ session, currentPassword, newPassword }) => {
			const user = await deps.usersRepository.findById(session.user.id);
			if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
				throw invalidCredentials();
			}
			if (!passwordMeetsPolicy(newPassword)) {
				throw apiError(
					422,
					'weak_password',
					'Password must be at least 12 characters and include at least 3 of lowercase, uppercase, digit, symbol.'
				);
			}

			await deps.usersRepository.updatePasswordHash({
				userId: session.user.id,
				passwordHash: await hashPassword(newPassword),
				now: now()
			});
			await deps.authRepository.deleteSiblingSessions({
				userId: session.user.id,
				currentSessionTokenHash: session.sessionTokenHash
			});
		}
	};
}

export function createAuthServiceForDb(db: Db): AuthService {
	return createAuthService({
		authRepository: createAuthRepository(db),
		usersRepository: createUsersRepository(db),
		tenantsRepository: createTenantsRepository(db),
		prefsService: createPrefsService(createPrefsRepository(db))
	});
}

export function passwordMeetsPolicy(password: string): boolean {
	const classes = [
		/[a-z]/.test(password),
		/[A-Z]/.test(password),
		/[0-9]/.test(password),
		/[^A-Za-z0-9]/.test(password)
	].filter(Boolean).length;
	return password.length >= 12 && classes >= 3;
}

function invalidCredentials() {
	return apiError(401, 'invalid_credentials', 'Username or password is wrong.');
}

function toPublicUser(user: UserDto): UserDto {
	return {
		id: user.id,
		username: user.username,
		isAdmin: user.isAdmin,
		isActive: user.isActive,
		createdAt: user.createdAt
	};
}
