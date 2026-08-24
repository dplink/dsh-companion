/** 挂件 ↔ dsh-companion 插件的 HTTP 客户端（fetch 可注入便于测试）。 */

export interface PopupRequestWire {
  mode: string
  trigger: string
  behaviorContext: {
    mode: string
    recentTitles?: Array<{ app: string; title: string }>
    screenDescription?: string
  }
  customPersona?: string
  sessionId?: string
  workspacePath?: string
}

export interface PopupResponseWire {
  text: string
  personaName: string
  personaSource: string
}

export interface HealthResponseWire {
  ok: boolean
  plugin: string
  version: string
}

/** 插件调用失败：status=0 表示网络层失败（DSH 未启动）。 */
export class CompanionApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'CompanionApiError'
    this.status = status
  }
}

/** 结构化最小响应（便于测试注入 stub，不必构造完整 Response）。 */
export interface MinimalResponse {
  ok: boolean
  status: number
  json(): Promise<unknown>
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<MinimalResponse>

export interface CompanionClient {
  health(): Promise<HealthResponseWire>
  popup(req: PopupRequestWire): Promise<PopupResponseWire>
}

async function requestJson(
  fetchFn: FetchLike,
  url: string,
  init?: RequestInit,
): Promise<{ status: number; body: unknown }> {
  let res: MinimalResponse
  try {
    res = await fetchFn(url, init)
  } catch (cause) {
    const msg = cause instanceof Error ? cause.message : String(cause)
    throw new CompanionApiError(0, `network error: ${msg}`)
  }
  let body: unknown = undefined
  try {
    body = await res.json()
  } catch {
    body = undefined
  }
  if (!res.ok) {
    const errText =
      typeof body === 'object' && body !== null && 'error' in body
        ? String((body as { error: unknown }).error)
        : `HTTP ${res.status}`
    throw new CompanionApiError(res.status, errText)
  }
  return { status: res.status, body }
}

export function createCompanionClient(fetchFn: FetchLike, base: string): CompanionClient {
  const url = (path: string) => `${base.replace(/\/$/, '')}${path}`
  return {
    async health() {
      const { body } = await requestJson(fetchFn, url('/api/companion/health'))
      return body as HealthResponseWire
    },
    async popup(req) {
      const { body } = await requestJson(fetchFn, url('/api/companion/popup'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req),
      })
      return body as PopupResponseWire
    },
  }
}
