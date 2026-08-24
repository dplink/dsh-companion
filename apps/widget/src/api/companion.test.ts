import { describe, it, expect } from 'vitest'
import { createCompanionClient, CompanionApiError, type MinimalResponse } from './companion.js'

function jsonResponse(status: number, body: unknown): MinimalResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

function makeClient(handler: (url: string, init?: RequestInit) => MinimalResponse) {
  const fetchFn = (url: string, init?: RequestInit) => Promise.resolve(handler(url, init))
  return createCompanionClient(fetchFn, 'http://127.0.0.1:3080')
}

describe('createCompanionClient', () => {
  it('popup 发送 PopupRequest 并解析响应', async () => {
    let capturedUrl = ''
    let capturedBody = ''
    const client = makeClient((url, init) => {
      capturedUrl = url
      capturedBody = String(init?.body ?? '')
      return jsonResponse(200, { text: '喵呜~', personaName: '洛芙', personaSource: 'soul-md' })
    })
    const res = await client.popup({
      mode: 'privacy',
      trigger: 'random',
      behaviorContext: { mode: 'privacy', recentTitles: [{ app: 'Code', title: 'main.ts' }] },
    })
    expect(res).toEqual({ text: '喵呜~', personaName: '洛芙', personaSource: 'soul-md' })
    expect(capturedUrl).toBe('http://127.0.0.1:3080/api/companion/popup')
    const parsed = JSON.parse(capturedBody)
    expect(parsed).toMatchObject({ mode: 'privacy', trigger: 'random' })
    expect(parsed.behaviorContext.recentTitles[0]).toEqual({ app: 'Code', title: 'main.ts' })
  })

  it('health 返回插件信息', async () => {
    const client = makeClient(() => jsonResponse(200, { ok: true, plugin: 'dsh-companion', version: '0.1.0' }))
    const res = await client.health()
    expect(res).toMatchObject({ ok: true, plugin: 'dsh-companion' })
  })

  it('非 2xx 抛 CompanionApiError（含状态码与错误体）', async () => {
    const client = makeClient(() => jsonResponse(500, { error: 'llm failed: provider down' }))
    await expect(
      client.popup({ mode: 'dormant', trigger: 'click', behaviorContext: { mode: 'dormant' } }),
    ).rejects.toMatchObject({
      status: 500,
      message: expect.stringContaining('provider down'),
    })
    expect(() => {
      throw new CompanionApiError(500, 'x')
    }).toThrow(CompanionApiError)
  })

  it('网络层异常（DSH 未启动）抛 CompanionApiError 0', async () => {
    const fetchFn = () => Promise.reject(new TypeError('fetch failed'))
    const client = createCompanionClient(fetchFn, 'http://127.0.0.1:3080')
    await expect(client.health()).rejects.toMatchObject({ status: 0 })
  })
})
