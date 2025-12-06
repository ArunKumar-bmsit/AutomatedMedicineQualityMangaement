import React, { useEffect, useState, useCallback } from 'react';
import io from 'socket.io-client';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import DataTable from './components/DataTable';
import ChartCard from './components/ChartCard';
import Header from './components/Header';
import ConnectionStatus from './components/ConnectionStatus';
import 'chart.js/auto';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const API_BASE = 'http://localhost:5000';
const LIMIT = 10;


export default function App() {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({});
  const [socketConnected, setSocketConnected] = useState(false);

  // Fetch latest sensor data
  const fetchLatest = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/sensors/latest?limit=${LIMIT}`);
      const json = await res.json();
      if (json.success) setItems(json.data);
    } catch (e) {
      console.error('Failed to fetch latest:', e);
    }
  }, []);

  // Fetch stats (ml-training-dataset count)
  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/debug/ml-training-dataset/check`);
      const json = await res.json();
      if (json.success) setStats({ totalDocs: json.count });
    } catch (e) {
      console.error('Stats fetch failed', e);
    }
  }, []);

  // Socket setup
  useEffect(() => {
    const socket = io(API_BASE);
    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('newSensorData', (data) => {
      // Normalize ID field so later mlResult matches
      const docId = data._id ?? data.id;
      const prepared = { ...data, _id: docId, id: docId };
      setItems((prev) => {
        const next = [prepared, ...prev];
        return next.slice(0, LIMIT);
      });
    });

    socket.on('mlResult', (data) => {
      const docId = data._id ?? data.id;
      const prepared = { ...data, _id: docId, id: docId };
      setItems((prev) => prev.map((it) => ((it._id ?? it.id) === docId ? prepared : it)));
    });

    return () => socket.disconnect();
  }, []);

  useEffect(() => {
    fetchLatest();
    fetchStats();
  }, [fetchLatest, fetchStats]);

  // Prepare individual chart data
  const reversed = React.useMemo(() => [...items].reverse(), [items]);
  const labels = React.useMemo(() => reversed.map((i) => new Date(i.timestamp || i.createdAt).toLocaleTimeString()), [reversed]);

  const tempVals = React.useMemo(() => reversed.map((i) => i.temperature), [reversed]);
  const humVals = React.useMemo(() => reversed.map((i) => i.humidity), [reversed]);
  const luxVals = React.useMemo(() => reversed.map((i) => i.illuminance ?? i.lux), [reversed]);
const pressureVals = React.useMemo(() => reversed.map((i) => i.pressure), [reversed]);

  const makeData = (vals, label, color) => ({
    labels,
    datasets: [{ label, data: vals, borderColor: color, fill: false }],
  });
  const tempChartData = React.useMemo(() => makeData(tempVals, 'Temperature (°C)', '#ef4444'), [labels, tempVals]);
  const humChartData = React.useMemo(() => makeData(humVals, 'Humidity (%)', '#3b82f6'), [labels, humVals]);
  const luxChartData = React.useMemo(() => makeData(luxVals, 'Lux', '#22c55e'), [labels, luxVals]);
const pressureChartData = React.useMemo(() => makeData(pressureVals, 'Pressure (Pa)', '#8b5cf6'), [labels, pressureVals]);

  const makeOptions = (vals) => {
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = Math.max((max - min) * 0.1, 0.5);
    return {
      responsive: true,
      maintainAspectRatio: true,
      elements: { line: { borderWidth: 2, tension: 0.3 }, point: { radius: 3 } },
      scales: {
        y: {
          suggestedMin: min - pad,
          suggestedMax: max + pad,
          grid: { color: '#e2e8f0' },
        },
        x: { grid: { color: '#f1f5f9' } },
      },
      plugins: { legend: { display: false } },
    };
  };
  const tempChartOptions = React.useMemo(() => makeOptions(tempVals), [tempVals]);
  const humChartOptions = React.useMemo(() => makeOptions(humVals), [humVals]);
  const luxChartOptions = React.useMemo(() => makeOptions(luxVals), [luxVals]);
const pressureChartOptions = React.useMemo(() => makeOptions(pressureVals), [pressureVals]);
  const chartData = React.useMemo(() => {
    const reversed = [...items].reverse();
    return {
      labels: reversed.map((i) => new Date(i.timestamp || i.createdAt).toLocaleTimeString()),
      datasets: [
        {
          label: 'Temperature (°C)',
          data: reversed.map((i) => i.temperature),
          borderColor: '#ef4444',
        },
        {
          label: 'Humidity (%)',
          data: reversed.map((i) => i.humidity),
          borderColor: '#3b82f6',
        },
        {
          label: 'Lux',
          data: reversed.map((i) => i.illuminance ?? i.lux),
          borderColor: '#22c55e',
        },
        {
          label: 'Pressure (Pa)',
          data: reversed.map((i) => i.pressure),
          borderColor: '#8b5cf6',
        },
      ],
    };
  }, [items]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: true,
    elements: { line: { borderWidth: 2, tension: 0.3 }, point: { radius: 3 } },
    scales: {
      y: { beginAtZero: true, grid: { color: '#e2e8f0' } },
      x: { grid: { color: '#f1f5f9' } },
    },
    plugins: {
      legend: { labels: { boxWidth: 14 } },
    },
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-100">
      <Header limit={LIMIT} />

      <main className="flex-1 container mx-auto px-4 py-6">
        <ConnectionStatus connected={socketConnected} />

        {/* Layout Grid */}
        <div className="grid md:grid-cols-3 gap-6">
          {/* Data Table */}
          <div className="md:col-span-2 order-2 md:order-1">
            <DataTable items={items} />
          </div>

          {/* Charts */}
          <div className="order-1 md:order-2 space-y-2">
            <ChartCard title="Temperature (°C)" data={tempChartData} options={tempChartOptions} />
            <ChartCard title="Humidity (%)" data={humChartData} options={humChartOptions} />
            <ChartCard title="Lux" data={luxChartData} options={luxChartOptions} />
            <ChartCard title="Pressure (Pa)" data={pressureChartData} options={pressureChartOptions} />
          </div>
        </div>
      </main>

    </div>
  );
}
