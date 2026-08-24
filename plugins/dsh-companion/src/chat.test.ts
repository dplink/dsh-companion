import { describe, it, expect } from 'vitest'
import { collectText, runPopupChat } from './chat.js'
import type { LlmGenerateOptions, StreamChunkLike } from './types.js'

async function* chunks(items: StreamChunkLike[]): AsyncIterable<StreamChunkLike> {
  for (const c of items) yield c
}

describe('collectText', () => {
  it('累积 text-delta，忽略 reasoning-delta / usage / 其他块', async () => {
    const text = await collectText(
      chunks([
        { type: 'reasoning-delta', index: 0, text: '思考内容不应出现' },
        { type: 'text-delta', index: 1, text: '喵呜~' },
        { type: 'usage', usage: {} },
        { type: 'text-delta', index: 1, text: '主人加油' },
      ]),
    )
    expect(text).toBe('喵呜~主人加油')
  })

  it('空流返回空字符串', async () => {
    expect(await collectText(chunks([]))).toBe('')
  })
})

describe('runPopupChat', () => {
  it('组装 GenerateOptions（system + 单条 user 消息）并返回累积文本', async () => {
    let captured: LlmGenerateOptions | undefined
    const llm = {
      async *stream(options: LlmGenerateOptions): AsyncIterable<StreamChunkLike> {
        captured = options
        yield { type: 'text-delta', index: 0, text: '喵呜~' }
        yield { type: 'text-delta', index: 0, text: '在写代码呀' }
      },
    }
    const text = await runPopupChat({
      llm,
      provider: 'deepseek',
      model: 'deepseek-chat',
      system: '你是洛芙',
      user: '用户在写代码',
    })
    expect(text).toBe('喵呜~在写代码呀')
    expect(captured).toBeDefined()
    expect(captured!.provider).toBe('deepseek')
    expect(captured!.model).toBe('deepseek-chat')
    expect(captured!.system).toBe('你是洛芙')
    expect(captured!.messages).toHaveLength(1)
    expect(captured!.messages[0]?.role).toBe('user')
    expect(captured!.messages[0]?.content[0]).toMatchObject({ type: 'text', text: '用户在写代码' })
  })

  it('流中抛出的错误向上传播（由路由层转 500）', async () => {
    const llm = {
      async *stream(): AsyncIterable<StreamChunkLike> {
        yield { type: 'text-delta', index: 0, text: '半截' }
        throw new Error('provider down')
      },
    }
    await expect(
      runPopupChat({ llm, provider: 'p', model: 'm', system: 's', user: 'u' }),
    ).rejects.toThrow('provider down')
  })
})
