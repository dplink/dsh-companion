import { randomUUID } from 'node:crypto'
import type { LlmGenerateOptions, LlmLike, StreamChunkLike } from './types.js'

/** 把流中的 text-delta 累积为完整文本；其他块忽略。 */
export async function collectText(stream: AsyncIterable<StreamChunkLike>): Promise<string> {
  let text = ''
  for await (const chunk of stream) {
    if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
      text += chunk.text
    }
  }
  return text
}

export interface RunPopupChatInput {
  llm: LlmLike
  provider: string
  model: string
  system: string
  user: string
  temperature?: number
  maxTokens?: number
}

/** 一次性弹出台词生成：组装请求 → 流式调用 → 返回累积文本。 */
export async function runPopupChat(input: RunPopupChatInput): Promise<string> {
  const options: LlmGenerateOptions = {
    provider: input.provider,
    model: input.model,
    system: input.system,
    messages: [
      {
        id: randomUUID(),
        role: 'user',
        content: [{ type: 'text', text: input.user }],
        source: { kind: 'plugin', plugin: 'dsh-companion' },
      },
    ],
    temperature: input.temperature,
    maxTokens: input.maxTokens,
  }
  return collectText(input.llm.stream(options))
}
