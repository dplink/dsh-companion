import type { HttpServerLike, LlmLike } from './types.js';
export interface CompanionRouteConfig {
    provider: string;
    model: string;
    maxTokens?: number;
}
export interface RegisterRoutesDeps {
    httpServer: HttpServerLike;
    llm: LlmLike;
    config: CompanionRouteConfig;
    /** 读取 settings.yaml 文本（每次请求现读，人设热更新）。 */
    readSoulMdYaml: () => string | undefined;
}
/**
 * 注册挂件三端点：
 * GET  /api/companion/health  存活与版本
 * GET  /api/companion/persona 当前解析出的人设
 * POST /api/companion/popup   弹出台词生成（全链路）
 */
export declare function registerCompanionRoutes(deps: RegisterRoutesDeps): void;
