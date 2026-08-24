import z from '@deepseek-ai/schemastery';
import type { HttpServerLike, LlmLike } from './types.js';
export declare const name = "companion";
export declare const inject: string[];
/** 插件配置（挂件后端的 LLM 路由）。 */
export declare const Config: z<Schemastery.ObjectS<{
    provider: z<string, string>;
    model: z<string, string>;
    maxTokens: z<number, number>;
}>, Schemastery.ObjectT<{
    provider: z<string, string>;
    model: z<string, string>;
    maxTokens: z<number, number>;
}>>;
export interface CompanionConfig {
    provider: string;
    model: string;
    maxTokens: number;
}
/** apply 收到的 ctx 的结构化最小接口（运行时与真实 Context 结构兼容）。 */
export interface CompanionContext {
    httpServer: HttpServerLike;
    llm: LlmLike;
}
export declare function apply(ctx: CompanionContext, config: CompanionConfig): void;
