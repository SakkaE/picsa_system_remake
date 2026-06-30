import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import { useDecisions } from '../../hooks/useDecisions.js';
import { useCrops } from '../../hooks/useCrops.js';
import {
  submitDecision,
  recordDecisionOutcome,
  submitYieldRecord,
  fetchMyYieldRecords,
} from '../../api/client.js';

export default function DecisionPage() {
  const { user } = useAuth();
  const { decisions, loading: decisionsLoading, error: decisionsError } = useDecisions();
  const { crops, loading: cropsLoading } = useCrops();
  const [yieldRecords, setYieldRecords] = useState<any[]>([]);

  // Form states
  const [season, setSeason] = useState('');
  const [selectedCrops, setSelectedCrops] = useState<string[]>([]);
  const [reasoning, setReasoning] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);

  // Outcome form
  const [outcomeDecisionId, setOutcomeDecisionId] = useState<number | null>(null);
  const [seasonOutcome, setSeasonOutcome] = useState('');
  const [yieldEstimate, setYieldEstimate] = useState('');
  const [outcomeNotes, setOutcomeNotes] = useState('');

  // Yield record form
  const [yieldCrop, setYieldCrop] = useState('');
  const [yieldSeason, setYieldSeason] = useState('');
  const [actualYield, setActualYield] = useState('');
  const [yieldCategory, setYieldCategory] = useState('');
  const [rainfallActual, setRainfallActual] = useState('');
  const [yieldNotes, setYieldNotes] = useState('');

  useEffect(() => {
    if (user?.id) {
      fetchMyYieldRecords(user.id)
        .then(setYieldRecords)
        .catch(console.error);
    }
  }, [user]);

  const handleSubmitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!season || selectedCrops.length === 0) return;
    setSubmitLoading(true);
    try {
      await submitDecision({ season, crops: selectedCrops, reasoning });
      alert('Decision saved!');
      setSeason('');
      setSelectedCrops([]);
      setReasoning('');
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
    setSubmitLoading(false);
  };

  const handleRecordOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcomeDecisionId || !seasonOutcome) return;
    try {
      await recordDecisionOutcome(outcomeDecisionId, {
        season_outcome: seasonOutcome,
        yield_estimate_tha: yieldEstimate ? parseFloat(yieldEstimate) : undefined,
        outcome_notes: outcomeNotes,
      });
      alert('Outcome recorded!');
      setOutcomeDecisionId(null);
      setSeasonOutcome('');
      setYieldEstimate('');
      setOutcomeNotes('');
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
  };

  const handleSubmitYield = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!yieldCrop || !yieldSeason) return;
    try {
      await submitYieldRecord({
        farmer_id: user?.id,
        crop_name: yieldCrop,
        season: yieldSeason,
        actual_yield_kg: actualYield ? parseFloat(actualYield) : undefined,
        yield_category: yieldCategory || undefined,
        rainfall_actual_mm: rainfallActual ? parseFloat(rainfallActual) : undefined,
        notes: yieldNotes,
      });
      alert('Yield record saved!');
      setYieldCrop('');
      setYieldSeason('');
      setActualYield('');
      setYieldCategory('');
      setRainfallActual('');
      setYieldNotes('');
      // Refresh yield records
      if (user?.id) {
        const updated = await fetchMyYieldRecords(user.id);
        setYieldRecords(updated);
      }
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
  };

  if (decisionsLoading || cropsLoading) return <div className="p-4">Loading...</div>;
  if (decisionsError) return <div className="p-4 text-red-600">Error: {decisionsError}</div>;

  return (
    <div className="p-6 space-y-8">
      <h2 className="text-2xl font-bold">My Decisions & Yield Records</h2>

      {/* List of existing decisions */}
      <div>
        <h3 className="text-xl font-semibold mb-2">Your Decisions</h3>
        {decisions.length === 0 ? (
          <p className="text-gray-500">No decisions yet.</p>
        ) : (
          <ul className="space-y-2">
            {decisions.map((d) => (
              <li key={d.id} className="border p-3 rounded">
                <div className="flex justify-between">
                  <span className="font-medium">Season: {d.season}</span>
                  <span className="text-sm text-gray-500">
                    {new Date(d.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-sm">
                  Crops: {d.crops?.join(', ') || 'N/A'}
                </div>
                {d.reasoning && <div className="text-sm text-gray-600">Reasoning: {d.reasoning}</div>}
                {d.season_outcome && (
                  <div className="text-sm mt-1">
                    Outcome: <span className="font-medium">{d.season_outcome}</span>
                    {d.yield_estimate_tha && ` (Yield: ${d.yield_estimate_tha} t/ha)`}
                  </div>
                )}
                {!d.season_outcome && (
                  <button
                    onClick={() => setOutcomeDecisionId(d.id)}
                    className="mt-1 text-blue-600 text-sm hover:underline"
                  >
                    Record Outcome
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Outcome form (conditional) */}
      {outcomeDecisionId && (
        <form onSubmit={handleRecordOutcome} className="border p-4 rounded bg-gray-50">
          <h4 className="font-semibold">Record Outcome for Decision #{outcomeDecisionId}</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
            <select
              value={seasonOutcome}
              onChange={(e) => setSeasonOutcome(e.target.value)}
              className="border p-2 rounded"
              required
              aria-label="Season outcome"
            >
              <option value="">Select outcome</option>
              <option value="Success">Success</option>
              <option value="Partial">Partial</option>
              <option value="Failure">Failure</option>
            </select>
            <input
              type="number"
              placeholder="Yield estimate (t/ha)"
              value={yieldEstimate}
              onChange={(e) => setYieldEstimate(e.target.value)}
              className="border p-2 rounded"
            />
            <input
              type="text"
              placeholder="Notes (optional)"
              value={outcomeNotes}
              onChange={(e) => setOutcomeNotes(e.target.value)}
              className="border p-2 rounded col-span-2"
            />
          </div>
          <div className="mt-2 space-x-2">
            <button type="submit" className="bg-blue-600 text-white px-4 py-1 rounded">
              Save Outcome
            </button>
            <button
              type="button"
              onClick={() => setOutcomeDecisionId(null)}
              className="bg-gray-300 px-4 py-1 rounded"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Submit new decision */}
      <div className="border p-4 rounded">
        <h3 className="text-xl font-semibold mb-2">Make a New Decision</h3>
        <form onSubmit={handleSubmitDecision} className="space-y-3">
          <input
            type="text"
            placeholder="Season (e.g., 2025-2026)"
            value={season}
            onChange={(e) => setSeason(e.target.value)}
            className="w-full border p-2 rounded"
            required
          />
          <div>
            <label className="block text-sm font-medium">Select Crops</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {crops.map((c) => (
                <label key={c.id} className="inline-flex items-center">
                  <input
                    type="checkbox"
                    value={c.name}
                    checked={selectedCrops.includes(c.name)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedCrops([...selectedCrops, c.name]);
                      } else {
                        setSelectedCrops(selectedCrops.filter((n) => n !== c.name));
                      }
                    }}
                    className="mr-1"
                  />
                  {c.name}
                </label>
              ))}
            </div>
          </div>
          <textarea
            placeholder="Reasoning (optional)"
            value={reasoning}
            onChange={(e) => setReasoning(e.target.value)}
            className="w-full border p-2 rounded"
            rows={2}
          />
          <button
            type="submit"
            disabled={submitLoading || selectedCrops.length === 0}
            className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
          >
            {submitLoading ? 'Saving...' : 'Save Decision'}
          </button>
        </form>
      </div>

      {/* Yield record form */}
      <div className="border p-4 rounded">
        <h3 className="text-xl font-semibold mb-2">Add Yield Record</h3>
        <form onSubmit={handleSubmitYield} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            placeholder="Crop name"
            value={yieldCrop}
            onChange={(e) => setYieldCrop(e.target.value)}
            className="border p-2 rounded"
            required
          />
          <input
            type="text"
            placeholder="Season"
            value={yieldSeason}
            onChange={(e) => setYieldSeason(e.target.value)}
            className="border p-2 rounded"
            required
          />
          <input
            type="number"
            placeholder="Actual yield (kg)"
            value={actualYield}
            onChange={(e) => setActualYield(e.target.value)}
            className="border p-2 rounded"
          />
          <select
            value={yieldCategory}
            onChange={(e) => setYieldCategory(e.target.value)}
            className="border p-2 rounded"
            aria-label = "Yield Category"
          >
            <option value="">Category</option>
            <option value="Poor">Poor</option>
            <option value="Fair">Fair</option>
            <option value="Good">Good</option>
            <option value="Excellent">Excellent</option>
          </select>
          <input
            type="number"
            placeholder="Actual rainfall (mm)"
            value={rainfallActual}
            onChange={(e) => setRainfallActual(e.target.value)}
            className="border p-2 rounded"
          />
          <input
            type="text"
            placeholder="Notes"
            value={yieldNotes}
            onChange={(e) => setYieldNotes(e.target.value)}
            className="border p-2 rounded"
          />
          <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded md:col-span-2">
            Save Yield Record
          </button>
        </form>
      </div>

      {/* Display yield records */}
      <div>
        <h3 className="text-xl font-semibold mb-2">Your Yield History</h3>
        {yieldRecords.length === 0 ? (
          <p className="text-gray-500">No yield records yet.</p>
        ) : (
          <ul className="space-y-1">
            {yieldRecords.slice(0, 5).map((r) => (
              <li key={r.id} className="border-b py-1 text-sm">
                <span className="font-medium">{r.crop_name}</span> – {r.season} – {r.actual_yield_kg ? `${r.actual_yield_kg} kg` : 'N/A'}
                {r.yield_category && ` (${r.yield_category})`}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}