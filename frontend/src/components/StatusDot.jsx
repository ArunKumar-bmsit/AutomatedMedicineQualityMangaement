import React from 'react';

const colors = {
  safe: 'bg-emerald-500',
  unsafe: 'bg-red-500',
  pending: 'bg-yellow-400',
};

export default function StatusDot({ status = 'pending' }) {
  return <span className={`inline-block w-3 h-3 rounded-full ${colors[status]}`} />;
}
