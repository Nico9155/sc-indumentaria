import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';

/**
 * Script seguro para crear o actualizar un administrador en PostgreSQL (Supabase)
 * sin guardar contraseñas en texto plano en ningún archivo del repositorio.
 *
 * Uso:
 *   npm run create-admin -- "Nombre Admin" "admin@scindumentaria.com" "ClaveSegura123"
 */
async function main() {
  const [, , rawNombre, rawEmail, rawPassword] = process.argv;

  if (!rawNombre || !rawEmail || !rawPassword) {
    console.error(
      '\nUso correcto:\n  npm run create-admin -- "Nombre" "email@dominio.com" "contraseña"\n'
    );
    process.exit(1);
  }

  const nombre = rawNombre.trim();
  const email = rawEmail.trim().toLowerCase();

  if (rawPassword.length < 8) {
    console.error('Error: La contraseña debe tener al menos 8 caracteres.');
    process.exit(1);
  }

  try {
    const passwordHash = await bcrypt.hash(rawPassword, 12);

    const existing = await pool.query(
      'SELECT id FROM usuarios WHERE LOWER(email) = $1 LIMIT 1',
      [email]
    );

    if (existing.rows.length > 0) {
      const userId = existing.rows[0].id;
      const updated = await pool.query(
        `UPDATE usuarios
         SET nombre = $1, email = $2, password_hash = $3, activo = TRUE
         WHERE id = $4
         RETURNING id, nombre, email, rol`,
        [nombre, email, passwordHash, userId]
      );
      console.log('\nAdministrador existente actualizado con éxito:', updated.rows[0]);
    } else {
      const inserted = await pool.query(
        `INSERT INTO usuarios (nombre, email, password_hash, rol, activo)
         VALUES ($1, $2, $3, 'ADMIN', TRUE)
         RETURNING id, nombre, email, rol`,
        [nombre, email, passwordHash]
      );
      console.log('\nNuevo administrador creado con éxito:', inserted.rows[0]);
    }
  } catch (error) {
    console.error('\nError al crear/actualizar el administrador:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
