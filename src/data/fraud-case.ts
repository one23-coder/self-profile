import type { Locale } from '@/app/locale'

export type FraudSeverity = 'watch' | 'suspicious' | 'high'

export interface FraudEvidence {
  id: string
  /** Seconds into the 01:52 call, used by the timeline. */
  at: number
  time: string
  kind: 'voice' | 'text'
  title: Record<Locale, string>
  /** Short transcript line used in the compact console. */
  body: Record<Locale, string>
  /** Longer quote used in the home exhibit. */
  quote: Record<Locale, string>
  meta: Record<Locale, string>
  read: Record<Locale, string>
  next: Record<Locale, string>
  level: Record<Locale, string>
  severity: FraudSeverity
  /** Extraction/evidence confidence, not risk severity. */
  confidence: number
  bars?: number[]
}

/**
 * One source for both the home exhibit and the case-study console.
 * The console is a schematic; confidence values must not drift between views.
 */
export const fraudEvidence: FraudEvidence[] = [
  {
    id: 'E-01',
    at: 12,
    time: '00:12',
    kind: 'voice',
    title: { 'zh-CN': '来电录音', en: 'Inbound call' },
    body: {
      'zh-CN': '对方自称平台客服，提及“安全账户”',
      en: 'Caller claims to be platform support, mentions a “safe account”',
    },
    quote: {
      'zh-CN': '“您好，这里是平台客服，您的账户存在异常，需要马上处理。”',
      en: '“Hello, this is platform support. There is an issue with your account that must be handled now.”',
    },
    meta: { 'zh-CN': '语音 · 00:12–00:54', en: 'Voice · 00:12–00:54' },
    read: {
      'zh-CN': '典型客服冒充开场。单条证据不足以定级，但给出了后续话术的语境。',
      en: 'A textbook support-impersonation opening. Not enough to grade alone, but it sets the context for what follows.',
    },
    next: {
      'zh-CN': '继续听，标记资金相关词',
      en: 'Keep listening, tag money-related terms',
    },
    level: { 'zh-CN': '关注', en: 'Watch' },
    severity: 'watch',
    confidence: 0.91,
    bars: [3, 6, 4, 9, 12, 7, 15, 10, 5, 13, 8, 16, 11, 6, 9, 14, 7, 4, 10, 6, 12, 8, 5, 3],
  },
  {
    id: 'E-02',
    at: 38,
    time: '00:38',
    kind: 'text',
    title: { 'zh-CN': '短信截图', en: 'SMS capture' },
    body: {
      'zh-CN': '包含短链接 t.cn/… 与“验证资金”措辞',
      en: 'Contains a short link and the phrase “verify your funds”',
    },
    quote: {
      'zh-CN': '短信内含短链接 t.cn/…，并要求“验证资金”。',
      en: 'The SMS contains a short link and asks the user to “verify their funds”.',
    },
    meta: { 'zh-CN': '文本 · OCR 识别', en: 'Text · OCR' },
    read: {
      'zh-CN': '文本证据补上了对象与链接。与语音同一时间窗出现，证据链开始成形。',
      en: 'The text evidence adds an object and a link. It lands in the same window as the call, so a chain starts to form.',
    },
    next: {
      'zh-CN': '关联语音片段与发送号码',
      en: 'Link the clip to the sender number',
    },
    level: { 'zh-CN': '可疑', en: 'Suspicious' },
    severity: 'suspicious',
    confidence: 0.87,
  },
  {
    id: 'E-03',
    at: 64,
    time: '01:04',
    kind: 'voice',
    title: { 'zh-CN': '转账指令片段', en: 'Transfer instruction' },
    body: {
      'zh-CN': '“先转 5 万验证，十分钟后退回”',
      en: '“Transfer 50k to verify, refunded in ten minutes”',
    },
    quote: {
      'zh-CN': '“先转 5 万做验证，十分钟后原路退回。”',
      en: '“Transfer 50k to verify; it will be returned in ten minutes.”',
    },
    meta: { 'zh-CN': '语音 · 01:04–01:19', en: 'Voice · 01:04–01:19' },
    read: {
      'zh-CN': '高风险指令。金额、时限和“验证”话术同时出现，是审核最该先看的一条。',
      en: 'A high-risk instruction: amount, deadline and “verification” arrive together. This is the item a reviewer should see first.',
    },
    next: {
      'zh-CN': '即时阻断 + 转人工复核',
      en: 'Block now + human review',
    },
    level: { 'zh-CN': '高危', en: 'High' },
    severity: 'high',
    confidence: 0.94,
    bars: [8, 14, 5, 11, 16, 9, 13, 6, 10, 15, 7, 12, 4, 9, 14, 6, 11, 8, 13, 5],
  },
  {
    id: 'E-04',
    at: 86,
    time: '01:26',
    kind: 'text',
    title: { 'zh-CN': '通话摘要', en: 'Call summary' },
    body: {
      'zh-CN': '命中高风险话术 3 类，建议转人工复核',
      en: 'Three high-risk scripts matched; recommend human review',
    },
    quote: {
      'zh-CN': '模型摘要命中 3 类高风险话术，建议转人工复核。',
      en: 'The summary matches three high-risk script families and recommends human review.',
    },
    meta: { 'zh-CN': '文本 · 模型摘要', en: 'Text · model summary' },
    read: {
      'zh-CN': '摘要不是结论，只是索引。审核仍要回到原声与原文确认。',
      en: 'The summary is an index, not a verdict. Review still returns to the source audio and text.',
    },
    next: {
      'zh-CN': '打开原声，核对上下文',
      en: 'Open the source audio and check context',
    },
    level: { 'zh-CN': '高危', en: 'High' },
    severity: 'high',
    confidence: 0.89,
  },
  {
    id: 'E-05',
    at: 100,
    time: '01:40',
    kind: 'voice',
    title: { 'zh-CN': '威胁话术', en: 'Coercion script' },
    body: {
      'zh-CN': '“不配合就冻结账户”——命中恐吓类话术',
      en: '“Comply or we freeze your account” — coercion matched',
    },
    quote: {
      'zh-CN': '“不配合就冻结账户。”',
      en: '“Comply or we freeze your account.”',
    },
    meta: { 'zh-CN': '语音 · 01:40–01:52', en: 'Voice · 01:40–01:52' },
    read: {
      'zh-CN': '恐吓类话术，进一步抬高风险。B 端需要完整链路，C 端只该看到一句明确的阻断提示。',
      en: 'Coercion raises the risk further. Reviewers need the chain; the end user only needs one clear instruction to stop.',
    },
    next: {
      'zh-CN': '生成报告，保留证据链',
      en: 'Generate the report, keep the chain',
    },
    level: { 'zh-CN': '高危', en: 'High' },
    severity: 'high',
    confidence: 0.92,
    bars: [5, 9, 14, 7, 11, 4, 13, 8, 15, 6, 10, 12, 7, 14, 9, 5, 11, 8],
  },
]
