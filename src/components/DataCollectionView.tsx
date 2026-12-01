import React, { useCallback, useEffect, useState } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { baseChartOptions, FOREST_PALETTE } from '../lib/chartSetup';
import type { DataSourceFilter, FoodWasteRecord } from '../types';

interface DataCollectionViewProps {
  sourceFilter: DataSourceFilter;
  onSourceFilterChange: (source: DataSourceFilter) => void;
}

const FOOD_CATEGORIES = [
  'Cooked Meals',
  'Rice & Curry',
  'Bakery & Bread',
  'Fresh Produce',
  'Packaged Food',
  'Dairy & Desserts',
];

export const DataCollectionView: React.FC<DataCollectionViewProps> = ({
  sourceFilter,
  onSourceFilterChange,
}) => {
  const [records, setRecords] = useState<FoodWasteRecord[]>([]);
  const [summary, setSummary] = useState({
    totalPreparedKg: 0,
    totalConsumedKg: 0,
    totalWastedKg: 0,
    averageDailyWasteKg: 0,
    distinctDays: 0,
    recordCount: 0,
  });
  const [dailyTrend, setDailyTrend] = useState<
    Array<{ date: string; preparedKg: number; consumedKg: number; wastedKg: number }>
  >([]);
  const [weeklyTrend, setWeeklyTrend] = useState<
    Array<{ weekStart: string; wastedKg: number; preparedKg: number; consumedKg: number }>
  >([]);

  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [provider, setProvider] = useState('Central College Canteen');
  const [foodCategory, setFoodCategory] = useState('Cooked Meals');
  const [preparedKg, setPreparedKg] = useState('');
  const [consumedKg, setConsumedKg] = useState('');
  const [wastedKg, setWastedKg] = useState('');
  const [adjustmentNote, setAdjustmentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getRecords({
        source: sourceFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: search || undefined,
      });
      setRecords(res.records);
      setSummary(res.summary);
      setDailyTrend(res.dailyTrend);
      setWeeklyTrend(res.weeklyTrend);
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, [sourceFilter, startDate, endDate, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setDate(new Date().toISOString().slice(0, 10));
    setProvider('Central College Canteen');
    setFoodCategory('Cooked Meals');
    setPreparedKg('');
    setConsumedKg('');
    setWastedKg('');
    setAdjustmentNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    const p = Number(preparedKg);
    const c = Number(consumedKg);
    const w = Number(wastedKg);

    if (!date || !provider.trim() || !foodCategory.trim()) {
      setStatusMsg({ type: 'error', text: 'All required fields must be completed.' });
      return;
    }
    if (!Number.isFinite(p) || !Number.isFinite(c) || !Number.isFinite(w) || p < 0 || c < 0 || w < 0) {
      setStatusMsg({ type: 'error', text: 'Prepared, consumed, and wasted quantities must be non-negative numbers.' });
      return;
    }
    if (c + w > p + 1e-6 && !adjustmentNote.trim()) {
      setStatusMsg({
        type: 'error',
        text: 'Consumed + Wasted exceeds Prepared quantity. Provide an adjustment note explaining the difference (e.g. previous-day carryover).',
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date,
        provider: provider.trim(),
        food_category: foodCategory.trim(),
        prepared_kg: p,
        consumed_kg: c,
        wasted_kg: w,
        adjustment_note: adjustmentNote.trim() || undefined,
      };
      if (editingId !== null) {
        await api.updateRecord(editingId, payload);
        setStatusMsg({ type: 'success', text: 'Food waste record updated in SQLite.' });
      } else {
        await api.createRecord(payload);
        setStatusMsg({ type: 'success', text: 'New food waste record saved to SQLite.' });
      }
      resetForm();
      await loadData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (rec: FoodWasteRecord) => {
    setEditingId(rec.id);
    setDate(rec.date);
    setProvider(rec.provider);
    setFoodCategory(rec.food_category);
    setPreparedKg(String(rec.prepared_kg));
    setConsumedKg(String(rec.consumed_kg));
    setWastedKg(String(rec.wasted_kg));
    setAdjustmentNote(rec.adjustment_note ?? '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: number) => {
    setStatusMsg(null);
    try {
      await api.deleteRecord(id);
      if (editingId === id) resetForm();
      setStatusMsg({ type: 'success', text: 'Record deleted from SQLite.' });
      await loadData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    }
  };

  const handleLoadDemo = async (mode: '7day' | '21day') => {
    setStatusMsg(null);
    try {
      const res = await api.loadDemo(mode);
      setStatusMsg({
        type: 'success',
        text: `Loaded ${res.inserted} ${mode === '7day' ? '7-day sample' : '21-day multi-week'} demonstration records.`,
      });
      await loadData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    }
  };

  const handleClearDemo = async () => {
    setStatusMsg(null);
    try {
      const res = await api.clearDemo();
      setStatusMsg({ type: 'success', text: `Cleared ${res.removed} demonstration records.` });
      await loadData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    }
  };

  const dailyBarData = {
    labels: dailyTrend.map((d) => d.date),
    datasets: [
      {
        label: 'Daily Waste (kg)',
        data: dailyTrend.map((d) => d.wastedKg),
        backgroundColor: FOREST_PALETTE.emerald,
        borderRadius: 4,
      },
    ],
  };

  const weeklyLineData = {
    labels: weeklyTrend.map((w) => `Week of ${w.weekStart}`),
    datasets: [
      {
        label: 'Weekly Total Waste (kg)',
        data: weeklyTrend.map((w) => w.wastedKg),
        borderColor: FOREST_PALETTE.forest,
        backgroundColor: 'rgba(20, 61, 43, 0.1)',
        fill: true,
        borderWidth: 2.5,
        tension: 0.2,
      },
    ],
  };

  const comparisonData = {
    labels: dailyTrend.map((d) => d.date),
    datasets: [
      {
        label: 'Prepared (kg)',
        data: dailyTrend.map((d) => d.preparedKg),
        backgroundColor: '#143D2B',
        borderRadius: 3,
      },
      {
        label: 'Consumed (kg)',
        data: dailyTrend.map((d) => d.consumedKg),
        backgroundColor: '#1E7A4C',
        borderRadius: 3,
      },
      {
        label: 'Wasted (kg)',
        data: dailyTrend.map((d) => d.wastedKg),
        backgroundColor: '#D97706',
        borderRadius: 3,
      },
    ],
  };

  const numPrep = Number(preparedKg);
  const numCons = Number(consumedKg);
  const numWaste = Number(wastedKg);
  const exceedsPrepared =
    preparedKg !== '' &&
    consumedKg !== '' &&
    wastedKg !== '' &&
    Number.isFinite(numPrep) &&
    Number.isFinite(numCons) &&
    Number.isFinite(numWaste) &&
    numCons + numWaste > numPrep + 1e-6;

  return (
    <div className="space-y-6">
      {/* Demo Mode & Source Filter Bar */}
      <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-semibold text-base text-[#111D16]">
            Module 1 · Food Waste Data Collection &amp; Historical Analysis
          </h2>
          <p className="text-xs text-[#5B6E62] mt-0.5">
            Demonstration records are explicitly marked and separated from actual collected kitchen logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleLoadDemo('7day')}
            className="px-3 py-1.5 text-xs font-medium bg-[#E6F4EC] text-[#143D2B] hover:bg-[#D4ECDE] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Load 7-Day Demo (10–16 kg)
          </button>
          <button
            type="button"
            onClick={() => handleLoadDemo('21day')}
            className="px-3 py-1.5 text-xs font-medium bg-[#E6F4EC] text-[#143D2B] hover:bg-[#D4ECDE] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Load 21-Day Multi-Week Demo
          </button>
          <button
            type="button"
            onClick={handleClearDemo}
            className="px-3 py-1.5 text-xs font-medium border border-[#DCE6DF] text-[#4A5D52] hover:text-[#111D16] hover:bg-[#F2F6F3] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Clear Demo Data
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          role="alert"
          className={`rounded-xl px-4 py-3 text-sm border ${
            statusMsg.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-[#E6F4EC] border-[#A7D7BA] text-[#143D2B]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
          <p className="text-xs text-[#5B6E62]">Total Prepared</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#111D16] mt-1">
            {summary.totalPreparedKg.toFixed(2)} kg
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
          <p className="text-xs text-[#5B6E62]">Total Consumed</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#1E7A4C] mt-1">
            {summary.totalConsumedKg.toFixed(2)} kg
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
          <p className="text-xs text-[#5B6E62]">Total Wasted</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#B45309] mt-1">
            {summary.totalWastedKg.toFixed(2)} kg
          </p>
        </div>
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
          <p className="text-xs text-[#5B6E62]">Average Daily Waste</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#143D2B] mt-1">
            {summary.averageDailyWasteKg.toFixed(2)} kg
          </p>
        </div>
      </div>

      {/* Data Entry Form + Records Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-4 bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#EBF1ED]">
            <h3 className="font-display font-semibold text-sm text-[#111D16]">
              {editingId !== null ? `Edit Record #${editingId}` : 'Log Daily Food Waste'}
            </h3>
            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs text-[#5B6E62] hover:text-[#111D16] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Cancel
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1">Date *</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#DCE6DF] rounded-lg focus:outline-none focus:border-[#1E7A4C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1">Food Provider Name *</label>
            <input
              type="text"
              required
              placeholder="e.g., Central College Canteen"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#DCE6DF] rounded-lg focus:outline-none focus:border-[#1E7A4C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1">Food Category / Item *</label>
            <select
              value={foodCategory}
              onChange={(e) => setFoodCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#DCE6DF] rounded-lg bg-white focus:outline-none focus:border-[#1E7A4C]"
            >
              {FOOD_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">Prepared (kg) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={preparedKg}
                onChange={(e) => setPreparedKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE6DF] rounded-lg focus:outline-none focus:border-[#1E7A4C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">Consumed (kg) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={consumedKg}
                onChange={(e) => setConsumedKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE6DF] rounded-lg focus:outline-none focus:border-[#1E7A4C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">Wasted (kg) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={wastedKg}
                onChange={(e) => setWastedKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE6DF] rounded-lg focus:outline-none focus:border-[#1E7A4C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1">
              Adjustment Note {exceedsPrepared ? '(Required: Consumed + Waste > Prepared)' : '(Optional)'}
            </label>
            <input
              type="text"
              placeholder="Explain carryover stock or variance if applicable"
              value={adjustmentNote}
              required={exceedsPrepared}
              onChange={(e) => setAdjustmentNote(e.target.value)}
              className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none ${
                exceedsPrepared ? 'border-amber-500 bg-amber-50/40' : 'border-[#DCE6DF] focus:border-[#1E7A4C]'
              }`}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#143D2B] hover:bg-[#1E7A4C] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'Saving...' : editingId !== null ? 'Update Record' : 'Add Food Waste Record'}
          </button>
        </form>

        {/* Table */}
        <div className="xl:col-span-8 bg-white border border-[#DCE6DF] rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EBF1ED]">
            <div className="flex items-center gap-1 p-1 bg-[#F2F6F3] rounded-lg w-fit">
              {(['all', 'actual', 'demo'] as DataSourceFilter[]).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => onSourceFilterChange(src)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    sourceFilter === src ? 'bg-[#143D2B] text-white' : 'text-[#3D5245]'
                  }`}
                >
                  {src === 'all' ? 'All' : src === 'actual' ? 'Actual' : 'Demo'}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5B6E62] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search provider or item..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs border border-[#DCE6DF] rounded-lg focus:outline-none focus:border-[#1E7A4C]"
                />
              </div>
              <input
                type="date"
                aria-label="Filter start date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-[#DCE6DF] rounded-lg"
              />
              <input
                type="date"
                aria-label="Filter end date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-[#DCE6DF] rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE6DF] text-xs font-medium text-[#5B6E62]">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 px-3">Provider &amp; Source</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Prepared</th>
                  <th className="py-2.5 px-3 text-right">Consumed</th>
                  <th className="py-2.5 px-3 text-right">Wasted</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EF] text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-[#5B6E62]">
                      Loading records from SQLite...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-[#5B6E62]">
                      No food waste records match your filter. Add a record on the left or load the demonstration dataset.
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#F7F9F8] transition-colors">
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-[#111D16] whitespace-nowrap">
                        {rec.date}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-xs font-medium text-[#111D16]">{rec.provider}</div>
                        <div className="text-[11px] text-[#5B6E62]">
                          {rec.is_demo === 1 ? 'Demonstration Data' : 'Actual Collected'}
                          {rec.adjustment_note ? ` · ${rec.adjustment_note}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#3D5245]">{rec.food_category}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                        {rec.prepared_kg.toFixed(1)} kg
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#1E7A4C]">
                        {rec.consumed_kg.toFixed(1)} kg
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs font-semibold text-[#B45309]">
                        {rec.wasted_kg.toFixed(1)} kg
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => startEdit(rec)}
                          aria-label={`Edit record ${rec.id}`}
                          className="p-1.5 text-[#3D5245] hover:text-[#143D2B] cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rec.id)}
                          aria-label={`Delete record ${rec.id}`}
                          className="p-1.5 text-[#687B70] hover:text-red-700 cursor-pointer ml-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3 Required Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <h3 className="font-display font-semibold text-sm text-[#111D16] mb-1">
            Daily Food Waste Bar Chart
          </h3>
          <p className="text-xs text-[#5B6E62] mb-4">Total daily waste (kg)</p>
          <div className="h-56">
            <Bar data={dailyBarData} options={baseChartOptions} />
          </div>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <h3 className="font-display font-semibold text-sm text-[#111D16] mb-1">
            Weekly Food Waste Line Chart
          </h3>
          <p className="text-xs text-[#5B6E62] mb-4">Aggregated weekly waste totals (kg)</p>
          <div className="h-56">
            <Line data={weeklyLineData} options={baseChartOptions} />
          </div>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <h3 className="font-display font-semibold text-sm text-[#111D16] mb-1">
            Prepared vs Consumed vs Wasted
          </h3>
          <p className="text-xs text-[#5B6E62] mb-4">Daily mass balance comparison (kg)</p>
          <div className="h-56">
            <Bar data={comparisonData} options={baseChartOptions} />
          </div>
        </div>
      </div>
    </div>
  );
};
