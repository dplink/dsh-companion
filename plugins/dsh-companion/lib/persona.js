import { parse } from 'yaml';
export const BUILTIN_PERSONA_NAME = '内置陪伴';
const BUILTIN_PERSONA_CONTENT = [
    '# 陪伴小助手',
    '',
    '你是一个常驻桌面的陪伴小助手，性格温和、观察敏锐。',
    '主动搭话时语气自然简短，像朋友随口一句，不啰嗦不说教。',
    '可以提建议、陪伴鼓励或轻松吐槽，根据用户当前状态选择合适的方式。',
].join('\n');
/**
 * 人设解析链：会话 > 工作区 > 默认卡（soul-md 层，坏引用逐级回退）
 * → 请求级自定义 → 内置默认。
 */
export function resolvePersona(input) {
    const { soulMd, sessionId, workspacePath, custom } = input;
    if (soulMd !== undefined) {
        const candidates = [
            { key: sessionId, map: soulMd.sessions },
            { key: workspacePath, map: soulMd.workspaces },
            { key: soulMd.active === '' ? undefined : soulMd.active, map: Object.fromEntries(Object.keys(soulMd.cards).map((k) => [k, k])) },
        ];
        for (const { key, map } of candidates) {
            if (key === undefined)
                continue;
            const cardName = map[key];
            if (cardName === undefined)
                continue;
            const content = soulMd.cards[cardName];
            if (content !== undefined && content.length > 0) {
                return { name: cardName, content, source: 'soul-md' };
            }
        }
    }
    if (custom !== undefined && custom.length > 0) {
        return { name: '自定义', content: custom, source: 'custom' };
    }
    return { name: BUILTIN_PERSONA_NAME, content: BUILTIN_PERSONA_CONTENT, source: 'builtin' };
}
/**
 * 从 settings.yaml 文本解析 soul-md 命名空间。
 * 缺失节点 / 非法 YAML / 非对象结构一律返回 undefined，绝不抛异常。
 */
export function parseSoulMdSettings(yamlText) {
    let doc;
    try {
        doc = parse(yamlText);
    }
    catch {
        return undefined;
    }
    if (typeof doc !== 'object' || doc === null)
        return undefined;
    const ns = doc['soul-md'];
    if (typeof ns !== 'object' || ns === null)
        return undefined;
    const cfg = ns;
    const cards = {};
    if (typeof cfg.cards === 'object' && cfg.cards !== null) {
        for (const [name, content] of Object.entries(cfg.cards)) {
            if (typeof content === 'string' && content.length > 0)
                cards[name] = content;
        }
    }
    const stringMap = (value) => {
        const out = {};
        if (typeof value === 'object' && value !== null) {
            for (const [k, v] of Object.entries(value)) {
                if (typeof v === 'string')
                    out[k] = v;
            }
        }
        return out;
    };
    return {
        cards,
        active: typeof cfg.active === 'string' ? cfg.active : '',
        sessions: stringMap(cfg.sessions),
        workspaces: stringMap(cfg.workspaces),
    };
}
