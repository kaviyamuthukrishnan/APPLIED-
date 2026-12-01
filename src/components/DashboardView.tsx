import React, { useEffect, useState } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import { ArrowRight, Sigma } from 'lucide-react';
import { api } from '../lib/api';
import { baseChartOptions, FOREST_PALETTE } from '../lib/chartSetup';
import type { DashboardSummary, DataSourceFilter, DonationCentre } from '../types';
import type { AppRoute } from './LandingPage';

interface DashboardViewProps {
  sourceFilter: DataSourceFilter;
  onSourceFilterChange: (source: DataSourceFilter) => void;
  onNavigate: (route: AppRoute) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  sourceFilter,
  onSourceFilterChange,
  onNavigate,
}) => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [centres, setCentres] = useState<DonationCentre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      api.getDashboard({ source: sourceFilter, harmonics: 3, periodMode: 'window' }),
      api.getCentres(),
    ])
      .then(([dashData, centresData]) => {
        if (!active) return;
        setSummary(dashData);
        setCentres(centresData);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sourceFilter]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-[#DCE6DF] rounded-xl p-5 animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-white border border-[#DCE6DF] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-700">
        Failed to load dashboard summary: {error ?? 'Unknown error'}
      </div>
    );
  }

  const fa = summary.fourierAnalysis;

  const weeklyTrendChartData = {
    labels: fa.historicalSeries.map((pt) => `${pt.date.slice(5)} (${pt.dayName})`),
    datasets: [
      {
        label: 'Actual Daily Waste (kg)',
        data: fa.historicalSeries.map((pt) => pt.actualWasteKg),
        backgroundColor: FOREST_PALETTE.emerald,
        borderColor: FOREST_PALETTE.forest,
        borderWidth: 1,
        borderRadius: 4,
      },
    ],
  };

  const histVsPredLabels = [
    ...fa.historicalSeries.map((pt) => `${pt.date.slice(5)}`),
    ...fa.forecastSeries.map((pt) => `${pt.date.slice(5)} *`),
  ];

  const histVsPredData = {
    labels: histVsPredLabels,
    datasets: [
      {
        label: 'Historical Observed (kg)',
        data: [
          ...fa.historicalSeries.map((pt) => pt.actualWasteKg),
          ...fa.forecastSeries.map(() => null),
        ],
        borderColor: FOREST_PALETTE.forest,
        backgroundColor: FOREST_PALETTE.forest,
        borderWidth: 2,
        pointRadius: 3.5,
        tension: 0.15,
      },
      {
        label: 'Fourier Reconstruction (kg)',
        data: [
          ...fa.historicalSeries.map((pt) => pt.reconstructedKg),
          ...fa.forecastSeries.map(() => null),
        ],
        borderColor: FOREST_PALETTE.teal,
        borderDash: [5, 4],
        borderWidth: 2,
        pointRadius: 0,
        tension: 0.25,
      },
      {
        label: 'Fourier Forecast (kg)',
        data: [
          ...fa.historicalSeries.map((pt, idx) =>
            idx === fa.historicalSeries.length - 1 ? pt.reconstructedKg : null
          ),
          ...fa.forecastSeries.map((pt) => pt.predictedKg),
        ],
        borderColor: FOREST_PALETTE.amber,
        backgroundColor: 'rgba(217, 119, 6, 0.1)',
        borderWidth: 2.5,
        pointRadius: 4,
        tension: 0.25,
      },
    ],
  };

  const reconstructionPreviewData = {
    labels: fa.historicalSeries.map((pt) => pt.dayName),
    datasets: [
      {
        label: 'Observed Signal y[j]',
        data: fa.historicalSeries.map((pt) => pt.actualWasteKg),
        borderColor: '#64748B',
        backgroundColor: '#64748B',
        borderWidth: 1.5,
        pointRadius: 3,
      },
      {
        label: `Fourier Series (${fa.selectedHarmonics} Harmonics)`,
        data: fa.historicalSeries.map((pt) => pt.reconstructedKg),
        borderColor: FOREST_PALETTE.forest,
        backgroundColor: 'rgba(30, 122, 76, 0.12)',
        fill: true,
        borderWidth: 2.5,
        pointRadius: 2,
        tension: 0.3,
      },
    ],
  };

  const donationChartData = {
    labels: centres.map((c) => c.name.split(' ').slice(0, 2).join(' ')),
    datasets: [
      {
        label: 'Required (kg)',
        data: centres.map((c) => c.required_kg),
        backgroundColor: FOREST_PALETTE.forest,
        borderRadius: 4,
      },
      {
        label: 'Available Capacity (kg)',
        data: centres.map((c) => c.available_capacity_kg),
        backgroundColor: '#86EFAC',
        borderRadius: 4,
      },
    ],
  };

  const workflowSteps = [
    'Historical Food Waste Data',
    'Fourier Coefficient Calculation',
    'Sine & Cosine Wave Combination',
    'Fourier Series Reconstruction',
    'Future Waste Estimation',
    'Redistribution Planning',
  ];

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#DCE6DF] rounded-xl px-5 py-4">
        <div>
          <h2 className="font-display font-semibold text-base text-[#111D16]">
            Operational &amp; Mathematical Overview
          </h2>
          <p className="text-xs text-[#5B6E62] mt-0.5">
            Dataset active: {summary.recordCount} records ({summary.actualRecordCount} actual · {summary.demoRecordCount} demonstration)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F2F6F3] rounded-lg" role="group" aria-label="Dataset filter">
            {(['all', 'actual', 'demo'] as DataSourceFilter[]).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => onSourceFilterChange(src)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sourceFilter === src
                    ? 'bg-[#143D2B] text-white'
                    : 'text-[#3D5245] hover:text-[#143D2B]'
                }`}
              >
                {src === 'all' ? 'All Records' : src === 'actual' ? 'Actual Only' : 'Demo Dataset'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('fourier')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#143D2B] hover:bg-[#1E7A4C] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sigma className="w-3.5 h-3.5" />
            Open Fourier Lab
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5B6E62]">1. Total Food Prepared</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#111D16] mt-2">
            {summary.totalPreparedKg.toFixed(1)} <span className="text-xs font-normal text-[#5B6E62]">kg</span>
          </p>
          <p className="text-xs text-[#4A5D52] mt-1.5">Across {summary.recordCount} stored entries</p>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5B6E62]">2. Total Food Consumed</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#1E7A4C] mt-2">
            {summary.totalConsumedKg.toFixed(1)} <span className="text-xs font-normal text-[#5B6E62]">kg</span>
          </p>
          <p className="text-xs text-[#4A5D52] mt-1.5">
            Utilization rate:{' '}
            <span className="font-mono tabular-nums">
              {summary.totalPreparedKg > 0
                ? ((summary.totalConsumedKg / summary.totalPreparedKg) * 100).toFixed(1)
                : '0.0'}
              %
            </span>
          </p>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5B6E62]">3. Total Food Wasted</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#B45309] mt-2">
            {summary.totalWastedKg.toFixed(1)} <span className="text-xs font-normal text-[#5B6E62]">kg</span>
          </p>
          <p className="text-xs text-[#4A5D52] mt-1.5">
            Avg daily waste:{' '}
            <span className="font-mono tabular-nums">{summary.averageDailyWasteKg.toFixed(2)} kg/day</span>
          </p>
        </div>

        <div className="bg-[#143D2B] text-white border border-[#143D2B] rounded-xl p-5">
          <p className="text-xs font-medium text-[#A7E3C1]">4. Fourier Series Predicted Waste (Next Day)</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
            {fa.nextDayPredictionKg.toFixed(2)} <span className="text-xs font-normal text-[#A7E3C1]">kg</span>
          </p>
          <p className="text-xs text-[#D7ECE0] mt-1.5">
            {fa.nextDayDate ? `Target: ${fa.nextDayDate}` : 'Add ≥ 3 days'} · N={fa.selectedHarmonics} harmonics
          </p>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5B6E62]">5. Estimated Recoverable Surplus</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#143D2B] mt-2">
            {fa.estimatedSurplusKg.toFixed(2)} <span className="text-xs font-normal text-[#5B6E62]">kg</span>
          </p>
          <p className="text-xs text-[#4A5D52] mt-1.5">65% of predicted waste eligible for safety audit</p>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5B6E62]">6. Food Redistributed</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#0D9488] mt-2">
            {summary.totalRedistributedKg.toFixed(1)} <span className="text-xs font-normal text-[#5B6E62]">kg</span>
          </p>
          <p className="text-xs text-[#4A5D52] mt-1.5">{summary.activeCentresCount} registered donation centres</p>
        </div>
      </div>

      {/* Prominent "How Fourier Series Powers FoodWise" Workflow */}
      <section className="bg-white border border-[#DCE6DF] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="font-display font-semibold text-base text-[#143D2B]">
              How Fourier Series Powers FoodWise
            </h3>
            <p className="text-xs text-[#5B6E62] mt-0.5">
              End-to-end mathematical pipeline from raw daily kitchen logs to donation allocation
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('fourier')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#143D2B] hover:text-[#1E7A4C] cursor-pointer whitespace-nowrap"
          >
            Inspect Coefficients &amp; Waves <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {workflowSteps.map((step, idx) => (
            <div
              key={step}
              className={`rounded-lg p-3.5 border ${
                idx >= 1 && idx <= 3
                  ? 'bg-[#E6F4EC] border-[#A7D7BA] text-[#143D2B]'
                  : 'bg-[#F7F9F8] border-[#DCE6DF] text-[#2B3E33]'
              }`}
            >
              <span className="font-mono text-[11px] text-[#1E7A4C] block mb-1">Step 0{idx + 1}</span>
              <span className="text-xs font-semibold leading-snug block">{step}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 4 Dashboard Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-sm text-[#111D16]">
                Historical vs Fourier Predicted Food Waste
              </h3>
              <p className="text-xs text-[#5B6E62]">
                Observed waste, Fourier series fit, and 7-day harmonic forecast
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('prediction')}
              className="text-xs font-medium text-[#1E7A4C] hover:underline cursor-pointer whitespace-nowrap"
            >
              View Forecast
            </button>
          </div>
          <div className="h-64">
            <Line data={histVsPredData} options={baseChartOptions} />
          </div>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-sm text-[#111D16]">
                Fourier Series Reconstruction Preview
              </h3>
              <p className="text-xs text-[#5B6E62]">
                A₀ = {fa.a0.toFixed(2)} kg · Harmonics N = {fa.selectedHarmonics}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('fourier')}
              className="text-xs font-medium text-[#1E7A4C] hover:underline cursor-pointer whitespace-nowrap"
            >
              Tune Harmonics
            </button>
          </div>
          <div className="h-64">
            <Line data={reconstructionPreviewData} options={baseChartOptions} />
          </div>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-sm text-[#111D16]">
                Daily Food Waste Trend
              </h3>
              <p className="text-xs text-[#5B6E62]">Equally spaced daily observations (kg)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('records')}
              className="text-xs font-medium text-[#1E7A4C] hover:underline cursor-pointer whitespace-nowrap"
            >
              Manage Records
            </button>
          </div>
          <div className="h-64">
            <Bar data={weeklyTrendChartData} options={baseChartOptions} />
          </div>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-sm text-[#111D16]">
                Donation Centre Demand vs Capacity
              </h3>
              <p className="text-xs text-[#5B6E62]">Available storage vs immediate daily requirement (kg)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('redistribution')}
              className="text-xs font-medium text-[#1E7A4C] hover:underline cursor-pointer whitespace-nowrap"
            >
              Optimize Plan
            </button>
          </div>
          <div className="h-64">
            <Bar data={donationChartData} options={baseChartOptions} />
          </div>
        </div>
      </div>
    </div>
  );
};
