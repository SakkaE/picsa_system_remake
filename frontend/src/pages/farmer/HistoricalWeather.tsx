import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import { fetchClimateHistory, fetchDistricts } from '../../api/client.js';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
} from 'recharts';

export default function HistoricalWeather() {
  const { user } = useAuth();
  const [districts, setDistricts] = useState<string[]>([]);
  const [selectedDistrict, setSelectedDistrict] = useState<string>(user?.location || 'Lilongwe');
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDistricts()
      .then(setDistricts)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedDistrict) return;
    setLoading(true);
    fetchClimateHistory()
      .then((data) => {
        // data is array of { year, district1: value, district2: value, ... }
        // We need to extract the series for selected district
        const series = data.map((row: any) => ({
          year: row.year,
          rainfall: row[selectedDistrict] || null,
        }));
        setHistory(series.filter((d: {year: number; rainfall: number | null}) => d.rainfall !== null));
        setError(null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [selectedDistrict]);

  if (loading) return <div className="p-4">Loading historical data...</div>;
  if (error) return <div className="p-4 text-red-600">Error: {error}</div>;

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Historical Weather</h2>
      <div className="mb-4">
        <label className="mr-2">Select District:</label>
        <select
          value={selectedDistrict}
          onChange={(e) => setSelectedDistrict(e.target.value)}
          className="border p-1 rounded"
          aria-label="Select district"
        >
          {districts.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>
      <div className="bg-white p-4 rounded shadow">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={history}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="year" />
            <YAxis label={{ value: 'Rainfall (mm)', angle: -90, position: 'insideLeft' }} />
            <Tooltip />
            <Legend />
            <Line
              type="monotone"
              dataKey="rainfall"
              stroke="#2563eb"
              strokeWidth={2}
              dot={false}
              name={selectedDistrict}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 text-sm text-gray-600">
        Showing annual rainfall for {selectedDistrict} from {history.length > 0 ? history[0]?.year : 'N/A'} to{' '}
        {history.length > 0 ? history[history.length - 1]?.year : 'N/A'}
      </div>
    </div>
  );
}