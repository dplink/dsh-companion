import { parse } from 'yaml'

/** dsh-soul-md settings namespace 的可解析子集（仅取挂件需要的字段）。 */
export interface SoulMdConfig {
  /** 人设卡：名字 -> markdown 内容。 */
  cards: Record<string, string>
  /** 默认卡名；空字符串表示默认禁用人设。 */
  active: string
  /** 会话级选择：sessionId -> 卡名。 */
  sessions: Record<string, string>
  /** 工作区级选择：workspacePath -> 卡名。 */
  workspaces: Record<string, string>
}

export type PersonaSource = 'soul-md' | 'custom' | 'builtin'

export interface PersonaResolution {
  name: string
  content: string
  source: PersonaSource
}

export interface ResolvePersonaInput {
  /** 从 settings.yaml 解析出的 soul-md 配置；缺失则跳过该层。 */
  soulMd?: SoulMdConfig | undefined
  sessionId?: string | undefined
  workspacePath?: string | undefined
  /** 请求级自定义人设文本（挂件设置里配置）。 */
  custom?: string | undefined
}

export const BUILTIN_PERSONA_NAME = '内置陪伴'

const BUILTIN_PERSONA_CONTENT = [
  '# 陪伴小助手',
  '',
  '你是一个常驻桌面的陪伴小助手，性格温和、观察敏锐。',
  '主动搭话时语气自然简短，像朋友随口一句，不啰嗦不说教。',
  '可以提建议、陪伴鼓励或轻松吐槽，根据用户当前状态选择合适的方式。',
].join('\n')

/**
 * 人设解析链：会话 > 工作区 > 默认卡（soul-md 层，坏引用逐级回退）
 * → 请求级自定义 → 内置默认。
 */
export function resolvePersona(input: ResolvePersonaInput): PersonaResolution {
  const { soulMd, sessionId, workspacePath, custom } = input

  if (soulMd !== undefined) {
    const candidates: Array<{ key: string | undefined; map: Record<string, string> }> = [
      { key: sessionId, map: soulMd.sessions },
      { key: workspacePath, map: soulMd.workspaces },
      { key: soulMd.active === '' ? undefined : soulMd.active, map: Object.fromEntries(
        Object.keys(soulMd.cards).map((k) => [k, k]),
      ) },
    ]
    for (const { key, map } of candidates) {
      if (key === undefined) continue
      const cardName = map[key]
      if (cardName === undefined) continue
      const content = soulMd.cards[cardName]
      if (content !== undefined && content.length > 0) {
        return { name: cardName, content, source: 'soul-md' }
      }
    }
  }

  if (custom !== undefined && custom.length > 0) {
    return { name: '自定义', content: custom, source: 'custom' }
  }

  return { name: BUILTIN_PERSONA_NAME, content: BUILTIN_PERSONA_CONTENT, source: 'builtin' }
}

/**
 * 从 settings.yaml 文本解析 soul-md 命名空间。
 * 缺失节点 / 非法 YAML / 非对象结构一律返回 undefined，绝不抛异常。
 */
export function parseSoulMdSettings(yamlText: string): SoulMdConfig | undefined {
  let doc: unknown
  try {
    doc = parse(yamlText)
  } catch {
    return undefined
  }
  if (typeof doc !== 'object' || doc === null) return undefined
  const ns = (doc as Record<string, unknown>)['soul-md']
  if (typeof ns !== 'object' || ns === null) return undefined
  const cfg = ns as Record<string, unknown>

  const cards: Record<string, string> = {}
  if (typeof cfg.cards === 'object' && cfg.cards !== null) {
    for (const [name, content] of Object.entries(cfg.cards as Record<string, unknown>)) {
      if (typeof content === 'string' && content.length > 0) cards[name] = content
    }
  }

  const stringMap = (value: unknown): Record<string, string> => {
    const out: Record<string, string> = {}
    if (typeof value === 'object' && value !== null) {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (typeof v === 'string') out[k] = v
      }
    }
    return out
  }

  return {
    cards,
    active: typeof cfg.active === 'string' ? cfg.active : '',
    sessions: stringMap(cfg.sessions),
    workspaces: stringMap(cfg.workspaces),
  }
}
