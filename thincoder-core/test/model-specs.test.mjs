/**
 * model-specs.test.mjs — 模型规格面（命名空间剥离泛化 + 用户覆写表 + 生效序）。
 *
 * 背景（2026-10-10）：反代 ∕ 聚合网关给模型名加**路由前缀**（`cn:` / `global:` / `a/b/c`），
 * 原 `lookupSpec` 只剥「第一个 `/` 前段一次」⇒ 全部落 DEFAULT_SPEC（无思考）。
 * 本档锁：①边界剥离真值表（含反例——不许误命中）；②覆写表清洗与命中（精确 ∕ 前缀 ∕ 边界）；
 * ③生效序；④既有契约零回归；⑤0.12.1 重植面（覆写叶经 `providerSpecResolution` 带出 ∥ `matched` 判据 ∥ 预算面）。
 *
 * 重锚记录：
 * - 2026-12-05（上游 0.12.1 合并批）：渠道级 `providers[].context`（K）已于上游 2026-11-29 退役 ⇒ 生效序去掉该层，
 *   改为「DEFAULT < 表命中 < modelOverrides.context < 顶层 `config.modelContext`」；DEFAULT_SPEC 上游已改 256K（128K 字面随改）。
 * - 同批复原 `lookupSpec` 的冒号边界（0.11.3∕0.11.4 合并重拼时曾被上游纯斜杠版覆盖——①真值表与 gemini 行锁当时即红）。
 *
 * 跑法（仓根）：node --test thincoder-core/test/model-specs.test.mjs（或 `npm test` 全绿门禁）。
 */
import test from "node:test"
import assert from "node:assert/strict"

import {
  specForModel, specMatch, providerSpec, providerSpecResolution, setModelOverrides, getModelOverrides, effortDefaultFor,
} from "../model-specs.mjs"
import { requestBudget } from "../window-policy.mjs"
import { isNonVisionModel } from "../attachments.mjs"
import { recordListedContext, recordObservedContext, _resetModelContextForTest } from "../model-context.mjs"

/** 每用例前清空覆写表（模块级单写者——用例间不得互相污染）。 */
const clearOverrides = () => setModelOverrides({})

/** 默认规格现值（上游 2026-11-29 起 256K ∕ 32K——本档只锁「落默认」这一事实，数值随上游表走）。 */
const DEFAULT = { context: 262_144, maxOutput: 32_000 }

test("L1 · 冒号 ∕ 斜杠 ∕ 多段前缀剥离命中内置表（用户真实模型 ID 真值表）", () => {
  clearOverrides()
  const cases = [
    // [模型 ID, 期望 context]
    ["cn:deepseek-v4-flash", 1_000_000],
    ["cn:deepseek-v4-pro", 1_000_000],
    ["cn:deepseek-v4.1-flash", 1_000_000],
    ["cn:glm-5.2", 1_000_000],
    ["cn:glm-5.3", 1_000_000],
    ["cn:glm-5.3-flash", 1_000_000],
    ["cn:hy3", 256_000],
    ["global:deepseek-v4.1-flash", 1_000_000],
    ["global:glm-5.3", 1_000_000],
    ["global:gpt-5.6-sol", 1_050_000],
    ["global:hy3", 256_000],
    ["cl/cline-free/deepseek-v4.1-flash", 1_000_000], // 多段：剥到第三段才命中
    ["cbcn/glm-5.3", 1_000_000], // 单斜杠（既有行为——零回归）
    ["workbuddy:global:deepseek-v4.1-flash", 1_000_000], // 双前缀
  ]
  for (const [id, context] of cases) {
    const r = specMatch(id)
    assert.equal(r.matched, true, `${id} 应命中内置表`)
    assert.equal(r.source, "builtin", `${id} 来源 = 内置表`)
    assert.equal(r.spec.context, context, `${id} context`)
  }
})

test("L1 · 反例：前缀之外不得误命中（未登记名一律落 DEFAULT_SPEC）", () => {
  clearOverrides()
  for (const id of ["cn:auto", "work", "space-bunny", "qfmodel", "my-glm-5.3-proxy", "step-5-preview"]) {
    const r = specMatch(id)
    assert.equal(r.matched, false, `${id} 不得命中（冒号 ∕ 斜杠边界后无已知名前缀）`)
    assert.equal(r.source, "default", `${id} 来源 = 兜底`)
    assert.deepEqual(r.spec, DEFAULT, `${id} = DEFAULT_SPEC`)
  }
})

test("L1 · 剥离只在边界进行：`glm-5.3` 中间不切（`xglm-5.3` 不得命中）", () => {
  clearOverrides()
  assert.equal(specMatch("xglm-5.3").matched, false, "任意位置子串匹配 = 误命中面过大，不做")
  assert.equal(specMatch("glm-5.3").matched, true, "裸名照常命中")
})

test("L2 · 覆写表：精确键 ∕ 前缀键 ∕ 边界剥离三径命中，清洗丢弃非法叶", () => {
  setModelOverrides({
    "global:gpt-5.4": { context: 1_000_000, maxOutput: 128_000, thinking: false, bogus: 1 },
    "cn:": { reasoningEffortEnum: ["low", "high", "max"], reasoningEffortDefault: "high", thinking: true, thinkApi: "effort" },
    "qfmodel": { context: 256_000 },
    "": { context: 1 }, // 空键 ⇒ 丢弃
    "bad": { context: -5, maxOutput: "x" }, // 全叶非法 ⇒ 整条丢弃
  })
  const gpt = specMatch("global:gpt-5.4")
  assert.equal(gpt.source, "override")
  assert.equal(gpt.spec.context, 1_000_000)
  assert.equal(gpt.spec.maxOutput, 128_000)
  assert.equal(gpt.spec.thinking, false)
  assert.equal("bogus" in gpt.spec, false, "白名单外字段不得入表")

  const auto = specMatch("cn:auto") // 前缀键 `cn:` 覆盖该渠道全部模型（含表内未登记名）
  assert.equal(auto.source, "override")
  assert.deepEqual(auto.spec.reasoningEffortEnum, ["low", "high", "max"])
  assert.equal(auto.spec.thinking, true)
  assert.equal(auto.spec.context, DEFAULT.context, "覆写未写 context ⇒ 沿用 DEFAULT_SPEC")

  const viaBoundary = specMatch("qdcn/qfmodel") // 边界剥离后命中键 `qfmodel`
  assert.equal(viaBoundary.source, "override")
  assert.equal(viaBoundary.spec.context, 256_000)

  assert.equal(getModelOverrides()[""] ?? null, null, "空键不入表")
  assert.equal(getModelOverrides().bad ?? null, null, "全叶非法条目不入表")
})

test("L2 · 覆写优先于内置表命中，但不改内置表本身", () => {
  setModelOverrides({ "glm-5.3": { context: 42 } })
  assert.equal(specForModel("glm-5.3").context, 42, "覆写盖内置行")
  assert.equal(specForModel("glm-5.3").maxOutput, 128_000, "未写叶沿用内置行")
  clearOverrides()
  assert.equal(specForModel("glm-5.3").context, 1_000_000, "清覆写后回内置值（无残留）")
})

test("L3 · effortDefaultFor：内置前缀表 + 覆写优先 + 边界剥离", () => {
  clearOverrides()
  assert.equal(effortDefaultFor("cn:deepseek-v4-flash"), "high")
  assert.equal(effortDefaultFor("global:deepseek-v4.1-flash"), "high", "`.1` 名独立行（族默认档同 high）")
  assert.equal(effortDefaultFor("global:glm-5.3"), "max")
  assert.equal(effortDefaultFor("cn:space-bunny"), undefined, "表内无该前缀 ⇒ undefined（不取枚举首项回落）")
  setModelOverrides({ "cn:auto": { reasoningEffortDefault: "low" } })
  assert.equal(effortDefaultFor("cn:auto"), "low", "覆写优先（精确键）")
  setModelOverrides({ "cn:": { reasoningEffortDefault: "low" } })
  assert.equal(effortDefaultFor("cn:auto"), "low", "前缀键覆盖渠道内全部模型")
  assert.equal(effortDefaultFor("cn:deepseek-v4-flash"), "low", "前缀键盖过内置前缀表")
  clearOverrides()
})

test("生效序：DEFAULT_SPEC < 内置表 < modelOverrides.context < config.modelContext（渠道级 providers[].context 已退役）", () => {
  setModelOverrides({ "cn:glm-5.3": { context: 500_000 } })
  assert.equal(specForModel("cn:glm-5.3").context, 500_000, "覆写盖内置")
  // 上游 2026-11-29 退役渠道级 `providers[].context`：条目上的旧键**只停读**（不归一 ∕ 不告警）⇒ 落覆写层
  assert.equal(providerSpec({ model: "cn:glm-5.3", context: 64 }).context, 500_000, "渠道级旧键不再参与解析")
  assert.equal(providerSpecResolution({ model: "cn:glm-5.3", context: 64 }).source, "override", "来源 = 覆写（非旧 provider-override）")
  // 顶层 `config.modelContext`（L1，K 单位——×1024 只在解析乘点）最高
  const declared = providerSpecResolution({ model: "cn:glm-5.3" }, { modelContext: { "cn:glm-5.3": 300 } })
  assert.equal(declared.source, "modelContext")
  assert.equal(declared.spec.context, 307_200, "L1 K 单位 ×1024")
  clearOverrides()
})

test("0.12.1 重植：覆写叶经 providerSpecResolution 带出 ∥ `matched` 判据 ∥ 预算面同源", () => {
  clearOverrides()
  // 上游 2026-12-03 收正后 `requestBudget` 只认 `providerSpecResolution` 那一份 spec ⇒ 覆写的 maxOutput 等叶必须从链里带出
  setModelOverrides({ "qdcn/qfmodel": { context: 1_000_000, maxOutput: 384_000, thinking: true, multimodal: true } })
  const full = providerSpecResolution({ name: "qd", model: "qdcn/qfmodel" })
  assert.equal(full.source, "override")
  assert.equal(full.matched, true, "覆写声明了 maxOutput ⇒ 输出上限可信（不落窗口 ÷ 4）")
  assert.equal(full.spec.context, 1_000_000)
  assert.equal(full.spec.maxOutput, 384_000, "maxOutput 叶随链带出")
  assert.equal(full.spec.thinking, true, "非窗口叶浅合并带入")
  assert.equal(full.spec.multimodal, true)
  const budget = requestBudget({ name: "qd", model: "qdcn/qfmodel" }, undefined, undefined, undefined)
  assert.equal(budget.maxTokens, 384_000, "实发 max_tokens = 覆写 maxOutput（基准 × 比例 1 × 抬底 × 半窗封顶 500K）")
  assert.equal(budget.limit, 616_000, "limit = 窗口 − 预留")
  assert.equal(budget.maxTokensSource, "spec")
  assert.equal(budget.windowSource, "override")

  // 覆写只写非 context 叶：context 落下一层，其余叶照带；无 maxOutput 声明 ⇒ matched=false（输出预留走窗口 ÷ 4）
  setModelOverrides({ "nope-unknown": { thinking: true } })
  const thin = providerSpecResolution({ model: "nope-unknown" })
  assert.equal(thin.source, "default")
  assert.equal(thin.matched, false, "静态表未命中且覆写未声明 maxOutput")
  assert.equal(thin.spec.context, DEFAULT.context, "context 叶缺 ⇒ 落默认")
  assert.equal(thin.spec.thinking, true, "thinking 叶仍带入")
  const thinBudget = requestBudget({ model: "nope-unknown" }, undefined, undefined, undefined)
  assert.equal(thinBudget.maxTokensSource, "absent")
  assert.equal(thinBudget.maxTokens, Math.floor(DEFAULT.context / 4), "absent 档 = 模型窗口 ÷ 4")

  // 内置表命中 + 覆写只改一个叶：其余叶沿用表行
  setModelOverrides({ "cn:deepseek-v4-flash": { reasoningEffortDefault: "max" } })
  const mixed = providerSpecResolution({ model: "cn:deepseek-v4-flash" })
  assert.equal(mixed.source, "spec")
  assert.equal(mixed.matched, true)
  assert.equal(mixed.spec.context, 1_000_000, "未覆写的叶 = 表行值")
  assert.equal(mixed.spec.reasoningEffortDefault, "max", "覆写叶盖表行")
  clearOverrides()
})

test("L2 · multimodal 叶翻转（文本 ∕ 多模态区分——附件门 ∕ 读图工具的判据单源）", () => {
  setModelOverrides({ "qdcn/qfmodel": { multimodal: true }, "glm-5.3": { multimodal: false } })
  assert.equal(specForModel("qdcn/qfmodel").multimodal, true, "未知模型（DEFAULT_SPEC）显式开")
  assert.equal(specForModel("glm-5.3").multimodal, false, "内置行未声明 ⇒ 显式关")
  assert.equal(specForModel("deepseek-v4.1-flash").multimodal, true, "内置行已声明者零改")
  assert.equal(isNonVisionModel("qdcn/qfmodel"), false, "附件门随覆写翻转（挂图可随发）")
  clearOverrides()
  assert.equal(isNonVisionModel("qdcn/qfmodel"), true, "清覆写 ⇒ 回落非多模态（DEFAULT_SPEC）")
})

test("既有契约零回归：非串 ∕ 空串 ∕ DEFAULT_SPEC 形状 ∕ providerSpec 基线", () => {
  clearOverrides()
  assert.deepEqual(specForModel(42), DEFAULT, "非串 ⇒ DEFAULT_SPEC")
  assert.deepEqual(specForModel(""), DEFAULT, "空串 ⇒ DEFAULT_SPEC")
  assert.equal(providerSpec({ model: true }).context, DEFAULT.context, "非串 model ⇒ 默认规格")
  assert.equal(providerSpec({ model: "glm-4.6" }).context, DEFAULT.context, "表内无该名 ⇒ 默认规格（随 DEFAULT_SPEC 现值）")
  assert.deepEqual(specForModel(42), DEFAULT, "DEFAULT_SPEC 未被覆写污染")
})

test("cherry-pick 锁：gemini 3.7 ∕ 3.8 flash 行（上游 #1198 · 1M ∕ 64K ∕ 恒思考）", () => {
  clearOverrides()
  for (const id of ["gemini-3.8-flash", "gemini-3.7-flash", "global:gemini-3.8-flash"]) {
    const r = specMatch(id)
    assert.equal(r.matched, true, `${id} 应命中内置表`)
    assert.equal(r.spec.context, 1_048_576, `${id} context`)
    assert.equal(r.spec.maxOutput, 65_536, `${id} maxOutput`)
    assert.equal(r.spec.thinkAlwaysOn, true, `${id} 思考恒开（无 off 路径）`)
    assert.equal(r.spec.multimodal, true, `${id} 图像面`)
  }
  // 表缺口在册：上游 #1198 只补 3.7 ∕ 3.8 两行 ⇒ `gemini-3.5-flash` 仍落 DEFAULT_SPEC（用户可经
  // `modelOverrides` 自救——模型参数能力的用例）。
  assert.equal(specMatch("gemini-3.5-flash").matched, false, "3.5-flash 仍是表缺口（未随上游补行）")
})

test("0.12.7 重植：六层窗口序 L1 modelContext > L1.5 override > L1b observed > L2 list > L3 spec > L4 default", () => {
  clearOverrides()
  _resetModelContextForTest()
  const baseURL = "http://127.0.0.1:19999/v1"
  const provider = { name: "test", baseURL, model: "glm-5.3" } // 内置表 1_000_000
  recordListedContext(baseURL, new Map([["glm-5.3", 400_000]]))
  recordObservedContext(baseURL, "glm-5.3", 512_000)

  // L3/L4 baseline: 无覆写、有 L2 与 L1b ⇒ L1b (observed) 胜出 L2 (list)
  const obs = providerSpecResolution(provider)
  assert.equal(obs.source, "observed")
  assert.equal(obs.spec.context, 512_000)

  // L1.5 override 覆写 context ⇒ 胜出 L1b (observed)
  setModelOverrides({ "glm-5.3": { context: 800_000 } })
  const ov = providerSpecResolution(provider)
  assert.equal(ov.source, "override")
  assert.equal(ov.spec.context, 800_000)

  // L1 config.modelContext ⇒ 最高优先
  const manual = providerSpecResolution(provider, { modelContext: { "glm-5.3": 768 } })
  assert.equal(manual.source, "modelContext")
  assert.equal(manual.spec.context, 768 * 1024)

  clearOverrides()
  _resetModelContextForTest()
})
