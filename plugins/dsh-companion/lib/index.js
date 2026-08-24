import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import z from '@deepseek-ai/schemastery';
import { registerCompanionRoutes } from './routes.js';
export const name = 'companion';
export const inject = ['httpServer', 'llm'];
/** 插件配置（挂件后端的 LLM 路由）。 */
export const Config = z.object({
    provider: z.string().default('deepseek'),
    model: z.string().default('deepseek-chat'),
    maxTokens: z.number().default(200),
});
/** 读取 DSH 的 settings.yaml 文本；读不到返回 undefined（人设解析自动降级）。 */
function readSettingsYaml() {
    const dshHome = process.env['DSH_HOME'] ?? join(homedir(), '.dsh');
    try {
        return readFileSync(join(dshHome, 'settings.yaml'), 'utf8');
    }
    catch {
        return undefined;
    }
}
export function apply(ctx, config) {
    const routeConfig = {
        provider: config.provider,
        model: config.model,
        maxTokens: config.maxTokens,
    };
    registerCompanionRoutes({
        httpServer: ctx.httpServer,
        llm: ctx.llm,
        config: routeConfig,
        readSoulMdYaml: readSettingsYaml,
    });
}
