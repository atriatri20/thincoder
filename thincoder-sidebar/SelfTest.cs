// 设计 = docs/sidebar/design/PROJECT.md §7
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using ThinCoder.Sidebar.Agent;
using ThinCoder.Sidebar.Interop;

namespace ThinCoder.Sidebar
{
    /// <summary>`--selftest` 的纯逻辑自检：配置只读子集、Json、工具目录、参数取值、ABC 谱解析。</summary>
    internal static class SelfTest
    {
        private static int _failed;

        public static bool Run()
        {
            _failed = 0;
            TestJsonRoundtrip();
            TestConfigHappyPath();
            TestConfigEnvVar();
            TestConfigUnsupportedFormat();
            TestConfigMissingDefaultModel();
            TestModelOverride();
            TestMaxTurnsFromConfig();
            TestReasoningDelta();
            TestCatalogCount();
            TestArgs();
            TestWidthClamp();
            TestZoomMath();
            TestImagePaths();
            TestDesktopInput();
            TestAbcNotation();
            TestMidiText();
            TestScanner();
            TestCamera();
            TestAgentLoopRepair();

            Console.WriteLine(_failed == 0 ? "selftest: all passed" : "selftest: " + _failed + " failed");
            return _failed == 0;
        }

        private static void Check(string name, bool condition)
        {
            if (condition) return;
            _failed++;
            Console.WriteLine("FAIL " + name);
        }

        private static void TestJsonRoundtrip()
        {
            var obj = Json.ParseObject(Json.Stringify(new Dictionary<string, object> { { "a", 1 }, { "b", "x" } }));
            Check("json.roundtrip", obj != null && obj["b"].ToString() == "x");
        }

        private static void TestConfigHappyPath()
        {
            var path = WriteTempConfig("{" +
                "\"defaultModel\":\"p1:model-a\"," +
                "\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://example.test/v1/\",\"apiKey\":\"k\",\"format\":\"openai\"}]," +
                "\"modelParams\":{\"temperature\":0.3}}");
            var s = ConfigReader.Load(path);
            Check("config.happy.error", s.Error == null);
            Check("config.happy.model", s.Model == "model-a");
            Check("config.happy.trim", s.Provider != null && s.Provider.BaseUrl == "https://example.test/v1");
            Check("config.happy.key", s.Provider != null && s.Provider.ApiKey == "k");
            Check("config.happy.temperature", s.Temperature.HasValue && Math.Abs(s.Temperature.Value - 0.3) < 0.0001);

            var path2 = WriteTempConfig("{" +
                "\"defaultModel\":\"p1:model-a\"," +
                "\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://example.test/v1\",\"apiKey\":\"k\"}]}");
            var s2 = ConfigReader.Load(path2);
            Check("config.happy.default-format", s2.Error == null && s2.Provider.Format == "openai");
        }

        private static void TestConfigEnvVar()
        {
            Environment.SetEnvironmentVariable("SIDEBAR_SELFTEST_KEY", "env-value");
            var ok = ConfigReader.Load(WriteTempConfig("{" +
                "\"defaultModel\":\"p1:m\"," +
                "\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://example.test\",\"apiKey\":\"${env:SIDEBAR_SELFTEST_KEY}\"}]}"));
            Check("config.env.resolved", ok.Error == null && ok.Provider.ApiKey == "env-value");

            Environment.SetEnvironmentVariable("SIDEBAR_SELFTEST_MISSING", null);
            var missing = ConfigReader.Load(WriteTempConfig("{" +
                "\"defaultModel\":\"p1:m\"," +
                "\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://example.test\",\"apiKey\":\"${env:SIDEBAR_SELFTEST_MISSING}\"}]}"));
            Check("config.env.missing-error", missing.Error != null && missing.Error.IndexOf("SIDEBAR_SELFTEST_MISSING", StringComparison.Ordinal) >= 0);
        }

        private static void TestConfigUnsupportedFormat()
        {
            var s = ConfigReader.Load(WriteTempConfig("{" +
                "\"defaultModel\":\"p1:m\"," +
                "\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://example.test\",\"apiKey\":\"k\",\"format\":\"anthropic\"}]}"));
            Check("config.format.unsupported", s.Error != null && s.Error.IndexOf("不支持", StringComparison.Ordinal) >= 0);
        }

        private static void TestConfigMissingDefaultModel()
        {
            var s = ConfigReader.Load(WriteTempConfig("{\"providers\":[]}"));
            Check("config.defaultModel.missing", s.Error != null && s.Error.IndexOf("defaultModel", StringComparison.Ordinal) >= 0);
        }

        private static void TestModelOverride()
        {
            var path = WriteTempConfig("{" +
                "\"defaultModel\":\"p1:m-default\"," +
                "\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://a.test\",\"apiKey\":\"k\"},{\"name\":\"p2\",\"baseURL\":\"https://b.test\",\"apiKey\":\"k2\"}]}");
            var s = ConfigReader.Load(path, "p2:m-other");
            Check("config.override", s.Error == null && s.Model == "m-other" && s.Provider.Name == "p2");
            var bad = ConfigReader.Load(path, "nope:m");
            Check("config.override.missing-provider", bad.Error != null && bad.Error.IndexOf("nope", StringComparison.Ordinal) >= 0);
        }

        private static void TestMaxTurnsFromConfig()
        {
            var none = ConfigReader.Load(WriteTempConfig("{" +
                "\"defaultModel\":\"p1:m\",\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://example.test\",\"apiKey\":\"k\"}]}"));
            Check("config.maxTurns.default", none.Error == null && none.MaxTurns == 200);

            var forty = ConfigReader.Load(WriteTempConfig("{" +
                "\"defaultModel\":\"p1:m\",\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://example.test\",\"apiKey\":\"k\"}],\"agent\":{\"maxTurns\":40}}"));
            Check("config.maxTurns.read", forty.Error == null && forty.MaxTurns == 40);

            var huge = ConfigReader.Load(WriteTempConfig("{" +
                "\"defaultModel\":\"p1:m\",\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://example.test\",\"apiKey\":\"k\"}],\"agent\":{\"maxTurns\":9999}}"));
            Check("config.maxTurns.clamp", huge.Error == null && huge.MaxTurns == 500 && !string.IsNullOrEmpty(huge.Warning));

            var bad = ConfigReader.Load(WriteTempConfig("{" +
                "\"defaultModel\":\"p1:m\",\"providers\":[{\"name\":\"p1\",\"baseURL\":\"https://example.test\",\"apiKey\":\"k\"}],\"agent\":{\"maxTurns\":\"abc\"}}"));
            Check("config.maxTurns.bad", bad.Error == null && bad.MaxTurns == 200 && !string.IsNullOrEmpty(bad.Warning));
        }

        private static void TestReasoningDelta()
        {
            var result = new ChatResult();
            var toolMap = new Dictionary<int, ToolCall>();
            var content = new StringBuilder();
            var reasoning = new StringBuilder();
            OpenAiClient.Accumulate(
                Json.ParseObject("{\"choices\":[{\"delta\":{\"reasoning_content\":\"先想\",\"content\":\"\"}}]}"),
                result, toolMap, t => content.Append(t), t => reasoning.Append(t));
            OpenAiClient.Accumulate(
                Json.ParseObject("{\"choices\":[{\"delta\":{\"reasoning\":\"再想\",\"content\":\"答\"}}]}"),
                result, toolMap, t => content.Append(t), t => reasoning.Append(t));
            Check("sse.reasoning.content", result.Content == "答");
            Check("sse.reasoning.acc", result.Reasoning == "先想再想");
            Check("sse.reasoning.delta", reasoning.ToString() == "先想再想");
            Check("sse.reasoning.content-delta", content.ToString() == "答");
        }

        private static void TestCatalogCount()
        {
            Check("catalog.nine", ToolCatalog.Definitions().Count == 9);
        }

        private static void TestWidthClamp()
        {
            var v = WidthMath.Step(700, -50);          // 往左拖 50：700 → 750，被夹到 720
            Check("width.clamp.max", WidthMath.Clamp(v) == 720);
            v = WidthMath.Step(v, 50);                  // 往回拖 50：750 → 700（先走完超出段）
            Check("width.clamp.return", WidthMath.Clamp(v) == 700);
            var v2 = WidthMath.Step(300, 40);           // 往右拖 40：300 → 260，被夹到 280
            Check("width.clamp.min", WidthMath.Clamp(v2) == 280);
            Check("width.clamp.in-range", WidthMath.Clamp(400) == 400);
        }

        private static void TestZoomMath()
        {
            Check("zoom.clamp.max", ZoomMath.Clamp(20) == 8.0);
            Check("zoom.clamp.min", ZoomMath.Clamp(0.01) == 0.1);
            Check("zoom.fit.half", Math.Abs(ZoomMath.Fit(800, 600, 1600, 1200) - 0.5) < 1e-9);
            Check("zoom.fit.no-upscale", ZoomMath.Fit(800, 600, 400, 300) == 1.0);
            Check("zoom.fit.huge", Math.Abs(ZoomMath.Fit(1100, 800, 12000, 9000) - 800.0 / 9000) < 1e-9);
            Check("zoom.fit.degenerate", ZoomMath.Fit(0, 600, 400, 300) == 1.0);
        }

        private static void TestImagePaths()
        {
            Check("image.path.traversal", ImageStore.PathOf("../x.png") == null);
            Check("image.path.bad-ext", ImageStore.PathOf(new string('a', 32) + ".bmp") == null);
            Check("image.path.missing", ImageStore.PathOf(new string('a', 32) + ".png") == null);
            Check("image.url.traversal", ImageStore.UrlOf("../x.png") == null);
            Check("image.url.missing", ImageStore.UrlOf(new string('a', 32) + ".png") == null);
            var tmpId = Guid.NewGuid().ToString("N") + ".png";
            try
            {
                // 在用户真实 images 目录里落一个临时文件再删；断言用字面主机名（文档/映射依赖的就是它）
                Directory.CreateDirectory(ImageStore.Dir);
                File.WriteAllBytes(Path.Combine(ImageStore.Dir, tmpId), new byte[] { 1, 2, 3 });
                Check("image.url.ok", ImageStore.UrlOf(tmpId) == "https://sidebarimg.local/" + tmpId);
            }
            finally
            {
                try { File.Delete(Path.Combine(ImageStore.Dir, tmpId)); } catch { }
            }
        }

        private static void TestDesktopInput()
        {
            Check("desktop.vk.left", DesktopInput.VkOf("left") == 0x25);
            Check("desktop.vk.down", DesktopInput.VkOf("down") == 0x28);
            Check("desktop.vk.arrowleft", DesktopInput.VkOf("ArrowLeft") == 0x25);
            Check("desktop.vk.return", DesktopInput.VkOf("return") == 0x0D);
            Check("desktop.vk.single", DesktopInput.VkOf("a") == (byte)(NativeMethods.VkKeyScan('a') & 0xFF) && DesktopInput.VkOf("a") != 0);
            int nx, ny;
            DesktopInput.AbsoluteFromScreen(0, 0, 0, 0, 1920, 1080, out nx, out ny);
            Check("desktop.abs.origin", nx == 0 && ny == 0);
            DesktopInput.AbsoluteFromScreen(1919, 1079, 0, 0, 1920, 1080, out nx, out ny);
            Check("desktop.abs.max", nx == 65535 && ny == 65535);
            DesktopInput.AbsoluteFromScreen(960, 540, 0, 0, 1920, 1080, out nx, out ny);
            Check("desktop.abs.mid", Math.Abs(nx - 32768) < 60 && Math.Abs(ny - 32768) < 60);
            Check("desktop.vk.symbol-minus", DesktopInput.VkOf("-") == (byte)(NativeMethods.VkKeyScan('-') & 0xFF) && DesktopInput.VkOf("-") != 0x2D);
            Check("desktop.vk.symbol-dot", DesktopInput.VkOf(".") == (byte)(NativeMethods.VkKeyScan('.') & 0xFF) && DesktopInput.VkOf(".") != 0x2E);
            var vkStateA = DesktopInput.VkScanState("A");
            Check("desktop.vk.autoshift-lower", !DesktopInput.AutoShift("a", false));
            Check("desktop.vk.autoshift-upper", vkStateA <= 0 || DesktopInput.AutoShift("A", false) == ((vkStateA & 1) != 0));
            Check("desktop.vk.autoshift-ctrl-a", !DesktopInput.AutoShift("A", true));
            var vkStateBang = DesktopInput.VkScanState("!");
            Check("desktop.vk.autoshift-symbol-mods", vkStateBang <= 0 || DesktopInput.AutoShift("!", true) == ((vkStateBang & 1) != 0 && (vkStateBang & 0x06) == 0));
            Check("desktop.clicks.lo", DesktopInput.ClampClicks(-5) == 1);
            Check("desktop.clicks.hi", DesktopInput.ClampClicks(100000) == 50);
            Check("desktop.scroll.clamp", DesktopInput.ClampScroll(-999) == -50);
            Check("desktop.steps.clamp", DesktopInput.ClampSteps(100000) == 100);
            Check("desktop.mod.unknown", DesktopInput.ModifierOf("crtl") == 0);
            var path = DesktopInput.PathPoints(0, 0, 100, 0);
            Check("desktop.path.end", path.Length > 0 && path[path.Length - 1][0] == 100 && path[path.Length - 1][1] == 0);
            Check("desktop.path.steps", path.Length == 5);   // ceil(100/24)=5
            var far = DesktopInput.PathPoints(0, 0, 100000, 0);
            Check("desktop.path.cap", far.Length == 60 && far[59][0] == 100000 && far[59][1] == 0);
            var still = DesktopInput.PathPoints(7, 7, 7, 7);
            Check("desktop.path.zero", still.Length == 1 && still[0][0] == 7 && still[0][1] == 7);
        }

        private static void TestAbcNotation()
        {
            var s = AbcNotation.Parse("X:1\nT:Scale\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nC D E F |");
            Check("abc.notes", s.Notes.Count == 4);
            Check("abc.pitch", s.Notes.Count == 4 && s.Notes[0].Note == 60 && s.Notes[1].Note == 62 && s.Notes[2].Note == 64 && s.Notes[3].Note == 65);
            Check("abc.title", s.Title == "Scale");
            Check("abc.tempo", s.TempoBpm == 120);
            Check("abc.dur", s.Notes.Count == 4 && Math.Abs(s.Notes[0].DurMs - 500) < 0.01);
            Check("abc.start", s.Notes.Count == 4 && Math.Abs(s.Notes[1].StartMs - 500) < 0.01);
            Check("abc.total", Math.Abs(s.TotalMs - 2000) < 0.01);

            var oct = AbcNotation.Parse("K:C\nc C");
            Check("abc.octave", oct.Notes.Count == 2 && oct.Notes[0].Note == 72 && oct.Notes[1].Note == 60);
            var marks = AbcNotation.Parse("K:C\nC, C'");
            Check("abc.octave-marks", marks.Notes.Count == 2 && marks.Notes[0].Note == 48 && marks.Notes[1].Note == 72);

            var acc = AbcNotation.Parse("K:C\n^F _B =F");
            Check("abc.accidentals", acc.Notes.Count == 3 && acc.Notes[0].Note == 66 && acc.Notes[1].Note == 70 && acc.Notes[2].Note == 65);

            var ks = AbcNotation.Parse("K:G\nF G");
            Check("abc.keysig", ks.Notes.Count == 2 && ks.Notes[0].Note == 66 && ks.Notes[1].Note == 67);

            var dur = AbcNotation.Parse("M:4/4\nL:1/8\nQ:1/4=120\nK:C\nC2 D/ E/2");
            Check("abc.dur.variants", dur.Notes.Count == 3
                && Math.Abs(dur.Notes[0].DurMs - 500) < 0.01
                && Math.Abs(dur.Notes[1].DurMs - 125) < 0.01
                && Math.Abs(dur.Notes[2].DurMs - 125) < 0.01
                && Math.Abs(dur.Notes[2].StartMs - 625) < 0.01);

            var slow = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=60\nK:C\nC");
            Check("abc.tempo.60", slow.TempoBpm == 60 && slow.Notes.Count == 1 && Math.Abs(slow.Notes[0].DurMs - 1000) < 0.01);

            var chord = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\n[CEG]2");
            Check("abc.chord", chord.Notes.Count == 3 && chord.Notes[0].Note == 60 && chord.Notes[1].Note == 64 && chord.Notes[2].Note == 67
                && Math.Abs(chord.Notes[0].StartMs) < 0.01 && Math.Abs(chord.Notes[0].DurMs - 1000) < 0.01);

            var rest = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nz2 C");
            Check("abc.rest", rest.Notes.Count == 1 && Math.Abs(rest.Notes[0].StartMs - 1000) < 0.01 && Math.Abs(rest.TotalMs - 1500) < 0.01);

            var prog = AbcNotation.Parse("%%MIDI program 40\nK:C\nC");
            Check("abc.program", prog.Program == 40);

            var empty = AbcNotation.Parse("K:C\nz z z");
            Check("abc.empty", empty.Notes.Count == 0);

            var acc2 = AbcNotation.Parse("K:C\n^F F");
            Check("abc.accidental.measure", acc2.Notes.Count == 2 && acc2.Notes[0].Note == 66 && acc2.Notes[1].Note == 66);
            var acc3 = AbcNotation.Parse("K:C\n^F | F");
            Check("abc.accidental.reset", acc3.Notes.Count == 2 && acc3.Notes[0].Note == 66 && acc3.Notes[1].Note == 65);

            var inlineField = AbcNotation.Parse("K:C\nC [K:G] D");
            Check("abc.inline-field", inlineField.Notes.Count == 2 && inlineField.Notes[1].Note == 62 && Math.Abs(inlineField.TotalMs - 500) < 0.01);

            var q8 = AbcNotation.Parse("M:4/4\nL:1/8\nQ:1/8=200\nK:C\nC");
            Check("abc.tempo.unit", q8.TempoBpm == 100 && q8.Notes.Count == 1 && Math.Abs(q8.Notes[0].DurMs - 300) < 0.01);

            var poly = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1\nC D E F |\nV:2 name=\"Bass\"\nC,2 C,2 |");
            Check("abc.poly.count", poly.Notes.Count == 6);
            Check("abc.poly.start-zero", poly.Notes.Exists(n => Math.Abs(n.StartMs) < 0.01 && n.Note == 60)
                && poly.Notes.Exists(n => Math.Abs(n.StartMs) < 0.01 && n.Note == 48));
            Check("abc.poly.v2-second", poly.Notes.Exists(n => Math.Abs(n.StartMs - 1000) < 0.01 && n.Note == 48));
            Check("abc.poly.total", Math.Abs(poly.TotalMs - 2000) < 0.01);

            var polyUneven = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1\nC D\nV:2\nC,2 C,2 C,2 |");
            Check("abc.poly.uneven-count", polyUneven.Notes.Count == 5);
            Check("abc.poly.uneven-total", Math.Abs(polyUneven.TotalMs - 3000) < 0.01);

            var reentry = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1\nC D |\nV:2\nC, |\nV:1\nE F |");
            Check("abc.poly.reentry", reentry.Notes.Count == 5 && reentry.Notes.Exists(n => Math.Abs(n.StartMs - 1000) < 0.01 && n.Note == 64));

            var inline = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nC [V:2] C, |");
            Check("abc.poly.inline", inline.Notes.Count == 2 && inline.Notes.Exists(n => Math.Abs(n.StartMs) < 0.01 && n.Note == 60)
                && inline.Notes.Exists(n => Math.Abs(n.StartMs) < 0.01 && n.Note == 48));

            var fieldSkip = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1\nC\nK:C\nQ:1/4=120\nD");
            Check("abc.field.skip", fieldSkip.Notes.Count == 2 && Math.Abs(fieldSkip.Notes[0].StartMs) < 0.01
                && Math.Abs(fieldSkip.Notes[1].StartMs - 500) < 0.01 && Math.Abs(fieldSkip.TotalMs - 1000) < 0.01);

            var inlineKey = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nC [K:G] F");
            Check("abc.inline-key", inlineKey.Notes.Count == 2 && inlineKey.Notes[1].Note == 66);

            var inlineQ = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nC [Q:1/4=60] D");
            Check("abc.inline-q", inlineQ.Notes.Count == 2 && Math.Abs(inlineQ.Notes[0].DurMs - 500) < 0.01
                && Math.Abs(inlineQ.Notes[1].DurMs - 1000) < 0.01 && Math.Abs(inlineQ.Notes[1].StartMs - 500) < 0.01);

            var inlineWarn = AbcNotation.Parse("K:C\nC [M:3/4] D");
            Check("abc.inline-warning", inlineWarn.Warnings.Count == 1 && inlineWarn.Warnings[0] == "M:3/4");

            var voiceMusic = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1 C D\nV:2 C, C,");
            Check("abc.voice-line-music", voiceMusic.Notes.Count == 4
                && voiceMusic.Notes.Exists(n => Math.Abs(n.StartMs) < 0.01 && n.Note == 60)
                && voiceMusic.Notes.Exists(n => Math.Abs(n.StartMs) < 0.01 && n.Note == 48));

            var voiceTab = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1\nC\nV:2\tname=\"Bass\"\nC,\nV:2\nC,");
            Check("abc.voice-tab-id", voiceTab.Notes.Exists(n => Math.Abs(n.StartMs - 500) < 0.01 && n.Note == 48));

            var house = AbcNotation.Parse("K:C\nC [1 D [2 E");
            Check("abc.house", house.Notes.Count == 3 && Math.Abs(house.Notes[2].StartMs - 500) < 0.01 && Math.Abs(house.TotalMs - 750) < 0.01);

            var quotedAttr = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1\nC\nV:2 name=\"Bass Guitar\"\nC,");
            Check("abc.voice-quoted-attr", quotedAttr.Notes.Count == 2 && quotedAttr.Notes.Exists(n => n.Note == 60) && quotedAttr.Notes.Exists(n => n.Note == 48));

            var bodyKq = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nC\nK:G\nF\nQ:1/4=60\nD");
            Check("abc.body-kq", bodyKq.Notes.Count == 3 && bodyKq.Notes.Exists(n => n.Note == 66 && Math.Abs(n.StartMs - 500) < 0.01)
                && bodyKq.Notes.Exists(n => n.Note == 62 && Math.Abs(n.DurMs - 1000) < 0.01) && bodyKq.HasTempoChange);

            var headerV = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nV:1\nK:C\nC D");
            Check("abc.header-v", headerV.Notes.Count == 2 && Math.Abs(headerV.TotalMs - 1000) < 0.01);

            var chVoice = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1\nC\nV:2 channel=10\nC,");
            Check("abc.channel.voice", chVoice.Notes.Count == 2
                && chVoice.Notes.Exists(n => n.Channel == 0 && n.Note == 60)
                && chVoice.Notes.Exists(n => n.Channel == 9 && n.Note == 48));

            var chHeader = AbcNotation.Parse("%%MIDI channel 10\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nC");
            Check("abc.channel.header", chHeader.Notes.Count == 1 && chHeader.Notes[0].Channel == 9);

            var chBody = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nC\n%%MIDI channel 10\nD");
            Check("abc.channel.body", chBody.Notes.Count == 2 && chBody.Notes[0].Channel == 0 && chBody.Notes[1].Channel == 9);

            var progAttr = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1 program=33\nC");
            Check("abc.program.attr", progAttr.Notes.Count == 1 && progAttr.Programs.Exists(p => p.Channel == 0 && p.Program == 33));

            var chComment = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\n% mention channel here\nC");
            Check("abc.channel.comment", chComment.Notes.Count == 1 && chComment.Notes[0].Channel == 0);

            var chReentry = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1\nC\n%%MIDI channel 5\nD\nV:1 channel=10\nE");
            Check("abc.channel.reentry", chReentry.Notes.Exists(n => n.Note == 64 && n.Channel == 9));

            var chInlineAttr = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nC [V:2 channel=10] C,");
            Check("abc.channel.inline-attr", chInlineAttr.Notes.Exists(n => n.Note == 48 && n.Channel == 9));

            var chBad = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:1 channel=0\nC");
            Check("abc.channel.bad", chBad.Warnings.Count == 1 && chBad.Warnings[0] == "channel=0" && chBad.Notes.Count == 1 && chBad.Notes[0].Channel == 0);

            var velHead = AbcNotation.Parse("%%MIDI velocity 100\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nC");
            Check("abc.velocity.header", velHead.Notes.Count == 1 && velHead.Notes[0].Velocity == 100);

            var velBody = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nC\n%%MIDI velocity 40\nD");
            Check("abc.velocity.body", velBody.Notes.Count == 2 && velBody.Notes[0].Velocity == 80 && velBody.Notes[1].Velocity == 40);

            var velZero = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nC\n%%MIDI velocity 0\nD");
            Check("abc.velocity.zero", velZero.Notes.Count == 2 && velZero.Notes[1].Velocity == 80 && velZero.Warnings.Count == 1
                && velZero.Warnings[0].IndexOf("1–127", StringComparison.Ordinal) >= 0);

            var velNeg = AbcNotation.Parse("M:4/4\nL:1/4\nQ:1/4=120\nK:C\nC\n%%MIDI velocity -5\nD");
            Check("abc.velocity.negative", velNeg.Notes.Count == 2 && velNeg.Notes[1].Velocity == 80 && velNeg.Warnings.Count == 1);
        }

        private static void TestMidiText()
        {
            byte[] bytes;
            string err;
            Check("midi.hex.parse", MidiText.TryParseHex("90 3C 7F", out bytes, out err) && bytes.Length == 3 && bytes[0] == 0x90 && bytes[1] == 0x3C && bytes[2] == 0x7F);
            Check("midi.hex.compact", MidiText.TryParseHex("903C7F", out bytes, out err) && bytes.Length == 3 && bytes[1] == 0x3C);
            Check("midi.hex.0x", MidiText.TryParseHex("0x90,0x3C", out bytes, out err) && bytes.Length == 2 && bytes[0] == 0x90);
            Check("midi.hex.bad", !MidiText.TryParseHex("ZZ", out bytes, out err));
            Check("midi.hex.empty", !MidiText.TryParseHex("", out bytes, out err));
            Check("midi.note-name", MidiText.NoteName(60) == "C4" && MidiText.NoteName(36) == "C2" && MidiText.NoteName(61) == "C#4");
            Check("midi.desc.noteon", MidiText.DescribeShort(new byte[] { 0x90, 0x3C, 0x7F }).IndexOf("Note On", StringComparison.Ordinal) >= 0);
            Check("midi.desc.cc", MidiText.DescribeShort(new byte[] { 0xB0, 0x07, 0x64 }).IndexOf("CC", StringComparison.Ordinal) >= 0);
            Check("midi.desc.program", MidiText.DescribeShort(new byte[] { 0xC0, 0x19 }).IndexOf("Program", StringComparison.Ordinal) >= 0);
            Check("midi.desc.bend", MidiText.DescribeShort(new byte[] { 0xE0, 0x00, 0x40 }).IndexOf("Pitch Bend", StringComparison.Ordinal) >= 0);
            Check("midi.desc.realtime", MidiText.DescribeShort(new byte[] { 0xF8 }).IndexOf("时钟", StringComparison.Ordinal) >= 0);
            var stream = new byte[] { 0x90, 0x3C, 0x7F, 0x80, 0x3C, 0x00, 0xC0, 0x05, 0xF8, 0xF0, 0x7E, 0x7F, 0xF7 };
            var msgs = MidiText.SplitMessages(stream);
            Check("midi.split.count", msgs.Count == 5 && msgs[0].Length == 3 && msgs[2].Length == 2 && msgs[3].Length == 1 && msgs[4].Length == 4);
            var rs = MidiText.SplitMessages(new byte[] { 0x90, 0x3C, 0x7F, 0x3E, 0x7F });
            Check("midi.split.running-status", rs.Count == 2 && rs[1][0] == 0x90 && rs[1][1] == 0x3E && rs[1][2] == 0x7F);
            var rt = MidiText.SplitMessages(new byte[] { 0x90, 0xF8, 0x3C, 0x7F });
            Check("midi.split.realtime-mid", rt.Count == 2 && rt[0][0] == 0xF8 && rt[1].Length == 3 && rt[1][0] == 0x90 && rt[1][2] == 0x7F);
            Check("midi.cc7.zero", MidiText.Cc7FromVolume(0) == 0);
            Check("midi.cc7.mid", MidiText.Cc7FromVolume(32639) == 63);
            Check("midi.cc7.max", MidiText.Cc7FromVolume(65535) == 127);
        }

        private static void TestScanner()
        {
            string name;
            int dt;
            Check("scanner.color.color", ScannerTool.TryDatatype("color", out name, out dt) && dt == 3);
            Check("scanner.color.gray", ScannerTool.TryDatatype("GRAY", out name, out dt) && dt == 2 && name == "gray");
            Check("scanner.color.bw", ScannerTool.TryDatatype("bw", out name, out dt) && dt == 0);
            Check("scanner.color.bad", !ScannerTool.TryDatatype("sepia", out name, out dt));
            Check("scanner.color.default", ScannerTool.TryDatatype(null, out name, out dt) && dt == 3);
            string fname, guid, mime;
            Check("scanner.format.png", ScannerTool.TryFormat("png", out fname, out guid, out mime) && mime == "image/png" && guid == ScannerTool.PngGuid);
            Check("scanner.format.jpg", ScannerTool.TryFormat("jpeg", out fname, out guid, out mime) && mime == "image/jpeg" && fname == "jpg" && guid == ScannerTool.JpegGuid);
            Check("scanner.format.bad", !ScannerTool.TryFormat("gif", out fname, out guid, out mime));
            Check("scanner.format.default", ScannerTool.TryFormat(null, out fname, out guid, out mime) && mime == "image/png");
        }

        private static void TestCamera()
        {
            string name, mime;
            Check("camera.format.png", CameraTool.TryFormat("png", out name, out mime) && mime == "image/png");
            Check("camera.format.jpg", CameraTool.TryFormat("jpeg", out name, out mime) && name == "jpg" && mime == "image/jpeg");
            Check("camera.format.bad", !CameraTool.TryFormat("bmp", out name, out mime));
            Check("camera.format.default", CameraTool.TryFormat(null, out name, out mime) && mime == "image/png");
            int w, h;
            CameraTool.FrameSizeOf(((ulong)1280 << 32) | 720, out w, out h);
            Check("camera.size.split", w == 1280 && h == 720);
        }

        private static void TestAgentLoopRepair()
        {
            var msgs = new List<Dictionary<string, object>>
            {
                new Dictionary<string, object> { { "role", "user" }, { "content", "hi" } },
                new Dictionary<string, object>
                {
                    { "role", "assistant" },
                    { "content", "我先看看" },
                    { "tool_calls", new List<object>
                        {
                            new Dictionary<string, object> { { "id", "call_a" }, { "type", "function" }, { "function", new Dictionary<string, object> { { "name", "run_command" }, { "arguments", "{}" } } } },
                            new Dictionary<string, object> { { "id", "call_b" }, { "type", "function" }, { "function", new Dictionary<string, object> { { "name", "run_command" }, { "arguments", "{}" } } } }
                        }
                    }
                },
                new Dictionary<string, object> { { "role", "tool" }, { "tool_call_id", "call_a" }, { "content", "ok" } },
                new Dictionary<string, object> { { "role", "user" }, { "content", "继续" } }
            };
            var changed = AgentLoop.RepairToolCallMessages(msgs);
            Check("toolcall.repair.add", changed && msgs.Count == 5 && Convert.ToString(msgs[3]["role"]) == "tool"
                && Convert.ToString(msgs[3]["tool_call_id"]) == "call_b" && Convert.ToString(msgs[4]["role"]) == "user");
            Check("toolcall.repair.idempotent", !AgentLoop.RepairToolCallMessages(msgs) && msgs.Count == 5);

            var arr = new List<Dictionary<string, object>>
            {
                new Dictionary<string, object>
                {
                    { "role", "assistant" },
                    { "tool_calls", new object[] { new Dictionary<string, object> { { "id", "call_x" } } } }
                }
            };
            Check("toolcall.repair.array", AgentLoop.RepairToolCallMessages(arr) && arr.Count == 2
                && Convert.ToString(arr[1]["role"]) == "tool" && Convert.ToString(arr[1]["tool_call_id"]) == "call_x");
        }

        private static void TestArgs()
        {
            var args = new Dictionary<string, object> { { "x", 3 }, { "flag", true }, { "mods", new object[] { "ctrl", "shift" } } };
            Check("args.int", Args.Int(args, "x") == 3);
            Check("args.flag", Args.Flag(args, "flag"));
            var mods = Args.StrArray(args, "mods");
            Check("args.strarray", mods != null && mods.Length == 2 && mods[0] == "ctrl");
            Check("args.missing", Args.Int(args, "y") == null);
        }

        private static string WriteTempConfig(string json)
        {
            var dir = Path.Combine(Path.GetTempPath(), "thincoder-sidebar-selftest");
            Directory.CreateDirectory(dir);
            var path = Path.Combine(dir, "config-" + Guid.NewGuid().ToString("N") + ".json");
            File.WriteAllText(path, json, new UTF8Encoding(false));
            return path;
        }
    }
}
