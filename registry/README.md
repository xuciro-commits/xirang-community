# Xirang App Marketplace Registry · 息壤应用集市注册表规范

本目录为息壤生态的**零中心化应用集市元数据注册表**，统一登记官方闭源旗舰商业套件与第三方独立软件发行商（ISV）的免费/商业扩展包。源码本身无需放入本目录，彻底消除跨仓库双份源码同步与商业代码外泄风险。

## 四类分发与双层离线验签机制

| `distribution` | `pricing` | 源码驻留位置 | 宿主离线准入校验机制 |
| :--- | :--- | :--- | :--- |
| `community_source` | `free` | `xirang-community/packages/<id>` | 持有有效宿主 `.lic` 即可直接免费安装使用 |
| `host_entitled` | `commercial_tiered` | 形而科技私有商业套件库（`xirang-packages`） | 宿主 `licensecert` 离线校验宿主 `.lic` 中的 `entitledPackages`（支持精确包 ID、`suite:*` 或全量 `*`） |
| `vendor_free` | `free` | 第三方 ISV 独立仓库 / Release 产物 | 校验产物 SHA-256 摘要与宿主有效 `.lic`，免额外激活券 |
| `vendor_plic` | `paid` | 第三方 ISV 私有仓库 / 交付包 | 宿主离线校验 `<licDir>/packages/<id>.plic`：**① 发行商 Ed25519 公钥签名合法；② `.plic` 内 `targetUnifiedSocialCreditCode` 与宿主 `.lic` 的客户统一社会信用代码严格一致（离线防串货）** |

## 第三方 ISV 入驻与离线签发流程

1. **生成发行商 Ed25519 密钥对**：
   ```bash
   xirang-license keygen > isv-keypair.json
   ```
   私钥由 ISV 自行离线冷存储保管；仅将 `publicKeyEd25519` 与 `keyFingerprint`（`ed25519:sha256:<32位十六进制>`）提交 PR 至 `registry/<vendor>/vendor.yaml`。
2. **提交应用集市清单**：在 `registry/<vendor>/<package-id>.yaml` 声明版本、产物 SHA-256、能力域及 `requires`（仅限基础主数据包与 `contracts/` 契约包，CI 自动拦截任何横向业务包耦合）。
3. **向最终客户离线签发防串货激活券（`.plic`）**：
   ```bash
   xirang-license sign-plic \
     -key isv-private.key \
     -in voucher-spec.json \
     -out customs-declaration-pro.plic
   ```
   客户将 `.plic` 放入宿主 `<licDir>/packages/`，并将本注册表自动生成的 `registry/vendor-keys.json` 同步至 `<licDir>/vendor-keys.json`，宿主无需联网即可完成热加载验签与串货拦截。
