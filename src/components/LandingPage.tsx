import React, { useMemo, useState } from 'react';
import { ArrowRight, BarChart3, Database, Route, Sigma } from 'lucide-react';

export type AppRoute =
  | 'landing'
  | 'dashboard'
  | 'records'
  | 'fourier'
  | 'prediction'
  | 'redistribution'
  | 'centres'
  | 'reports'
  | 'about';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [previewHarmonics, setPreviewHarmonics] = useState<number>(3);

  // Interactive SVG waveform illustration of the sample weekly dataset [10, 12, 14, 16, 14, 12, 10]
  const wavePaths = useMemo(() => {
    const sample = [10, 12, 14, 16, 14, 12, 10];
    const N = sample.length;
    const a0 = sample.reduce((s, v) => s + v, 0) / N;
    const coeffs: Array<{ n: number; an: number; bn: number }> = [];
    for (let n = 1; n <= 3; n++) {
      let sumCos = 0;
      let sumSin = 0;
      for (let j = 0; j < N; j++) {
        const ang = (2 * Math.PI * n * j) / N;
        sumCos += sample[j] * Math.cos(ang);
        sumSin += sample[j] * Math.sin(ang);
      }
      coeffs.push({ n, an: (2 / N) * sumCos, bn: (2 / N) * sumSin });
    }

    const width = 520;
    const height = 210;
    const padX = 36;
    const padY = 24;
    const plotW = width - padX * 2;
    const plotH = height - padY * 2;
    const minY = 7;
    const maxY = 18;

    const toX = (x: number) => padX + (x / (N - 1)) * plotW;
    const toY = (val: number) => padY + plotH - ((val - minY) / (maxY - minY)) * plotH;

    const steps = 120;
    let combinedD = '';
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * (N - 1);
      let val = a0;
      for (let h = 0; h < previewHarmonics; h++) {
        const c = coeffs[h];
        const ang = (2 * Math.PI * c.n * x) / N;
        val += c.an * Math.cos(ang) + c.bn * Math.sin(ang);
      }
      const px = toX(x);
      const py = toY(val);
      combinedD += i === 0 ? `M ${px.toFixed(1)} ${py.toFixed(1)}` : ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
    }

    const harmonicD = coeffs.slice(0, previewHarmonics).map((c) => {
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * (N - 1);
        const ang = (2 * Math.PI * c.n * x) / N;
        const val = a0 + c.an * Math.cos(ang) + c.bn * Math.sin(ang);
        const px = toX(x);
        const py = toY(val);
        d += i === 0 ? `M ${px.toFixed(1)} ${py.toFixed(1)}` : ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
      }
      return { n: c.n, d };
    });

    const points = sample.map((v, idx) => ({
      x: toX(idx),
      y: toY(v),
      val: v,
      day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][idx],
    }));

    return { combinedD, harmonicD, points, width, height, a0 };
  }, [previewHarmonics]);

  return (
    <div className="min-h-screen bg-[#F7F9F8] text-[#111D16]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#DCE6DF]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-lg font-display font-bold tracking-tight text-[#143D2B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            FoodWise
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#3D5245]">
            <a href="#introduction" className="hover:text-[#143D2B] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Overview
            </a>
            <a href="#problem-solution" className="hover:text-[#143D2B] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Methodology
            </a>
            <a href="#modules" className="hover:text-[#143D2B] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Modules
            </a>
            <a href="#fourier-highlight" className="hover:text-[#143D2B] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Fourier Series
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#143D2B] hover:bg-[#1E7A4C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Dashboard
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#1E7A4C] mb-3">
                Applied Mathematics Capstone · FoodWise Smart Food Waste Management System
              </p>
              <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[44px] leading-[1.15] tracking-tight text-[#111D16] text-balance mb-5">
                Predict Food Waste. Understand Patterns. Redistribute Smarter.
              </h1>
              <p className="text-base sm:text-lg text-[#43564B] leading-relaxed max-w-2xl mb-8">
                An intelligent food waste prediction and redistribution platform powered by Fourier Series mathematical analysis.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#143D2B] hover:bg-[#1E7A4C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Open Main Dashboard
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('fourier')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#143D2B] bg-[#E6F4EC] hover:bg-[#D4ECDE] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Sigma className="w-4 h-4" />
                  Launch Fourier Analysis Lab
                </button>
              </div>
            </div>

            {/* Interactive Mathematical Signal Preview Card */}
            <div className="lg:col-span-5 bg-white border border-[#DCE6DF] rounded-xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#EBF1ED]">
                <div>
                  <h2 className="font-display font-semibold text-sm text-[#143D2B]">
                    Live Fourier Harmonic Superposition
                  </h2>
                  <p className="text-xs text-[#5B6E62] mt-0.5">
                    Weekly food waste signal [10, 12, 14, 16, 14, 12, 10] kg
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#F2F6F3] rounded-lg">
                  {[1, 2, 3].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setPreviewHarmonics(h)}
                      className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        previewHarmonics === h
                          ? 'bg-[#143D2B] text-white'
                          : 'text-[#3D5245] hover:text-[#143D2B]'
                      }`}
                    >
                      N={h}
                    </button>
                  ))}
                </div>
              </div>

              <div className="my-4">
                <svg
                  viewBox={`0 0 ${wavePaths.width} ${wavePaths.height}`}
                  className="w-full h-auto overflow-visible"
                  role="img"
                  aria-label="Fourier Series reconstruction preview of weekly food waste"
                >
                  {[9, 12, 15].map((yVal) => {
                    const y = 24 + (wavePaths.height - 48) - ((yVal - 7) / 11) * (wavePaths.height - 48);
                    return (
                      <g key={yVal}>
                        <line x1={36} y1={y} x2={wavePaths.width - 36} y2={y} stroke="#E8EFEA" strokeWidth="1" />
                        <text x={8} y={y + 4} fontSize="10" fill="#687B70" fontFamily="JetBrains Mono, monospace">
                          {yVal}
                        </text>
                      </g>
                    );
                  })}

                  {wavePaths.harmonicD.map((hw, idx) => (
                    <path
                      key={hw.n}
                      d={hw.d}
                      fill="none"
                      stroke={idx === 0 ? '#86EFAC' : idx === 1 ? '#5EEAD4' : '#FCD34D'}
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />
                  ))}

                  <path d={wavePaths.combinedD} fill="none" stroke="#143D2B" strokeWidth="2.75" />

                  {wavePaths.points.map((pt) => (
                    <g key={pt.day}>
                      <circle cx={pt.x} cy={pt.y} r="4.5" fill="#1E7A4C" stroke="#FFFFFF" strokeWidth="1.5" />
                      <text
                        x={pt.x}
                        y={wavePaths.height - 4}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#4A5D52"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pt.day}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              <div className="pt-3 border-t border-[#EBF1ED] flex items-center justify-between text-xs text-[#4A5D52]">
                <span className="font-mono tabular-nums">A₀ = {wavePaths.a0.toFixed(2)} kg</span>
                <span>Harmonics active: {previewHarmonics} of 3</span>
              </div>
            </div>
          </div>
        </section>

        {/* A, B, C: Introduction, Problem Statement, Proposed Solution */}
        <section id="introduction" className="border-t border-[#DCE6DF] bg-white">
          <div id="problem-solution" className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 rounded-xl border border-[#DCE6DF] bg-[#F7F9F8]">
              <p className="text-xs font-mono text-[#1E7A4C] mb-2">01. Project Introduction</p>
              <h2 className="font-display font-semibold text-lg text-[#111D16] mb-3">
                Mathematical Food Utilization
              </h2>
              <p className="text-sm text-[#43564B] leading-relaxed">
                Commercial kitchens, hotels, and college canteens face recurring daily food waste. By applying mathematical time-series decomposition, institutions can anticipate periodic waste peaks before excess food spoils and coordinate timely redistribution.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-[#DCE6DF] bg-[#F7F9F8]">
              <p className="text-xs font-mono text-[#1E7A4C] mb-2">02. Problem Statement</p>
              <h2 className="font-display font-semibold text-lg text-[#111D16] mb-3">
                Unpredictable Surplus & Missed Recovery
              </h2>
              <p className="text-sm text-[#43564B] leading-relaxed">
                Food waste is often difficult to estimate because food preparation and consumption quantities change over time. Without historical analysis, organizations may prepare excess food and miss opportunities to redistribute usable surplus.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-[#DCE6DF] bg-[#F7F9F8]">
              <p className="text-xs font-mono text-[#1E7A4C] mb-2">03. Proposed Solution</p>
              <h2 className="font-display font-semibold text-lg text-[#111D16] mb-3">
                Fourier Decomposition + Greedy Matching
              </h2>
              <p className="text-sm text-[#43564B] leading-relaxed">
                FoodWise collects daily food waste records, applies Discrete Fourier Series to identify recurring weekly and multi-day cycles, estimates upcoming waste quantities, and matches verified safe surplus to nearby donation centres.
              </p>
            </div>
          </div>
        </section>

        {/* D: Three Main Modules */}
        <section id="modules" className="max-w-7xl mx-auto px-6 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display font-bold text-2xl text-[#111D16] mb-2">
              Three Connected Capstone Modules
            </h2>
            <p className="text-sm text-[#43564B]">
              Every module reads and writes to the persistent SQLite database so live entries immediately update mathematical coefficients and redistribution plans.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#E6F4EC] text-[#143D2B] flex items-center justify-center mb-4">
                  <Database className="w-5 h-5" />
                </div>
                <h3 className="font-display font-semibold text-lg text-[#111D16] mb-2">
                  Module 1: Data Collection & Analysis
                </h3>
                <p className="text-sm text-[#43564B] leading-relaxed mb-5">
                  Log daily prepared, consumed, and wasted food quantities with strict balance validation, SQLite storage, search/date filters, and daily/weekly trend charts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('records')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143D2B] hover:text-[#1E7A4C] cursor-pointer"
              >
                Open Data Collection <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white border border-[#1E7A4C] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#143D2B] text-white flex items-center justify-center mb-4">
                  <Sigma className="w-5 h-5" />
                </div>
                <h3 className="font-display font-semibold text-lg text-[#111D16] mb-2">
                  Module 2: Fourier Series Prediction
                </h3>
                <p className="text-sm text-[#43564B] leading-relaxed mb-5">
                  Compute discrete coefficients A₀, Aₙ, Bₙ with exact Nyquist handling, inspect individual sine and cosine waves, vary harmonic count N, and evaluate holdout MAE/RMSE.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('fourier')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143D2B] hover:text-[#1E7A4C] cursor-pointer"
              >
                Open Fourier Analysis Lab <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white border border-[#DCE6DF] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#E6F4EC] text-[#143D2B] flex items-center justify-center mb-4">
                  <Route className="w-5 h-5" />
                </div>
                <h3 className="font-display font-semibold text-lg text-[#111D16] mb-2">
                  Module 3: Redistribution Optimization
                </h3>
                <p className="text-sm text-[#43564B] leading-relaxed mb-5">
                  Confirm food safety parameters and execute a greedy matching algorithm to allocate surplus across donation centres ranked by distance, category, and capacity.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('redistribution')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143D2B] hover:text-[#1E7A4C] cursor-pointer"
              >
                Open Redistribution Optimizer <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* E: Highlighted Fourier Series Mathematical Section */}
        <section id="fourier-highlight" className="bg-[#143D2B] text-white">
          <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <p className="text-xs font-mono text-[#A7E3C1] mb-2">
                Mathematical Foundation
              </p>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white mb-4 text-balance">
                Decomposing Food Waste Into Periodic Sine & Cosine Waves
              </h2>
              <p className="text-sm sm:text-base text-[#D7ECE0] leading-relaxed mb-6">
                Daily food waste exhibits repeating institutional rhythms—weekday canteen peaks, weekend drops, and mid-week menu fluctuations. Fourier Series represents any periodic signal as a constant baseline plus a finite sum of orthogonal cosine and sine harmonics.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#143D2B] bg-[#E6F4EC] hover:bg-white rounded-lg transition-colors cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
                Explore Live Analytics Dashboard
              </button>
            </div>

            <div className="lg:col-span-6 bg-[#0F2F21] border border-[#245A40] rounded-xl p-6 sm:p-8">
              <p className="text-xs font-mono text-[#A7E3C1] mb-3">Trigonometric Fourier Series Model</p>
              <div className="font-mono text-base sm:text-lg text-white bg-[#0A2218] border border-[#245A40] rounded-lg p-4 mb-5 overflow-x-auto">
                f(x) = a₀/2 + Σ[n=1 to N] &#123; aₙ cos(2πnx/T) + bₙ sin(2πnx/T) &#125;
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                <div>
                  <dt className="font-mono text-[#A7E3C1]">a₀ / 2 (or A₀)</dt>
                  <dd className="text-[#D7ECE0] mt-0.5">Average baseline food waste across the cycle.</dd>
                </div>
                <div>
                  <dt className="font-mono text-[#A7E3C1]">aₙ &amp; bₙ</dt>
                  <dd className="text-[#D7ECE0] mt-0.5">Cosine and sine amplitudes for the n-th harmonic.</dd>
                </div>
                <div>
                  <dt className="font-mono text-[#A7E3C1]">n (Harmonic)</dt>
                  <dd className="text-[#D7ECE0] mt-0.5">Frequency multiplier capturing finer sub-cycles.</dd>
                </div>
                <div>
                  <dt className="font-mono text-[#A7E3C1]">T (Period)</dt>
                  <dd className="text-[#D7ECE0] mt-0.5">Repeating cycle length in days (e.g. T = 7).</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-[#DCE6DF]">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5B6E62]">
          <span>FoodWise – Food Waste Prediction and Redistribution Optimizer Using Fourier Series</span>
          <span>B.Tech Information Technology · Applied Mathematics Capstone</span>
        </div>
      </footer>
    </div>
  );
};
