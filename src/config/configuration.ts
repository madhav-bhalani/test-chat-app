export default () => ({
  nodeEnv: process.env.NODE_ENV,

  port: process.env.PORT,

  serverApiKey: process.env.SERVER_API_KEY,

  frontendUrl: process.env.FRONTEND_URL,

  database: {
    url: process.env.DATABASE_URL,
  },

  redis: {
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT,
    password: process.env.REDIS_PASSWORD,
  },

  superAdminCredentials: {
    email: process.env.SUPER_ADMIN_EMAIL,
    password: process.env.SUPER_ADMIN_PASSWORD,
    username: process.env.SUPER_ADMIN_USERNAME
  },

  smtp: {
    host: process.env.SMTP_SERVER_HOST,
    fromMail: process.env.FROM_MAIL,
    mailPassword: process.env.MAIL_PASSWORD,
    port: process.env.SMTP_PORT
  },

  jwt: {
    secretKey: process.env.JWT_SECRET_KEY,
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    issuer: process.env.JWT_ISSUER || 'auth-service',
    audience: process.env.JWT_AUDIENCE || 'api-service',
    accessSecret: process.env.JWT_ACCESS_SECRET_KEY,
    accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN,
    refreshSecret: process.env.JWT_REFRESH_SECRET_KEY,
    refreshTokenExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
    tempTokenSecret: process.env.JWT_TEMP_TOKEN_SECRET_KEY,
    tempTokenExpiresIn: process.env.JWT_TEMP_TOKEN_EXPIRES_IN,
    emailVerificationSecret: process.env.JWT_EMAIL_VERIFICATION_SECRET_KEY,
    emailVerificationTokenExpiresIn:
      process.env.JWT_EMAIL_VERIFICATION_TOKEN_EXPIRES_IN,
    algorithm: process.env.JWT_ALGORITHM,
  },

  cors: {
    allowedOrigins: process.env.ALLOWED_ORIGINS?.split(',') || [
      'http://localhost:3000',
    ],
  },

  observe: {
    appKey: process.env.OBSERVE_APP_KEY,
    appSecret: process.env.OBSERVE_APP_SECRET,
  },
});
