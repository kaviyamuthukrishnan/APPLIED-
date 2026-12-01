import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = path.resolve(process.cwd(), 'foodwise.db');

export const db = new DatabaseSync(DB_PATH);

export function initializeDatabase(): void {
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'Student Researcher',
      organization TEXT NOT NULL DEFAULT 'B.Tech IT Capstone · Applied Mathematics',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS food_waste_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      date TEXT NOT NULL,
      provider TEXT NOT NULL,
      food_category TEXT NOT NULL,
      prepared_kg REAL NOT NULL CHECK (prepared_kg >= 0),
      consumed_kg REAL NOT NULL CHECK (consumed_kg >= 0),
      wasted_kg REAL NOT NULL CHECK (wasted_kg >= 0),
      adjustment_note TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS donation_centres (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      contact TEXT NOT NULL,
      accepted_categories TEXT NOT NULL,
      required_kg REAL NOT NULL CHECK (required_kg >= 0),
      max_capacity_kg REAL NOT NULL CHECK (max_capacity_kg > 0),
      available_capacity_kg REAL NOT NULL CHECK (available_capacity_kg >= 0),
      distance_km REAL NOT NULL CHECK (distance_km >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      period_days INTEGER NOT NULL,
      harmonics INTEGER NOT NULL,
      observation_count INTEGER NOT NULL,
      a0 REAL NOT NULL,
      coefficients_json TEXT NOT NULL,
      mae REAL,
      rmse REAL,
      validation_note TEXT NOT NULL,
      forecast_json TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS redistribution_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prediction_id INTEGER,
      centre_id INTEGER NOT NULL,
      allocated_kg REAL NOT NULL CHECK (allocated_kg >= 0),
      surplus_input_kg REAL NOT NULL CHECK (surplus_input_kg >= 0),
      remaining_surplus_kg REAL NOT NULL CHECK (remaining_surplus_kg >= 0),
      status TEXT NOT NULL,
      food_type TEXT NOT NULL,
      prep_time TEXT NOT NULL,
      expiry_time TEXT NOT NULL,
      storage_temp TEXT NOT NULL,
      hygiene_confirmed INTEGER NOT NULL CHECK (hygiene_confirmed IN (0, 1)),
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (prediction_id) REFERENCES predictions(id) ON DELETE SET NULL,
      FOREIGN KEY (centre_id) REFERENCES donation_centres(id) ON DELETE CASCADE
    );
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const userRow = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userRow.count === 0) {
    db.prepare(`
      INSERT INTO users (name, email, role, organization)
      VALUES (?, ?, ?, ?)
    `).run(
      'Kaviya Muthukrishnan',
      'kaviyamuthukrishnan0@gmail.com',
      'Capstone Lead',
      'Department of Information Technology · Applied Mathematics'
    );
  }

  const centreRow = db.prepare('SELECT COUNT(*) as count FROM donation_centres').get() as { count: number };
  if (centreRow.count === 0) {
    const insertCentre = db.prepare(`
      INSERT INTO donation_centres (
        name, location, contact, accepted_categories,
        required_kg, max_capacity_kg, available_capacity_kg, distance_km
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const centres = [
      ['Annamalai Community Kitchen', 'Adyar Sector 4, 1.8 km from Campus', '+91 98401 22410', 'Cooked Meals, Rice & Curry, All', 12, 30, 22, 1.8],
      ['GreenHarvest Shelter Home', 'Guindy Main Rd, 3.2 km', '+91 98402 77831', 'Cooked Meals, Bakery & Bread, Fresh Produce, All', 10, 25, 18, 3.2],
      ['HopeBridge Youth Hostel', 'Velachery West, 4.9 km', '+91 94440 61209', 'Rice & Curry, Bakery & Bread, Packaged Food', 15, 35, 25, 4.9],
      ['Karuna Senior Care Centre', 'Taramani Link Rd, 2.4 km', '+91 98405 19044', 'Cooked Meals, Fresh Produce, Dairy & Desserts', 8, 20, 12, 2.4],
      ['Seva Urban Food Bank', 'Mylapore East, 6.1 km', '+91 94449 33182', 'All, Packaged Food, Bakery & Bread, Rice & Curry', 25, 60, 45, 6.1],
    ];

    for (const c of centres) {
      insertCentre.run(...c);
    }
  }

  const recordRow = db.prepare('SELECT COUNT(*) as count FROM food_waste_records').get() as { count: number };
  if (recordRow.count === 0) {
    loadDemoDataset('7day');
  }
}

function getMondayOfRecentWeek(weeksBack = 1): Date {
  const now = new Date();
  const day = now.getDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon - (weeksBack * 7));
  return monday;
}

function formatDateISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadDemoDataset(mode: '7day' | '21day'): { inserted: number; mode: '7day' | '21day' } {
  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare('DELETE FROM food_waste_records WHERE is_demo = 1').run();

    const insert = db.prepare(`
      INSERT INTO food_waste_records (
        user_id, date, provider, food_category,
        prepared_kg, consumed_kg, wasted_kg, adjustment_note, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const sevenDayTemplate = [
      { provider: 'Central College Canteen (Demo)', category: 'Cooked Meals', prepared: 110, consumed: 100, wasted: 10 },
      { provider: 'Central College Canteen (Demo)', category: 'Rice & Curry', prepared: 115, consumed: 103, wasted: 12 },
      { provider: 'Central College Canteen (Demo)', category: 'Cooked Meals', prepared: 120, consumed: 106, wasted: 14 },
      { provider: 'Central College Canteen (Demo)', category: 'Rice & Curry', prepared: 125, consumed: 109, wasted: 16 },
      { provider: 'Central College Canteen (Demo)', category: 'Cooked Meals', prepared: 120, consumed: 106, wasted: 14 },
      { provider: 'Central College Canteen (Demo)', category: 'Bakery & Bread', prepared: 112, consumed: 100, wasted: 12 },
      { provider: 'Central College Canteen (Demo)', category: 'Fresh Produce', prepared: 105, consumed: 95, wasted: 10 },
    ];

    let inserted = 0;

    if (mode === '7day') {
      const startMonday = getMondayOfRecentWeek(1);
      for (let i = 0; i < 7; i++) {
        const dt = new Date(startMonday.getFullYear(), startMonday.getMonth(), startMonday.getDate() + i);
        const row = sevenDayTemplate[i];
        insert.run(
          1,
          formatDateISO(dt),
          row.provider,
          row.category,
          row.prepared,
          row.consumed,
          row.wasted,
          'Demonstration dataset (7-day weekly symmetry)'
        );
        inserted++;
      }
    } else {
      // 21-day multi-week dataset (3 consecutive Mon-Sun cycles with slight realistic harmonic variation)
      const startMonday = getMondayOfRecentWeek(3);
      const multiWeekOffsets = [0, 0.4, -0.3];
      for (let w = 0; w < 3; w++) {
        for (let i = 0; i < 7; i++) {
          const dt = new Date(startMonday.getFullYear(), startMonday.getMonth(), startMonday.getDate() + w * 7 + i);
          const base = sevenDayTemplate[i];
          const midWeekHarmonic = Number((Math.sin((2 * Math.PI * (w * 7 + i)) / 3.5) * 0.8 + multiWeekOffsets[w]).toFixed(2));
          const wasted = Number(Math.max(4, base.wasted + midWeekHarmonic).toFixed(2));
          const consumed = Number((base.consumed + w * 1.2).toFixed(2));
          const prepared = Number((consumed + wasted).toFixed(2));
          insert.run(
            1,
            formatDateISO(dt),
            base.provider,
            base.category,
            prepared,
            consumed,
            wasted,
            `Demonstration dataset (Week ${w + 1} of 3)`
          );
          inserted++;
        }
      }
    }

    db.exec('COMMIT;');
    return { inserted, mode };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function clearDemoDataset(): number {
  const result = db.prepare('DELETE FROM food_waste_records WHERE is_demo = 1').run();
  return Number(result.changes);
}
