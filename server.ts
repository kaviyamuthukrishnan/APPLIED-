import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { db, initializeDatabase, loadDemoDataset, clearDemoDataset } from './server/db.ts';
import { runFourierAnalysis } from './server/fourier.ts';
import { computeGreedyRedistributionPlan } from './server/redistribution.ts';
import type {
  DataSourceFilter,
  DonationCentre,
  FoodWasteRecord,
  PeriodMode,
  PredictionRecord,
  RedistributionRecord,
  SafetyChecklist,
} from './src/types.ts';

initializeDatabase();

const app = express();
app.use(express.json({ limit: '1mb' }));

function isValidISODate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function parseSourceFilter(val: unknown): DataSourceFilter {
  if (val === 'actual' || val === 'demo') return val;
  return 'all';
}

function queryFilteredRecords(params: {
  startDate?: string;
  endDate?: string;
  source?: DataSourceFilter;
  search?: string;
}): FoodWasteRecord[] {
  const conditions: string[] = [];
  const values: Array<string | number> = [];

  if (params.source === 'actual') {
    conditions.push('is_demo = 0');
  } else if (params.source === 'demo') {
    conditions.push('is_demo = 1');
  }

  if (params.startDate && isValidISODate(params.startDate)) {
    conditions.push('date >= ?');
    values.push(params.startDate);
  }
  if (params.endDate && isValidISODate(params.endDate)) {
    conditions.push('date <= ?');
    values.push(params.endDate);
  }
  if (params.search && params.search.trim().length > 0) {
    const q = `%${params.search.trim()}%`;
    conditions.push('(provider LIKE ? OR food_category LIKE ? OR date LIKE ? OR COALESCE(adjustment_note, \'\') LIKE ?)');
    values.push(q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT id, user_id, date, provider, food_category, prepared_kg, consumed_kg, wasted_kg,
           adjustment_note, is_demo, created_at, updated_at
    FROM food_waste_records
    ${whereClause}
    ORDER BY date ASC, id ASC
  `;
  return db.prepare(sql).all(...values) as unknown as FoodWasteRecord[];
}

function validateWasteRecordPayload(body: Record<string, unknown>): {
  error?: string;
  data?: {
    date: string;
    provider: string;
    food_category: string;
    prepared_kg: number;
    consumed_kg: number;
    wasted_kg: number;
    adjustment_note: string | null;
  };
} {
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const provider = typeof body.provider === 'string' ? body.provider.trim() : '';
  const food_category = typeof body.food_category === 'string' ? body.food_category.trim() : '';
  const prepared_kg = Number(body.prepared_kg);
  const consumed_kg = Number(body.consumed_kg);
  const wasted_kg = Number(body.wasted_kg);
  const adjustment_note =
    typeof body.adjustment_note === 'string' && body.adjustment_note.trim().length > 0
      ? body.adjustment_note.trim()
      : null;

  if (!isValidISODate(date)) {
    return { error: 'Please provide a valid calendar date (YYYY-MM-DD).' };
  }
  if (!provider) {
    return { error: 'Food provider name is required.' };
  }
  if (!food_category) {
    return { error: 'Food category or item is required.' };
  }
  if (!Number.isFinite(prepared_kg) || !Number.isFinite(consumed_kg) || !Number.isFinite(wasted_kg)) {
    return { error: 'Prepared, consumed, and waste quantities must be valid numbers.' };
  }
  if (prepared_kg < 0 || consumed_kg < 0 || wasted_kg < 0) {
    return { error: 'Quantities cannot be negative.' };
  }
  if (consumed_kg + wasted_kg > prepared_kg + 1e-6 && !adjustment_note) {
    return {
      error:
        'Consumed quantity plus wasted quantity exceeds prepared quantity. Record an adjustment note explaining the variance (e.g., carried-over stock).',
    };
  }

  return {
    data: {
      date,
      provider,
      food_category,
      prepared_kg: Number(prepared_kg.toFixed(2)),
      consumed_kg: Number(consumed_kg.toFixed(2)),
      wasted_kg: Number(wasted_kg.toFixed(2)),
      adjustment_note,
    },
  };
}

// Health & User
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, database: 'sqlite' });
});

app.get('/api/user', (_req, res) => {
  const user = db.prepare('SELECT id, name, email, role, organization, created_at FROM users LIMIT 1').get();
  res.json(user);
});

// Records CRUD (Module 1)
app.get('/api/records', (req, res) => {
  const source = parseSourceFilter(req.query.source);
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;

  const records = queryFilteredRecords({ startDate, endDate, source, search });

  const totalPreparedKg = Number(records.reduce((s, r) => s + r.prepared_kg, 0).toFixed(2));
  const totalConsumedKg = Number(records.reduce((s, r) => s + r.consumed_kg, 0).toFixed(2));
  const totalWastedKg = Number(records.reduce((s, r) => s + r.wasted_kg, 0).toFixed(2));

  // Group by date for daily chart & average daily waste
  const dailyMap = new Map<string, { date: string; preparedKg: number; consumedKg: number; wastedKg: number }>();
  for (const r of records) {
    const existing = dailyMap.get(r.date) ?? { date: r.date, preparedKg: 0, consumedKg: 0, wastedKg: 0 };
    existing.preparedKg = Number((existing.preparedKg + r.prepared_kg).toFixed(2));
    existing.consumedKg = Number((existing.consumedKg + r.consumed_kg).toFixed(2));
    existing.wastedKg = Number((existing.wastedKg + r.wasted_kg).toFixed(2));
    dailyMap.set(r.date, existing);
  }
  const dailyTrend = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  const averageDailyWasteKg =
    dailyTrend.length > 0 ? Number((totalWastedKg / dailyTrend.length).toFixed(2)) : 0;

  // Group by ISO week start (Monday)
  const weeklyMap = new Map<string, { weekStart: string; wastedKg: number; preparedKg: number; consumedKg: number }>();
  for (const d of dailyTrend) {
    const [y, m, day] = d.date.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, day));
    const dow = dt.getUTCDay();
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    dt.setUTCDate(dt.getUTCDate() + diffToMon);
    const weekStart = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;
    const existing = weeklyMap.get(weekStart) ?? { weekStart, wastedKg: 0, preparedKg: 0, consumedKg: 0 };
    existing.wastedKg = Number((existing.wastedKg + d.wastedKg).toFixed(2));
    existing.preparedKg = Number((existing.preparedKg + d.preparedKg).toFixed(2));
    existing.consumedKg = Number((existing.consumedKg + d.consumedKg).toFixed(2));
    weeklyMap.set(weekStart, existing);
  }
  const weeklyTrend = Array.from(weeklyMap.values()).sort((a, b) => a.weekStart.localeCompare(b.weekStart));

  res.json({
    records,
    summary: {
      totalPreparedKg,
      totalConsumedKg,
      totalWastedKg,
      averageDailyWasteKg,
      distinctDays: dailyTrend.length,
      recordCount: records.length,
    },
    dailyTrend,
    weeklyTrend,
  });
});

app.post('/api/records', (req, res) => {
  const parsed = validateWasteRecordPayload(req.body ?? {});
  if (parsed.error || !parsed.data) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const d = parsed.data;
  const isDemo = req.body?.is_demo === 1 || req.body?.is_demo === true ? 1 : 0;

  const info = db
    .prepare(
      `INSERT INTO food_waste_records
       (user_id, date, provider, food_category, prepared_kg, consumed_kg, wasted_kg, adjustment_note, is_demo)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(d.date, d.provider, d.food_category, d.prepared_kg, d.consumed_kg, d.wasted_kg, d.adjustment_note, isDemo);

  const created = db.prepare('SELECT * FROM food_waste_records WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json(created);
});

app.put('/api/records/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid record ID.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM food_waste_records WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Record not found.' });
    return;
  }

  const parsed = validateWasteRecordPayload(req.body ?? {});
  if (parsed.error || !parsed.data) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const d = parsed.data;

  db.prepare(
    `UPDATE food_waste_records
     SET date = ?, provider = ?, food_category = ?, prepared_kg = ?, consumed_kg = ?, wasted_kg = ?,
         adjustment_note = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(d.date, d.provider, d.food_category, d.prepared_kg, d.consumed_kg, d.wasted_kg, d.adjustment_note, id);

  const updated = db.prepare('SELECT * FROM food_waste_records WHERE id = ?').get(id);
  res.json(updated);
});

app.delete('/api/records/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid record ID.' });
    return;
  }
  const result = db.prepare('DELETE FROM food_waste_records WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Record not found.' });
    return;
  }
  res.json({ deleted: true, id });
});

// Demo Data Controls
app.post('/api/demo/load', (req, res) => {
  const mode = req.body?.mode === '21day' ? '21day' : '7day';
  const result = loadDemoDataset(mode);
  res.json(result);
});

app.delete('/api/demo', (_req, res) => {
  const removed = clearDemoDataset();
  res.json({ removed });
});

// Fourier Series Analysis & Prediction (Module 2)
app.get('/api/fourier/analyze', (req, res) => {
  const source = parseSourceFilter(req.query.source);
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
  const harmonics = req.query.harmonics ? Number(req.query.harmonics) : 3;
  const periodMode: PeriodMode = req.query.periodMode === 'weekly' ? 'weekly' : 'window';
  const forecastDays = req.query.forecastDays ? Number(req.query.forecastDays) : 7;

  const records = queryFilteredRecords({ startDate, endDate, source });
  const analysis = runFourierAnalysis(records, {
    requestedHarmonics: harmonics,
    periodMode,
    forecastDays,
  });

  res.json(analysis);
});

app.post('/api/predictions', (req, res) => {
  const source = parseSourceFilter(req.body?.source);
  const startDate = typeof req.body?.startDate === 'string' ? req.body.startDate : undefined;
  const endDate = typeof req.body?.endDate === 'string' ? req.body.endDate : undefined;
  const harmonics = req.body?.harmonics ? Number(req.body.harmonics) : 3;
  const periodMode: PeriodMode = req.body?.periodMode === 'weekly' ? 'weekly' : 'window';
  const forecastDays = req.body?.forecastDays ? Number(req.body.forecastDays) : 7;

  const records = queryFilteredRecords({ startDate, endDate, source });
  const analysis = runFourierAnalysis(records, {
    requestedHarmonics: harmonics,
    periodMode,
    forecastDays,
  });

  if (analysis.isInsufficientData && analysis.observationCount < 3) {
    res.status(400).json({ error: analysis.insufficientDataWarning ?? 'Insufficient data for prediction.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO predictions (
        user_id, period_days, harmonics, observation_count, a0,
        coefficients_json, mae, rmse, validation_note, forecast_json, is_demo
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      analysis.periodDays,
      analysis.selectedHarmonics,
      analysis.observationCount,
      analysis.a0,
      JSON.stringify(analysis.coefficients),
      analysis.validation.mae,
      analysis.validation.rmse,
      analysis.validation.message,
      JSON.stringify(analysis.forecastSeries),
      analysis.hasDemoData && !analysis.hasActualData ? 1 : 0
    );

  const saved = db.prepare('SELECT * FROM predictions WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ prediction: saved, analysis });
});

app.get('/api/predictions', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM predictions ORDER BY created_at DESC, id DESC LIMIT 30')
    .all() as unknown as PredictionRecord[];
  res.json(rows);
});

// Donation Centres CRUD (Module 3)
function validateCentrePayload(body: Record<string, unknown>): {
  error?: string;
  data?: {
    name: string;
    location: string;
    contact: string;
    accepted_categories: string;
    required_kg: number;
    max_capacity_kg: number;
    available_capacity_kg: number;
    distance_km: number;
  };
} {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const location = typeof body.location === 'string' ? body.location.trim() : '';
  const contact = typeof body.contact === 'string' ? body.contact.trim() : '';
  const accepted_categories =
    typeof body.accepted_categories === 'string' ? body.accepted_categories.trim() : '';
  const required_kg = Number(body.required_kg);
  const max_capacity_kg = Number(body.max_capacity_kg);
  const available_capacity_kg = Number(body.available_capacity_kg);
  const distance_km = Number(body.distance_km);

  if (!name || !location || !contact || !accepted_categories) {
    return { error: 'Centre name, location, contact, and accepted categories are required.' };
  }
  if (
    !Number.isFinite(required_kg) ||
    !Number.isFinite(max_capacity_kg) ||
    !Number.isFinite(available_capacity_kg) ||
    !Number.isFinite(distance_km)
  ) {
    return { error: 'Capacity, requirement, and distance values must be valid numbers.' };
  }
  if (required_kg < 0 || available_capacity_kg < 0 || distance_km < 0 || max_capacity_kg <= 0) {
    return { error: 'Capacity and distance values must be non-negative (max capacity > 0).' };
  }
  if (available_capacity_kg > max_capacity_kg) {
    return { error: 'Available capacity cannot exceed maximum capacity.' };
  }

  return {
    data: {
      name,
      location,
      contact,
      accepted_categories,
      required_kg: Number(required_kg.toFixed(2)),
      max_capacity_kg: Number(max_capacity_kg.toFixed(2)),
      available_capacity_kg: Number(available_capacity_kg.toFixed(2)),
      distance_km: Number(distance_km.toFixed(2)),
    },
  };
}

app.get('/api/centres', (_req, res) => {
  const centres = db
    .prepare('SELECT * FROM donation_centres ORDER BY distance_km ASC, id ASC')
    .all() as unknown as DonationCentre[];
  res.json(centres);
});

app.post('/api/centres', (req, res) => {
  const parsed = validateCentrePayload(req.body ?? {});
  if (parsed.error || !parsed.data) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const d = parsed.data;
  const info = db
    .prepare(
      `INSERT INTO donation_centres
       (name, location, contact, accepted_categories, required_kg, max_capacity_kg, available_capacity_kg, distance_km)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      d.name,
      d.location,
      d.contact,
      d.accepted_categories,
      d.required_kg,
      d.max_capacity_kg,
      d.available_capacity_kg,
      d.distance_km
    );
  const created = db.prepare('SELECT * FROM donation_centres WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json(created);
});

app.put('/api/centres/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid centre ID.' });
    return;
  }
  const existing = db.prepare('SELECT id FROM donation_centres WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Donation centre not found.' });
    return;
  }

  const parsed = validateCentrePayload(req.body ?? {});
  if (parsed.error || !parsed.data) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const d = parsed.data;
  db.prepare(
    `UPDATE donation_centres
     SET name = ?, location = ?, contact = ?, accepted_categories = ?, required_kg = ?,
         max_capacity_kg = ?, available_capacity_kg = ?, distance_km = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    d.name,
    d.location,
    d.contact,
    d.accepted_categories,
    d.required_kg,
    d.max_capacity_kg,
    d.available_capacity_kg,
    d.distance_km,
    id
  );
  const updated = db.prepare('SELECT * FROM donation_centres WHERE id = ?').get(id);
  res.json(updated);
});

app.delete('/api/centres/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid centre ID.' });
    return;
  }
  const result = db.prepare('DELETE FROM donation_centres WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Donation centre not found.' });
    return;
  }
  res.json({ deleted: true, id });
});

// Redistribution Optimizer (Module 3)
app.post('/api/redistribution/simulate', (req, res) => {
  const surplusKg = Number(req.body?.surplusKg);
  const foodCategory = typeof req.body?.foodCategory === 'string' ? req.body.foodCategory.trim() : 'Cooked Meals';
  const safetyConfirmed = Boolean(req.body?.safetyConfirmed);

  if (!Number.isFinite(surplusKg) || surplusKg < 0) {
    res.status(400).json({ error: 'Surplus quantity must be a non-negative number.' });
    return;
  }

  const centres = db
    .prepare('SELECT * FROM donation_centres ORDER BY distance_km ASC')
    .all() as unknown as DonationCentre[];

  const plan = computeGreedyRedistributionPlan(centres, surplusKg, foodCategory, safetyConfirmed);
  res.json(plan);
});

app.post('/api/redistribution/commit', (req, res) => {
  const surplusKg = Number(req.body?.surplusKg);
  const foodCategory = typeof req.body?.foodCategory === 'string' ? req.body.foodCategory.trim() : '';
  const predictionId = req.body?.predictionId ? Number(req.body.predictionId) : null;
  const safety = (req.body?.safety ?? {}) as Partial<SafetyChecklist>;
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : null;

  if (!Number.isFinite(surplusKg) || surplusKg <= 0) {
    res.status(400).json({ error: 'Estimated surplus must be greater than 0 kg to dispatch.' });
    return;
  }
  if (!foodCategory) {
    res.status(400).json({ error: 'Food category is required.' });
    return;
  }
  if (
    !safety.hygieneConfirmed ||
    !safety.foodType?.trim() ||
    !safety.prepTime?.trim() ||
    !safety.expiryTime?.trim() ||
    !safety.storageTemp?.trim()
  ) {
    res.status(400).json({
      error:
        'Food safety verification is mandatory. Complete food type, preparation time, expiry time, storage temperature, and hygiene confirmation before committing redistribution.',
    });
    return;
  }

  const centres = db
    .prepare('SELECT * FROM donation_centres ORDER BY distance_km ASC')
    .all() as unknown as DonationCentre[];

  const plan = computeGreedyRedistributionPlan(centres, surplusKg, foodCategory, true);
  const matched = plan.allocations.filter((a) => a.allocatedKg > 0);
  if (matched.length === 0) {
    res.status(400).json({
      error: 'No suitable donation centres with available capacity matched the selected food category.',
    });
    return;
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    const insertRec = db.prepare(`
      INSERT INTO redistribution_records (
        prediction_id, centre_id, allocated_kg, surplus_input_kg, remaining_surplus_kg,
        status, food_type, prep_time, expiry_time, storage_temp, hygiene_confirmed, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);

    const updateCap = db.prepare(`
      UPDATE donation_centres
      SET available_capacity_kg = MAX(0, ROUND(available_capacity_kg - ?, 2)),
          required_kg = MAX(0, ROUND(required_kg - ?, 2)),
          updated_at = datetime('now')
      WHERE id = ?
    `);

    for (const item of matched) {
      insertRec.run(
        predictionId,
        item.centreId,
        item.allocatedKg,
        plan.surplusInputKg,
        plan.remainingSurplusKg,
        item.status,
        safety.foodType!.trim(),
        safety.prepTime!.trim(),
        safety.expiryTime!.trim(),
        safety.storageTemp!.trim(),
        notes
      );
      updateCap.run(item.allocatedKg, item.allocatedKg, item.centreId);
    }

    db.exec('COMMIT;');
    res.status(201).json({ committed: true, plan });
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
});

app.get('/api/redistribution/history', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, c.name AS centre_name, c.location AS centre_location, c.distance_km
       FROM redistribution_records r
       JOIN donation_centres c ON c.id = r.centre_id
       ORDER BY r.created_at DESC, r.id DESC`
    )
    .all() as unknown as RedistributionRecord[];
  res.json(rows);
});

// Dashboard Aggregation
app.get('/api/dashboard', (req, res) => {
  const source = parseSourceFilter(req.query.source);
  const harmonics = req.query.harmonics ? Number(req.query.harmonics) : 3;
  const periodMode: PeriodMode = req.query.periodMode === 'weekly' ? 'weekly' : 'window';

  const allRecords = queryFilteredRecords({ source });
  const demoCountRow = db.prepare('SELECT COUNT(*) as c FROM food_waste_records WHERE is_demo = 1').get() as {
    c: number;
  };
  const actualCountRow = db.prepare('SELECT COUNT(*) as c FROM food_waste_records WHERE is_demo = 0').get() as {
    c: number;
  };

  const totalPreparedKg = Number(allRecords.reduce((s, r) => s + r.prepared_kg, 0).toFixed(2));
  const totalConsumedKg = Number(allRecords.reduce((s, r) => s + r.consumed_kg, 0).toFixed(2));
  const totalWastedKg = Number(allRecords.reduce((s, r) => s + r.wasted_kg, 0).toFixed(2));
  const wastePercentage =
    totalPreparedKg > 0 ? Number(((totalWastedKg / totalPreparedKg) * 100).toFixed(1)) : 0;

  const fourierAnalysis = runFourierAnalysis(allRecords, {
    requestedHarmonics: harmonics,
    periodMode,
    forecastDays: 7,
  });

  const averageDailyWasteKg = fourierAnalysis.historicalAverageKg;

  const redistRow = db
    .prepare('SELECT COALESCE(SUM(allocated_kg), 0) as total FROM redistribution_records')
    .get() as { total: number };
  const centresRow = db.prepare('SELECT COUNT(*) as c FROM donation_centres').get() as { c: number };
  const recentAllocations = db
    .prepare(
      `SELECT r.*, c.name AS centre_name, c.location AS centre_location, c.distance_km
       FROM redistribution_records r
       JOIN donation_centres c ON c.id = r.centre_id
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 8`
    )
    .all() as unknown as RedistributionRecord[];

  res.json({
    totalPreparedKg,
    totalConsumedKg,
    totalWastedKg,
    averageDailyWasteKg,
    wastePercentage,
    recordCount: allRecords.length,
    demoRecordCount: demoCountRow.c,
    actualRecordCount: actualCountRow.c,
    totalRedistributedKg: Number(Number(redistRow.total).toFixed(2)),
    activeCentresCount: centresRow.c,
    fourierAnalysis,
    recentAllocations,
  });
});

// Reports Aggregation
app.get('/api/reports', (req, res) => {
  const source = parseSourceFilter(req.query.source);
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
  const harmonics = req.query.harmonics ? Number(req.query.harmonics) : 3;

  const records = queryFilteredRecords({ startDate, endDate, source });

  const dailyMap = new Map<
    string,
    { date: string; preparedKg: number; consumedKg: number; wastedKg: number; entries: number }
  >();
  for (const r of records) {
    const cur = dailyMap.get(r.date) ?? {
      date: r.date,
      preparedKg: 0,
      consumedKg: 0,
      wastedKg: 0,
      entries: 0,
    };
    cur.preparedKg = Number((cur.preparedKg + r.prepared_kg).toFixed(2));
    cur.consumedKg = Number((cur.consumedKg + r.consumed_kg).toFixed(2));
    cur.wastedKg = Number((cur.wastedKg + r.wasted_kg).toFixed(2));
    cur.entries += 1;
    dailyMap.set(r.date, cur);
  }
  const dailyReport = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  const weeklyMap = new Map<
    string,
    { weekStart: string; preparedKg: number; consumedKg: number; wastedKg: number; days: number }
  >();
  for (const d of dailyReport) {
    const [y, m, day] = d.date.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, day));
    const dow = dt.getUTCDay();
    dt.setUTCDate(dt.getUTCDate() + (dow === 0 ? -6 : 1 - dow));
    const weekStart = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;
    const cur = weeklyMap.get(weekStart) ?? {
      weekStart,
      preparedKg: 0,
      consumedKg: 0,
      wastedKg: 0,
      days: 0,
    };
    cur.preparedKg = Number((cur.preparedKg + d.preparedKg).toFixed(2));
    cur.consumedKg = Number((cur.consumedKg + d.consumedKg).toFixed(2));
    cur.wastedKg = Number((cur.wastedKg + d.wastedKg).toFixed(2));
    cur.days += 1;
    weeklyMap.set(weekStart, cur);
  }
  const weeklyReport = Array.from(weeklyMap.values()).sort((a, b) => a.weekStart.localeCompare(b.weekStart));

  const monthlyMap = new Map<
    string,
    { month: string; preparedKg: number; consumedKg: number; wastedKg: number; days: number }
  >();
  for (const d of dailyReport) {
    const month = d.date.slice(0, 7);
    const cur = monthlyMap.get(month) ?? {
      month,
      preparedKg: 0,
      consumedKg: 0,
      wastedKg: 0,
      days: 0,
    };
    cur.preparedKg = Number((cur.preparedKg + d.preparedKg).toFixed(2));
    cur.consumedKg = Number((cur.consumedKg + d.consumedKg).toFixed(2));
    cur.wastedKg = Number((cur.wastedKg + d.wastedKg).toFixed(2));
    cur.days += 1;
    monthlyMap.set(month, cur);
  }
  const monthlyReport = Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month));

  const fourierReport = runFourierAnalysis(records, {
    requestedHarmonics: harmonics,
    periodMode: 'window',
    forecastDays: 7,
  });

  const savedPredictions = db
    .prepare('SELECT * FROM predictions ORDER BY created_at DESC, id DESC LIMIT 20')
    .all() as unknown as PredictionRecord[];

  const redistributionReport = db
    .prepare(
      `SELECT r.*, c.name AS centre_name, c.location AS centre_location, c.distance_km
       FROM redistribution_records r
       JOIN donation_centres c ON c.id = r.centre_id
       ORDER BY r.created_at DESC, r.id DESC`
    )
    .all() as unknown as RedistributionRecord[];

  res.json({
    dailyReport,
    weeklyReport,
    monthlyReport,
    fourierReport,
    savedPredictions,
    redistributionReport,
  });
});

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FoodWise server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
