import { useState, useEffect } from 'react';
import { fetchDistrictForecast, fetchRecommendedCrops } from '../api/client.js';

export function useForecast(district: string) {
  const [forecast, setForecast] = useState<any>(null);
  const [recommendations, setRecommendations] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!district) return;
    setLoading(true);
    Promise.all([fetchDistrictForecast(district), fetchRecommendedCrops(district)])
      .then(([f, rec]) => {
        setForecast(f);
        setRecommendations(rec);
        setError(null);
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [district]);

  return { forecast, recommendations, loading, error };
}