import { useState, useEffect } from 'react';
import { fetchDecisions } from '../api/client.js';
import { useAuth } from '../context/AuthContext.js';

export function useDecisions() {
  const { user } = useAuth();
  const [decisions, setDecisions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const farmerId = user.role === 'farmer' ? user.id : undefined;
    fetchDecisions(farmerId)
      .then(data => {
        setDecisions(data);
        setError(null);
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [user]);

  return { decisions, loading, error };
}