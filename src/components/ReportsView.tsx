import React, { useCallback, useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { api } from '../lib/api';
import type {
  DataSourceFilter,
  FourierAnalysisResult,
  PredictionRecord,
  RedistributionRecord,
} from '../types';

type ReportTab = 'daily' | 'weekly' | 'monthly' | 'fourier' | 'predictions' | 'redistribution';

interface ReportsViewProps {
  sourceFilter: DataSourceFilter;
  onSourceFilterChange: (source: DataSourceFilter) => void;
  harmonics: number;
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function triggerCsvDownload(filename: string, headers: string[], rows: Array<Array<unknown>>) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  sourceFilter,
  onSourceFilterChange,
  harmonics,
}) => {
  const [activeTab, setActiveTab] = useState<ReportTab>('daily');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reportData, setReportData] = useState<{
    dailyReport: Array<{ date: string; preparedKg: number; consumedKg: number; wastedKg: number; entries: number }>;
    weeklyReport: Array<{ weekStart: string; preparedKg: number; consumedKg: number; wastedKg: number; days: number }>;
    monthlyReport: Array<{ month: string; preparedKg: number; consumedKg: number; wastedKg: number; days: number }>;
    fourierReport: FourierAnalysisResult;
    savedPredictions: PredictionRecord[];
    redistributionReport: RedistributionRecord[];
  } | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getReports({
        source: sourceFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        harmonics,
      });
      setReportData(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [sourceFilter, startDate, endDate, harmonics]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleDownloadCsv = () => {
    if (!reportData) return;
    if (activeTab === 'daily') {
      triggerCsvDownload(
        'foodwise_daily_waste_report.csv',
        ['Date', 'Entries', 'Prepared (kg)', 'Consumed (kg)', 'Wasted (kg)'],
        reportData.dailyReport.map((r) => [r.date, r.entries, r.preparedKg, r.consumedKg, r.wastedKg])
      );
    } else if (activeTab === 'weekly') {
      triggerCsvDownload(
        'foodwise_weekly_waste_report.csv',
        ['Week Starting', 'Days', 'Prepared (kg)', 'Consumed (kg)', 'Wasted (kg)'],
        reportData.weeklyReport.map((r) => [r.weekStart, r.days, r.preparedKg, r.consumedKg, r.wastedKg])
      );
    } else if (activeTab === 'monthly') {
      triggerCsvDownload(
        'foodwise_monthly_waste_report.csv',
        ['Month', 'Days', 'Prepared (kg)', 'Consumed (kg)', 'Wasted (kg)'],
        reportData.monthlyReport.map((r) => [r.month, r.days, r.preparedKg, r.consumedKg, r.wastedKg])
      );
    } else if (activeTab === 'fourier') {
      triggerCsvDownload(
        'foodwise_fourier_coefficients_report.csv',
        ['Harmonic n', 'Period (days)', 'An (Cosine)', 'Bn (Sine)', 'Amplitude', 'Energy Share (%)', 'Nyquist'],
        [
          ['0 (Mean A0)', reportData.fourierReport.periodDays, reportData.fourierReport.a0, 0, reportData.fourierReport.a0, '-', 'No'],
          ...reportData.fourierReport.coefficients.map((c) => [
            c.harmonic,
            c.periodDays,
            c.an,
            c.bn,
            c.amplitude,
            c.energySharePct,
            c.isNyquist ? 'Yes' : 'No',
          ]),
        ]
      );
    } else if (activeTab === 'predictions') {
      triggerCsvDownload(
        'foodwise_predictions_report.csv',
        ['Prediction ID', 'Created At', 'Observations', 'Period (days)', 'Harmonics', 'A0', 'MAE', 'RMSE', 'Validation Note'],
        reportData.savedPredictions.map((p) => [
          p.id,
          p.created_at,
          p.observation_count,
          p.period_days,
          p.harmonics,
          p.a0,
          p.mae ?? 'N/A',
          p.rmse ?? 'N/A',
          p.validation_note,
        ])
      );
    } else {
      triggerCsvDownload(
        'foodwise_redistribution_report.csv',
        ['ID', 'Timestamp', 'Centre', 'Distance (km)', 'Surplus Input (kg)', 'Allocated (kg)', 'Remaining (kg)', 'Status', 'Food Type', 'Prep Time', 'Expiry Time', 'Storage Temp'],
        reportData.redistributionReport.map((r) => [
          r.id,
          r.created_at,
          r.centre_name,
          r.distance_km ?? '',
          r.surplus_input_kg,
          r.allocated_kg,
          r.remaining_surplus_kg,
          r.status,
          r.food_type,
          r.prep_time,
          r.expiry_time,
          r.storage_temp,
        ])
      );
    }
  };

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'daily', label: 'Daily Waste' },
    { id: 'weekly', label: 'Weekly Waste' },
    { id: 'monthly', label: 'Monthly Waste' },
    { id: 'fourier', label: 'Fourier Coefficients' },
    { id: 'predictions', label: 'Prediction Log' },
    { id: 'redistribution', label: 'Redistribution' },
  ];

  return (
    <div className="space-y-6 print-full">
      <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display font-semibold text-base text-[#111D16]">
            Reports &amp; Historical Audit Trail
          </h2>
          <p className="text-xs text-[#5B6E62] mt-0.5">
            Generated dynamically from live SQLite records with CSV export and print-ready PDF output.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#F2F6F3] rounded-lg">
            {(['all', 'actual', 'demo'] as DataSourceFilter[]).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => onSourceFilterChange(src)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  sourceFilter === src ? 'bg-[#143D2B] text-white' : 'text-[#3D5245]'
                }`}
              >
                {src === 'all' ? 'All' : src === 'actual' ? 'Actual' : 'Demo'}
              </button>
            ))}
          </div>
          <input
            type="date"
            aria-label="Report start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-[#DCE6DF] rounded-lg"
          />
          <input
            type="date"
            aria-label="Report end date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-[#DCE6DF] rounded-lg"
          />
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={!reportData}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#143D2B] text-white hover:bg-[#1E7A4C] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold border border-[#DCE6DF] text-[#143D2B] hover:bg-[#F2F6F3] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EBF1ED] rounded-xl w-fit no-print">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === t.id ? 'bg-white text-[#143D2B] shadow-xs font-semibold' : 'text-[#43564B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">{error}</div>}

      <div className="bg-white border border-[#DCE6DF] rounded-xl p-6">
        <div className="mb-4 pb-3 border-b border-[#EBF1ED] flex items-center justify-between">
          <h3 className="font-display font-semibold text-sm text-[#111D16]">
            {tabs.find((t) => t.id === activeTab)?.label} Report
          </h3>
          <span className="text-xs font-mono text-[#5B6E62]">
            FoodWise Capstone · Source: {sourceFilter.toUpperCase()}
          </span>
        </div>

        {loading || !reportData ? (
          <p className="text-xs text-[#5B6E62]">Generating report from SQLite...</p>
        ) : (
          <div className="overflow-x-auto">
            {activeTab === 'daily' && (
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 px-3 text-right">Entries</th>
                    <th className="py-2 px-3 text-right">Prepared (kg)</th>
                    <th className="py-2 px-3 text-right">Consumed (kg)</th>
                    <th className="py-2 pl-3 text-right">Wasted (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EF]">
                  {reportData.dailyReport.map((r) => (
                    <tr key={r.date}>
                      <td className="py-2 pr-3">{r.date}</td>
                      <td className="py-2 px-3 text-right">{r.entries}</td>
                      <td className="py-2 px-3 text-right">{r.preparedKg.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-[#1E7A4C]">{r.consumedKg.toFixed(2)}</td>
                      <td className="py-2 pl-3 text-right font-semibold text-[#B45309]">{r.wastedKg.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'weekly' && (
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                    <th className="py-2 pr-3">Week Starting (Mon)</th>
                    <th className="py-2 px-3 text-right">Observed Days</th>
                    <th className="py-2 px-3 text-right">Prepared (kg)</th>
                    <th className="py-2 px-3 text-right">Consumed (kg)</th>
                    <th className="py-2 pl-3 text-right">Wasted (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EF]">
                  {reportData.weeklyReport.map((r) => (
                    <tr key={r.weekStart}>
                      <td className="py-2 pr-3">{r.weekStart}</td>
                      <td className="py-2 px-3 text-right">{r.days}</td>
                      <td className="py-2 px-3 text-right">{r.preparedKg.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-[#1E7A4C]">{r.consumedKg.toFixed(2)}</td>
                      <td className="py-2 pl-3 text-right font-semibold text-[#B45309]">{r.wastedKg.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'monthly' && (
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                    <th className="py-2 pr-3">Month</th>
                    <th className="py-2 px-3 text-right">Observed Days</th>
                    <th className="py-2 px-3 text-right">Prepared (kg)</th>
                    <th className="py-2 px-3 text-right">Consumed (kg)</th>
                    <th className="py-2 pl-3 text-right">Wasted (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EF]">
                  {reportData.monthlyReport.map((r) => (
                    <tr key={r.month}>
                      <td className="py-2 pr-3">{r.month}</td>
                      <td className="py-2 px-3 text-right">{r.days}</td>
                      <td className="py-2 px-3 text-right">{r.preparedKg.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-[#1E7A4C]">{r.consumedKg.toFixed(2)}</td>
                      <td className="py-2 pl-3 text-right font-semibold text-[#B45309]">{r.wastedKg.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'fourier' && (
              <div className="space-y-3">
                <p className="text-xs text-[#43564B]">
                  Mean baseline A₀ = <strong className="font-mono">{reportData.fourierReport.a0.toFixed(5)} kg</strong> ·
                  Observations N = <strong className="font-mono">{reportData.fourierReport.observationCount}</strong> ·
                  Period T = <strong className="font-mono">{reportData.fourierReport.periodDays} days</strong>
                </p>
                <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                      <th className="py-2 pr-3">Harmonic (n)</th>
                      <th className="py-2 px-3">Period (days)</th>
                      <th className="py-2 px-3 text-right">Cosine Aₙ</th>
                      <th className="py-2 px-3 text-right">Sine Bₙ</th>
                      <th className="py-2 px-3 text-right">Amplitude</th>
                      <th className="py-2 pl-3 text-right">Energy Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3EF]">
                    {reportData.fourierReport.coefficients.map((c) => (
                      <tr key={c.harmonic}>
                        <td className="py-2 pr-3">n = {c.harmonic} {c.isNyquist ? '(Nyquist)' : ''}</td>
                        <td className="py-2 px-3">{c.periodDays}</td>
                        <td className="py-2 px-3 text-right">{c.an.toFixed(5)}</td>
                        <td className="py-2 px-3 text-right text-[#1E7A4C]">{c.bn.toFixed(5)}</td>
                        <td className="py-2 px-3 text-right">{c.amplitude.toFixed(5)}</td>
                        <td className="py-2 pl-3 text-right">{c.energySharePct.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'predictions' && (
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 px-3">Timestamp</th>
                    <th className="py-2 px-3 text-right">Obs (N)</th>
                    <th className="py-2 px-3 text-right">Harmonics</th>
                    <th className="py-2 px-3 text-right">A₀ (kg)</th>
                    <th className="py-2 px-3 text-right">MAE</th>
                    <th className="py-2 pl-3 text-right">RMSE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EF]">
                  {reportData.savedPredictions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-[#5B6E62] font-sans">
                        No prediction snapshots saved yet. Save a snapshot from the Fourier Series Analysis Lab.
                      </td>
                    </tr>
                  ) : (
                    reportData.savedPredictions.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-3">#{p.id}</td>
                        <td className="py-2 px-3">{p.created_at.slice(0, 16)}</td>
                        <td className="py-2 px-3 text-right">{p.observation_count}</td>
                        <td className="py-2 px-3 text-right">{p.harmonics}</td>
                        <td className="py-2 px-3 text-right">{p.a0.toFixed(3)}</td>
                        <td className="py-2 px-3 text-right">{p.mae !== null ? p.mae.toFixed(3) : 'N/A'}</td>
                        <td className="py-2 pl-3 text-right">{p.rmse !== null ? p.rmse.toFixed(3) : 'N/A'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'redistribution' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                    <th className="py-2 pr-3">Timestamp</th>
                    <th className="py-2 px-3">Donation Centre</th>
                    <th className="py-2 px-3">Food &amp; Safety</th>
                    <th className="py-2 px-3 text-right">Allocated</th>
                    <th className="py-2 pl-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EF]">
                  {reportData.redistributionReport.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#5B6E62]">
                        No redistribution dispatches committed yet.
                      </td>
                    </tr>
                  ) : (
                    reportData.redistributionReport.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 pr-3 font-mono tabular-nums">{r.created_at.slice(0, 16)}</td>
                        <td className="py-2 px-3 font-medium">{r.centre_name}</td>
                        <td className="py-2 px-3 text-[#43564B]">{r.food_type} · {r.storage_temp}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                          {r.allocated_kg.toFixed(2)} kg
                        </td>
                        <td className="py-2 pl-3 text-[#1E7A4C]">{r.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
