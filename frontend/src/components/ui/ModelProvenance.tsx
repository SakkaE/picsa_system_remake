import React from 'react';

interface Props {
  usedRealModel: boolean;
  generatedAt: string;
}

export function ModelProvenance({ usedRealModel, generatedAt }: Props) {
  const label = usedRealModel ? 'Real ML Model' : 'Statistical Fallback';
  const color = usedRealModel ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800';
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={`px-2 py-1 rounded-full ${color}`}>{label}</span>
      <span className="text-gray-500">Generated: {new Date(generatedAt).toLocaleString()}</span>
    </div>
  );
}