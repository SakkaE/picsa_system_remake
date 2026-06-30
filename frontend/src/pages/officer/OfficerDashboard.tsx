import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import {
  fetchAssignedFarmers,
  fetchOfficerSummary,
  fetchDistrictForecast,
  fetchRecommendedCrops,
  submitAdvisoryMessage,
} from '../../api/client.js';
import { ProbabilityBar } from '../../components/ui/ProbabilityBar.js';
import { ModelProvenance } from '../../components/ui/ModelProvenance.js';

// Types for the API responses
interface OfficerSummary {
  total_farmers: number;
  decisions_count: number;
  crop_breakdown: Record<string, number>;
  raw_decisions: Array<{ farmer: string; crop: string | null; season: string }>;
}

interface Farmer {
  id: number;
  full_name: string;
  email: string;
  location_id: number | null;
}

interface Forecast {
  below_normal: number;
  normal: number;
  above_normal: number;
  predicted_rainfall_mm: number;
  predicted_class: string;
  used_real_model: boolean;
  generated_at: string;
}

interface RecommendationsResponse {
  recommendations: Array<{
    id: number;
    name: string;
    score_crop: number;
  }>;
  advisory: string;
}

export default function OfficerDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'forecast' | 'farmers' | 'broadcast'>('forecast');

  // Forecast state
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationsResponse | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);

  // Farmer summary
  const [summary, setSummary] = useState<OfficerSummary | null>(null);
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [farmersLoading, setFarmersLoading] = useState(false);

  // Broadcast
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastLoading, setBroadcastLoading] = useState(false);

  // Load forecast on mount
  useEffect(() => {
    if (user?.location) {
      setForecastLoading(true);
      Promise.all([
        fetchDistrictForecast(user.location),
        fetchRecommendedCrops(user.location),
      ])
        .then(([f, rec]) => {
          setForecast(f as Forecast);
          setRecommendations(rec as RecommendationsResponse);
        })
        .catch(console.error)
        .finally(() => setForecastLoading(false));
    }
  }, [user]);

  // Load farmers and summary when tab changes to 'farmers'
  useEffect(() => {
    if (activeTab === 'farmers' && user?.id) {
      setFarmersLoading(true);
      Promise.all([
        fetchAssignedFarmers(user.id),
        fetchOfficerSummary(user.id),
      ])
        .then(([farmersData, summaryData]) => {
          setFarmers(farmersData as Farmer[]);
          setSummary(summaryData as OfficerSummary);
        })
        .catch(console.error)
        .finally(() => setFarmersLoading(false));
    }
  }, [activeTab, user]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastBody) return;
    setBroadcastLoading(true);
    try {
      await submitAdvisoryMessage({
        group_id: null,
        title: broadcastTitle,
        body: broadcastBody,
      });
      alert('Advisory sent!');
      setBroadcastTitle('');
      setBroadcastBody('');
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
    setBroadcastLoading(false);
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Officer Dashboard</h2>

      {/* Tabs */}
      <div className="flex border-b mb-4">
        <button
          className={`px-4 py-2 ${activeTab === 'forecast' ? 'border-b-2 border-blue-600 font-semibold' : ''}`}
          onClick={() => setActiveTab('forecast')}
        >
          District Forecast
        </button>
        <button
          className={`px-4 py-2 ${activeTab === 'farmers' ? 'border-b-2 border-blue-600 font-semibold' : ''}`}
          onClick={() => setActiveTab('farmers')}
        >
          Farmer Decisions
        </button>
        <button
          className={`px-4 py-2 ${activeTab === 'broadcast' ? 'border-b-2 border-blue-600 font-semibold' : ''}`}
          onClick={() => setActiveTab('broadcast')}
        >
          Advisory Broadcast
        </button>
      </div>

      {/* Forecast Tab */}
      {activeTab === 'forecast' && (
        <div>
          {forecastLoading ? (
            <p>Loading forecast...</p>
          ) : forecast ? (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded shadow">
                <h3 className="font-semibold">Forecast for {user?.location}</h3>
                <div className="grid grid-cols-3 gap-4 mt-2">
                  <ProbabilityBar label="Below Normal" value={forecast.below_normal * 100} color="bg-blue-500" />
                  <ProbabilityBar label="Normal" value={forecast.normal * 100} color="bg-green-500" />
                  <ProbabilityBar label="Above Normal" value={forecast.above_normal * 100} color="bg-orange-500" />
                </div>
                <div className="mt-2 text-sm">
                  <p>Predicted class: <strong>{forecast.predicted_class}</strong></p>
                  <p>Predicted rainfall: {forecast.predicted_rainfall_mm?.toFixed(0)} mm</p>
                </div>
                <ModelProvenance
                  usedRealModel={forecast.used_real_model}
                  generatedAt={forecast.generated_at}
                />
              </div>

              {recommendations && (
                <div className="bg-white p-4 rounded shadow">
                  <h3 className="font-semibold">Recommended Crops</h3>
                  <ul className="mt-2 space-y-2">
                    {recommendations.recommendations?.map((c) => (
                      <li key={c.id} className="flex justify-between border-b py-1">
                        <span>{c.name}</span>
                        <span className="text-green-700">{(c.score_crop * 100).toFixed(0)}%</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 text-sm bg-gray-50 p-2 rounded">
                    <strong>Advisory:</strong> {recommendations.advisory}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p>No forecast available.</p>
          )}
        </div>
      )}

      {/* Farmers Tab */}
      {activeTab === 'farmers' && (
        <div>
          {farmersLoading ? (
            <p>Loading farmers...</p>
          ) : (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded shadow">
                <h3 className="font-semibold">Assigned Farmers</h3>
                <ul className="mt-2">
                  {farmers.map((f) => (
                    <li key={f.id} className="border-b py-1">{f.full_name} ({f.email})</li>
                  ))}
                  {farmers.length === 0 && <li className="text-gray-500">No farmers assigned.</li>}
                </ul>
              </div>

              {summary && (
                <div className="bg-white p-4 rounded shadow">
                  <h3 className="font-semibold">Aggregated Choices</h3>
                  <p>Total farmers: {summary.total_farmers}</p>
                  <p>Total decisions: {summary.decisions_count}</p>
                  <div className="mt-2">
                    <strong>Crop breakdown:</strong>
                    <ul className="list-disc list-inside">
                      {Object.entries(summary.crop_breakdown || {}).map(([crop, count]) => (
                        <li key={crop}>{crop}: {count}</li>
                      ))}
                    </ul>
                    {Object.keys(summary.crop_breakdown || {}).length === 0 && (
                      <span className="text-gray-500">No crops selected yet.</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Broadcast Tab */}
      {activeTab === 'broadcast' && (
        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-semibold mb-2">Post Advisory Broadcast</h3>
          <form onSubmit={handleBroadcast} className="space-y-3">
            <input
              type="text"
              placeholder="Title (optional)"
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              className="w-full border p-2 rounded"
            />
            <textarea
              placeholder="Message body"
              value={broadcastBody}
              onChange={(e) => setBroadcastBody(e.target.value)}
              className="w-full border p-2 rounded"
              rows={4}
              required
            />
            <button
              type="submit"
              disabled={broadcastLoading}
              className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
            >
              {broadcastLoading ? 'Sending...' : 'Send Advisory'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}