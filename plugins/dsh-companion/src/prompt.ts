import type { PersonaResolution } from './persona.js'
import type { BehaviorContext, CollectionMode, TriggerSource } from './types.js'

/** 密码管理器等敏感应用关键词（小写匹配 app 名）。 */
export const SENSITIVE_APP_KEYWORDS = [
  '1password',
  'bitwarden',
  'keepass',
  'enpass',
  'lastpass',
  'proton pass',
  'dashlane',
] as const

export interface WindowTitleEntry {
  app: string
  title: string
}

/** 敏感应用的窗口标题打码（Pre-mortem 场景 2 缓解）。 */
export function redactSensitiveTitles(entries: readonly WindowTitleEntry[]): WindowTitleEntry[] {
  return entries.map(({ app, title }) => {
    const hit = SENSITIVE_APP_KEYWORDS.some(
      (kw) => app.toLowerCase().includes(kw) || title.toLowerCase().includes(kw),
    )
    return hit ? { app, title: `[已打码:${app}]` } : { app, title }
  })
}

const MODE_GUIDES: Record<CollectionMode, string> = {
  dormant: '当前处于休眠模式：你不读取用户任何行为信息，只能凭人设与心情主动搭话。',
  privacy: '当前处于隐私模式：你只知道用户最近的活动窗口标题与应用名，据此推断用户在做什么。',
  yandere: '当前处于病娇模式：你可以看到用户屏幕截图的视觉描述，据此更深入地理解用户行为。',
}

/** 组装 system prompt：人设卡 + 陪伴职责 + 模式说明 + 输出约束。 */
export function buildSystemPrompt(persona: PersonaResolution, mode: CollectionMode): string {
  return [
    persona.content,
    '',
    '## 你的职责（主动陪伴）',
    '你是常驻在用户桌面上的陪伴挂件。现在是你主动向用户弹出一句话的时刻，不是等待提问。',
    '根据人设与用户当前状态，选择一种方式回应：一句建议、一句陪伴鼓励、或一句轻松吐槽。',
    MODE_GUIDES[mode],
    '',
    '## 输出约束',
    '只输出弹出的那一句话本身，1-3 句话以内，不要标题、不要 markdown、不要解释你在做什么。',
    '严格保持人设的语气、口头禅与自称。',
  ].join('\n')
}

export interface BuildUserPromptInput {
  trigger: TriggerSource
  behaviorContext: BehaviorContext
}

/** 组装 user prompt：触发方式 + （打码后的）行为上下文。 */
export function buildUserPrompt({ trigger, behaviorContext }: BuildUserPromptInput): string {
  const triggerText =
    trigger === 'random' ? '（这次是随机时机主动搭话）' : '（这次是用户点击挂件召唤你）'

  if (behaviorContext.mode === 'dormant') {
    return [
      `现在是你的搭话时刻${triggerText}。`,
      '你未读取用户的任何行为信息，请凭人设自由发挥一句自然的话。',
    ].join('\n')
  }

  if (behaviorContext.mode === 'privacy') {
    const lines = redactSensitiveTitles(behaviorContext.recentTitles ?? [])
      .map((e) => `- [${e.app}] ${e.title}`)
      .join('\n')
    return [
      `现在是你的搭话时刻${triggerText}。`,
      '用户最近的活动窗口（从新到旧）：',
      lines.length > 0 ? lines : '- （暂无窗口信息）',
      '请据此对用户当前状态说一句话。',
    ].join('\n')
  }

  // yandere（V2 预留）：截图描述走同一管道
  const desc = behaviorContext.screenDescription ?? '（暂无截图描述）'
  return [
    `现在是你的搭话时刻${triggerText}。`,
    `用户当前屏幕的视觉描述：${desc}`,
    '请据此对用户当前状态说一句话。',
  ].join('\n')
}
