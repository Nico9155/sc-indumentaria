import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { pool } from './config/db.js';

const app = express();

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());
//_req es una convención para indicar que ese parámetro no se usa en esta función
app.get('/api/ping', async (_req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({
      status: 'ok',
      dbTime: result.rows[0].now,
    });
  } catch (error) {
    console.error('Error en GET /api/ping:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error al conectar con la base de datos',
    });
  }
});

export default app;
