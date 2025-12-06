import React from 'react';
import StatusDot from './StatusDot';

export default function DataTable({ items }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm hover:shadow-md transition-shadow max-h-[600px]">
      <table className="min-w-full text-sm text-left whitespace-nowrap">
        <thead className="bg-gray-50 text-gray-700 text-xs uppercase sticky top-0 z-10">
          <tr>
            <th className="py-3 px-2 text-left">#</th>
            <th className="py-3 px-2 text-left">Timestamp</th>
            <th className="py-3 px-2 text-left">Temp (°C)</th>
            <th className="py-3 px-2 text-left">Humidity (%)</th>
            <th className="py-3 px-2 text-left">Lux</th>
            <th className="py-3 px-2 text-left">Pressure (hPa)</th>
            <th className="py-3 px-2 text-left">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {items.map((item, idx) => (
            <tr key={item._id || idx} className="even:bg-gray-50 hover:bg-gray-100 transition-colors">
              <td className="py-2 px-2 tabular-nums">{idx + 1}</td>
              <td className="py-2 px-2">{new Date(item.timestamp || item.createdAt).toLocaleString()}</td>
              <td className="py-2 px-2 tabular-nums">{item.temperature}</td>
              <td className="py-2 px-2 tabular-nums">{item.humidity}</td>
              <td className="py-2 px-2 tabular-nums">{item.illuminance ?? item.lux}</td>
              <td className="py-2 px-2 tabular-nums">{item.pressure ?? '—'}</td>
              <td className="py-2 px-2">
                <div className="flex items-center gap-2">
                  <StatusDot status={item.mlAnalysis?.status} />
                  <span className="capitalize text-xs">{item.mlAnalysis?.status || 'pending'}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
