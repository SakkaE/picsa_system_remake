import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import { fetchCropsComparison } from '../../api/client.js';

export default function CropComparison() {
  const { user } = useAuth();
  const [comparison, setComparison] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    fetchCropsComparison(user.id)
      .then((data) => {
        setComparison(data);
        setError(null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return <div className="p-4">Loading crop comparison...</div>;
  if (error) return <div className="p-4 text-red-600">Error: {error}</div>;
  if (!comparison) return <div className="p-4">No data available.</div>;

  const { district, forecast, scored } = comparison;
  const sorted = scored.sort((a: any, b: any) => b.score_crop - a.score_crop);

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-2">Crop Suitability Comparison</h2>
      <p className="text-sm text-gray-600 mb-4">
        District: {district} | Predicted rainfall: {forecast.predicted_rainfall_mm?.toFixed(0)} mm
      </p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-100">
              <th className="border p-2 text-left">Crop</th>
              <th className="border p-2 text-left">Category</th>
              <th className="border p-2 text-left">Rainfall range (mm)</th>
              <th className="border p-2 text-left">Suitability Score</th>
              <th className="border p-2 text-left">Compatible?</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((c: any) => (
              <tr key={c.id} className="hover:bg-gray-50">
                <td className="border p-2 font-medium">{c.name}</td>
                <td className="border p-2">{c.category || '—'}</td>
                <td className="border p-2">
                  {c.min_rain_mm} – {c.max_rain_mm}
                </td>
                <td className="border p-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{(c.score_crop * 100).toFixed(0)}%</span>
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div
                        className="h-2 rounded-full bg-green-600"
                        style={{ width: `${c.score_crop * 100}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="border p-2">
                  {c.is_compatible ? (
                    <span className="text-green-600">✓ Yes</span>
                  ) : (
                    <span className="text-red-500">✗ No</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}