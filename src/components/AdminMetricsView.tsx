import type { FairnessMetricsResponse } from '../types.ts';

interface AdminMetricsViewProps {
  data: FairnessMetricsResponse | null;
  loading: boolean;
  lambda: number;
  onLambdaChange: (value: number) => void;
}

const TIER_LABEL: Record<string, string> = {
  popular: 'Popular (A)',
  small: 'Small (B)',
  new: 'New (C)',
};

export function AdminMetricsView({
  data,
  loading,
  lambda,
  onLambdaChange,
}: AdminMetricsViewProps) {
  if (loading && !data) {
    return (
      <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-6">
        <div className="h-8 w-64 rounded bg-[#E3E5E1]/60 animate-pulse" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-28 rounded-lg border border-[#E3E5E1] bg-white animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="mx-auto max-w-[1200px] px-6 py-10">
        <p className="text-sm text-[#5A626A]">Fairness metrics are currently unavailable.</p>
      </section>
    );
  }

  const { metrics, totals } = data;

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-10">
      {/* Header + Lambda Tuning */}
      <div className="flex flex-col gap-6 border-b border-[#E3E5E1] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#14171A] text-balance">
            Admin Fairness & Evaluation Dashboard
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5A626A]">
            Live evaluation across {totals.users} users, {totals.sellers} sellers, {totals.products} products, and {totals.interactions} recorded interactions. Adjust the fairness trade-off weight to inspect NDCG, Exposure Disparity, and Diversity in real time.
          </p>
        </div>

        <div className="w-full max-w-sm rounded-lg border border-[#E3E5E1] bg-white p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#14171A]">
            <span>Fairness Re-ranking Weight (λ)</span>
            <span className="font-mono font-semibold text-[#1E4D3B]">
              {lambda.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={lambda}
            onChange={(e) => onLambdaChange(Number(e.target.value))}
            aria-label="Fairness re-ranking weight lambda"
            className="w-full accent-[#1E4D3B]"
          />
          <div className="flex justify-between text-[11px] text-[#5A626A]">
            <span>0.00 · Pure Relevance</span>
            <span>0.45 · Balanced</span>
            <span>1.00 · Max Equity</span>
          </div>
        </div>
      </div>

      {/* 4 Core KPI Evaluation Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E3E5E1] bg-white p-5 space-y-2">
          <div className="text-xs font-medium text-[#5A626A]">NDCG@{metrics.topK} (Relevance)</div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold text-[#14171A]">
              {metrics.fairNdcg.toFixed(3)}
            </span>
            <span className="font-mono text-xs text-[#5A626A]">
              vs {metrics.baselineNdcg.toFixed(3)} baseline
            </span>
          </div>
          <p className="text-xs text-[#5A626A]">
            Preserves personalized ranking quality after re-ranking.
          </p>
        </div>

        <div className="rounded-lg border border-[#E3E5E1] bg-white p-5 space-y-2">
          <div className="text-xs font-medium text-[#5A626A]">Exposure Disparity (Gini)</div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold text-[#1E4D3B]">
              {metrics.fairExposureDisparity.toFixed(3)}
            </span>
            <span className="font-mono text-xs text-[#5A626A]">
              from {metrics.baselineExposureDisparity.toFixed(3)}
            </span>
          </div>
          <p className="text-xs text-[#1E4D3B] font-medium">
            {metrics.disparityReductionPct}% lower provider inequality
          </p>
        </div>

        <div className="rounded-lg border border-[#E3E5E1] bg-white p-5 space-y-2">
          <div className="text-xs font-medium text-[#5A626A]">Catalog & Seller Diversity</div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold text-[#14171A]">
              {metrics.fairDiversity.toFixed(3)}
            </span>
            <span className="font-mono text-xs text-[#5A626A]">
              vs {metrics.baselineDiversity.toFixed(3)} baseline
            </span>
          </div>
          <p className="text-xs text-[#5A626A]">
            Normalized entropy across sellers and categories in Top-{metrics.topK}.
          </p>
        </div>

        <div className="rounded-lg border border-[#E3E5E1] bg-white p-5 space-y-2">
          <div className="text-xs font-medium text-[#5A626A]">Consumer Fairness Parity</div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold text-[#14171A]">
              {metrics.consumerParityScore.toFixed(3)}
            </span>
            <span className="font-mono text-xs text-[#5A626A]">/ 1.000</span>
          </div>
          <p className="text-xs text-[#5A626A]">
            Quality consistency across mainstream, niche, and new users.
          </p>
        </div>
      </div>

      {/* Provider Exposure Breakdown Table (Seller A vs Seller B vs Seller C) */}
      <div className="rounded-lg border border-[#E3E5E1] bg-white overflow-hidden">
        <div className="border-b border-[#E3E5E1] px-6 py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#14171A]">
              Provider Exposure Distribution (Seller A, B, C)
            </h2>
            <p className="text-xs text-[#5A626A]">
              Comparing Top-{metrics.topK} recommendation share before and after fairness-aware re-ranking
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E3E5E1] bg-[#F9F9F8] text-xs font-medium text-[#5A626A]">
                <th className="px-6 py-3">Seller Store</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3 text-right">Listings</th>
                <th className="px-4 py-3 text-right">Impressions</th>
                <th className="px-4 py-3 text-right">Baseline Top-{metrics.topK} Share</th>
                <th className="px-4 py-3 text-right">Fair Top-{metrics.topK} Share</th>
                <th className="px-6 py-3 text-right">Avg Rank Shift</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E5E1] text-sm">
              {metrics.sellerExposure.map((row) => (
                <tr key={row.sellerId} className="hover:bg-[#F9F9F8]/80 transition-colors">
                  <td className="px-6 py-3.5 font-medium text-[#14171A]">
                    <div>{row.storeName}</div>
                    <div className="text-xs font-normal text-[#5A626A]">{row.location}</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#42484E]">
                    {TIER_LABEL[row.tier] ?? row.tier}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[#14171A]">
                    {row.productCount}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[#5A626A]">
                    {row.historicalExposure}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2 justify-end">
                      <div className="h-1.5 w-20 overflow-hidden rounded-sm bg-[#EFEFEA]">
                        <div
                          className="h-full bg-[#9CA3AF]"
                          style={{ width: `${Math.min(100, row.baselineTopKShare)}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs text-[#5A626A] w-12 text-right">
                        {row.baselineTopKShare.toFixed(1)}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2 justify-end">
                      <div className="h-1.5 w-20 overflow-hidden rounded-sm bg-[#EFEFEA]">
                        <div
                          className="h-full bg-[#1E4D3B]"
                          style={{ width: `${Math.min(100, row.fairTopKShare)}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#14171A] w-12 text-right">
                        {row.fairTopKShare.toFixed(1)}%
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono text-xs font-medium">
                    <span
                      className={
                        row.avgRankGain > 0
                          ? 'text-[#1E4D3B]'
                          : row.avgRankGain < 0
                            ? 'text-[#5A626A]'
                            : 'text-[#5A626A]'
                      }
                    >
                      {row.avgRankGain > 0 ? `+${row.avgRankGain}` : row.avgRankGain}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Consumer Fairness Segment Breakdown */}
      <div className="rounded-lg border border-[#E3E5E1] bg-white overflow-hidden">
        <div className="border-b border-[#E3E5E1] px-6 py-4">
          <h2 className="text-base font-semibold text-[#14171A]">
            Consumer Fairness Cohort Parity
          </h2>
          <p className="text-xs text-[#5A626A]">
            Verifies that niche and new/cold-start shoppers receive high-relevance recommendations alongside mainstream buyers.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E3E5E1] bg-[#F9F9F8] text-xs font-medium text-[#5A626A]">
                <th className="px-6 py-3">Consumer Segment</th>
                <th className="px-4 py-3 text-right">Active Profiles</th>
                <th className="px-4 py-3 text-right">Baseline NDCG@{metrics.topK}</th>
                <th className="px-6 py-3 text-right">Fair Re-ranked NDCG@{metrics.topK}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E5E1] text-sm">
              {metrics.segmentNdcg.map((seg) => (
                <tr key={seg.segment} className="hover:bg-[#F9F9F8]/80 transition-colors">
                  <td className="px-6 py-3.5 font-medium text-[#14171A]">{seg.label}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[#5A626A]">
                    {seg.userCount}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[#5A626A]">
                    {seg.baselineNdcg.toFixed(3)}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono text-xs font-semibold text-[#1E4D3B]">
                    {seg.fairNdcg.toFixed(3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
