import 'dotenv/config';

if (!process.env.DATABASE_URL) {
  throw new Error(
    'Falta la variable de entorno  DATABASE_URL. Verificá tu archivo .env o la configuración de Vercel.'
  );
}

export const env = {
  PORT: Number(process.env.PORT) || 3000,
  DATABASE_URL: process.env.DATABASE_URL,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  NODE_ENV: process.env.NODE_ENV || 'development',
};
