import { describe, it, expect } from 'vitest'
import { registerCompanionRoutes } from './routes.js'
import type {
  HttpServerLike,
  LlmGenerateOptions,
  NodeIncomingMessageLike,
  ServerResponseLike,
  StreamChunkLike,
  WebRouteLike,
} from './types.js'

function makeHttpServer() {
  const routes = new Map<string, WebRouteLike>()
  const server: HttpServerLike = {
    register(route) {
      routes.set(route.path, route)
      return () => routes.delete(route.path)
    },
  }
  return { server, routes }
}

function makeLlm(reply: string, capture: { options?: LlmGenerateOptions } = {}) {
  return {
    async *stream(options: LlmGenerateOptions): AsyncIterable<StreamChunkLike> {
      capture.options = options
      yield { type: 'text-delta', index: 0, text: reply }
    },
  }
}

function makeReq(body?: unknown): NodeIncomingMessageLike {
  const data = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
  return {
    method: 'POST',
    on(event: 'data' | 'end', cb: (arg?: Buffer) => void) {
      if (event === 'data') for (const d of data) cb(d as Buffer)
      else queueMicrotask(() => cb())
      return this
    },
  }
}

function makeRes() {
  const out = { status: 0, body: '' }
  const res: ServerResponseLike = {
    writeHead(status: number) {
      out.status = status
      return this
    },
    end(body?: string) {
      out.body = body ?? ''
      return this
    },
  }
  return { res, out }
}

const CONFIG = { provider: 'deepseek', model: 'deepseek-chat' }
const SOUL_MD_YAML = [
  'soul-md:',
  '  cards:',
  '    洛芙: |',
  '      # 洛芙',
  '      口头禅「喵呜~」',
  '  active: 洛芙',
].join('\n')

function setup(reply = '喵呜~ 主人加油') {
  const { server, routes } = makeHttpServer()
  const capture: { options?: LlmGenerateOptions } = {}
  const llm = makeLlm(reply, capture)
  registerCompanionRoutes({ httpServer: server, llm, config: CONFIG, readSoulMdYaml: () => SOUL_MD_YAML })
  return { routes, capture }
}

describe('registerCompanionRoutes', () => {
  it('注册三个端点', () => {
    const { routes } = setup()
    expect(routes.has('/api/companion/health')).toBe(true)
    expect(routes.has('/api/companion/persona')).toBe(true)
    expect(routes.has('/api/companion/popup')).toBe(true)
  })

  it('health 返回 ok 与插件名', async () => {
    const { routes } = setup()
    const { res, out } = makeRes()
    await routes.get('/api/companion/health')!.handler(makeReq(), res)
    expect(out.status).toBe(200)
    expect(JSON.parse(out.body)).toMatchObject({ ok: true, plugin: 'dsh-companion' })
  })

  it('persona 返回当前解析出的人设（name + source + content）', async () => {
    const { routes } = setup()
    const { res, out } = makeRes()
    await routes.get('/api/companion/persona')!.handler(makeReq(), res)
    expect(out.status).toBe(200)
    expect(JSON.parse(out.body)).toMatchObject({ name: '洛芙', source: 'soul-md' })
  })

  it('popup 全链路：请求体 → 人设 → prompt → LLM → 响应文本', async () => {
    const { routes, capture } = setup('喵呜~ 在写代码呀')
    const { res, out } = makeRes()
    await routes.get('/api/companion/popup')!.handler(
      makeReq({
        mode: 'privacy',
        trigger: 'random',
        behaviorContext: { mode: 'privacy', recentTitles: [{ app: 'Code', title: 'main.ts' }] },
      }),
      res,
    )
    expect(out.status).toBe(200)
    expect(JSON.parse(out.body)).toEqual({
      text: '喵呜~ 在写代码呀',
      personaName: '洛芙',
      personaSource: 'soul-md',
    })
    // system prompt 带人设，user prompt 带窗口标题
    expect(capture.options?.system).toContain('喵呜~')
    expect(capture.options?.system).toContain('活动窗口标题')
    const userText = capture.options?.messages[0]?.content[0]?.text ?? ''
    expect(userText).toContain('main.ts')
  })

  it('popup 携带 customPersona 时优先请求级人设……不，soul-md 卡优先，custom 仅在无卡时生效', async () => {
    const { routes, capture } = setup()
    const { res, out } = makeRes()
    await routes.get('/api/companion/popup')!.handler(
      makeReq({
        mode: 'dormant',
        trigger: 'click',
        behaviorContext: { mode: 'dormant' },
        customPersona: '备用人设',
      }),
      res,
    )
    expect(JSON.parse(out.body)).toMatchObject({ personaName: '洛芙', personaSource: 'soul-md' })
    expect(capture.options?.system).toContain('喵呜~')
  })

  it('非法 JSON 请求体 → 400', async () => {
    const { routes } = setup()
    const req = {
      method: 'POST',
      on(event: 'data' | 'end', cb: (arg?: Buffer) => void) {
        if (event === 'data') cb(Buffer.from('not-json'))
        else queueMicrotask(() => cb())
        return this
      },
    }
    const { res, out } = makeRes()
    await routes.get('/api/companion/popup')!.handler(req, res)
    expect(out.status).toBe(400)
  })

  it('LLM 失败 → 500 + 错误信息（不崩进程）', async () => {
    const { server, routes } = makeHttpServer()
    const llm = {
      async *stream(): AsyncIterable<StreamChunkLike> {
        throw new Error('provider down')
      },
    }
    registerCompanionRoutes({ httpServer: server, llm, config: CONFIG, readSoulMdYaml: () => undefined })
    const { res, out } = makeRes()
    await routes.get('/api/companion/popup')!.handler(
      makeReq({ mode: 'dormant', trigger: 'click', behaviorContext: { mode: 'dormant' } }),
      res,
    )
    expect(out.status).toBe(500)
    expect(JSON.parse(out.body)).toMatchObject({ error: expect.stringContaining('provider down') })
  })
})
