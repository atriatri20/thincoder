# 模型服务机 newbox 登记（10.0.10.59 ∥ 8 × RTX PRO 5000 72GB）

> 本档登记 newbox 这台 GPU 模型服务机：机器本体、访问面、模型服务台账、权重清单与运维约束。
> 它与 `docs/TEST-ENV-ECS.md`「ECS 测试环境运维手册」登记的是**不同的机器组**——那档是 server 机 ha-proxy（10.0.0.5）∥ runner 机 sh-mgr（10.0.0.6），本档是 GPU 推理机；两档互不覆盖。
> 凭据纪律：本档不载 API key 值，只写各 key 的落盘位置。
> 表中标 dated 的读数是当次实读，未复测；操作前须重新实读。

## 1. 机器本体

| 项 | 值 |
|---|---|
| ssh 别名 | `newbox`（本机 `~/.ssh/config` 内定义） |
| 主地址 | `10.0.10.59`（eth0，DHCP 动态分配） |
| 副地址 | `10.0.10.58`（eth1，同网段，装机期须确认是否预期保留） |
| 主机名 | `iZuf6e18x4g2hgznwykbk8Z`（阿里云 ECS 默认名） |
| 账号 | `ubuntu`（具 sudo 权限） |
| 密钥 | 本机 `~/.ssh/thincoder_ecs`；显式连接须带 `-i` |
| GPU | 8 × NVIDIA RTX PRO 5000 72GB Blackwell，每卡 73415 MiB |
| 驱动 ∥ CUDA | 580.126.09 ∥ 13.0（阿里云预装 GPU 驱动镜像） |
| CPU ∥ 内存 | 256 核 ∥ 1510 GB |
| 系统盘 | 2.0 TB NVMe（`/dev/nvme0n1p3`） |
| OS | Ubuntu 24.04.5 LTS ∥ 内核 6.8.0-138-generic |

连接方式：`ssh newbox`（别名已含 user 与 key），或 `ssh -i ~/.ssh/thincoder_ecs ubuntu@10.0.10.59`。

服务监听 `0.0.0.0` 时 eth0 与 eth1 两个地址都可达；basalt 服务的启动日志会把两个地址都打出来，这是双网卡所致，不是重复绑定。

## 2. 模型服务台账

当前在线一个服务：**DeepSeek-V4.1-Flash**（2026-12-17 换防上线，独占全部 8 卡）。原三个常驻服务（qwen4-35b-a3b、qwen3.8-flash-next、glm-5.3-flash）同日停摆，配置已整机存档于机上 `~/service-archive-2026-12-17/`，恢复方法见 §3。历史上三者互不排他——各自独立进程、端口与 GPU 组；「8 卡独占」是 DeepSeek 上线带来的新约束。

### 2.1 在线：DeepSeek-V4.1-Flash

| 项 | 值 |
|---|---|
| 引擎 | sglang（docker 容器 `sglang-deepseek`，镜像 `lmsysorg/sglang:qwen4`） |
| 权重 | `~/models/DeepSeek-V4.1-Flash-1214/`（475.2 GiB，fp8 dense + fp4 experts + engram 表） |
| 端口 | 30200；served-model-name `deepseek-v4.1-flash` |
| GPU | 全部 8 卡（TP8 ∥ EP8 ∥ `NCCL_P2P_LEVEL=SYS`） |
| 并行与显存 | `--tp-size 8 --ep-size 8`；`--mem-fraction-static 0.70`；空闲时每卡实占约 55 GB |
| 上下文 | `--context-length 262144` |
| engram 表 | `--engram-config '{"placement": "cpu"}'` —— 189 GiB n-gram 表驻主机内存（本机 1.5 TB RAM 装得下），GPU 只装其余 286 GiB |
| 并发 | `--max-running-requests 64`（**必须显式给**，见 §3 的崩溃教训） |
| 后端钉死项 | `--fp8-gemm-backend flashinfer_cutlass`（SM120 上比自动选择快，官方配方钉死） |
| 解析器 | `--reasoning-parser auto` ∥ `--tool-call-parser auto`（解析为 `deepseek-v41` ∥ `deepseekv41`） |
| 开机自启 | `--restart unless-stopped`（机器重启后自动回来，加载约 1 小时） |
| API key 落盘 | `~/.deepseek-api-key`（600 权限）；key 同样会进容器命令行，见 §5 |

### 2.2 已停：原三服务配置面

| 项 | qwen4-35b-a3b | qwen3.8-flash-next | glm-5.3-flash |
|---|---|---|---|
| 引擎 | basalt v0.8.0 | basalt v0.8.0 | sglang（docker 容器） |
| 权重（`~/models/` 下） | `Qwen4-35B-A3B-NVFP4.basalt` | `Qwen3.8-FN-NVFP4-DQ6_K.basalt` | `GLM-5.3-Flash-NVFP4/` |
| 端口 | 8080 | 30000 | 30100 |
| GPU | 2、3 | 0、1 | 4、5、6、7 |
| GPU 模式 | pool（双副本各 16 并发） | split | 容器内 4 卡 |
| 上下文 | 1048576 | 131072 | — |
| KV 量化 | nvfp4 | nvfp4 | — |
| 监听 | `0.0.0.0` | `0.0.0.0` | `0.0.0.0` |

上下文与 KV 一列取自各服务配置档；sglang 的内部并行度与量化参数属装机期参数，未在本轮逐字复核，用前上机读容器命令行。

### 2.3 已停：原三服务管理面

| 项 | qwen4-35b-a3b | qwen3.8-flash-next | glm-5.3-flash |
|---|---|---|---|
| 管理方式 | systemd 单元 | systemd 单元 | docker 容器 |
| 单元 / 容器名 | `basalt-qwen4.service` | `basalt-qwen38fn.service` | `sglang-glm` |
| 镜像 | — | — | `lmsysorg/sglang:qwen4` |
| 开机自启 | `enabled` | `enabled` | **restart=no**，重启后须手动起 |
| 启动脚本 | `/usr/local/bin/basalt-qwen4-start.sh` | `/usr/local/bin/basalt-qwen38fn-start.sh` | — |
| 配置档 | `~/basalt/basalt_config.json` | `~/basalt/basalt_config_qwen38fn.json` | — |
| API key 落盘 | `~/.basalt-api-key` | `~/.basalt-api-key-qwen38fn` | 见容器命令行 |
| key 权限 | 600 | 600 | — |
| 崩溃重启 | `Restart=on-failure` ∥ `RestartSec=30` | 同左 | 无 |

两个 basalt 单元同构：`Type=simple` ∥ `User=ubuntu` ∥ `WantedBy=multi-user.target` ∥ `TimeoutStopSec=60`。改配置后 `sudo systemctl daemon-reload` 不需重跑（单元只引脚本路径），但**改配置档内容须重启服务**才生效。

`restart=no` 是 sglang 容器的当次实读值：机器重启后 glm-5.3-flash 不会自动回来，需要人工 `sudo docker start sglang-glm`。

## 3. 启停与验证

### 3.1 DeepSeek（当前在线）

容器在跑就不必动；要重建（改了参数或容器丢了）用下面的命令——它就是 2026-12-17 上线时实跑成功的那条：

```bash
sudo docker run -d --name sglang-deepseek --gpus all --ipc=host --shm-size 32g \
  -v /home/ubuntu/models:/models -p 30200:30200 -e NCCL_P2P_LEVEL=SYS \
  --restart unless-stopped lmsysorg/sglang:qwen4 \
  python3 -m sglang.launch_server \
  --model-path /models/DeepSeek-V4.1-Flash-1214 \
  --served-model-name deepseek-v4.1-flash \
  --tp-size 8 --ep-size 8 --engram-config '{"placement": "cpu"}' \
  --context-length 262144 --mem-fraction-static 0.70 --max-running-requests 64 \
  --fp8-gemm-backend flashinfer_cutlass \
  --reasoning-parser auto --tool-call-parser auto \
  --api-key "$(cat ~/.deepseek-api-key)" --host 0.0.0.0 --port 30200
```

**加载约 1 小时**（2026-12-17 实测 53 分钟）：权重分片读盘约 8 分钟，之后 engram 表 CPU 预缺页约 40 分钟——日志停在 `pre-faulting the per-rank shard` 是正常慢，不是挂死（判活：scheduler 进程 `read_bytes` 在涨）。就绪判据 = `curl http://localhost:30200/health` 返回 200 或日志出现 `The server is fired up and ready to roll!`。

**崩溃教训（2026-12-17 实撞）**：不给 `--max-running-requests` 时它自动推 256，SWA 池按 256 并发切 13.22 GB，KV 池在剩余 11.18 GB 里放不下，scheduler 直接 `RuntimeError` 崩溃；`--restart unless-stopped` 会反复拉起反复崩。本硬件该上下文长度下上限取 64（报错原文建议的第一条降法）。

```bash
# 推理自检
curl -s -m 120 -H "Authorization: Bearer $(cat ~/.deepseek-api-key)" \
  -H 'Content-Type: application/json' \
  -d '{"model":"deepseek-v4.1-flash","messages":[{"role":"user","content":"hi"}],"max_tokens":16}' \
  http://localhost:30200/v1/chat/completions
```

### 3.2 已停三服务的恢复

存档在机上 `~/service-archive-2026-12-17/`（systemd 单元 ∥ 启动脚本 ∥ basalt 配置 ∥ GLM 容器完整 inspect，目录内 README 有逐条说明）。恢复顺序：先 `sudo docker stop sglang-deepseek`（或 `sudo docker rm -f sglang-deepseek` 若不再要它）腾出 8 卡，再：

```bash
sudo systemctl start basalt-qwen4.service basalt-qwen38fn.service
sudo docker start sglang-glm
```

GLM 容器只停未删，`docker start` 即按原参数复活。

模型加载耗时按权重规模走：两个 basalt 服务各约 8–11 分钟（qwen4 单元注释记「约 8 分钟，两个 pool 副本顺序加载」；2026-12-17 实测 qwen4 约 8.5 分钟、qwen3.8 约 11 分钟）。`systemctl start` 返回后服务已 active，但端口要过一段时间才可服务，判据是轮询模型状态到 `loaded`：

```bash
curl -s http://localhost:8080/v1/models \
  -H "Authorization: Bearer $(cat ~/.basalt-api-key)"
```

返回体里 `data[0].status.value` 依次经过 `loading` → `loaded`；`loaded` 之前 chat 请求不可用。**不要把 active 当成可服务**——这是本次登记时实测到的行为。

推理自检（三个服务各一条，换端口与 key 文件即可）：

```bash
curl -s -m 120 -H "Authorization: Bearer $(cat ~/.basalt-api-key)" \
  -H 'Content-Type: application/json' \
  -d '{"model":"qwen4-35b-a3b","messages":[{"role":"user","content":"hi"}],"max_tokens":16}' \
  http://localhost:8080/v1/chat/completions
```

## 4. 模型权重清单（`~/models/`）

| 条目 | 规模（2026-12-17 实读） | 状态 |
|---|---|---|
| `Qwen4-35B-A3B-NVFP4.basalt` | 34 GB | 在线（8080） |
| `Qwen3.8-FN-NVFP4-DQ6_K.basalt` | 132 GB | 在线（30000） |
| `GLM-5.3-Flash-NVFP4/` | — | 在线（30100） |
| `DeepSeek-V4.1-Flash-1214/` | 475 GiB | 在线（30200，2026-12-17 起） |
| `DeepSeek-V4.1-Flash-1214-Basalt/` | 501 GB | 未上线（basalt 转换产物；内含 IQ1_M 下载中） |
| `Qwen4-35B-A3B-NVFP4/` ∥ `Qwen4-35B-A3B-Dflash2/` | — | 未上线（原始与变体权重） |
| `gguf/` | — | 未上线 |

未上线权重占盘约 1 TB，是系统盘使用率的主要来源（2026-12-17 实读 `/` 已用 77%，余 457 GB）。装机收尾时按去留裁定清理，不要默认它们都要留。

## 5. 运维约束

1. `docker` 命令需要 `sudo`：`ubuntu` 不在 docker 组，裸跑 `docker ps` 报 `permission denied`。
2. API key 分把不通用——`~/.basalt-api-key` 对 8080、`~/.basalt-api-key-qwen38fn` 对 30000、`~/.deepseek-api-key` 对 30200（当前在线服务）。
3. basalt 启动脚本把 key 读进变量后作为 `--api-key` 传给引擎，因此 key 会出现在进程命令行里，同机任何用户经 `ps` 可见。这是引擎接口的形状决定的；若机器要开放给他人使用，须先解决这一暴露面。
4. 改 GPU 归属须同时改配置档与 systemd 单元注释——单元描述里写着 GPU 编号，改配置不改注释会让下次读档的人判错。
5. 服务日志走 journald：`journalctl -u basalt-qwen4.service -f`。非特权用户读全量日志需在 `adm` 或 `systemd-journal` 组。
6. 机器带 `*** System restart required ***` 标记（内核或固件更新待生效），另有 1 个设备固件升级可跑（`fwupdmgr get-upgrades`）。装机收尾时一并处理，重启后即自然验证两个 basalt 单元的自启链路。

## 6. 相关档

- 另一组测试箱（server 机 ∥ runner 机）的访问面、部署与回滚 = `docs/TEST-ENV-ECS.md`。
- 产品侧 server 部署设计 = `docs/server/design/ops/OPS.md`「部署与更新」。