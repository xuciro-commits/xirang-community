# Community Source Packages · 息壤社区公开源码包目录

本目录存放面向所有合法持证息壤实例免费开放源码的基础业务包（`distribution: community_source`，`pricing: free`）。

## 三项刚性治理铁律

1. **单一事实源（零双库同步）**：同一个业务包 `id` 全局只允许存在于一处源码仓。凡放入 `xirang-community/packages/<id>` 的基础包，即以本目录为唯一事实源，严禁在私有套件库重复维护双份源码；官方旗舰商业套件（如多准则总账 `accounting`、电子会计凭证 `evoucher`、全链路 CRM `crm`、离散/流程制造 `manufacturing`）源码仅驻留私有商业库，仅在 [`../registry/xinger/`](../registry/xinger/) 发布元数据清单。
2. **零横向业务耦合（契约解耦）**：任何扩展包的 `requires` 仅允许依赖**基础主数据包**（`corporate`、`party`、`item-master`、`uom`、`geo`、`erp-settings`、`phone`）与 [`../contracts/`](../contracts/) 下的**公共能力契约包**（如 `gl-contract`、`lead-contract`、`stock-contract`、`plan-contract`、`field-contract`、`messaging-contract`、`call`），**严禁直接依赖任何其他横向业务应用包**。
3. **编译锁与内存租户回归**：每个源码包必须包含完整的 `package.yaml`、`package.lock.json`、`try.yaml` 与 `LICENSE`，并通过 `pkg check -packages ../contracts ./packages/<id>` 及 `node scripts/validate-community.mjs --check` 双重门禁。

## 当前内置基础源码包

| 包 ID | 名称 | 能力域 | 依赖契约 | 定位说明 |
| :--- | :--- | :--- | :--- | :--- |
| `expense-book` | 费用流水账（Expense Book） | 基础财务记账 | `gl-contract@^0.1.3` | 轻量日常费用报销与收支流水台账；通过可选契约 `gl.post/2` 与任意总账实现无感衔接 |
| `lead-inbox` | 线索收件箱（Lead Inbox） | 基础客户跟进 | `lead-contract@^0.1.0` | 轻量销售线索登记与跟进记录本；通过可选契约 `lead.intake/1` 承接外部渠道线索 |
