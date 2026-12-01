import React, { useCallback, useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { CheckCircle2, ShieldAlert, Truck } from 'lucide-react';
import { api } from '../lib/api';
import { baseChartOptions, FOREST_PALETTE } from '../lib/chartSetup';
import type {
  DataSourceFilter,
  PeriodMode,
  RedistributionPlanResponse,
  RedistributionRecord,
} from '../types';

interface RedistributionViewProps {
  sourceFilter: DataSourceFilter;
  harmonics: number;
  periodMode: PeriodMode;
  initialSurplusKg: number | null;
  initialPredictionId: number | null;
}

const FOOD_CATEGORIES = [
  'Cooked Meals',
  'Rice & Curry',
  'Bakery & Bread',
  'Fresh Produce',
  'Packaged Food',
  'Dairy & Desserts',
];

export const RedistributionView: React.FC<RedistributionViewProps> = ({
  sourceFilter,
  harmonics,
  periodMode,
  initialSurplusKg,
  initialPredictionId,
}) => {
  const [surplusKg, setSurplusKg] = useState<string>(
    initialSurplusKg !== null ? String(initialSurplusKg) : ''
  );
  const [predictedBaselineKg, setPredictedBaselineKg] = useState<number>(0);
  const [foodCategory, setFoodCategory] = useState('Cooked Meals');

  // Mandatory Food Safety Checklist
  const [foodType, setFoodType] = useState('Steamed Rice, Vegetable Curry & Sambar');
  const [prepTime, setPrepTime] = useState('12:30');
  const [expiryTime, setExpiryTime] = useState('18:30');
  const [storageTemp, setStorageTemp] = useState('Hot-held >= 63°C in insulated cambros');
  const [hygieneConfirmed, setHygieneConfirmed] = useState(false);
  const [notes, setNotes] = useState('');

  const [plan, setPlan] = useState<RedistributionPlanResponse | null>(null);
  const [history, setHistory] = useState<RedistributionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [committing, setCommitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadContext = useCallback(async () => {
    setLoading(true);
    try {
      const [fa, hist] = await Promise.all([
        api.analyzeFourier({ source: sourceFilter, harmonics, periodMode, forecastDays: 7 }),
        api.getRedistributionHistory(),
      ]);
      setPredictedBaselineKg(fa.estimatedSurplusKg);
      setHistory(hist);
      setSurplusKg((prev) => {
        if (initialSurplusKg !== null) return String(initialSurplusKg);
        if (prev !== '') return prev;
        return String(fa.estimatedSurplusKg || 8.5);
      });
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, [sourceFilter, harmonics, periodMode, initialSurplusKg]);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const runSimulation = useCallback(async () => {
    const val = Number(surplusKg);
    if (!Number.isFinite(val) || val < 0) return;
    try {
      const res = await api.simulateRedistribution({
        surplusKg: val,
        foodCategory,
        safetyConfirmed: hygieneConfirmed,
      });
      setPlan(res);
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    }
  }, [surplusKg, foodCategory, hygieneConfirmed]);

  useEffect(() => {
    if (surplusKg !== '') {
      runSimulation();
    }
  }, [runSimulation, surplusKg]);

  const handleCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const val = Number(surplusKg);
    if (!Number.isFinite(val) || val <= 0) {
      setStatusMsg({ type: 'error', text: 'Estimated surplus must be greater than 0 kg.' });
      return;
    }
    if (!hygieneConfirmed || !foodType.trim() || !prepTime.trim() || !expiryTime.trim() || !storageTemp.trim()) {
      setStatusMsg({
        type: 'error',
        text: 'Complete all food safety fields and confirm hygiene verification before committing redistribution.',
      });
      return;
    }

    setCommitting(true);
    try {
      const res = await api.commitRedistribution({
        surplusKg: val,
        foodCategory,
        predictionId: initialPredictionId,
        safety: {
          foodType,
          prepTime,
          expiryTime,
          storageTemp,
          hygieneConfirmed,
        },
        notes,
      });
      setStatusMsg({
        type: 'success',
        text: `Redistribution plan committed to SQLite (${res.plan.totalAllocatedKg.toFixed(2)} kg allocated, ${res.plan.remainingSurplusKg.toFixed(2)} kg remaining).`,
      });
      setHygieneConfirmed(false);
      await loadContext();
      await runSimulation();
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    } finally {
      setCommitting(false);
    }
  };

  const allocationChartData = {
    labels: plan?.allocations.map((a) => a.centreName.split(' ').slice(0, 2).join(' ')) ?? [],
    datasets: [
      {
        label: 'Allocated Surplus (kg)',
        data: plan?.allocations.map((a) => a.allocatedKg) ?? [],
        backgroundColor: FOREST_PALETTE.forest,
        borderRadius: 4,
      },
      {
        label: 'Centre Requirement (kg)',
        data: plan?.allocations.map((a) => a.requiredKg) ?? [],
        backgroundColor: '#A7D7BA',
        borderRadius: 4,
      },
      {
        label: 'Available Capacity (kg)',
        data: plan?.allocations.map((a) => a.availableCapacityKg) ?? [],
        backgroundColor: '#CBD5E1',
        borderRadius: 4,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DCE6DF] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-semibold text-base text-[#111D16]">
            Module 3 · Food Redistribution &amp; Greedy Matching Optimizer
          </h2>
          <p className="text-xs text-[#5B6E62] mt-0.5">
            Fourier Model Estimated Surplus:{' '}
            <span className="font-mono tabular-nums font-semibold text-[#143D2B]">
              {predictedBaselineKg.toFixed(2)} kg
            </span>{' '}
            · Ranked by distance, category suitability, and available capacity
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSurplusKg(String(predictedBaselineKg))}
          className="px-3.5 py-2 text-xs font-semibold bg-[#E6F4EC] text-[#143D2B] hover:bg-[#D4ECDE] rounded-lg cursor-pointer whitespace-nowrap w-fit"
        >
          Sync Fourier Predicted Surplus ({predictedBaselineKg.toFixed(2)} kg)
        </button>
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Surplus Input & Food Safety Verification Gate */}
        <form
          onSubmit={handleCommit}
          className="xl:col-span-5 bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-4 h-fit"
        >
          <div className="pb-3 border-b border-[#EBF1ED]">
            <h3 className="font-display font-semibold text-sm text-[#111D16]">
              1. Surplus Input &amp; Food Safety Verification
            </h3>
            <p className="text-xs text-[#5B6E62] mt-0.5">
              Only food confirmed safe and within its usable window is eligible for redistribution.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">
                Estimated Surplus (kg) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={surplusKg}
                onChange={(e) => setSurplusKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE6DF] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">
                Food Category *
              </label>
              <select
                value={foodCategory}
                onChange={(e) => setFoodCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#DCE6DF] rounded-lg bg-white"
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-[#F7F9F8] border border-[#DCE6DF] rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#143D2B]">
              {hygieneConfirmed ? (
                <CheckCircle2 className="w-4 h-4 text-[#1E7A4C]" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-600" />
              )}
              <span>Mandatory Food Safety Checklist</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">Specific Food Type *</label>
              <input
                type="text"
                required
                value={foodType}
                onChange={(e) => setFoodType(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-[#DCE6DF] rounded-lg bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#3D5245] mb-1">Preparation Time *</label>
                <input
                  type="time"
                  required
                  value={prepTime}
                  onChange={(e) => setPrepTime(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono border border-[#DCE6DF] rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D5245] mb-1">Usable Until (Expiry) *</label>
                <input
                  type="time"
                  required
                  value={expiryTime}
                  onChange={(e) => setExpiryTime(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono border border-[#DCE6DF] rounded-lg bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">
                Storage &amp; Temperature Condition *
              </label>
              <input
                type="text"
                required
                value={storageTemp}
                onChange={(e) => setStorageTemp(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-[#DCE6DF] rounded-lg bg-white"
              />
            </div>

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={hygieneConfirmed}
                onChange={(e) => setHygieneConfirmed(e.target.checked)}
                className="mt-0.5 accent-[#143D2B] w-4 h-4 cursor-pointer"
              />
              <span className="text-xs text-[#2B3E33] leading-snug">
                I confirm this surplus food was inspected for hygiene, sealed in clean food-grade containers, and is safe for human donation.
              </span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1">Dispatch Notes (Optional)</label>
            <input
              type="text"
              placeholder="Volunteer pickup contact or vehicle note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#DCE6DF] rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={committing || !hygieneConfirmed || (plan?.totalAllocatedKg ?? 0) <= 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#143D2B] hover:bg-[#1E7A4C] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Truck className="w-4 h-4" />
            {committing ? 'Committing Plan...' : 'Confirm & Commit Redistribution Plan'}
          </button>
        </form>

        {/* Greedy Matching Results + Chart */}
        <div className="xl:col-span-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
              <p className="text-xs text-[#5B6E62]">Input Surplus</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#111D16] mt-1">
                {(plan?.surplusInputKg ?? Number(surplusKg || 0)).toFixed(2)} kg
              </p>
            </div>
            <div className="bg-[#143D2B] text-white rounded-xl p-4">
              <p className="text-xs text-[#A7E3C1]">Allocated Food</p>
              <p className="font-mono tabular-nums text-xl font-bold mt-1">
                {(plan?.totalAllocatedKg ?? 0).toFixed(2)} kg
              </p>
            </div>
            <div className="bg-white border border-[#DCE6DF] rounded-xl p-4">
              <p className="text-xs text-[#5B6E62]">Remaining Unallocated</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#B45309] mt-1">
                {(plan?.remainingSurplusKg ?? 0).toFixed(2)} kg
              </p>
            </div>
          </div>

          {!hygieneConfirmed && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
              Safety Gate Locked: Tick the hygiene confirmation checkbox on the left to unlock live greedy allocation across matching donation centres.
            </div>
          )}

          {/* Greedy Ranked Table */}
          <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
            <h3 className="font-display font-semibold text-sm text-[#111D16] mb-3">
              2. Greedy Matching Recommendations (Ranked by Distance &amp; Suitability)
            </h3>
            {loading ? (
              <p className="text-xs text-[#5B6E62]">Computing greedy allocation...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                      <th className="py-2 pr-3">Recommended Centre</th>
                      <th className="py-2 px-3 text-right">Distance</th>
                      <th className="py-2 px-3 text-right">Required</th>
                      <th className="py-2 px-3 text-right">Avail. Cap.</th>
                      <th className="py-2 px-3 text-right">Allocated</th>
                      <th className="py-2 pl-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3EF]">
                    {plan?.allocations.map((item) => (
                      <tr key={item.centreId} className="hover:bg-[#F7F9F8]">
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-[#111D16]">{item.centreName}</div>
                          <div className="text-[11px] text-[#5B6E62]">
                            {item.location} · Score {item.suitabilityScore}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {item.distanceKm.toFixed(1)} km
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {item.requiredKg.toFixed(1)} kg
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {item.availableCapacityKg.toFixed(1)} kg
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#143D2B]">
                          {item.allocatedKg.toFixed(2)} kg
                        </td>
                        <td className="py-2.5 pl-3">
                          <span
                            className={`text-xs font-medium ${
                              item.status === 'Allocated'
                                ? 'text-[#1E7A4C]'
                                : item.status === 'Partial Allocation'
                                ? 'text-[#0D9488]'
                                : item.status === 'Category Mismatch'
                                ? 'text-[#687B70]'
                                : 'text-[#B45309]'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Redistribution Allocation Chart */}
          <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
            <h3 className="font-display font-semibold text-sm text-[#111D16] mb-1">
              3. Redistribution Allocation Chart
            </h3>
            <p className="text-xs text-[#5B6E62] mb-4">
              Allocated quantity vs centre requirement and available capacity (kg)
            </p>
            <div className="h-60">
              <Bar data={allocationChartData} options={baseChartOptions} />
            </div>
          </div>
        </div>
      </div>

      {/* Committed Redistribution History */}
      <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
        <h3 className="font-display font-semibold text-sm text-[#111D16] mb-3">
          Committed Redistribution Dispatch Log (SQLite)
        </h3>
        {history.length === 0 ? (
          <p className="text-xs text-[#5B6E62]">
            No redistribution dispatches committed yet. Complete the safety checklist and click &ldquo;Confirm &amp; Commit Redistribution Plan&rdquo;.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DCE6DF] text-[#5B6E62]">
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 px-3">Donation Centre</th>
                  <th className="py-2 px-3">Food &amp; Safety Audit</th>
                  <th className="py-2 px-3 text-right">Allocated</th>
                  <th className="py-2 pl-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EF]">
                {history.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 font-mono tabular-nums whitespace-nowrap">
                      {r.created_at.slice(0, 16)}
                    </td>
                    <td className="py-2 px-3">
                      <span className="font-medium text-[#111D16]">{r.centre_name}</span>
                      <span className="text-[#5B6E62]"> · {r.distance_km?.toFixed(1)} km</span>
                    </td>
                    <td className="py-2 px-3 text-[#43564B]">
                      {r.food_type} · Prep {r.prep_time} · Exp {r.expiry_time} · {r.storage_temp}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[#143D2B]">
                      {r.allocated_kg.toFixed(2)} kg
                    </td>
                    <td className="py-2 pl-3 text-[#1E7A4C] font-medium">{r.status}</td>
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
