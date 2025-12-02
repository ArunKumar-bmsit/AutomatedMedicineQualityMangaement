import React from 'react';

export default function ConnectionStatus({ connected = false }) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-700">
      <span
        className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-red-400'}`}
      />
      <span>{connected ? 'Real-time connected' : 'Socket disconnected'}</span>
    </div>
  );
}
