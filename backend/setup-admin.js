const bcrypt = require('bcrypt');

const password = 'ProGem382001_'; // Change this to your desired password

bcrypt.hash(password, 10, (err, hash) => {
  if (err) {
    console.error('Error:', err);
    return;
  }
  
  console.log('\n=== ADMIN SETUP ===\n');
  console.log('Password:', password);
  console.log('Hashed:', hash);
  console.log('\nRun this SQL in Supabase:\n');
  console.log(`
CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  name TEXT,
  security_answer_1 TEXT NOT NULL,
  security_answer_2 TEXT NOT NULL,
  security_answer_3 TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO admins (id, email, password, name, security_answer_1, security_answer_2, security_answer_3)
VALUES (
  'ADM-2024-0001',
  'technicalphonefix@gmail.com',
  '${hash}',
  'Admin User',
  'uwota',
  'precious',
  'lagos'
);
  `);
  console.log('\nSecurity Questions:');
  console.log('1. What is your mother\'s maiden name? -> uwota');
  console.log('2. What was the name of your first pet? -> precious');
  console.log('3. In what city were you born? -> lagos');
  console.log('\n');
});
