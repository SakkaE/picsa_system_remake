import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import { fetchAdvisories } from '../../api/client.js';

export default function Advisories() {
  const { user } = useAuth();
  const [advisories, setAdvisories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const district = user?.location || undefined;
    fetchAdvisories(district)
      .then((data) => {
        setAdvisories(data);
        setError(null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return <div className="p-4">Loading advisories...</div>;
  if (error) return <div className="p-4 text-red-600">Error: {error}</div>;

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Advisories</h2>
      {advisories.length === 0 ? (
        <p className="text-gray-500">No advisories available for your district.</p>
      ) : (
        <ul className="space-y-4">
          {advisories.map((a) => (
            <li key={a.id} className="border p-4 rounded shadow-sm bg-white">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-lg font-semibold">{a.title || 'Advisory'}</h3>
                  <p className="text-sm text-gray-600 mt-1">{a.body}</p>
                </div>
                <span className="text-xs text-gray-400">
                  {new Date(a.created_at).toLocaleDateString()}
                </span>
              </div>
              <div className="text-xs text-gray-500 mt-2">
                From: {a.officer_name || 'Extension Officer'}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}