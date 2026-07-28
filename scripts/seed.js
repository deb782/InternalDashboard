// Creates (or updates) the first Admin account so someone can log in.
// Reads ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD from .env.
// Safe to re-run: if the admin email already exists, it will just reset the password.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
    process.exit(1);
  }
  const name = process.env.ADMIN_NAME || 'Admin User';
  const email = (process.env.ADMIN_EMAIL || 'admin@yourcompany.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';

  const pool = new Pool({ connectionString });
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      await pool.query(
        'UPDATE users SET password_hash = $1, must_change_password = true, role = $2, name = $3, active = true WHERE email = $4',
        [passwordHash, 'Admin', name, email]
      );
      console.log(`Admin account already existed for ${email} - password has been reset.`);
    } else {
      await pool.query(
        `INSERT INTO users (name, email, password_hash, role, must_change_password)
         VALUES ($1, $2, $3, 'Admin', true)`,
        [name, email, passwordHash]
      );
      console.log(`Admin account created: ${email}`);
    }
    console.log(`Temporary password: ${password}`);
    console.log('The app will require this password to be changed on first login.');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
