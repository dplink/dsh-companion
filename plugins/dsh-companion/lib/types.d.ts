/**
 * dsh-companion 契约类型。
 *
 * 结构化类型策略：HTTP 路由与 LLM 调用接口按 dsh-host-webserver / dsh-llm
 * 的公开 .d.ts 形状本地声明（运行时结构兼容），不硬依赖其类型包，
 * 以降低 DSH rc 阶段 API 漂移的影响面。
 */
/** 信息收集档位。 */
export type CollectionMode = 'dormant' | 'privacy' | 'yandere';
/** 触发源。 */
export type TriggerSource = 'random' | 'click';
export interface WindowTitleEntry {
    app: string;
    title: string;
}
/** 挂件收集到的行为上下文（按档位填充）。 */
export interface BehaviorContext {
    mode: CollectionMode;
    /** privacy 档：最近活动窗口（从新到旧）。 */
    recentTitles?: WindowTitleEntry[];
    /** yandere 档（V2）：屏幕截图的视觉描述。 */
    screenDescription?: string;
}
/** POST /api/companion/popup 请求体。 */
export interface PopupRequest {
    mode: CollectionMode;
    trigger: TriggerSource;
    behaviorContext: BehaviorContext;
    /** 请求级自定义人设文本（可选）。 */
    customPersona?: string;
    /** soul-md 会话/工作区定位（可选，供人设解析）。 */
    sessionId?: string;
    workspacePath?: string;
}
/** POST /api/companion/popup 响应体。 */
export interface PopupResponse {
    text: string;
    personaName: string;
    personaSource: string;
}
/** GET /api/companion/health 响应体。 */
export interface HealthResponse {
    ok: true;
    plugin: 'dsh-companion';
    version: string;
}
/** GET /api/companion/persona 响应体。 */
export interface PersonaResponse {
    name: string;
    source: string;
    content: string;
}
/** dsh-llm StreamChunk 的挂件所需子集。 */
export type StreamChunkLike = {
    type: 'text-delta';
    index: number;
    text: string;
} | {
    type: 'reasoning-delta';
    index: number;
    text: string;
} | {
    type: 'usage';
    usage: unknown;
} | {
    type: string;
    [k: string]: unknown;
};
/** dsh-llm GenerateOptions 的挂件所需子集。 */
export interface LlmGenerateOptions {
    provider: string;
    model: string;
    system?: string;
    messages: Array<{
        id: string;
        role: 'system' | 'user' | 'assistant';
        content: Array<{
            type: string;
            text?: string;
        }>;
        source: {
            kind: string;
            [k: string]: unknown;
        };
    }>;
    temperature?: number;
    maxTokens?: number;
    signal?: AbortSignal;
}
/** ctx.llm 的结构化最小接口。 */
export interface LlmLike {
    stream(options: LlmGenerateOptions): AsyncIterable<StreamChunkLike>;
}
/** dsh-host-webserver WebRoute 的结构化最小接口。 */
export interface WebRouteLike {
    kind: 'exact' | 'prefix';
    path: string;
    handler: (req: NodeIncomingMessageLike, res: ServerResponseLike) => void | Promise<void>;
}
/** ctx.httpServer 的结构化最小接口。 */
export interface HttpServerLike {
    register(route: WebRouteLike): () => void;
}
/** node:http IncomingMessage 的测试可用子集。 */
export interface NodeIncomingMessageLike {
    method?: string | undefined;
    on(event: 'data', cb: (chunk: Buffer) => void): unknown;
    on(event: 'end', cb: () => void): unknown;
}
/** node:http ServerResponse 的测试可用子集。 */
export interface ServerResponseLike {
    writeHead(status: number, headers?: Record<string, string>): unknown;
    end(body?: string): unknown;
}
