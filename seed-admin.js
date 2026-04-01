// seed-admin.js
import { query } from './src/config/database.js';
import bcrypt from 'bcrypt';

async function seedAdmin() {
  try {
    console.log('🔐 Hashing password...');
    const password = 'admin123';
    const passwordHash = await bcrypt.hash(password, 10);
    
    console.log('📝 Inserting admin user...');
    const result = await query(
      `INSERT INTO users (email, password_hash, role) 
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE 
       SET password_hash = $2, role = $3
       RETURNING id, email, role`,
      ['admin@movie.com', passwordHash, 'admin']
    );
    
    console.log('✅ Admin user created/updated:');
    console.log(result.rows[0]);
    console.log('\n🔑 Login credentials:');
    console.log('   Email: admin@movie.com');
    console.log('   Password: admin123');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

seedAdmin();