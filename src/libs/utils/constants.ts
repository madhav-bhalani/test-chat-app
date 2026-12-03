// Application Constants
export const AppName = 'Test Chat App';
export const PageSize = 10;

export const EMAIL_VERIFICATION_TOKEN_EXPIRY_MS = 15 * 60 * 1000;
export const PASSWORD_RESET_TOKEN_EXPIRY_MS = 30 * 60 * 1000;

// Only models with a nullable `deletedAt` field may be added here.
export const PARANOID_MODELS = ['User', 'Role'] as const;


