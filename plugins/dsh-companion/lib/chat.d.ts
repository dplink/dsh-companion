import type { LlmLike, StreamChunkLike } from './types.js';
/** 把流中的 text-delta 累积为完整文本；其他块忽略。 */
export declare function collectText(stream: AsyncIterable<StreamChunkLike>): Promise<string>;
export interface RunPopupChatInput {
    llm: LlmLike;
    provider: string;
    model: string;
    system: string;
    user: string;
    temperature?: number;
    maxTokens?: number;
}
/** 一次性弹出台词生成：组装请求 → 流式调用 → 返回累积文本。 */
export declare function runPopupChat(input: RunPopupChatInput): Promise<string>;
