# Capability Contract Specifications · 息壤跨包能力接口契约规范

本目录收录息壤生态所有跨包能力契约（Capability Contracts）的原始接口定义（`.yaml`），例如：

- **总账记账契约**：`gl.post.yaml`、`gl.post@2.yaml`、`gl.post@3.yaml`
- **库存台账与结账契约**：`stock.post.yaml`、`stock.balance.yaml`、`stock.reserve.yaml`、`stock.close.yaml`
- **线索接入与消息触达契约**：`lead.intake.yaml`、`message.send.yaml`、`call.yaml`
- **车间执行、称重与排产契约**：`station.pass.yaml`、`measure.mass.yaml`、`field.execute.yaml`、`demand.plan.yaml`

对应的可安装契约包（如 `gl-contract`、`lead-contract`、`stock-contract` 等）统一归档于 [`../packages/`](../packages/)，以便任何扩展包在本地执行 `pkg lock` 与 `pkg check` 时可直接按同级目录零配置解析契约依赖。
