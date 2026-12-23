# Xirang Community, Contracts & App Registry · 息壤社区基础包、能力契约与应用集市注册表

[![License: Xirang Proprietary 1.0](https://img.shields.io/badge/License-Xirang%20Proprietary%201.0-0f172a.svg)](LICENSE)

**版权与作者 / Copyright & Author © 2026 许强 (Xu Qiang). All rights reserved.** 详见 [专有软件商业许可协议](LICENSE)、[著作权声明](COPYRIGHT) 与 [商标及品牌保护声明](TRADEMARKS.md)。

本仓库是 **[息壤（Xirang）](https://github.com/xuciro-commits/xirang-releases)** 低耦合扩展生态的唯一公开规范仓，采用**「单一事实源 + 契约解耦 + 双层离线 Ed25519 验签」**架构，划分为四个职责正交的目录：

1. [`contracts/`](contracts/)：**公共跨包能力接口契约规范**（如 `gl.post`、`stock.post`、`lead.intake`、`station.pass`），作为业务包之间唯一的通信边界；
2. [`templates/app`](templates/app)：**声明式业务扩展包标准脚手架模板**，供持证客户与 ISV 快速初始化新应用；
3. [`packages/`](packages/)：**公开基础源码包与可安装契约包目录**（含轻量财务 `expense-book`、轻量线索 `lead-inbox` 及 `*-contract` 契约包），遵循单一事实源原则，无需与私有仓库做双库源码同步；
4. [`registry/`](registry/)：**应用集市元数据注册表**，收录形而科技官方闭源旗舰商业套件（由宿主 `.lic` 的 `entitledPackages` 离线授权控制）与第三方 ISV 免费/付费扩展包（付费包由绑定客户统一社会信用代码的 `.plic` 激活券离线防串货验签）。

## 本地校验与注册表索引生成

```bash
# 校验全部版权头、发行商 Ed25519 公钥指纹、零横向业务耦合规则，并生成 registry/index.json 与 registry/vendor-keys.json
node scripts/validate-community.mjs

# CI 漂移只读门禁与单元测试
node scripts/validate-community.mjs --check
node --test scripts/validate-community.test.mjs
```

## 专有授权边界与禁止事项

- 本仓库内全部能力契约规范、DSL 结构定义、社区基础包源码与脚手架模板均受 **[《息壤专有软件商业许可协议 1.0》](LICENSE)（`LicenseRef-Xirang-Proprietary-1.0`）** 专有著作权保护，**不是开源软件**。
- **仅限正版息壤扩展开发**：仅持有有效《息壤实名授权证书》（`.lic`）的合格被许可人及获授权实施服务商/生态 ISV，方可参阅契约并运行、开发正版息壤宿主实例上的扩展包。
- **严禁仿制、换皮与模型训练**：严禁利用本仓库任何契约、接口或模板设计、开发、验证任何竞争性运行时、兼容替代引擎或同类商业软件；严禁用于任何大语言模型训练或蒸馏；严格排除 Anthropic, PBC 旗下全系模型、工具（含 Claude / Claude Code）及其付费/在用客户触达使用。
