import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Ruler, Trash2 } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { deleteGrowthMeasurement, saveGrowthMeasurement } from '../../lib/db';
import { formatDisplayDate, formatShortDate, getTodayISO, getUserFriendlyError } from '../../lib/utils';
import { LIMITS, type GrowthMeasurement } from '../../types/journal';
import { ConfirmDialog } from '../ConfirmDialog';
import { Modal } from '../Modal';

interface GrowthViewProps {
  userId: string;
  measurements: GrowthMeasurement[];
  onRefresh: () => Promise<void>;
}

export function GrowthView({ userId, measurements, onRefresh }: GrowthViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GrowthMeasurement | null>(null);
  const [deleting, setDeleting] = useState<GrowthMeasurement | null>(null);

  const [date, setDate] = useState(getTodayISO());
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [error, setError] = useState('');

  const chartData = useMemo(() => {
    return [...measurements]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => ({
        ...m,
        shortDate: formatShortDate(m.date),
      }));
  }, [measurements]);

  const tableData = useMemo(() => {
    return [...measurements].sort((a, b) => b.date.localeCompare(a.date));
  }, [measurements]);

  const latest = tableData[0] ?? null;

  const openCreate = () => {
    setEditing(null);
    setDate(getTodayISO());
    setHeightCm('');
    setWeightKg('');
    setNotes('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (m: GrowthMeasurement) => {
    setEditing(m);
    setDate(m.date);
    setHeightCm(String(m.heightCm));
    setWeightKg(String(m.weightKg));
    setNotes(m.notes);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const h = Number(heightCm);
    const w = Number(weightKg);

    if (!date) {
      setError('Please select a measurement date.');
      return;
    }
    if (!Number.isFinite(h) || h <= 0 || h > LIMITS.HEIGHT_MAX_CM) {
      setError(`Please enter a height between 0.1 and ${LIMITS.HEIGHT_MAX_CM} cm.`);
      return;
    }
    if (!Number.isFinite(w) || w <= 0 || w > LIMITS.WEIGHT_MAX_KG) {
      setError(`Please enter a weight between 0.1 and ${LIMITS.WEIGHT_MAX_KG} kg.`);
      return;
    }

    setSaving(true);
    try {
      await saveGrowthMeasurement(
        userId,
        {
          date,
          heightCm: Math.round(h * 100) / 100,
          weightKg: Math.round(w * 100) / 100,
          notes,
        },
        editing?.id
      );
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      await deleteGrowthMeasurement(userId, deleting.id);
      setDeleting(null);
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-[#2C2A26]">Growth</h1>
          <p className="text-sm text-[#5C5850] mt-1">
            Historical height and weight log. Values are shown as recorded.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Log measurement
        </button>
      </div>

      {/* Latest values */}
      {latest && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white border border-[#EAE5DC]">
            <p className="text-xs text-[#7A756C]">Latest height</p>
            <p className="font-serif text-3xl text-[#365166] tabular-nums mt-1">
              {latest.heightCm} <span className="text-base font-sans text-[#7A756C]">cm</span>
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-white border border-[#EAE5DC]">
            <p className="text-xs text-[#7A756C]">Latest weight</p>
            <p className="font-serif text-3xl text-[#354C3E] tabular-nums mt-1">
              {latest.weightKg} <span className="text-base font-sans text-[#7A756C]">kg</span>
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1 p-5 rounded-2xl bg-white border border-[#EAE5DC]">
            <p className="text-xs text-[#7A756C]">Recorded on</p>
            <p className="font-serif text-xl text-[#2C2A26] tabular-nums mt-2">
              {formatDisplayDate(latest.date)}
            </p>
          </div>
        </div>
      )}

      {chartData.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#EAE5DC] py-16 px-6 text-center">
          <Ruler className="w-8 h-8 text-[#B8B0A3] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#2C2A26] mb-1">No measurements yet</h2>
          <p className="text-sm text-[#7A756C] max-w-sm mx-auto mb-6">
            Add height and weight measurements to see historical records plotted over time.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer"
          >
            Add first measurement
          </button>
        </div>
      ) : (
        <>
          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-3xl bg-white border border-[#EAE5DC] p-6">
              <h2 className="font-serif text-xl text-[#2C2A26] mb-1">Height history</h2>
              <p className="text-xs text-[#7A756C] mb-5">Centimeters (cm)</p>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                    <XAxis
                      dataKey="shortDate"
                      tick={{ fontSize: 12, fill: '#7A756C' }}
                      stroke="#E2DCD0"
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#7A756C' }}
                      stroke="#E2DCD0"
                      domain={['auto', 'auto']}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #EAE5DC',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                      formatter={(val) => [`${val ?? ''} cm`, 'Height']}
                      labelFormatter={(label, payload) => {
                        const row = payload?.[0]?.payload as GrowthMeasurement | undefined;
                        return row ? formatDisplayDate(row.date) : String(label);
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="heightCm"
                      stroke="#6D8EA8"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#6D8EA8', strokeWidth: 0 }}
                      activeDot={{ r: 6, fill: '#365166' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-3xl bg-white border border-[#EAE5DC] p-6">
              <h2 className="font-serif text-xl text-[#2C2A26] mb-1">Weight history</h2>
              <p className="text-xs text-[#7A756C] mb-5">Kilograms (kg)</p>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                    <XAxis
                      dataKey="shortDate"
                      tick={{ fontSize: 12, fill: '#7A756C' }}
                      stroke="#E2DCD0"
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#7A756C' }}
                      stroke="#E2DCD0"
                      domain={['auto', 'auto']}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #EAE5DC',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                      formatter={(val) => [`${val ?? ''} kg`, 'Weight']}
                      labelFormatter={(label, payload) => {
                        const row = payload?.[0]?.payload as GrowthMeasurement | undefined;
                        return row ? formatDisplayDate(row.date) : String(label);
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="weightKg"
                      stroke="#5C7A67"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#5C7A67', strokeWidth: 0 }}
                      activeDot={{ r: 6, fill: '#354C3E' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Measurement Table */}
          <section className="rounded-3xl bg-white border border-[#EAE5DC] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE5DC]">
              <h2 className="font-serif text-lg text-[#2C2A26]">Recorded measurements</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#7A756C] border-b border-[#EAE5DC] bg-[#FAF8F4]">
                    <th className="py-3 px-6 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium text-right">Height</th>
                    <th className="py-3 px-4 font-medium text-right">Weight</th>
                    <th className="py-3 px-4 font-medium hidden sm:table-cell">Notes</th>
                    <th className="py-3 px-6 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE5DC]">
                  {tableData.map((m) => (
                    <tr key={m.id} className="hover:bg-[#FAF8F4]/70 transition-colors">
                      <td className="py-3.5 px-6 text-[#2C2A26] tabular-nums whitespace-nowrap">
                        {formatDisplayDate(m.date)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#2C2A26] tabular-nums whitespace-nowrap">
                        {m.heightCm} cm
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#2C2A26] tabular-nums whitespace-nowrap">
                        {m.weightKg} kg
                      </td>
                      <td className="py-3.5 px-4 text-[#5C5850] hidden sm:table-cell max-w-xs truncate">
                        {m.notes || '—'}
                      </td>
                      <td className="py-2.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            aria-label={`Edit measurement on ${formatDisplayDate(m.date)}`}
                            className="p-2 rounded-lg text-[#5C5850] hover:bg-[#F3EFE7] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(m)}
                            aria-label={`Delete measurement on ${formatDisplayDate(m.date)}`}
                            className="p-2 rounded-lg text-[#A85454] hover:bg-[#FAF0F0] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit measurement' : 'Log measurement'}
        subtitle="Measurements are stored purely as historical records without medical interpretation."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="gr-date" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Measurement date
            </label>
            <input
              id="gr-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="gr-height" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Height (cm)
              </label>
              <input
                id="gr-height"
                type="number"
                step="0.1"
                min="0.1"
                max={LIMITS.HEIGHT_MAX_CM}
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="e.g., 74.5"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="gr-weight" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Weight (kg)
              </label>
              <input
                id="gr-weight"
                type="number"
                step="0.01"
                min="0.01"
                max={LIMITS.WEIGHT_MAX_KG}
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="e.g., 9.4"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="gr-notes" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Notes <span className="text-[#7A756C] font-normal">(optional)</span>
            </label>
            <textarea
              id="gr-notes"
              rows={2}
              maxLength={LIMITS.GROWTH_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Measured at clinic visit"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none resize-y"
            />
          </div>

          {error && (
            <p className="text-sm text-[#A85454] bg-[#FAF0F0] border border-[#E8CECE] rounded-xl px-4 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#5C5850] hover:bg-[#F3EFE7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Save measurement'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleConfirmDelete}
        busy={busyDelete}
        title="Delete measurement?"
        description={
          deleting
            ? `The measurement from ${formatDisplayDate(deleting.date)} will be permanently removed.`
            : ''
        }
      />
    </div>
  );
}
