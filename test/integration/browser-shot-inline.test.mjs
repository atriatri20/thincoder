/**
 * browser-shot-inline.test.mjs — 台账 #274「browser 单段式截图 action」批内单测
 * （设计：`docs/core/design/BROWSER-TOOL.md` §6 KD-31 ∥ §8 U6b ∥ U6c）。
 *
 * 三格判据（假会话句柄面——不起真浏览器：本批要验的是「回执形」与「两道拒」，
 * 不是 CDP 捕获本身；screenshot 的真落盘面由常驻冒烟 S6 管，两接口互不覆盖）：
 * - U6b 视觉模型 ⇒ 回执可解析为 `{ text, images }`、`images[0]` 携 data-url 图部、text 含 `[shot]`
 * - U6c 非视觉模型 ⇒ 显式拒（图部不入史——不毒化会话，与 read_image 同闸同向）
 * - U6c `shot` + `async:true` ⇒ 显式拒（回执携全量 base64，后台摘要会整块转义注入）
 *
 * 门面面另两格：动作在册（enum ∥ validateArgs 放行 ∥ 预算 30s ∥ 免审），
 * 与 screenshot 并存且各自分类不变（KD-6 仍住：两概念两名字）。
 *
 * 池隔离：`HOME` ∥ `USERPROFILE` 指向临时家目录——本文件不起浏览器，但门面 import 链上的
 * `browserPaths()` 归一个不进开发机共享池的落点（与 session-state 用例同法）。
 */
import { test, after } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { removeTempDirBestEffort } from "../teardown.mjs"

const HOME = mkdtempSync(join(tmpdir(), "tc-int-browser-shot-"))
const PROFILE = join(HOME, ".thincoder", "browser", "profile")
const SAVED = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE }
process.env.HOME = HOME
process.env.USERPROFILE = HOME

const { BROWSER_ACTIONS, browserTool } = await import("../../thincoder-core/tools/browser.mjs")
const { ACTIONS } = await import("../../thincoder-core/browser/actions.mjs")
const { ACTION_BUDGETS, budgetFor } = await import("../../thincoder-core/browser/queue.mjs")
const { readonlyActionOf } = await import("../../thincoder-core/agent/dispatch-gates.mjs")
const { specForModel } = await import("../../thincoder-core/config.mjs")
const { reclaimProfileOrphans } = await import("../../thincoder-core/browser/launch.mjs")

after(() => {
  reclaimProfileOrphans(PROFILE) // 本文件本不起浏览器——防御性收走可能残留的孤儿（session-state 用例同法）
  for (const [key, value] of Object.entries(SAVED)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  removeTempDirBestEffort(HOME)
})

/** 假会话句柄：只给 shot 用得上的三面（ensureSession ∥ call ∥ pageInfo）。 */
function fakeHandle(pngBytes = Buffer.from("fakepng-bytes")) {
  return {
    ensureSession: async () => {},
    call: async () => ({ data: pngBytes.toString("base64") }),
    pageInfo: async () => ({ url: "https://example.test/page" }),
  }
}
const visionCtx = () => ({ agent: { provider: { model: "deepseek-v4-flash" } } })
const TEXT_ONLY_MODEL = "totally-unknown-model-x"
const NONVISION_CTX = () => ({ agent: { provider: { model: TEXT_ONLY_MODEL } } })

test("#274 U6b 视觉模型：shot 回执 = { text, images }、图部携 data-url、不落盘", async () => {
  assert.ok(specForModel("deepseek-v4-flash").multimodal, "本用例的视觉模型前提（spec 表在册且 multimodal）")
  const raw = await ACTIONS.shot({}, visionCtx(), fakeHandle())
  const parsed = JSON.parse(raw)
  assert.ok(Array.isArray(parsed.images) && parsed.images.length === 1, "回执携一个图部")
  assert.equal(parsed.images[0].type, "image_url", "图部形 = image_url（record-results 多模态分支的入形）")
  assert.match(parsed.images[0].image_url.url, /^data:image\/png;base64,/, "data-url 头形合法（PNG）")
  assert.equal(parsed.images[0].image_url.url, `data:image/png;base64,${Buffer.from("fakepng-bytes").toString("base64")}`, "图部字节 = 捕获字节逐字")
  assert.match(parsed.text, /^\[shot\] https:\/\/example\.test\/page \(image\/png, \d+ bytes\)/, "text 首行文法 = `[shot] <url> (image/png, <bytes> bytes)`")
  assert.match(parsed.text, /not saved to disk — use screenshot when you need a file/, "回执明说不落盘、指路 screenshot")
})

test("#274 评审 #1：超 15MB 的内联图显式拒（与 read_image 同值闸——错句指路 screenshot）", async () => {
  // 假句柄回一个 >15MB 的 base64 字节块（fullPage 长页 PNG 的真实形态）——闸必须在注入之前。
  const huge = Buffer.alloc(15_000_001, 0x61)
  let touched = false
  const trap = {
    ensureSession: async () => {},
    call: async () => { touched = true; return { data: huge.toString("base64") } },
    pageInfo: async () => ({ url: "https://example.test/page" }),
  }
  await assert.rejects(
    () => ACTIONS.shot({}, visionCtx(), trap),
    (e) => {
      assert.match(e.message, /^Image too large: \d+MB \(max 15MB\)/, "错句形对 read_image 的同族闸句")
      assert.match(e.message, /use screenshot, which saves the PNG to disk without size limit/, "错句指路落盘面")
      return true
    },
  )
  assert.equal(touched, true, "捕获已发生（CDP 层无大小面），拒在字节判——注入之前")
})

test("#274 U6c 非视觉模型：shot 显式拒（图部不入史——不毒化会话）", async () => {
  assert.equal(specForModel(TEXT_ONLY_MODEL).multimodal, undefined, "本用例的非视觉模型前提（spec 表未在册）")
  let touched = false
  const trap = {
    ensureSession: async () => { touched = true },
    call: async () => { touched = true; return { data: "" } },
    pageInfo: async () => ({ url: "https://example.test/page" }),
  }
  await assert.rejects(
    () => ACTIONS.shot({}, NONVISION_CTX(), trap),
    (e) => {
      assert.match(e.message, new RegExp(`Model "${TEXT_ONLY_MODEL}" does not support image input`), "错句点名模型与不支持图像")
      assert.match(e.message, /Use screenshot instead/, "错句指路 screenshot（落盘面）")
      return true
    },
  )
  assert.equal(touched, false, "闸在读字节之前——非视觉模型下不起会话、不捕获")
})

test("#274 U6c shot + async:true 显式拒（回执携全量 base64，不静默转同步）", async () => {
  const receipt = await browserTool.execute({ action: "shot", async: true }, { agent: { config: {} }, depth: 0 })
  assert.equal(String(receipt), "Error: shot cannot run in the background — its receipt carries the image inline; run it synchronously")
  // 对照面零副作用：无 agent 上下文 ⇒ launchBrowserTask 显式拒（不起浏览器、不入池）——
  // 证明「shot 拒异步」不是把 async 路径本身封死，而是只对 shot 一个动作生效。
  const control = await browserTool.execute({ action: "screenshot", async: true }, { depth: 0 })
  assert.match(String(control), /^Error: no agent context/, "对照面走的是既有 async 起跑拒句（路径本身未被封死）")
  assert.notEqual(String(control), receipt, "shot 的拒句与通用 async 拒句不同（分类互不串）")
})

test("#274 门面面：shot 在册（enum ∥ 校验 ∥ 预算 ∥ 免审），screenshot 分类零回归", async () => {
  assert.ok(BROWSER_ACTIONS.includes("shot"), "动作在册（enum 与校验共用同一单源）")
  assert.equal(BROWSER_ACTIONS.filter((a) => a === "shot").length, 1, "在册恰好一次")
  assert.equal(browserTool.parameters.properties.action.enum.includes("shot"), true, "schema enum 同源自 BROWSER_ACTIONS")
  assert.match(browserTool.parameters.properties.fullPage.description, /^screenshot \/ shot:/, "fullPage 描述两动作共用一名一概念")
  assert.equal(ACTION_BUDGETS.shot, 30_000, "预算 30s（与 screenshot 同担）")
  assert.equal(budgetFor("shot", {}), 30_000, "预算解算走同一表")
  assert.equal(readonlyActionOf(browserTool, "browser", { action: "shot" }), true, "shot 免审（纯读页面、不落盘——KD-31）")
  assert.equal(readonlyActionOf(browserTool, "browser", { action: "screenshot" }), true, "screenshot 免审分类零回归（KD-6 仍住）")
  assert.equal(browserTool.multimodal, true, "工具级 multimodal 旗在场（shot 的回执经该面注入图像）")
})