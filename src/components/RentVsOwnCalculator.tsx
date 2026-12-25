import React, { useMemo, useState } from 'react';
import { Calculator, ArrowRight } from 'lucide-react';
import { RoutePath } from '../config';

interface RentVsOwnCalculatorProps {
  navigate: (to: RoutePath) => void;
}

export const RentVsOwnCalculator: React.FC<RentVsOwnCalculatorProps> = ({ navigate }) => {
  const [seats, setSeats] = useState(5);
  const [monthlyPerSeat, setMonthlyPerSeat] = useState(60);

  const metrics = useMemo(() => {
    const monthlyCloud = seats * monthlyPerSeat;
    const threeYearCloud = monthlyCloud * 36;

    // Realistic sovereign hardware estimate scaled gently by team size
    const hardwareCost = seats <= 5 ? 2800 : seats <= 12 ? 4800 : 7500;
    const monthlyPower = seats <= 5 ? 30 : seats <= 12 ? 45 : 65;
    const threeYearOwn = hardwareCost + monthlyPower * 36;

    const threeYearSavings = threeYearCloud - threeYearOwn;
    const monthlyNetSavings = Math.max(monthlyCloud - monthlyPower, 1);
    const paybackMonths = Math.max(1, Math.ceil(hardwareCost / monthlyNetSavings));

    return {
      monthlyCloud,
      threeYearCloud,
      hardwareCost,
      monthlyPower,
      threeYearOwn,
      threeYearSavings,
      paybackMonths,
    };
  }, [seats, monthlyPerSeat]);

  const fmt = (n: number) =>
    n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  return (
    <section className="glass-panel rounded-3xl p-7 sm:p-10">
      <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-300">
        <Calculator className="h-4 w-4" />
        30-Second Dollars &amp; Cents Check
      </div>
      <h2 className="mt-2 font-display text-3xl font-bold text-white">
        Renting Cloud AI vs. Owning Your Own Machine
      </h2>
      <p className="mt-2 text-base text-slate-300">
        Slide the two numbers below to see what 3 years of monthly AI subscriptions costs compared
        to owning a private, in-house AI box.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        {/* Sliders */}
        <div className="space-y-6 lg:col-span-6">
          <div>
            <div className="flex items-center justify-between text-sm font-semibold text-white">
              <label htmlFor="calc-seats">People in your business using AI</label>
              <span className="rounded-lg bg-emerald-500/15 px-3 py-1 font-mono text-base text-emerald-300">
                {seats} {seats === 1 ? 'person' : 'people'}
              </span>
            </div>
            <input
              id="calc-seats"
              type="range"
              min={1}
              max={25}
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer accent-emerald-400"
            />
            <div className="mt-1 flex justify-between font-mono text-xs text-slate-500">
              <span>1 (Solo)</span>
              <span>10</span>
              <span>25</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-sm font-semibold text-white">
              <label htmlFor="calc-spend">Avg. monthly cloud AI / tool spend per person</label>
              <span className="rounded-lg bg-amber-500/15 px-3 py-1 font-mono text-base text-amber-300">
                {fmt(monthlyPerSeat)}/mo
              </span>
            </div>
            <input
              id="calc-spend"
              type="range"
              min={20}
              max={150}
              step={5}
              value={monthlyPerSeat}
              onChange={(e) => setMonthlyPerSeat(Number(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer accent-amber-400"
            />
            <div className="mt-1 flex justify-between font-mono text-xs text-slate-500">
              <span>$20/mo</span>
              <span>$75/mo</span>
              <span>$150/mo</span>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-400">
            * Illustrative estimate comparing {fmt(metrics.monthlyCloud)}/mo in recurring cloud
            subscriptions vs. an estimated {fmt(metrics.hardwareCost)} in-house AI machine plus ~
            {fmt(metrics.monthlyPower)}/mo electricity. Your actual build depends on your diagnostic
            profile.
          </p>
        </div>

        {/* Results */}
        <div className="space-y-4 lg:col-span-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
              <div className="font-mono text-xs uppercase text-slate-400">3-Year Cloud Rent</div>
              <div className="mt-2 font-display text-3xl font-bold text-rose-300">
                {fmt(metrics.threeYearCloud)}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {fmt(metrics.monthlyCloud)}/mo — gone forever
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5">
              <div className="font-mono text-xs uppercase text-emerald-300">
                3-Year Owned Machine
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-white">
                {fmt(metrics.threeYearOwn)}
              </div>
              <div className="mt-1 text-xs text-slate-300">
                You own the hardware &amp; keep your data
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-5">
            {metrics.threeYearSavings > 0 ? (
              <>
                <div className="font-mono text-xs uppercase text-amber-300">
                  Estimated 3-Year Savings
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-3">
                  <span className="font-display text-3xl font-bold text-white">
                    {fmt(metrics.threeYearSavings)} saved
                  </span>
                  <span className="text-sm text-amber-200">
                    (Pays for itself in ~{metrics.paybackMonths}{' '}
                    {metrics.paybackMonths === 1 ? 'month' : 'months'})
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="font-mono text-xs uppercase text-amber-300">
                  Best Fit for Your Size
                </div>
                <p className="mt-1 text-sm text-slate-200">
                  At {fmt(metrics.monthlyCloud)}/mo, our{' '}
                  <strong className="text-white">Free DIY Guide (Path A)</strong> using a computer
                  you already own is the smartest way to start with zero upfront cost.
                </p>
              </>
            )}

            <div className="mt-4">
              <a
                href="/diagnostic"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/diagnostic');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
              >
                Size My Exact Setup in 2 Minutes
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
