import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export const FOREST_PALETTE = {
  forest: '#143D2B',
  emerald: '#1E7A4C',
  mint: '#E6F4EC',
  teal: '#0D9488',
  amber: '#D97706',
  slate: '#475569',
  indigo: '#4F46E5',
  rose: '#DC2626',
  grid: 'rgba(20, 61, 43, 0.08)',
  tick: '#4A5D52',
};

export const HARMONIC_COLORS = [
  '#143D2B',
  '#1E7A4C',
  '#0D9488',
  '#D97706',
  '#4F46E5',
  '#0284C7',
  '#B45309',
  '#64748B',
];

export const baseChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: {
    mode: 'index' as const,
    intersect: false,
  },
  plugins: {
    legend: {
      position: 'top' as const,
      align: 'end' as const,
      labels: {
        boxWidth: 12,
        boxHeight: 12,
        usePointStyle: true,
        pointStyle: 'circle',
        color: '#2B3E33',
        font: {
          family: "'DM Sans', sans-serif",
          size: 12,
        },
      },
    },
    tooltip: {
      backgroundColor: '#111D16',
      titleColor: '#FFFFFF',
      bodyColor: '#E6F4EC',
      borderColor: '#1E7A4C',
      borderWidth: 1,
      padding: 10,
      titleFont: {
        family: "'Plus Jakarta Sans', sans-serif",
        size: 12,
        weight: 'bold' as const,
      },
      bodyFont: {
        family: "'JetBrains Mono', monospace",
        size: 12,
      },
    },
  },
  scales: {
    x: {
      grid: {
        display: false,
      },
      ticks: {
        color: '#4A5D52',
        font: {
          family: "'JetBrains Mono', monospace",
          size: 11,
        },
      },
    },
    y: {
      grid: {
        color: 'rgba(20, 61, 43, 0.08)',
      },
      ticks: {
        color: '#4A5D52',
        font: {
          family: "'JetBrains Mono', monospace",
          size: 11,
        },
      },
    },
  },
};
