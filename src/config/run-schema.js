// src/config/run-schema.js
import { query } from './database.js';
import fs from 'fs';

async function runSchema() {
  try {
    // Read SQL file
    const schema = fs.readFileSync('./schema.sql', 'utf-8');
    
    // Execute all statements
    await query(schema);
    
    console.log('Database schema created successfully');
    process.exit(0);
  } catch (error) {
    console.error('Schema creation failed:', error.message);
    process.exit(1);
  }
}

runSchema();