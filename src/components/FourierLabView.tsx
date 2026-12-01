import React, { useCallback, useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { AlertTriangle, ArrowRight, BookmarkCheck, RotateCcw, Sigma } from 'lucide-react';
import { api } from '../lib/api';
import { baseChartOptions, FOREST_PALETTE, HARMONIC_COLORS } from '../lib/chartSetup';
import type { DataSourceFilter, FourierAnalysisResult, PeriodMode } from '../types';
import type { AppRoute } from './LandingPage';

interface FourierLabViewProps {
  sourceFilter: DataSourceFilter;
  onSourceFilterChange: (source: DataSourceFilter) => void;
  harmonics: number;
  onHarmonicsChange: (h: number) => void;
  periodMode: PeriodMode;
  onPeriodModeChange: (mode: PeriodMode) => void;
  onSendSurplusToRedistribution: (surplusKg: number, predictionId?: number) => void;
  onNavigate: (route: AppRoute) => void;
}

export const FourierLabView: React.FC<FourierLabViewProps> = ({
  sourceFilter,
  onSourceFilterChange,
  harmonics,
  onHarmonicsChange,
  periodMode,
  onPeriodModeChange,
  onSendSurplusToRedistribution,
  onNavigate,
}) => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [forecastDays, setForecastDays] = useState<number>(7);
  const [analysis, setAnalysis] = useState<FourierAnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showHistoricalDataset, setShowHistoricalDataset] = useState(false);

  const fetchAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.analyzeFourier({
        source: sourceFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        harmonics,
        periodMode,
        forecastDays,
      });
      setAnalysis(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [sourceFilter, startDate, endDate, harmonics, periodMode, forecastDays]);

  useEffect(() => {
    fetchAnalysis();
  }, [fetchAnalysis]);

  const handleLoadDemo = async (mode: '7day' | '21day') => {
    setSaveMessage(null);
    await api.loadDemo(mode);
    onSourceFilterChange('all');
    if (mode === '7day') {
      onHarmonicsChange(3);
    } else {
      onHarmonicsChange(4);
    }
    await fetchAnalysis();
  };

  const handleSavePrediction = async () => {
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await api.savePrediction({
        source: sourceFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        harmonics,
        periodMode,
        forecastDays,
      });
      setSaveMessage(
        `Saved Fourier prediction snapshot #${res.prediction.id} to SQLite (N=${res.analysis.selectedHarmonics} harmonics, Next day: ${res.analysis.nextDayPredictionKg.toFixed(2)} kg).`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDispatchSurplus = async () => {
    if (!analysis) return;
    try {
      const res = await api.savePrediction({
        source: sourceFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        harmonics,
        periodMode,
        forecastDays,
      });
      onSendSurplusToRedistribution(res.analysis.estimatedSurplusKg, res.prediction.id);
    } catch {
      onSendSurplusToRedistribution(analysis.estimatedSurplusKg);
    }
  };

  const maxH = Math.max(1, analysis?.maxHarmonics ?? 3);
  const presetHarmonics = Array.from({ length: Math.min(6, maxH) }, (_, i) => i + 1);

  const histLabels = analysis?.historicalSeries.map((pt) => `${pt.date.slice(5)} (${pt.dayName})`) ?? [];

  // GRAPH 1: Original Food Waste Signal
  const graph1Data = {
    labels: histLabels,
    datasets: [
      {
        label: 'Observed Food Waste y[j] (kg)',
        data: analysis?.historicalSeries.map((pt) => pt.actualWasteKg) ?? [],
        borderColor: FOREST_PALETTE.forest,
        backgroundColor: 'rgba(20, 61, 43, 0.10)',
        fill: true,
        borderWidth: 2.5,
        pointRadius: 4,
        pointBackgroundColor: FOREST_PALETTE.emerald,
        tension: 0.15,
      },
    ],
  };

  // GRAPH 2: Individual Sine Components
  const graph2Data = {
    labels: histLabels,
    datasets:
      analysis?.harmonicWaves.map((hw, idx) => ({
        label: `B${hw.harmonic} sin(2π·${hw.harmonic}·x/T)`,
        data: hw.sineValues,
        borderColor: HARMONIC_COLORS[idx % HARMONIC_COLORS.length],
        borderWidth: 2,
        pointRadius: 2,
        tension: 0.35,
      })) ?? [],
  };

  // GRAPH 3: Individual Cosine Components
  const graph3Data = {
    labels: histLabels,
    datasets:
      analysis?.harmonicWaves.map((hw, idx) => ({
        label: `A${hw.harmonic} cos(2π·${hw.harmonic}·x/T)`,
        data: hw.cosineValues,
        borderColor: HARMONIC_COLORS[idx % HARMONIC_COLORS.length],
        borderDash: idx % 2 === 1 ? [6, 3] : undefined,
        borderWidth: 2,
        pointRadius: 2,
        tension: 0.35,
      })) ?? [],
  };

  // GRAPH 4: Fourier Series Reconstruction
  const graph4Data = {
    labels: histLabels,
    datasets: [
      {
        label: 'Original Signal y[j] (kg)',
        data: analysis?.historicalSeries.map((pt) => pt.actualWasteKg) ?? [],
        borderColor: '#475569',
        backgroundColor: '#475569',
        borderWidth: 2,
        pointRadius: 4.5,
        tension: 0.1,
      },
      {
        label: `Fourier Reconstruction f(x) (N=${analysis?.selectedHarmonics ?? harmonics})`,
        data: analysis?.historicalSeries.map((pt) => pt.reconstructedKg) ?? [],
        borderColor: FOREST_PALETTE.emerald,
        backgroundColor: 'rgba(30, 122, 76, 0.12)',
        fill: true,
        borderWidth: 3,
        pointRadius: 3,
        tension: 0.3,
      },
    ],
  };

  // GRAPH 5: Future Food Waste Estimation
  const combinedLabels = [
    ...(analysis?.historicalSeries.map((pt) => pt.date.slice(5)) ?? []),
    ...(analysis?.forecastSeries.map((fp) => `${fp.date.slice(5)} (Pred)`) ?? []),
  ];

  const graph5Data = {
    labels: combinedLabels,
    datasets: [
      {
        label: 'Historical Actual Data (kg)',
        data: [
          ...(analysis?.historicalSeries.map((pt) => pt.actualWasteKg) ?? []),
          ...(analysis?.forecastSeries.map(() => null) ?? []),
        ],
        borderColor: '#334155',
        backgroundColor: '#334155',
        borderWidth: 2,
        pointRadius: 4,
        tension: 0.15,
      },
      {
        label: 'Fourier Reconstruction (kg)',
        data: [
          ...(analysis?.historicalSeries.map((pt) => pt.reconstructedKg) ?? []),
          ...(analysis?.forecastSeries.map(() => null) ?? []),
        ],
        borderColor: FOREST_PALETTE.teal,
        borderDash: [5, 4],
        borderWidth: 2.25,
        pointRadius: 2,
        tension: 0.25,
      },
      {
        label: 'Future Prediction (kg)',
        data: [
          ...(analysis?.historicalSeries.map((pt, i) =>
            i === (analysis?.historicalSeries.length ?? 1) - 1 ? pt.reconstructedKg : null
          ) ?? []),
          ...(analysis?.forecastSeries.map((fp) => fp.predictedKg) ?? []),
        ],
        borderColor: FOREST_PALETTE.amber,
        backgroundColor: 'rgba(217, 119, 6, 0.14)',
        fill: true,
        borderWidth: 3,
        pointRadius: 4.5,
        tension: 0.25,
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* Lab Banner */}
      <section className="bg-[#143D2B] text-white rounded-xl p-6 border border-[#1E563D]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#A7E3C1] mb-1">
              <Sigma className="w-4 h-4" />
              <span>Applied Mathematics Core Module</span>
            </div>
            <h2 className="font-display font-bold text-2xl tracking-tight text-white">
              FOURIER SERIES ANALYSIS LAB
            </h2>
            <p className="text-sm text-[#D7ECE0] mt-1 max-w-3xl">
              Interactive discrete trigonometric decomposition of historical food waste observations into orthogonal sine and cosine harmonics for periodic forecasting.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleLoadDemo('7day')}
              className="px-3.5 py-2 text-xs font-semibold bg-[#E6F4EC] text-[#143D2B] hover:bg-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              7-Day Sample (10–16 kg)
            </button>
            <button
              type="button"
              onClick={() => handleLoadDemo('21day')}
              className="px-3.5 py-2 text-xs font-semibold bg-[#215B41] text-white hover:bg-[#2A7252] border border-[#347D5D] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              21-Day Multi-Week Demo
            </button>
          </div>
        </div>
      </section>

      {/* A. Historical Data Selection & Interactive Harmonic Controls */}
      <section className="bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1.5">Dataset Source</label>
            <div className="flex items-center gap-1 p-1 bg-[#F2F6F3] rounded-lg">
              {(['all', 'actual', 'demo'] as DataSourceFilter[]).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => onSourceFilterChange(src)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    sourceFilter === src ? 'bg-[#143D2B] text-white' : 'text-[#3D5245]'
                  }`}
                >
                  {src === 'all' ? 'All' : src === 'actual' ? 'Actual' : 'Demo'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1.5">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-mono border border-[#DCE6DF] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1.5">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-mono border border-[#DCE6DF] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1.5">Repeating Period (T)</label>
            <select
              value={periodMode}
              onChange={(e) => onPeriodModeChange(e.target.value as PeriodMode)}
              className="w-full px-3 py-1.5 text-xs border border-[#DCE6DF] rounded-lg bg-white"
            >
              <option value="window">Full Window (T = N days)</option>
              <option value="weekly">Weekly Cycle (T = 7 days)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1.5">Forecast Horizon</label>
            <select
              value={forecastDays}
              onChange={(e) => setForecastDays(Number(e.target.value))}
              className="w-full px-3 py-1.5 text-xs border border-[#DCE6DF] rounded-lg bg-white"
            >
              <option value={3}>Next 3 Days</option>
              <option value={7}>Next 7 Days</option>
              <option value={14}>Next 14 Days</option>
            </select>
          </div>
        </div>

        {/* F. Interactive Harmonic Selection */}
        <div className="pt-4 border-t border-[#EBF1ED] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="text-sm font-display font-semibold text-[#111D16]">
                Harmonic Count Selection (N)
              </span>
              <span className="font-mono tabular-nums text-xs font-semibold text-[#143D2B] bg-[#E6F4EC] px-2.5 py-0.5 rounded">
                Selected: {analysis?.selectedHarmonics ?? harmonics} / Max {maxH}
              </span>
            </div>
            <p className="text-xs text-[#4A5D52]">
              More harmonics can capture finer variations in the historical signal, while fewer harmonics produce a smoother approximation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#F2F6F3] rounded-lg">
              {presetHarmonics.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => onHarmonicsChange(h)}
                  className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    (analysis?.selectedHarmonics ?? harmonics) === h
                      ? 'bg-[#143D2B] text-white'
                      : 'text-[#3D5245] hover:text-[#143D2B]'
                  }`}
                >
                  {h} {h === 1 ? 'Harmonic' : 'Harmonics'}
                </button>
              ))}
            </div>

            {maxH > 6 && (
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={1}
                  max={maxH}
                  value={Math.min(harmonics, maxH)}
                  onChange={(e) => onHarmonicsChange(Number(e.target.value))}
                  aria-label="Select custom harmonic count"
                  className="accent-[#143D2B] cursor-pointer"
                />
                <span className="font-mono tabular-nums text-xs text-[#143D2B] w-8 text-right">
                  {Math.min(harmonics, maxH)}
                </span>
              </div>
            )}

            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#5B6E62] hover:text-[#111D16] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Dates
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Warnings & Actions */}
      {analysis?.insufficientDataWarning && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-sm text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Data Sufficiency Notice</p>
            <p className="text-xs mt-0.5 leading-relaxed">{analysis.insufficientDataWarning}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800">{error}</div>
      )}
      {saveMessage && (
        <div className="bg-[#E6F4EC] border border-[#A7D7BA] rounded-xl p-4 text-sm text-[#143D2B]">
          {saveMessage}
        </div>
      )}

      {/* B. Mathematical Formula & Discrete Implementation Specification */}
      <section className="bg-white border border-[#DCE6DF] rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <h3 className="font-display font-semibold text-base text-[#143D2B]">
            Mathematical Formulation &amp; Discrete Fourier Transform
          </h3>
          <div className="bg-[#F7F9F8] border border-[#DCE6DF] rounded-lg p-4 font-mono text-sm sm:text-base text-[#111D16] overflow-x-auto">
            f(x) = a₀/2 + Σ[n=1 to N] &#123; aₙ cos(2πnx/T) + bₙ sin(2πnx/T) &#125;
          </div>
          <p className="text-xs text-[#43564B] leading-relaxed">
            Fourier Series represents a periodic function as a linear combination of orthogonal sine and cosine waves. For{' '}
            <span className="font-mono">N</span> equally spaced daily observations <span className="font-mono">y[j]</span>, the discrete coefficients are computed dynamically without continuous integral approximation:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs bg-[#F2F6F3] p-3.5 rounded-lg text-[#143D2B]">
            <div>A₀ = (1/N) Σ y[j]</div>
            <div>Aₙ = (2/N) Σ y[j] cos(2πnj/N)</div>
            <div>Bₙ = (2/N) Σ y[j] sin(2πnj/N)</div>
          </div>
          <p className="text-[11px] text-[#5B6E62]">
            Nyquist rule: When N is even and harmonic n = N/2, the Nyquist cosine coefficient uses scale 1/N (not 2/N) and Bₙ = 0 to prevent amplitude doubling.
          </p>
        </div>

        <div className="lg:col-span-5 bg-[#F7F9F8] border border-[#DCE6DF] rounded-lg p-4 space-y-2.5 text-xs">
          <h4 className="font-display font-semibold text-sm text-[#111D16] mb-2">
            Component Definitions
          </h4>
          <div className="flex justify-between gap-4 py-1 border-b border-[#E5EDE8]">
            <span className="font-mono font-semibold text-[#143D2B]">a₀/2 (A₀)</span>
            <span className="text-[#43564B] text-right">Constant mean baseline of the daily signal</span>
          </div>
          <div className="flex justify-between gap-4 py-1 border-b border-[#E5EDE8]">
            <span className="font-mono font-semibold text-[#143D2B]">aₙ (Aₙ)</span>
            <span className="text-[#43564B] text-right">Cosine coefficient (even symmetric wave contribution)</span>
          </div>
          <div className="flex justify-between gap-4 py-1 border-b border-[#E5EDE8]">
            <span className="font-mono font-semibold text-[#143D2B]">bₙ (Bₙ)</span>
            <span className="text-[#43564B] text-right">Sine coefficient (odd asymmetric wave contribution)</span>
          </div>
          <div className="flex justify-between gap-4 py-1 border-b border-[#E5EDE8]">
            <span className="font-mono font-semibold text-[#143D2B]">n</span>
            <span className="text-[#43564B] text-right">Harmonic index (n = 1 .. {analysis?.selectedHarmonics ?? harmonics})</span>
          </div>
          <div className="flex justify-between gap-4 py-1">
            <span className="font-mono font-semibold text-[#143D2B]">T</span>
            <span className="text-[#43564B] text-right">
              Repeating period = {analysis?.periodDays ?? '—'} days ({analysis?.periodMode === 'weekly' ? 'Weekly' : 'Window'})
            </span>
          </div>
        </div>
      </section>

      {/* D. Fourier Coefficient Dashboard */}
      <section className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-semibold text-base text-[#111D16]">
              Fourier Coefficient Dashboard
            </h3>
            <p className="text-xs text-[#5B6E62]">
              Dynamically calculated from {analysis?.observationCount ?? 0} equally spaced daily observations
              {analysis?.missingDatesFilled ? ` (${analysis.missingDatesFilled} gap day(s) linearly interpolated)` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHistoricalDataset((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium border border-[#DCE6DF] text-[#3D5245] hover:bg-[#F2F6F3] rounded-lg cursor-pointer"
            >
              {showHistoricalDataset ? 'Hide Input Series' : 'View Historical Input Series'}
            </button>
            <button
              type="button"
              onClick={handleSavePrediction}
              disabled={saving || !analysis || analysis.observationCount < 3}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#143D2B] text-white hover:bg-[#1E7A4C] disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Snapshot to SQLite'}
            </button>
          </div>
        </div>

        {/* Highlight Cards for A0 and first 3 Harmonics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#E6F4EC] border border-[#A7D7BA] rounded-xl p-4">
            <p className="text-xs font-medium text-[#143D2B]">Average Component (A₀)</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-[#143D2B] mt-1">
              {analysis ? analysis.a0.toFixed(4) : '0.0000'} <span className="text-xs font-normal">kg</span>
            </p>
            <p className="text-[11px] text-[#3D5245] mt-1">Constant DC offset of waste signal</p>
          </div>

          {[1, 2, 3].map((hNum) => {
            const c = analysis?.coefficients.find((item) => item.harmonic === hNum);
            return (
              <div key={hNum} className="bg-[#F7F9F8] border border-[#DCE6DF] rounded-xl p-4">
                <p className="text-xs font-medium text-[#3D5245]">
                  Harmonic {hNum} {c?.isNyquist ? '(Nyquist)' : c ? `(T=${c.periodDays}d)` : ''}
                </p>
                {c ? (
                  <div className="mt-2 space-y-1 font-mono tabular-nums text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#5B6E62]">Cosine A{hNum}:</span>
                      <span className="font-semibold text-[#111D16]">{c.an.toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5B6E62]">Sine B{hNum}:</span>
                      <span className="font-semibold text-[#1E7A4C]">{c.bn.toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[#E5EDE8]">
                      <span className="text-[#5B6E62]">Energy Share:</span>
                      <span className="font-semibold text-[#143D2B]">{c.energySharePct.toFixed(1)}%</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#687B70] mt-2">Not active (increase harmonic count)</p>
                )}
              </div>
            );
          })}
        </div>

        {/* Full Table of all selected harmonics */}
        {analysis && analysis.coefficients.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE6DF] text-xs font-medium text-[#5B6E62]">
                  <th className="py-2 pr-3">Harmonic (n)</th>
                  <th className="py-2 px-3">Cycle Period (T/n)</th>
                  <th className="py-2 px-3 text-right">Cosine Coeff (Aₙ)</th>
                  <th className="py-2 px-3 text-right">Sine Coeff (Bₙ)</th>
                  <th className="py-2 px-3 text-right">Amplitude √(Aₙ²+Bₙ²)</th>
                  <th className="py-2 px-3 text-right">Phase (rad)</th>
                  <th className="py-2 pl-3 text-right">Energy Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EF] font-mono tabular-nums text-xs">
                {analysis.coefficients.map((c) => (
                  <tr key={c.harmonic} className="hover:bg-[#F7F9F8]">
                    <td className="py-2 pr-3 font-semibold text-[#143D2B]">
                      n = {c.harmonic} {c.isNyquist ? '(Nyquist)' : ''}
                    </td>
                    <td className="py-2 px-3 text-[#43564B]">{c.periodDays} days</td>
                    <td className="py-2 px-3 text-right">{c.an.toFixed(5)}</td>
                    <td className="py-2 px-3 text-right text-[#1E7A4C]">{c.bn.toFixed(5)}</td>
                    <td className="py-2 px-3 text-right font-semibold">{c.amplitude.toFixed(5)}</td>
                    <td className="py-2 px-3 text-right text-[#5B6E62]">{c.phaseRad.toFixed(4)}</td>
                    <td className="py-2 pl-3 text-right font-semibold text-[#143D2B]">
                      {c.energySharePct.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {showHistoricalDataset && analysis && (
          <div className="pt-4 border-t border-[#EBF1ED]">
            <h4 className="font-display font-semibold text-xs text-[#3D5245] mb-2">
              Equally Spaced Historical Input Series (j = 0 to {analysis.observationCount - 1})
            </h4>
            <div className="overflow-x-auto max-h-56">
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                    <th className="py-1.5 pr-3">Index j</th>
                    <th className="py-1.5 px-3">Date</th>
                    <th className="py-1.5 px-3">Day</th>
                    <th className="py-1.5 px-3 text-right">Observed y[j] (kg)</th>
                    <th className="py-1.5 px-3 text-right">Fourier f(j) (kg)</th>
                    <th className="py-1.5 pl-3 text-right">Residual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EF]">
                  {analysis.historicalSeries.map((pt) => (
                    <tr key={pt.index}>
                      <td className="py-1.5 pr-3">{pt.index}</td>
                      <td className="py-1.5 px-3">{pt.date}</td>
                      <td className="py-1.5 px-3">{pt.dayName}</td>
                      <td className="py-1.5 px-3 text-right">
                        {pt.actualWasteKg.toFixed(2)} {pt.isInterpolated ? '(interp)' : ''}
                      </td>
                      <td className="py-1.5 px-3 text-right text-[#1E7A4C]">{pt.reconstructedKg.toFixed(3)}</td>
                      <td className="py-1.5 pl-3 text-right text-[#5B6E62]">{pt.residualKg.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* E. FIVE REQUIRED FOURIER VISUALIZATIONS */}
      {loading && !analysis ? (
        <div className="h-72 bg-white border border-[#DCE6DF] rounded-xl animate-pulse" />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* GRAPH 1 */}
            <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
              <p className="text-[11px] font-mono text-[#1E7A4C]">Graph 1 of 5</p>
              <h3 className="font-display font-semibold text-sm text-[#111D16] mb-1">
                Original Food Waste Signal
              </h3>
              <p className="text-xs text-[#5B6E62] mb-4">
                Historical daily food waste quantities y[j] (kg)
              </p>
              <div className="h-64">
                <Line data={graph1Data} options={baseChartOptions} />
              </div>
            </div>

            {/* GRAPH 4 placed next to Graph 1 or keep 2 & 3 paired cleanly */}
            <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
              <p className="text-[11px] font-mono text-[#1E7A4C]">Graph 4 of 5</p>
              <h3 className="font-display font-semibold text-sm text-[#111D16] mb-1">
                Fourier Series Reconstruction
              </h3>
              <p className="text-xs text-[#5B6E62] mb-4">
                Superposition of A₀ + {analysis?.selectedHarmonics ?? harmonics} cosine &amp; sine harmonics vs original observations
              </p>
              <div className="h-64">
                <Line data={graph4Data} options={baseChartOptions} />
              </div>
            </div>

            {/* GRAPH 2 */}
            <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
              <p className="text-[11px] font-mono text-[#1E7A4C]">Graph 2 of 5</p>
              <h3 className="font-display font-semibold text-sm text-[#111D16] mb-1">
                Individual Sine Components
              </h3>
              <p className="text-xs text-[#5B6E62] mb-4">
                Individual Bₙ sin(2πnx/T) harmonic waves
              </p>
              <div className="h-64">
                <Line data={graph2Data} options={baseChartOptions} />
              </div>
            </div>

            {/* GRAPH 3 */}
            <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
              <p className="text-[11px] font-mono text-[#1E7A4C]">Graph 3 of 5</p>
              <h3 className="font-display font-semibold text-sm text-[#111D16] mb-1">
                Individual Cosine Components
              </h3>
              <p className="text-xs text-[#5B6E62] mb-4">
                Individual Aₙ cos(2πnx/T) harmonic waves
              </p>
              <div className="h-64">
                <Line data={graph3Data} options={baseChartOptions} />
              </div>
            </div>
          </div>

          {/* GRAPH 5: Full-Width Future Food Waste Estimation */}
          <div className="bg-white border border-[#1E7A4C] rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <p className="text-[11px] font-mono text-[#1E7A4C]">Graph 5 of 5</p>
                <h3 className="font-display font-semibold text-base text-[#111D16]">
                  Future Food Waste Estimation (Fourier Extrapolation)
                </h3>
                <p className="text-xs text-[#5B6E62]">
                  {analysis?.methodologyNote}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleDispatchSurplus}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#143D2B] text-white hover:bg-[#1E7A4C] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Use Surplus ({analysis?.estimatedSurplusKg.toFixed(2)} kg) in Optimizer
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('prediction')}
                  className="px-3.5 py-2 text-xs font-semibold border border-[#DCE6DF] text-[#143D2B] hover:bg-[#F2F6F3] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open Prediction Summary
                </button>
              </div>
            </div>
            <div className="h-72">
              <Line data={graph5Data} options={baseChartOptions} />
            </div>
          </div>
        </div>
      )}

      {/* H. Time-Ordered Model Validation */}
      <section className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-semibold text-base text-[#111D16]">
              Time-Ordered Model Validation (Out-of-Sample Holdout)
            </h3>
            <p className="text-xs text-[#5B6E62]">
              Chronological train/test split without random shuffling to preserve temporal sequence
            </p>
          </div>
          {analysis?.validation.sufficient && (
            <div className="flex items-center gap-4 font-mono tabular-nums text-xs">
              <span className="bg-[#F2F6F3] px-3 py-1.5 rounded-lg text-[#143D2B]">
                MAE: <strong>{analysis.validation.mae?.toFixed(3)} kg</strong>
              </span>
              <span className="bg-[#F2F6F3] px-3 py-1.5 rounded-lg text-[#143D2B]">
                RMSE: <strong>{analysis.validation.rmse?.toFixed(3)} kg</strong>
              </span>
            </div>
          )}
        </div>

        {!analysis?.validation.sufficient ? (
          <div className="bg-[#F7F9F8] border border-[#DCE6DF] rounded-lg p-4 text-sm text-[#43564B]">
            <p className="font-medium text-[#111D16]">
              {analysis?.validation.message ?? 'Not enough historical data for reliable validation.'}
            </p>
            <p className="text-xs text-[#5B6E62] mt-1">
              Click &ldquo;21-Day Multi-Week Demo&rdquo; above or record at least 10 consecutive days of food waste observations to evaluate MAE and RMSE on held-out days.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[#43564B]">{analysis.validation.message}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                    <th className="py-2 pr-3">Holdout Date</th>
                    <th className="py-2 px-3 text-right">Actual Value (kg)</th>
                    <th className="py-2 px-3 text-right">Predicted Value (kg)</th>
                    <th className="py-2 pl-3 text-right">Absolute Error (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EF]">
                  {analysis.validation.rows.map((row) => (
                    <tr key={row.date}>
                      <td className="py-2 pr-3">{row.date}</td>
                      <td className="py-2 px-3 text-right">{row.actualKg.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-[#1E7A4C]">{row.predictedKg.toFixed(2)}</td>
                      <td className="py-2 pl-3 text-right text-[#B45309]">{row.absoluteErrorKg.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
