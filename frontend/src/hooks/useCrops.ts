import { useState, useEffect } from 'react';
import { fetchCrops } from '../api/client.js';

export function useCrops() {
  const [crops, setCrops] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCrops()
      .then(data => { setCrops(data); setError(null); })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return { crops, loading, error };
}