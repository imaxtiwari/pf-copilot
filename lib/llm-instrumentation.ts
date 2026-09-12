import logger from './logger'
import { emitAgentLlmDurationMs } from './metrics'

/**
 * Wraps an agent LLM call with structured logging and latency metrics.
 *
 * Usage:
 *   const response = await instrumentAgentLlm('PRIYA', () => gpt.chat.completions.create(...))
 */
export async function instrumentAgentLlm<T>(
    agent: string,
    fn: () => Promise<T>,
    ctx?: { pipelineRunId?: string; userId?: string },
): Promise<T> {
    const startedAt = Date.now()
    try {
        const result = await fn()
        const durationMs = Date.now() - startedAt
        emitAgentLlmDurationMs(agent, durationMs, {
            pipeline_run_id: ctx?.pipelineRunId,
            user_id: ctx?.userId,
            outcome: 'success',
        })
        logger.info(
            { agent, durationMs, pipelineRunId: ctx?.pipelineRunId, userId: ctx?.userId },
            'agent: llm call completed',
        )
        return result
    } catch (error) {
        const durationMs = Date.now() - startedAt
        emitAgentLlmDurationMs(agent, durationMs, {
            pipeline_run_id: ctx?.pipelineRunId,
            user_id: ctx?.userId,
            outcome: 'error',
        })
        logger.error(
            {
                agent,
                durationMs,
                pipelineRunId: ctx?.pipelineRunId,
                userId: ctx?.userId,
                error: error instanceof Error ? error.message : String(error),
            },
            'agent: llm call failed',
        )
        throw error
    }
}
