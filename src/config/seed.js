// src/config/seed.js
import { query } from './database.js';

async function seedInfrastructure() {
  try {
    // 1. Create Auditorium
    const audResult = await query(`
      INSERT INTO auditoriums (name, total_rows, seats_per_row)
      VALUES ('Screen 1', 10, 20)
      ON CONFLICT DO NOTHING
      RETURNING id
    `);
    
    const auditoriumId = audResult.rows[0]?.id || 1;

    // 2. Generate Seats (10 rows × 20 seats = 200 seats)
    const seats = [];
    for (let row = 0; row < 10; row++) {
      for (let num = 1; num <= 20; num++) {
        seats.push({
          auditorium_id: auditoriumId,
          row: String.fromCharCode(65 + row), // A, B, C...
          number: num,
          type: row < 2 ? 'vip' : 'standard' // First 2 rows are VIP
        });
      }
    }

    // Bulk insert seats
    if (seats.length > 0) {
      const values = seats.map(s => `(${s.auditorium_id}, '${s.row}', ${s.number}, '${s.type}')`).join(',');
      await query(`
        INSERT INTO seats (auditorium_id, row, number, type)
        VALUES ${values}
        ON CONFLICT (auditorium_id, row, number) DO NOTHING
      `);
    }

    console.log('Infrastructure seeded (Auditorium + 200 Seats)');
  } catch (error) {
    console.error('Seed error:', error.message);
  }
}

seedInfrastructure();