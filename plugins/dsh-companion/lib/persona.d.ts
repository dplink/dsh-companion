/** dsh-soul-md settings namespace 的可解析子集（仅取挂件需要的字段）。 */
export interface SoulMdConfig {
    /** 人设卡：名字 -> markdown 内容。 */
    cards: Record<string, string>;
    /** 默认卡名；空字符串表示默认禁用人设。 */
    active: string;
    /** 会话级选择：sessionId -> 卡名。 */
    sessions: Record<string, string>;
    /** 工作区级选择：workspacePath -> 卡名。 */
    workspaces: Record<string, string>;
}
export type PersonaSource = 'soul-md' | 'custom' | 'builtin';
export interface PersonaResolution {
    name: string;
    content: string;
    source: PersonaSource;
}
export interface ResolvePersonaInput {
    /** 从 settings.yaml 解析出的 soul-md 配置；缺失则跳过该层。 */
    soulMd?: SoulMdConfig | undefined;
    sessionId?: string | undefined;
    workspacePath?: string | undefined;
    /** 请求级自定义人设文本（挂件设置里配置）。 */
    custom?: string | undefined;
}
export declare const BUILTIN_PERSONA_NAME = "\u5185\u7F6E\u966A\u4F34";
/**
 * 人设解析链：会话 > 工作区 > 默认卡（soul-md 层，坏引用逐级回退）
 * → 请求级自定义 → 内置默认。
 */
export declare function resolvePersona(input: ResolvePersonaInput): PersonaResolution;
/**
 * 从 settings.yaml 文本解析 soul-md 命名空间。
 * 缺失节点 / 非法 YAML / 非对象结构一律返回 undefined，绝不抛异常。
 */
export declare function parseSoulMdSettings(yamlText: string): SoulMdConfig | undefined;
