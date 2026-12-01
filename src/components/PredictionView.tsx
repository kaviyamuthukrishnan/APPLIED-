import React, { useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { ArrowRight, Info, Sigma } from 'lucide-react';
import { api } from '../lib/api';
import { baseChartOptions, FOREST_PALETTE } from '../lib/chartSetup';
import type { DataSourceFilter, FourierAnalysisResult, PeriodMode, PredictionRecord } from '../types';
import type { AppRoute } from './LandingPage';

interface PredictionViewProps {
  sourceFilter: DataSourceFilter;
  harmonics: number;
  periodMode: PeriodMode;
  onSendSurplusToRedistribution: (surplusKg: number, predictionId?: number) => void;
  onNavigate: (route: AppRoute) => void;
}

export const PredictionView: React.FC<PredictionViewProps> = ({
  sourceFilter,
  harmonics,
  periodMode,
  onSendSurplusToRedistribution,
  onNavigate,
}) => {
  const [analysis, setAnalysis] = useState<FourierAnalysisResult | null>(null);
  const [history, setHistory] = useState<PredictionRecord[]>([]);
  const [forecastDays, setForecastDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [fa, preds] = await Promise.all([
        api.analyzeFourier({ source: sourceFilter, harmonics, periodMode, forecastDays }),
        api.getPredictions(),
      ]);
      setAnalysis(fa);
      setHistory(preds);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [sourceFilter, harmonics, periodMode, forecastDays]);

  const handleSaveAndProceed = async () => {
    if (!analysis) return;
    setSaving(true);
    setNotice(null);
    try {
      const saved = await api.savePrediction({
        source: sourceFilter,
        harmonics,
        periodMode,
        forecastDays,
      });
      setNotice(`Prediction #${saved.prediction.id} logged to SQLite.`);
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  if (loading || !analysis) {
    return <div className="h-80 bg-white border border-[#DCE6DF] rounded-xl animate-pulse" />;
  }

  const chartData = {
    labels: [
      ...analysis.historicalSeries.map((h) => h.date.slice(5)),
      ...analysis.forecastSeries.map((f) => `${f.date.slice(5)}*`),
    ],
    datasets: [
      {
        label: 'Historical Waste (kg)',
        data: [
          ...analysis.historicalSeries.map((h) => h.actualWasteKg),
          ...analysis.forecastSeries.map(() => null),
        ],
        borderColor: '#475569',
        backgroundColor: '#475569',
        borderWidth: 2,
        pointRadius: 3.5,
      },
      {
        label: 'Fourier Reconstruction (kg)',
        data: [
          ...analysis.historicalSeries.map((h) => h.reconstructedKg),
          ...analysis.forecastSeries.map(() => null),
        ],
        borderColor: FOREST_PALETTE.emerald,
        borderWidth: 2.5,
        pointRadius: 0,
        tension: 0.25,
      },
      {
        label: 'Predicted Upcoming Waste (kg)',
        data: [
          ...analysis.historicalSeries.map((h, idx) =>
            idx === analysis.historicalSeries.length - 1 ? h.reconstructedKg : null
          ),
          ...analysis.forecastSeries.map((f) => f.predictedKg),
        ],
        borderColor: FOREST_PALETTE.amber,
        backgroundColor: 'rgba(217, 119, 6, 0.12)',
        fill: true,
        borderWidth: 2.5,
        pointRadius: 4,
        tension: 0.25,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-semibold text-base text-[#111D16]">
            Fourier Series Food Waste Prediction
          </h2>
          <p className="text-xs text-[#5B6E62] mt-0.5">
            Forward evaluation of the reconstructed periodic model f(x) = A₀ + Σ[Aₙcos(2πnx/T) + Bₙsin(2πnx/T)]
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={forecastDays}
            onChange={(e) => setForecastDays(Number(e.target.value))}
            aria-label="Forecast horizon"
            className="px-3 py-1.5 text-xs border border-[#DCE6DF] rounded-lg bg-white"
          >
            <option value={3}>3-Day Forecast</option>
            <option value={7}>7-Day Forecast</option>
            <option value={14}>14-Day Forecast</option>
          </select>

          <button
            type="button"
            onClick={handleSaveAndProceed}
            disabled={saving || analysis.observationCount < 3}
            className="px-3.5 py-2 text-xs font-semibold border border-[#143D2B] text-[#143D2B] hover:bg-[#E6F4EC] rounded-lg cursor-pointer whitespace-nowrap"
          >
            {saving ? 'Saving...' : 'Record Forecast in SQLite'}
          </button>

          <button
            type="button"
            onClick={() => onSendSurplusToRedistribution(analysis.estimatedSurplusKg)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#143D2B] text-white hover:bg-[#1E7A4C] rounded-lg cursor-pointer whitespace-nowrap"
          >
            Optimize Redistribution ({analysis.estimatedSurplusKg.toFixed(2)} kg)
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {notice && (
        <div className="bg-[#E6F4EC] border border-[#A7D7BA] rounded-xl px-4 py-3 text-sm text-[#143D2B]">
          {notice}
        </div>
      )}

      {/* Key Prediction Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#143D2B] text-white rounded-xl p-4">
          <p className="text-xs text-[#A7E3C1]">Predicted Waste (Next Day)</p>
          <p className="font-mono tabular-nums text-2xl font-bold mt-1">
            {analysis.nextDayPredictionKg.toFixed(2)} kg
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
          <p className="text-xs text-[#5B6E62]">Prediction Date</p>
          <p className="font-mono tabular-nums text-lg font-semibold text-[#111D16] mt-1.5">
            {analysis.nextDayDate ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
          <p className="text-xs text-[#5B6E62]">Historical Average Waste</p>
          <p className="font-mono tabular-nums text-lg font-semibold text-[#111D16] mt-1.5">
            {analysis.historicalAverageKg.toFixed(2)} kg/day
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
          <p className="text-xs text-[#5B6E62]">Selected Harmonic Count</p>
          <p className="font-mono tabular-nums text-lg font-semibold text-[#143D2B] mt-1.5">
            N = {analysis.selectedHarmonics}
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
          <p className="text-xs text-[#5B6E62]">Prediction Period</p>
          <p className="font-mono tabular-nums text-lg font-semibold text-[#143D2B] mt-1.5">
            T = {analysis.periodDays} days
          </p>
        </div>
      </div>

      {/* Assumption Disclaimer */}
      <div className="bg-[#F2F6F3] border border-[#DCE6DF] rounded-xl p-4 flex items-start gap-3 text-xs text-[#3D5245]">
        <Info className="w-4 h-4 text-[#143D2B] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[#111D16]">Forecasting Assumption:</strong>{' '}
          {analysis.methodologyNote} Fourier Series does not guarantee exact future waste volumes when institutional attendance, weather, or menus change unexpectedly.
        </div>
      </div>

      {/* Graph + Multi-Day Forecast Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#DCE6DF] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-semibold text-sm text-[#111D16]">
              Fourier Reconstruction &amp; Forecast Trajectory
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('fourier')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E7A4C] hover:underline cursor-pointer"
            >
              <Sigma className="w-3.5 h-3.5" /> Adjust Harmonics in Lab
            </button>
          </div>
          <div className="h-72">
            <Line data={chartData} options={baseChartOptions} />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DCE6DF] rounded-xl p-5">
          <h3 className="font-display font-semibold text-sm text-[#111D16] mb-3">
            Upcoming {forecastDays}-Day Waste Schedule
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                  <th className="py-2 pr-2">Date</th>
                  <th className="py-2 px-2">Day</th>
                  <th className="py-2 px-2 text-right">Predicted Waste</th>
                  <th className="py-2 pl-2 text-right">Est. Surplus (65%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EF]">
                {analysis.forecastSeries.map((pt) => (
                  <tr key={pt.date}>
                    <td className="py-2 pr-2">{pt.date}</td>
                    <td className="py-2 px-2">{pt.dayName}</td>
                    <td className="py-2 px-2 text-right font-semibold text-[#B45309]">
                      {pt.predictedKg.toFixed(2)} kg
                    </td>
                    <td className="py-2 pl-2 text-right font-semibold text-[#143D2B]">
                      {(pt.predictedKg * 0.65).toFixed(2)} kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Saved SQLite Prediction Log */}
      <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
        <h3 className="font-display font-semibold text-sm text-[#111D16] mb-3">
          Saved Prediction Snapshots (SQLite)
        </h3>
        {history.length === 0 ? (
          <p className="text-xs text-[#5B6E62]">No prediction snapshots saved yet. Click &ldquo;Record Forecast in SQLite&rdquo; above.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 px-3">Created</th>
                  <th className="py-2 px-3">Observations</th>
                  <th className="py-2 px-3">Period (T)</th>
                  <th className="py-2 px-3">Harmonics (N)</th>
                  <th className="py-2 px-3 text-right">A₀ (kg)</th>
                  <th className="py-2 px-3 text-right">MAE / RMSE</th>
                  <th className="py-2 pl-3">Data Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EF]">
                {history.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3">#{p.id}</td>
                    <td className="py-2 px-3">{p.created_at.slice(0, 16)}</td>
                    <td className="py-2 px-3">{p.observation_count} days</td>
                    <td className="py-2 px-3">{p.period_days} days</td>
                    <td className="py-2 px-3">{p.harmonics}</td>
                    <td className="py-2 px-3 text-right">{p.a0.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right">
                      {p.mae !== null && p.rmse !== null ? `${p.mae.toFixed(2)} / ${p.rmse.toFixed(2)}` : 'Insufficient'}
                    </td>
                    <td className="py-2 pl-3">{p.is_demo === 1 ? 'Demo' : 'Actual / Mixed'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
