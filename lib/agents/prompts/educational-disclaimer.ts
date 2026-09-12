/**
 * Shared educational disclaimer module.
 *
 * All agent-facing and client-facing outputs that discuss portfolios, funds,
 * goals, or strategy must include one of these disclaimers. This keeps the
 * no-advice contract in a single source of truth.
 */

export const EDUCATIONAL_DISCLAIMER =
    'This is a hypothetical portfolio for educational discussion only. It is not investment advice, not a recommendation to buy, sell, or switch securities, and not approved by SEBI or any regulatory authority. Past performance does not guarantee future returns. Consult a SEBI-registered investment advisor before making financial decisions.'

export const EDUCATIONAL_DISCLAIMER_SHORT =
    'Educational simulation only — not investment advice. Consult a SEBI-registered investment advisor before acting.'

export const EDUCATIONAL_CHAT_DISCLAIMER =
    "I explain financial concepts and help you understand your own portfolio. I don't recommend buying, selling, or holding any specific security."

/**
 * Returns the full disclaimer with an optional prefix for context-specific
 * framing (e.g. "Portfolio comparison:").
 */
export function withDisclaimer(prefix?: string): string {
    if (!prefix) return EDUCATIONAL_DISCLAIMER
    return `${prefix} ${EDUCATIONAL_DISCLAIMER}`
}
