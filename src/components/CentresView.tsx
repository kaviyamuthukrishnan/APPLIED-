import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, MapPin, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import type { DonationCentre } from '../types';

export const CentresView: React.FC = () => {
  const [centres, setCentres] = useState<DonationCentre[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [contact, setContact] = useState('');
  const [acceptedCategories, setAcceptedCategories] = useState('Cooked Meals, Rice & Curry, All');
  const [requiredKg, setRequiredKg] = useState('');
  const [maxCapacityKg, setMaxCapacityKg] = useState('');
  const [availableCapacityKg, setAvailableCapacityKg] = useState('');
  const [distanceKm, setDistanceKm] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadCentres = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getCentres();
      setCentres(data);
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCentres();
  }, [loadCentres]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setLocation('');
    setContact('');
    setAcceptedCategories('Cooked Meals, Rice & Curry, All');
    setRequiredKg('');
    setMaxCapacityKg('');
    setAvailableCapacityKg('');
    setDistanceKm('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const req = Number(requiredKg);
    const maxCap = Number(maxCapacityKg);
    const availCap = Number(availableCapacityKg);
    const dist = Number(distanceKm);

    if (!name.trim() || !location.trim() || !contact.trim() || !acceptedCategories.trim()) {
      setStatusMsg({ type: 'error', text: 'All text fields are required.' });
      return;
    }
    if (availCap > maxCap) {
      setStatusMsg({ type: 'error', text: 'Available capacity cannot exceed maximum capacity.' });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        location: location.trim(),
        contact: contact.trim(),
        accepted_categories: acceptedCategories.trim(),
        required_kg: req,
        max_capacity_kg: maxCap,
        available_capacity_kg: availCap,
        distance_km: dist,
      };
      if (editingId !== null) {
        await api.updateCentre(editingId, payload);
        setStatusMsg({ type: 'success', text: 'Donation centre updated in SQLite.' });
      } else {
        await api.createCentre(payload);
        setStatusMsg({ type: 'success', text: 'New donation centre added to SQLite.' });
      }
      resetForm();
      await loadCentres();
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (c: DonationCentre) => {
    setEditingId(c.id);
    setName(c.name);
    setLocation(c.location);
    setContact(c.contact);
    setAcceptedCategories(c.accepted_categories);
    setRequiredKg(String(c.required_kg));
    setMaxCapacityKg(String(c.max_capacity_kg));
    setAvailableCapacityKg(String(c.available_capacity_kg));
    setDistanceKm(String(c.distance_km));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: number) => {
    setStatusMsg(null);
    try {
      await api.deleteCentre(id);
      if (editingId === id) resetForm();
      setStatusMsg({ type: 'success', text: 'Donation centre deleted from SQLite.' });
      await loadCentres();
    } catch (err) {
      setStatusMsg({ type: 'error', text: (err as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
        <h2 className="font-display font-semibold text-base text-[#111D16]">
          Donation Centre Directory &amp; Capacity Management
        </h2>
        <p className="text-xs text-[#5B6E62] mt-0.5">
          Register partner NGOs, shelters, and community kitchens used by the greedy redistribution optimizer.
        </p>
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
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-4 bg-white border border-[#DCE6DF] rounded-xl p-5 space-y-3.5 h-fit"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#EBF1ED]">
            <h3 className="font-display font-semibold text-sm text-[#111D16]">
              {editingId !== null ? `Edit Centre #${editingId}` : 'Register Donation Centre'}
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
            <label className="block text-xs font-medium text-[#3D5245] mb-1">Centre Name *</label>
            <input
              type="text"
              required
              placeholder="e.g., Annamalai Community Kitchen"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#DCE6DF] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1">Location *</label>
            <input
              type="text"
              required
              placeholder="Street / Sector / Area"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#DCE6DF] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1">Contact Information *</label>
            <input
              type="text"
              required
              placeholder="Phone or Coordinator Email"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#DCE6DF] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D5245] mb-1">
              Food Categories Accepted (comma-separated) *
            </label>
            <input
              type="text"
              required
              value={acceptedCategories}
              onChange={(e) => setAcceptedCategories(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#DCE6DF] rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">Required (kg) *</label>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={requiredKg}
                onChange={(e) => setRequiredKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE6DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">Distance (km) *</label>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE6DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">Max Capacity (kg) *</label>
              <input
                type="number"
                step="0.1"
                min="1"
                required
                value={maxCapacityKg}
                onChange={(e) => setMaxCapacityKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE6DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D5245] mb-1">Available Cap. (kg) *</label>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={availableCapacityKg}
                onChange={(e) => setAvailableCapacityKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE6DF] rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#143D2B] hover:bg-[#1E7A4C] rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'Saving...' : editingId !== null ? 'Update Centre' : 'Add Donation Centre'}
          </button>
        </form>

        <div className="xl:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4 h-fit">
          {loading ? (
            <div className="col-span-2 h-40 bg-white border border-[#DCE6DF] rounded-xl animate-pulse" />
          ) : centres.length === 0 ? (
            <div className="col-span-2 bg-white border border-[#DCE6DF] rounded-xl p-6 text-sm text-[#5B6E62]">
              No donation centres registered. Add a partner centre using the form.
            </div>
          ) : (
            centres.map((c) => {
              const pct = Math.min(100, Math.round((c.available_capacity_kg / c.max_capacity_kg) * 100));
              return (
                <div key={c.id} className="bg-white border border-[#DCE6DF] rounded-xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-semibold text-sm text-[#111D16]">{c.name}</h3>
                        <p className="text-xs text-[#5B6E62] flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" /> {c.location}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#143D2B] shrink-0">
                        {c.distance_km.toFixed(1)} km
                      </span>
                    </div>

                    <div className="mt-3 text-xs text-[#43564B] space-y-1">
                      <div>Contact: {c.contact}</div>
                      <div>Accepts: {c.accepted_categories}</div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#EEF3EF] space-y-2">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-[#5B6E62]">
                        Required: <strong className="text-[#111D16]">{c.required_kg.toFixed(1)} kg</strong>
                      </span>
                      <span className="text-[#5B6E62]">
                        Avail: <strong className="text-[#1E7A4C]">{c.available_capacity_kg.toFixed(1)}</strong> / {c.max_capacity_kg.toFixed(1)} kg
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#EEF3EF] rounded-full overflow-hidden">
                      <div className="h-full bg-[#1E7A4C]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-end gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => startEdit(c)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#3D5245] hover:text-[#143D2B] cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#687B70] hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
