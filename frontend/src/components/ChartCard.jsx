import React from 'react';
import { Line } from 'react-chartjs-2';

export default function ChartCard({ title, data, options }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow hover:shadow-md transition-shadow p-4">
      <h3 className="text-sm font-semibold text-gray-700 mb-2">{title}</h3>
      <Line data={data} options={options} height={120} />
    </div>
  );
}
