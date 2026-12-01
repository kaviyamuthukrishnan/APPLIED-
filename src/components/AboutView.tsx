import React from 'react';

export const AboutView: React.FC = () => {
  return (
    <div className="space-y-6 max-w-5xl">
      <section className="bg-white border border-[#DCE6DF] rounded-xl p-6">
        <p className="text-xs font-mono text-[#1E7A4C] mb-1">B.Tech Information Technology · Applied Mathematics Capstone</p>
        <h2 className="font-display font-bold text-2xl text-[#111D16]">
          Food Waste Prediction and Redistribution Optimizer Using Fourier Series
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-5 border-t border-[#EBF1ED] text-sm">
          <div>
            <p className="text-xs text-[#5B6E62]">Application Name</p>
            <p className="font-semibold text-[#111D16] mt-0.5">FoodWise – Smart Food Waste Management System</p>
          </div>
          <div>
            <p className="text-xs text-[#5B6E62]">Project Domain</p>
            <p className="font-semibold text-[#111D16] mt-0.5">Applied Mathematics, Data Analysis &amp; Sustainability</p>
          </div>
          <div>
            <p className="text-xs text-[#5B6E62]">Main Mathematical Concept</p>
            <p className="font-semibold text-[#143D2B] mt-0.5">Discrete Fourier Series Decomposition</p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <p className="text-xs font-mono text-[#1E7A4C] mb-1">Module 1</p>
          <h3 className="font-display font-semibold text-base text-[#111D16] mb-2">
            Food Waste Data Collection &amp; Analysis
          </h3>
          <p className="text-xs text-[#43564B] leading-relaxed">
            Collects daily prepared, consumed, and wasted food quantities in kilograms with strict mass-balance validation, persistent SQLite storage, date/search filtering, and daily/weekly trend visualizations.
          </p>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <p className="text-xs font-mono text-[#1E7A4C] mb-1">Module 2</p>
          <h3 className="font-display font-semibold text-base text-[#111D16] mb-2">
            Fourier Series-Based Food Waste Prediction
          </h3>
          <p className="text-xs text-[#43564B] leading-relaxed">
            Computes exact discrete Fourier coefficients A₀, Aₙ, and Bₙ (with proper Nyquist handling for even N), separates individual sine and cosine waves, reconstructs the signal, forecasts future waste, and evaluates MAE/RMSE using chronological holdout validation.
          </p>
        </div>

        <div className="bg-white border border-[#DCE6DF] rounded-xl p-5">
          <p className="text-xs font-mono text-[#1E7A4C] mb-1">Module 3</p>
          <h3 className="font-display font-semibold text-base text-[#111D16] mb-2">
            Food Redistribution &amp; Optimization
          </h3>
          <p className="text-xs text-[#43564B] leading-relaxed">
            Pairs estimated recoverable surplus with a mandatory food safety verification gate and runs a greedy matching algorithm over donation centres ranked by distance, category compatibility, and available capacity.
          </p>
        </div>
      </section>

      <section className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4">
        <h3 className="font-display font-semibold text-base text-[#111D16]">Expected Outcomes</h3>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#3D5245]">
          <li className="p-3 bg-[#F7F9F8] border border-[#DCE6DF] rounded-lg">
            Identify recurring weekly and mid-week food waste patterns using harmonic energy shares.
          </li>
          <li className="p-3 bg-[#F7F9F8] border border-[#DCE6DF] rounded-lg">
            Estimate upcoming daily food waste via trigonometric superposition.
          </li>
          <li className="p-3 bg-[#F7F9F8] border border-[#DCE6DF] rounded-lg">
            Quantify potential recoverable surplus after enforcing food safety checks.
          </li>
          <li className="p-3 bg-[#F7F9F8] border border-[#DCE6DF] rounded-lg">
            Recommend optimal donation centres to reduce avoidable institutional food waste.
          </li>
        </ul>
      </section>

      <section className="bg-white border border-[#DCE6DF] rounded-xl p-6 space-y-4">
        <h3 className="font-display font-semibold text-base text-[#111D16]">
          Architecture, Local Setup &amp; Faculty Viva Testing Procedure
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-[#43564B] leading-relaxed">
          <div className="space-y-2">
            <h4 className="font-semibold text-[#143D2B] text-sm">Local Execution (Windows / Linux / macOS)</h4>
            <p>1. Install Node.js v22+ (includes native <code className="font-mono">node:sqlite</code>).</p>
            <p>2. Run <code className="font-mono bg-[#F2F6F3] px-1.5 py-0.5 rounded">npm install</code> in the project root.</p>
            <p>3. Start the full-stack Express + SQLite + Vite server with <code className="font-mono bg-[#F2F6F3] px-1.5 py-0.5 rounded">npm run dev</code>.</p>
            <p>4. Open <code className="font-mono bg-[#F2F6F3] px-1.5 py-0.5 rounded">http://localhost:3000</code> in any modern browser. All data persists in <code className="font-mono">foodwise.db</code>.</p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-[#143D2B] text-sm">Viva Demonstration Checklist</h4>
            <p>1. <strong>Module 1:</strong> Load the 7-day sample dataset [10, 12, 14, 16, 14, 12, 10] kg or enter a new record with balance validation.</p>
            <p>2. <strong>Module 2:</strong> Open Fourier Series Analysis Lab, toggle harmonics 1→2→3, inspect A₀, Aₙ, Bₙ and all 5 wave graphs, then load the 21-day demo to observe chronological holdout MAE/RMSE.</p>
            <p>3. <strong>Module 3:</strong> Send predicted surplus to the Redistribution Optimizer, complete the mandatory safety checklist, and commit an allocation to update SQLite centre capacities.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
