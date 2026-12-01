import type {
  DashboardSummary,
  DataSourceFilter,
  DonationCentre,
  FoodWasteRecord,
  FourierAnalysisResult,
  PeriodMode,
  PredictionRecord,
  RedistributionPlanResponse,
  RedistributionRecord,
  SafetyChecklist,
  UserProfile,
} from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getUser: () => request<UserProfile>('/api/user'),

  getDashboard: (params: { source?: DataSourceFilter; harmonics?: number; periodMode?: PeriodMode } = {}) => {
    const qs = new URLSearchParams();
    if (params.source) qs.set('source', params.source);
    if (params.harmonics) qs.set('harmonics', String(params.harmonics));
    if (params.periodMode) qs.set('periodMode', params.periodMode);
    return request<DashboardSummary>(`/api/dashboard?${qs.toString()}`);
  },

  getRecords: (params: {
    source?: DataSourceFilter;
    startDate?: string;
    endDate?: string;
    search?: string;
  } = {}) => {
    const qs = new URLSearchParams();
    if (params.source) qs.set('source', params.source);
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.search) qs.set('search', params.search);
    return request<{
      records: FoodWasteRecord[];
      summary: {
        totalPreparedKg: number;
        totalConsumedKg: number;
        totalWastedKg: number;
        averageDailyWasteKg: number;
        distinctDays: number;
        recordCount: number;
      };
      dailyTrend: Array<{ date: string; preparedKg: number; consumedKg: number; wastedKg: number }>;
      weeklyTrend: Array<{ weekStart: string; wastedKg: number; preparedKg: number; consumedKg: number }>;
    }>(`/api/records?${qs.toString()}`);
  },

  createRecord: (payload: {
    date: string;
    provider: string;
    food_category: string;
    prepared_kg: number;
    consumed_kg: number;
    wasted_kg: number;
    adjustment_note?: string;
  }) =>
    request<FoodWasteRecord>('/api/records', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRecord: (
    id: number,
    payload: {
      date: string;
      provider: string;
      food_category: string;
      prepared_kg: number;
      consumed_kg: number;
      wasted_kg: number;
      adjustment_note?: string;
    }
  ) =>
    request<FoodWasteRecord>(`/api/records/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteRecord: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/api/records/${id}`, {
      method: 'DELETE',
    }),

  loadDemo: (mode: '7day' | '21day') =>
    request<{ inserted: number; mode: '7day' | '21day' }>('/api/demo/load', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),

  clearDemo: () =>
    request<{ removed: number }>('/api/demo', {
      method: 'DELETE',
    }),

  analyzeFourier: (params: {
    source?: DataSourceFilter;
    startDate?: string;
    endDate?: string;
    harmonics?: number;
    periodMode?: PeriodMode;
    forecastDays?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.source) qs.set('source', params.source);
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.harmonics) qs.set('harmonics', String(params.harmonics));
    if (params.periodMode) qs.set('periodMode', params.periodMode);
    if (params.forecastDays) qs.set('forecastDays', String(params.forecastDays));
    return request<FourierAnalysisResult>(`/api/fourier/analyze?${qs.toString()}`);
  },

  savePrediction: (payload: {
    source?: DataSourceFilter;
    startDate?: string;
    endDate?: string;
    harmonics?: number;
    periodMode?: PeriodMode;
    forecastDays?: number;
  }) =>
    request<{ prediction: PredictionRecord; analysis: FourierAnalysisResult }>('/api/predictions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPredictions: () => request<PredictionRecord[]>('/api/predictions'),

  getCentres: () => request<DonationCentre[]>('/api/centres'),

  createCentre: (payload: Omit<DonationCentre, 'id' | 'created_at' | 'updated_at'>) =>
    request<DonationCentre>('/api/centres', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCentre: (id: number, payload: Omit<DonationCentre, 'id' | 'created_at' | 'updated_at'>) =>
    request<DonationCentre>(`/api/centres/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteCentre: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/api/centres/${id}`, {
      method: 'DELETE',
    }),

  simulateRedistribution: (payload: {
    surplusKg: number;
    foodCategory: string;
    safetyConfirmed: boolean;
  }) =>
    request<RedistributionPlanResponse>('/api/redistribution/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  commitRedistribution: (payload: {
    surplusKg: number;
    foodCategory: string;
    predictionId?: number | null;
    safety: SafetyChecklist;
    notes?: string;
  }) =>
    request<{ committed: boolean; plan: RedistributionPlanResponse }>('/api/redistribution/commit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getRedistributionHistory: () => request<RedistributionRecord[]>('/api/redistribution/history'),

  getReports: (params: {
    source?: DataSourceFilter;
    startDate?: string;
    endDate?: string;
    harmonics?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.source) qs.set('source', params.source);
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.harmonics) qs.set('harmonics', String(params.harmonics));
    return request<{
      dailyReport: Array<{ date: string; preparedKg: number; consumedKg: number; wastedKg: number; entries: number }>;
      weeklyReport: Array<{ weekStart: string; preparedKg: number; consumedKg: number; wastedKg: number; days: number }>;
      monthlyReport: Array<{ month: string; preparedKg: number; consumedKg: number; wastedKg: number; days: number }>;
      fourierReport: FourierAnalysisResult;
      savedPredictions: PredictionRecord[];
      redistributionReport: RedistributionRecord[];
    }>(`/api/reports?${qs.toString()}`);
  },
};
