import { buildSystemPrompt, buildUserPrompt } from './prompt.js'
import { runPopupChat } from './chat.js'
import { parseSoulMdSettings, resolvePersona } from './persona.js'
import type {
  HealthResponse,
  HttpServerLike,
  LlmLike,
  NodeIncomingMessageLike,
  PersonaResponse,
  PopupRequest,
  PopupResponse,
  ServerResponseLike,
} from './types.js'

const VERSION = '0.1.0'
const MAX_BODY_BYTES = 64 * 1024

export interface CompanionRouteConfig {
  provider: string
  model: string
  maxTokens?: number
}

export interface RegisterRoutesDeps {
  httpServer: HttpServerLike
  llm: LlmLike
  config: CompanionRouteConfig
  /** 读取 settings.yaml 文本（每次请求现读，人设热更新）。 */
  readSoulMdYaml: () => string | undefined
}

function sendJson(res: ServerResponseLike, status: number, payload: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

/** 读取并解析 JSON 请求体（带大小上限）。 */
async function readJsonBody(req: NodeIncomingMessageLike): Promise<unknown> {
  return new Promise<unknown>((resolve, reject) => {
    const parts: Buffer[] = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body too large'))
        return
      }
      parts.push(chunk)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(parts).toString('utf8')))
      } catch {
        reject(new Error('invalid json'))
      }
    })
  })
}

function isPopupRequest(value: unknown): value is PopupRequest {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Partial<PopupRequest>
  return (
    typeof v.mode === 'string' &&
    ['dormant', 'privacy', 'yandere'].includes(v.mode) &&
    typeof v.trigger === 'string' &&
    ['random', 'click'].includes(v.trigger) &&
    typeof v.behaviorContext === 'object' &&
    v.behaviorContext !== null
  )
}

/**
 * 注册挂件三端点：
 * GET  /api/companion/health  存活与版本
 * GET  /api/companion/persona 当前解析出的人设
 * POST /api/companion/popup   弹出台词生成（全链路）
 */
export function registerCompanionRoutes(deps: RegisterRoutesDeps): void {
  const { httpServer, llm, config, readSoulMdYaml } = deps

  httpServer.register({
    kind: 'exact',
    path: '/api/companion/health',
    handler: (_req, res) => {
      const payload: HealthResponse = { ok: true, plugin: 'dsh-companion', version: VERSION }
      sendJson(res, 200, payload)
    },
  })

  httpServer.register({
    kind: 'exact',
    path: '/api/companion/persona',
    handler: (_req, res) => {
      const yaml = readSoulMdYaml()
      const persona = resolvePersona({ soulMd: yaml === undefined ? undefined : parseSoulMdSettings(yaml) })
      const payload: PersonaResponse = { name: persona.name, source: persona.source, content: persona.content }
      sendJson(res, 200, payload)
    },
  })

  httpServer.register({
    kind: 'exact',
    path: '/api/companion/popup',
    handler: async (req, res) => {
      let body: unknown
      try {
        body = await readJsonBody(req)
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'bad request'
        sendJson(res, msg === 'body too large' ? 413 : 400, { error: `bad request: ${msg}` })
        return
      }
      if (!isPopupRequest(body)) {
        sendJson(res, 400, { error: 'invalid PopupRequest' })
        return
      }

      const yaml = readSoulMdYaml()
      const persona = resolvePersona({
        soulMd: yaml === undefined ? undefined : parseSoulMdSettings(yaml),
        sessionId: body.sessionId,
        workspacePath: body.workspacePath,
        custom: body.customPersona,
      })

      try {
        const text = await runPopupChat({
          llm,
          provider: config.provider,
          model: config.model,
          system: buildSystemPrompt(persona, body.behaviorContext.mode),
          user: buildUserPrompt({ trigger: body.trigger, behaviorContext: body.behaviorContext }),
          maxTokens: config.maxTokens,
        })
        const payload: PopupResponse = {
          text,
          personaName: persona.name,
          personaSource: persona.source,
        }
        sendJson(res, 200, payload)
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        sendJson(res, 500, { error: `llm failed: ${msg}` })
      }
    },
  })
}
