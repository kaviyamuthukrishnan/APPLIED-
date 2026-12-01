import type {
  FoodWasteRecord,
  FourierAnalysisResult,
  FourierCoefficient,
  ForecastPoint,
  HarmonicWaveSeries,
  HistoricalPoint,
  HoldoutComparisonRow,
  HoldoutValidationResult,
  PeriodMode,
} from '../src/types.ts';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseISODateUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUTCDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysUTC(dateStr: string, days: number): string {
  const dt = parseISODateUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUTCDate(dt);
}

function getDayName(dateStr: string): string {
  const dt = parseISODateUTC(dateStr);
  return DAY_NAMES[dt.getUTCDay()];
}

interface DailySample {
  date: string;
  wasteKg: number;
  isInterpolated: boolean;
}

/**
 * Aggregates records per calendar day and ensures equally spaced daily observations
 * via linear interpolation across any missing intermediate dates.
 */
function buildEquallySpacedSeries(records: FoodWasteRecord[]): {
  samples: DailySample[];
  missingDatesFilled: number;
} {
  if (records.length === 0) {
    return { samples: [], missingDatesFilled: 0 };
  }

  const dailyTotals = new Map<string, number>();
  for (const r of records) {
    dailyTotals.set(r.date, (dailyTotals.get(r.date) ?? 0) + Number(r.wasted_kg));
  }

  const sortedDates = Array.from(dailyTotals.keys()).sort();
  if (sortedDates.length === 1) {
    const onlyDate = sortedDates[0];
    return {
      samples: [{ date: onlyDate, wasteKg: Number(dailyTotals.get(onlyDate)!.toFixed(4)), isInterpolated: false }],
      missingDatesFilled: 0,
    };
  }

  const firstDate = sortedDates[0];
  const lastDate = sortedDates[sortedDates.length - 1];
  const startMs = parseISODateUTC(firstDate).getTime();
  const endMs = parseISODateUTC(lastDate).getTime();
  const totalDays = Math.round((endMs - startMs) / 86_400_000) + 1;

  // Cap unreasonable multi-year gap resampling while keeping typical ranges exact
  const samples: DailySample[] = [];
  let missingDatesFilled = 0;

  if (totalDays > 366) {
    // Fallback to observed sorted dates if span exceeds 1 year
    for (const d of sortedDates) {
      samples.push({
        date: d,
        wasteKg: Number(dailyTotals.get(d)!.toFixed(4)),
        isInterpolated: false,
      });
    }
    return { samples, missingDatesFilled: 0 };
  }

  // Build dense grid with linear interpolation for missing intermediate days
  const observedIndices: number[] = [];
  const rawDates: string[] = [];
  for (let i = 0; i < totalDays; i++) {
    const dStr = addDaysUTC(firstDate, i);
    rawDates.push(dStr);
    if (dailyTotals.has(dStr)) {
      observedIndices.push(i);
    }
  }

  let obsPtr = 0;
  for (let i = 0; i < totalDays; i++) {
    const dStr = rawDates[i];
    if (dailyTotals.has(dStr)) {
      samples.push({
        date: dStr,
        wasteKg: Number(dailyTotals.get(dStr)!.toFixed(4)),
        isInterpolated: false,
      });
      while (obsPtr < observedIndices.length - 1 && observedIndices[obsPtr + 1] <= i) {
        obsPtr++;
      }
    } else {
      const leftIdx = observedIndices[obsPtr];
      const rightIdx = observedIndices[Math.min(obsPtr + 1, observedIndices.length - 1)];
      const leftVal = dailyTotals.get(rawDates[leftIdx])!;
      const rightVal = dailyTotals.get(rawDates[rightIdx])!;
      const ratio = rightIdx === leftIdx ? 0 : (i - leftIdx) / (rightIdx - leftIdx);
      const interp = leftVal + ratio * (rightVal - leftVal);
      samples.push({
        date: dStr,
        wasteKg: Number(interp.toFixed(4)),
        isInterpolated: true,
      });
      missingDatesFilled++;
    }
  }

  return { samples, missingDatesFilled };
}

interface ComputedDFT {
  a0: number;
  periodDays: number;
  harmonicsUsed: number;
  maxHarmonics: number;
  coefficients: FourierCoefficient[];
}

/**
 * Exact Discrete Fourier Series on equally spaced observations y[0..L-1]:
 *   A0 = (1/L) * sum(y[j])
 *   An = (2/L) * sum(y[j] * cos(2*pi*n*j/L))   (or 1/L at Nyquist n = L/2 for even L)
 *   Bn = (2/L) * sum(y[j] * sin(2*pi*n*j/L))   (0 at Nyquist n = L/2 for even L)
 */
function computeExactDiscreteFourier(values: number[], requestedHarmonics: number): ComputedDFT {
  const L = values.length;
  const maxHarmonics = Math.max(0, Math.floor(L / 2));
  const harmonicsUsed = Math.max(0, Math.min(requestedHarmonics, maxHarmonics));

  const a0 = L > 0 ? values.reduce((acc, v) => acc + v, 0) / L : 0;

  const rawCoeffs: Array<{
    harmonic: number;
    an: number;
    bn: number;
    amplitude: number;
    phaseRad: number;
    isNyquist: boolean;
  }> = [];

  for (let n = 1; n <= harmonicsUsed; n++) {
    const isNyquist = L % 2 === 0 && n === L / 2;
    let sumCos = 0;
    let sumSin = 0;
    for (let j = 0; j < L; j++) {
      const angle = (2 * Math.PI * n * j) / L;
      sumCos += values[j] * Math.cos(angle);
      sumSin += values[j] * Math.sin(angle);
    }

    const scale = isNyquist ? 1 / L : 2 / L;
    const an = sumCos * scale;
    const bn = isNyquist ? 0 : sumSin * scale;
    const amplitude = Math.sqrt(an * an + bn * bn);
    const phaseRad = Math.atan2(bn, an);

    rawCoeffs.push({
      harmonic: n,
      an: Number(an.toFixed(6)),
      bn: Number(bn.toFixed(6)),
      amplitude: Number(amplitude.toFixed(6)),
      phaseRad: Number(phaseRad.toFixed(6)),
      isNyquist,
    });
  }

  // Energy across selected harmonics using Parseval variance contribution
  const totalEnergy = rawCoeffs.reduce((acc, c) => {
    const weight = c.isNyquist ? 1 : 0.5;
    return acc + weight * (c.an * c.an + c.bn * c.bn);
  }, 0);

  const coefficients: FourierCoefficient[] = rawCoeffs.map((c) => {
    const weight = c.isNyquist ? 1 : 0.5;
    const harmonicEnergy = weight * (c.an * c.an + c.bn * c.bn);
    const energySharePct = totalEnergy > 1e-9 ? Number(((harmonicEnergy / totalEnergy) * 100).toFixed(2)) : 0;
    return {
      ...c,
      energySharePct,
      periodDays: Number((L / c.harmonic).toFixed(2)),
    };
  });

  return {
    a0: Number(a0.toFixed(6)),
    periodDays: L,
    harmonicsUsed,
    maxHarmonics,
    coefficients,
  };
}

function evaluateFourierAt(x: number, a0: number, periodDays: number, coefficients: FourierCoefficient[]): number {
  let y = a0;
  for (const c of coefficients) {
    const angle = (2 * Math.PI * c.harmonic * x) / periodDays;
    y += c.an * Math.cos(angle) + c.bn * Math.sin(angle);
  }
  return y;
}

/**
 * Computes weekly folded averages y_w[0..6] aligned to the starting observation phase j % 7
 * when PeriodMode === 'weekly' and N >= 7.
 */
function buildWeeklyFoldedValues(values: number[]): number[] {
  const sums = new Array(7).fill(0);
  const counts = new Array(7).fill(0);
  for (let j = 0; j < values.length; j++) {
    const bucket = j % 7;
    sums[bucket] += values[j];
    counts[bucket] += 1;
  }
  return sums.map((s, idx) => (counts[idx] > 0 ? s / counts[idx] : 0));
}

function runTimeOrderedValidation(
  samples: DailySample[],
  requestedHarmonics: number,
  periodMode: PeriodMode
): HoldoutValidationResult {
  const N = samples.length;
  if (N < 10) {
    return {
      sufficient: false,
      message: 'Not enough historical data for reliable validation.',
      trainCount: N,
      holdoutCount: 0,
      mae: null,
      rmse: null,
      rows: [],
    };
  }

  const holdoutCount = Math.max(3, Math.floor(N * 0.25));
  const trainCount = N - holdoutCount;
  if (trainCount < 7) {
    return {
      sufficient: false,
      message: 'Not enough historical data for reliable validation.',
      trainCount,
      holdoutCount,
      mae: null,
      rmse: null,
      rows: [],
    };
  }

  const trainValues = samples.slice(0, trainCount).map((s) => s.wasteKg);
  const basisValues = periodMode === 'weekly' ? buildWeeklyFoldedValues(trainValues) : trainValues;
  const dft = computeExactDiscreteFourier(basisValues, requestedHarmonics);

  const rows: HoldoutComparisonRow[] = [];
  let sumAbsErr = 0;
  let sumSqErr = 0;

  for (let idx = trainCount; idx < N; idx++) {
    const rawPred = evaluateFourierAt(idx, dft.a0, dft.periodDays, dft.coefficients);
    const predictedKg = Number(Math.max(0, rawPred).toFixed(3));
    const actualKg = Number(samples[idx].wasteKg.toFixed(3));
    const absErr = Number(Math.abs(actualKg - predictedKg).toFixed(3));
    sumAbsErr += absErr;
    sumSqErr += absErr * absErr;
    rows.push({
      date: samples[idx].date,
      actualKg,
      predictedKg,
      absoluteErrorKg: absErr,
    });
  }

  const mae = Number((sumAbsErr / holdoutCount).toFixed(3));
  const rmse = Number(Math.sqrt(sumSqErr / holdoutCount).toFixed(3));

  return {
    sufficient: true,
    message: `Time-ordered holdout validation trained on first ${trainCount} days and evaluated on last ${holdoutCount} consecutive days.`,
    trainCount,
    holdoutCount,
    mae,
    rmse,
    rows,
  };
}

export function runFourierAnalysis(
  records: FoodWasteRecord[],
  options: {
    requestedHarmonics?: number;
    periodMode?: PeriodMode;
    forecastDays?: number;
  } = {}
): FourierAnalysisResult {
  const periodMode: PeriodMode = options.periodMode === 'weekly' ? 'weekly' : 'window';
  const forecastDays = Math.max(1, Math.min(30, Math.round(options.forecastDays ?? 7)));
  const requestedHarmonicsInput = Math.max(1, Math.round(options.requestedHarmonics ?? 3));

  const hasDemoData = records.some((r) => r.is_demo === 1);
  const hasActualData = records.some((r) => r.is_demo === 0);

  const { samples, missingDatesFilled } = buildEquallySpacedSeries(records);
  const N = samples.length;

  if (N < 3) {
    return {
      observationCount: N,
      rawRecordCount: records.length,
      missingDatesFilled,
      periodMode,
      periodDays: N,
      selectedHarmonics: 0,
      maxHarmonics: 0,
      isInsufficientData: true,
      insufficientDataWarning:
        'At least 3 equally spaced daily observations are required for Discrete Fourier Series decomposition.',
      hasDemoData,
      hasActualData,
      a0: N > 0 ? Number((samples.reduce((s, x) => s + x.wasteKg, 0) / N).toFixed(4)) : 0,
      historicalAverageKg: N > 0 ? Number((samples.reduce((s, x) => s + x.wasteKg, 0) / N).toFixed(3)) : 0,
      coefficients: [],
      historicalSeries: samples.map((s, idx) => ({
        index: idx,
        date: s.date,
        dayName: getDayName(s.date),
        actualWasteKg: Number(s.wasteKg.toFixed(3)),
        reconstructedKg: Number(s.wasteKg.toFixed(3)),
        residualKg: 0,
        isInterpolated: s.isInterpolated,
      })),
      harmonicWaves: [],
      forecastSeries: [],
      nextDayPredictionKg: 0,
      nextDayDate: null,
      totalPredictedHorizonKg: 0,
      estimatedSurplusKg: 0,
      validation: {
        sufficient: false,
        message: 'Not enough historical data for reliable validation.',
        trainCount: N,
        holdoutCount: 0,
        mae: null,
        rmse: null,
        rows: [],
      },
      methodologyNote: 'Insufficient observations to construct periodic trigonometric harmonics.',
    };
  }

  const effectivePeriodMode: PeriodMode = periodMode === 'weekly' && N >= 7 ? 'weekly' : 'window';
  const rawValues = samples.map((s) => s.wasteKg);
  const basisValues = effectivePeriodMode === 'weekly' ? buildWeeklyFoldedValues(rawValues) : rawValues;

  const dft = computeExactDiscreteFourier(basisValues, requestedHarmonicsInput);

  // Build individual sine and cosine component series over the historical timeline
  const harmonicWaves: HarmonicWaveSeries[] = dft.coefficients.map((c) => {
    const sineValues: number[] = [];
    const cosineValues: number[] = [];
    for (let j = 0; j < N; j++) {
      const angle = (2 * Math.PI * c.harmonic * j) / dft.periodDays;
      cosineValues.push(Number((c.an * Math.cos(angle)).toFixed(4)));
      sineValues.push(Number((c.bn * Math.sin(angle)).toFixed(4)));
    }
    return {
      harmonic: c.harmonic,
      label: c.isNyquist ? `Harmonic ${c.harmonic} (Nyquist)` : `Harmonic ${c.harmonic} (T=${c.periodDays}d)`,
      sineValues,
      cosineValues,
    };
  });

  const historicalSeries: HistoricalPoint[] = samples.map((s, j) => {
    const reconstructed = evaluateFourierAt(j, dft.a0, dft.periodDays, dft.coefficients);
    return {
      index: j,
      date: s.date,
      dayName: getDayName(s.date),
      actualWasteKg: Number(s.wasteKg.toFixed(3)),
      reconstructedKg: Number(reconstructed.toFixed(3)),
      residualKg: Number((s.wasteKg - reconstructed).toFixed(3)),
      isInterpolated: s.isInterpolated,
    };
  });

  const lastDate = samples[N - 1].date;
  const forecastSeries: ForecastPoint[] = [];
  for (let step = 1; step <= forecastDays; step++) {
    const idx = N - 1 + step;
    const fDate = addDaysUTC(lastDate, step);
    const rawVal = evaluateFourierAt(idx, dft.a0, dft.periodDays, dft.coefficients);
    const predictedKg = Number(Math.max(0, rawVal).toFixed(3));
    forecastSeries.push({
      step,
      index: idx,
      date: fDate,
      dayName: getDayName(fDate),
      predictedKg,
      rawModelValue: Number(rawVal.toFixed(3)),
    });
  }

  const nextDayPredictionKg = forecastSeries[0]?.predictedKg ?? 0;
  const nextDayDate = forecastSeries[0]?.date ?? null;
  const totalPredictedHorizonKg = Number(
    forecastSeries.reduce((acc, f) => acc + f.predictedKg, 0).toFixed(2)
  );

  // Estimate redistributable surplus as 65% of next-day predicted waste (representing avoidable, recoverable surplus prior to spoilage)
  const estimatedSurplusKg = Number((nextDayPredictionKg * 0.65).toFixed(2));

  const validation = runTimeOrderedValidation(samples, requestedHarmonicsInput, effectivePeriodMode);

  let insufficientDataWarning: string | null = null;
  if (N <= 7) {
    insufficientDataWarning =
      'Current series has 7 or fewer days. One week of observations illustrates the Fourier Series method but cannot establish long-term forecasting accuracy.';
  } else if (N < 14) {
    insufficientDataWarning =
      'Fewer than 14 daily observations available. Add at least two full weeks of records for stronger periodic stability.';
  }

  return {
    observationCount: N,
    rawRecordCount: records.length,
    missingDatesFilled,
    periodMode: effectivePeriodMode,
    periodDays: dft.periodDays,
    selectedHarmonics: dft.harmonicsUsed,
    maxHarmonics: dft.maxHarmonics,
    isInsufficientData: N < 7,
    insufficientDataWarning,
    hasDemoData,
    hasActualData,
    a0: dft.a0,
    historicalAverageKg: Number((rawValues.reduce((s, v) => s + v, 0) / N).toFixed(3)),
    coefficients: dft.coefficients,
    historicalSeries,
    harmonicWaves,
    forecastSeries,
    nextDayPredictionKg,
    nextDayDate,
    totalPredictedHorizonKg,
    estimatedSurplusKg,
    validation,
    methodologyNote:
      'Fourier Series extrapolation assumes historical periodic cycles repeat without abrupt external disruptions (such as holidays or sudden menu changes).',
  };
}
