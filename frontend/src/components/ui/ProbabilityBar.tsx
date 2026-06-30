import React from 'react';

interface Props {
  label: string;
  value: number; // 0–100
  color: string; // Tailwind color class, e.g., "bg-blue-500"
}

export function ProbabilityBar({ label, value, color }: Props) {
  return (
    <div className="mb-2">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span>{value.toFixed(1)}%</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2.5">
        {/* Inline style needed for dynamic width – linter warning can be ignored */}
        <div
          className={`h-2.5 rounded-full ${color}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}