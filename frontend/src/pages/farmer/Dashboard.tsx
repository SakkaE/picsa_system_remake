import React from 'react';
import { useAuth } from '../../context/AuthContext.js';
import { useForecast } from '../../hooks/useForecast.js';
import { ProbabilityBar } from '../../components/ui/ProbabilityBar.js';
import { ModelProvenance } from '../../components/ui/ModelProvenance.js';
import { MarkdownRenderer } from '../../components/ui/MarkdownRenderer.js';

export default function FarmerDashboard() {
  const { user } = useAuth();
  const district = user?.location || 'Lilongwe';
  const { forecast, recommendations, loading, error } = useForecast(district);

  if (loading) return <div className="p-4">Loading forecast...</div>;
  if (error) return <div className="p-4 text-red-600">Error: {error}</div>;
  if (!forecast) return <div className="p-4">No forecast data available.</div>;

  const probs = {
    below: forecast.below_normal * 100,
    normal: forecast.normal * 100,
    above: forecast.above_normal * 100,
  };

  return (
    <div className="p-6 space-y-6">
      <h2 className="text-2xl font-bold">Farmer Dashboard — {district}</h2>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="font-semibold mb-4">Rainfall Probability</h3>
          <ProbabilityBar label="Below Normal" value={probs.below} color="bg-blue-500" />
          <ProbabilityBar label="Normal" value={probs.normal} color="bg-green-500" />
          <ProbabilityBar label="Above Normal" value={probs.above} color="bg-orange-500" />
          <div className="mt-4 text-sm">
            <p>Predicted class: <strong>{forecast.predicted_class}</strong></p>
            <p>Predicted rainfall: {forecast.predicted_rainfall_mm?.toFixed(0)} mm</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="font-semibold mb-4">Recommended Crops</h3>
          {recommendations?.recommendations?.map((crop: any) => (
            <div key={crop.id} className="flex justify-between items-center border-b py-2">
              <span>{crop.name}</span>
              <span className="text-sm font-semibold">{(crop.score_crop * 100).toFixed(0)}%</span>
            </div>
          ))}
          {recommendations?.advisory && (
            <div className="mt-4 p-3 bg-gray-50 rounded">
              <MarkdownRenderer text={recommendations.advisory} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}