import type { PersonaResolution } from './persona.js';
import type { BehaviorContext, CollectionMode, TriggerSource } from './types.js';
/** 密码管理器等敏感应用关键词（小写匹配 app 名）。 */
export declare const SENSITIVE_APP_KEYWORDS: readonly ["1password", "bitwarden", "keepass", "enpass", "lastpass", "proton pass", "dashlane"];
export interface WindowTitleEntry {
    app: string;
    title: string;
}
/** 敏感应用的窗口标题打码（Pre-mortem 场景 2 缓解）。 */
export declare function redactSensitiveTitles(entries: readonly WindowTitleEntry[]): WindowTitleEntry[];
/** 组装 system prompt：人设卡 + 陪伴职责 + 模式说明 + 输出约束。 */
export declare function buildSystemPrompt(persona: PersonaResolution, mode: CollectionMode): string;
export interface BuildUserPromptInput {
    trigger: TriggerSource;
    behaviorContext: BehaviorContext;
}
/** 组装 user prompt：触发方式 + （打码后的）行为上下文。 */
export declare function buildUserPrompt({ trigger, behaviorContext }: BuildUserPromptInput): string;
