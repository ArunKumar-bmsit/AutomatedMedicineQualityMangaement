import React from 'react';

export default function Header({ limit = 10 }) {
  return (
    <header className="bg-gradient-to-r from-indigo-600 via-sky-500 to-cyan-400 text-white sticky top-0 z-10 shadow-lg">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5">
        <h1 className="text-2xl font-bold tracking-wide">Medicine Monitoring Dashboard</h1>
        <p className="text-sm/relaxed opacity-90">Latest {limit} readings with ML predictions</p>
      </div>
    </header>
  );
}
