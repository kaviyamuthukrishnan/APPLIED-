export type DataSourceFilter = 'all' | 'actual' | 'demo';

export type PeriodMode = 'window' | 'weekly';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  role: string;
  organization: string;
  created_at: string;
}

export interface FoodWasteRecord {
  id: number;
  user_id: number;
  date: string;
  provider: string;
  food_category: string;
  prepared_kg: number;
  consumed_kg: number;
  wasted_kg: number;
  adjustment_note: string | null;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

export interface DonationCentre {
  id: number;
  name: string;
  location: string;
  contact: string;
  accepted_categories: string;
  required_kg: number;
  max_capacity_kg: number;
  available_capacity_kg: number;
  distance_km: number;
  created_at: string;
  updated_at: string;
}

export interface FourierCoefficient {
  harmonic: number;
  an: number;
  bn: number;
  amplitude: number;
  phaseRad: number;
  energySharePct: number;
  isNyquist: boolean;
  periodDays: number;
}

export interface HarmonicWaveSeries {
  harmonic: number;
  label: string;
  sineValues: number[];
  cosineValues: number[];
}

export interface HistoricalPoint {
  index: number;
  date: string;
  dayName: string;
  actualWasteKg: number;
  reconstructedKg: number;
  residualKg: number;
  isInterpolated: boolean;
}

export interface ForecastPoint {
  step: number;
  index: number;
  date: string;
  dayName: string;
  predictedKg: number;
  rawModelValue: number;
}

export interface HoldoutComparisonRow {
  date: string;
  actualKg: number;
  predictedKg: number;
  absoluteErrorKg: number;
}

export interface HoldoutValidationResult {
  sufficient: boolean;
  message: string;
  trainCount: number;
  holdoutCount: number;
  mae: number | null;
  rmse: number | null;
  rows: HoldoutComparisonRow[];
}

export interface FourierAnalysisResult {
  observationCount: number;
  rawRecordCount: number;
  missingDatesFilled: number;
  periodMode: PeriodMode;
  periodDays: number;
  selectedHarmonics: number;
  maxHarmonics: number;
  isInsufficientData: boolean;
  insufficientDataWarning: string | null;
  hasDemoData: boolean;
  hasActualData: boolean;
  a0: number;
  historicalAverageKg: number;
  coefficients: FourierCoefficient[];
  historicalSeries: HistoricalPoint[];
  harmonicWaves: HarmonicWaveSeries[];
  forecastSeries: ForecastPoint[];
  nextDayPredictionKg: number;
  nextDayDate: string | null;
  totalPredictedHorizonKg: number;
  estimatedSurplusKg: number;
  validation: HoldoutValidationResult;
  methodologyNote: string;
}

export interface PredictionRecord {
  id: number;
  user_id: number;
  created_at: string;
  period_days: number;
  harmonics: number;
  observation_count: number;
  a0: number;
  coefficients_json: string;
  mae: number | null;
  rmse: number | null;
  validation_note: string;
  forecast_json: string;
  is_demo: number;
}

export interface SafetyChecklist {
  foodType: string;
  prepTime: string;
  expiryTime: string;
  storageTemp: string;
  hygieneConfirmed: boolean;
}

export interface RedistributionAllocationItem {
  centreId: number;
  centreName: string;
  location: string;
  contact: string;
  acceptedCategories: string;
  distanceKm: number;
  requiredKg: number;
  availableCapacityKg: number;
  maxCapacityKg: number;
  suitabilityScore: number;
  allocatedKg: number;
  status: 'Allocated' | 'Partial Allocation' | 'Category Mismatch' | 'Capacity Full' | 'Surplus Exhausted';
}

export interface RedistributionPlanResponse {
  surplusInputKg: number;
  foodCategory: string;
  safetyConfirmed: boolean;
  totalAllocatedKg: number;
  remainingSurplusKg: number;
  allocations: RedistributionAllocationItem[];
}

export interface RedistributionRecord {
  id: number;
  prediction_id: number | null;
  centre_id: number;
  centre_name?: string;
  centre_location?: string;
  distance_km?: number;
  allocated_kg: number;
  surplus_input_kg: number;
  remaining_surplus_kg: number;
  status: string;
  food_type: string;
  prep_time: string;
  expiry_time: string;
  storage_temp: string;
  hygiene_confirmed: number;
  notes: string | null;
  created_at: string;
}

export interface DashboardSummary {
  totalPreparedKg: number;
  totalConsumedKg: number;
  totalWastedKg: number;
  averageDailyWasteKg: number;
  wastePercentage: number;
  recordCount: number;
  demoRecordCount: number;
  actualRecordCount: number;
  totalRedistributedKg: number;
  activeCentresCount: number;
  fourierAnalysis: FourierAnalysisResult;
  recentAllocations: RedistributionRecord[];
}
