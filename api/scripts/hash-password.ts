import bcrypt from 'bcryptjs';

const password = process.argv[2];
if (!password) {
  console.error('Usage: npm run hash-password -- "<your password>"');
  process.exit(1);
}
if (password.length < 12) {
  console.error('Please use a password of at least 12 characters.');
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
// Single quotes keep the "$" characters in the hash literal inside .env files.
console.log(`ADMIN_PASSWORD_HASH='${hash}'`);
