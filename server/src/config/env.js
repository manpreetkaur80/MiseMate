import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  timezone: process.env.RESTAURANT_TZ || 'Asia/Kolkata',
  isProduction: process.env.NODE_ENV === 'production',
};

export function assertEnv() {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing in server/.env: ${missing.join(', ')}`);
}
