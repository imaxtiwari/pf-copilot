import React from 'react'

export interface ComparisonReportData {
  overlapAnalysis: {
    overlapPercentage: number
    sharedFunds: string[]
    newFunds: string[]
    exitFunds: string[]
  }
  costAnalysis: {
    currentWeightedExpenseRatio: number
    recommendedWeightedExpenseRatio: number
    annualSavingsEstimate: number
  }
  returnAnalysis: {
    currentPortfolio3YrReturn: number
    recommendedPortfolio3YrReturn: number
    alphaVsBenchmark: number
  }
  consolidationInsight: string
  switchingCost: {
    estimatedExitLoad: number
    shortTermCapitalGainsTaxEstimate: number
    longTermCapitalGainsTaxEstimate: number
    qualitativeFriction: string
  }
}

export function ComparisonReport({ data }: { data: ComparisonReportData }) {
  if (!data) return null

  return (
    <div className="space-y-6 tabular-nums">
      <p className="text-sm text-secondary">Educational comparison only, not investment advice. Supplied scenario returns and cost estimates are not forecasts or guaranteed outcomes.</p>
      <div className="bg-surface border border-hairline rounded-xl p-6">
        <h3 className="text-xl font-semibold mb-4 text-primary">Why this comparison?</h3>
        <p className="text-secondary mb-6">{data.consolidationInsight}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-4 bg-subtle rounded-lg border border-hairline">
            <h4 className="font-medium text-primary mb-3">Portfolio Returns (3Y)</h4>
            <div className="flex flex-wrap justify-between items-center gap-3 mb-2">
              <span className="text-secondary text-sm">Current</span>
              <span className="font-medium">{(data.returnAnalysis.currentPortfolio3YrReturn * 100).toFixed(2)}%</span>
            </div>
            <div className="flex flex-wrap justify-between items-center gap-3 mb-2">
              <span className="text-secondary text-sm">Comparison scenario</span>
              <span className="font-medium text-secondary">{(data.returnAnalysis.recommendedPortfolio3YrReturn * 100).toFixed(2)}%</span>
            </div>
            <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap justify-between items-center gap-3">
              <span className="text-sm font-medium">Supplied benchmark difference</span>
              <span className="font-medium text-secondary">{data.returnAnalysis.alphaVsBenchmark > 0 ? '+' : ''}{data.returnAnalysis.alphaVsBenchmark.toFixed(2)}%</span>
            </div>
          </div>

          <div className="p-4 bg-subtle rounded-lg border border-hairline">
            <h4 className="font-medium text-primary mb-3">Cost Analysis</h4>
            <div className="flex flex-wrap justify-between items-center gap-3 mb-2">
              <span className="text-secondary text-sm">Current Expense Ratio</span>
              <span className="font-medium">{(data.costAnalysis.currentWeightedExpenseRatio * 100).toFixed(2)}%</span>
            </div>
            <div className="flex flex-wrap justify-between items-center gap-3 mb-2">
              <span className="text-secondary text-sm">Scenario Expense Ratio</span>
              <span className="font-medium text-secondary">{(data.costAnalysis.recommendedWeightedExpenseRatio * 100).toFixed(2)}%</span>
            </div>
            <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap justify-between items-center gap-3">
              <span className="text-sm font-medium">Est. annual cost difference</span>
              <span className="font-medium text-secondary">₹{data.costAnalysis.annualSavingsEstimate.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-hairline rounded-xl p-6">
        <h3 className="text-lg font-semibold mb-4 text-primary">Portfolio Overlap &amp; Changes</h3>

        <div className="mb-6">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-secondary">Portfolio Overlap</span>
            <span className="font-medium">{Math.round(data.overlapAnalysis.overlapPercentage * 100)}%</span>
          </div>
          <div aria-hidden="true" className="w-full bg-subtle rounded-full h-2">
            <div
              className="bg-forest h-2 rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, data.overlapAnalysis.overlapPercentage * 100))}%` }}
            ></div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h4 className="font-medium text-sm text-primary mb-2 flex items-center">
              <span className="w-2 h-2 rounded-full bg-subtle mr-2"></span>
              Funds only in comparison scenario
            </h4>
            <ul className="space-y-1">
              {data.overlapAnalysis.newFunds.length > 0 ? data.overlapAnalysis.newFunds.map((fund, i) => (
                <li key={i} className="text-sm text-secondary border-l-2 border-hairline pl-2 py-1">{fund}</li>
              )) : <li className="text-sm text-secondary italic">No new funds</li>}
            </ul>
          </div>
          <div>
            <h4 className="font-medium text-sm text-primary mb-2 flex items-center">
              <span className="w-2 h-2 rounded-full bg-subtle mr-2"></span>
              Funds only in current portfolio
            </h4>
            <ul className="space-y-1">
              {data.overlapAnalysis.exitFunds.length > 0 ? data.overlapAnalysis.exitFunds.map((fund, i) => (
                <li key={i} className="text-sm text-secondary border-l-2 border-hairline pl-2 py-1">{fund}</li>
              )) : <li className="text-sm text-secondary italic">No current-only funds</li>}
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-hairline rounded-xl p-6">
        <h3 className="text-lg font-semibold mb-4 text-primary">Estimated Switching Impact</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
          <div>
            <p className="text-sm text-secondary uppercase tracking-wider mb-1">Est. Exit Load</p>
            <p className="font-medium text-secondary">₹{data.switchingCost.estimatedExitLoad.toLocaleString('en-IN')}</p>
          </div>
          <div>
            <p className="text-sm text-secondary uppercase tracking-wider mb-1">STCG Tax</p>
            <p className="font-medium text-secondary">₹{data.switchingCost.shortTermCapitalGainsTaxEstimate.toLocaleString('en-IN')}</p>
          </div>
          <div>
            <p className="text-sm text-secondary uppercase tracking-wider mb-1">LTCG Tax</p>
            <p className="font-medium text-secondary">₹{data.switchingCost.longTermCapitalGainsTaxEstimate.toLocaleString('en-IN')}</p>
          </div>
          <div>
            <p className="text-sm text-secondary uppercase tracking-wider mb-1">Friction</p>
            <p className="font-medium text-primary capitalize">{data.switchingCost.qualitativeFriction}</p>
          </div>
        </div>
        <p className="text-sm text-secondary italic">Note: Taxes and exit loads are estimates based on standard rates and approximate holding periods. Actual values may vary based on exact transaction dates.</p>
      </div>
    </div>
  )
}
