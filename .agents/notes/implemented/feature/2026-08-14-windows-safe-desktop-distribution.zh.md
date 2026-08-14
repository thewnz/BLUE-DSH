# Agent Note: Windows 安全桌面发行版

Status: implemented

[English](2026-08-14-windows-safe-desktop-distribution.md) | 中文

## 问题

Harness Web profile 已经是完整的 Agent GUI，但命令行入口要求用户自行启动进程、等待就绪、打开浏览器并管理 Host 生命周期。社区 Windows 发行版还需要明确许可证边界：相邻项目既有 MIT 许可的 launcher 和桌面壳，也有未提供许可证的安装器仓库。

## 决策

`apps/desktop` 作为非官方社区 Windows x64 发行版交付，可见产品名称保持为 `DeepSeek Harness`。Electron 持有一个独立启动、已内置的 Harness Host，并在沙箱化应用窗口中显示现有 Web GUI。窗口会立即显示无脚本的本地启动界面，只有 Host 输出通过验证的 `http://127.0.0.1:<port>` 就绪来源后才切换到 Agent GUI。

渲染器启用上下文隔离与沙箱，禁用 Node integration，拒绝权限、WebView 和非精确来源导航。只有不含凭据的 HTTPS 链接会经系统浏览器离开应用。Host 环境排除名称表示凭据的变量与运行时注入变量，诊断会脱敏常见凭据形式，Windows 退出通过 `taskkill /T /F` 终止完整 Host 进程树。

系统托盘持有应用生命周期，显示启动与恢复状态，提供诊断目录入口以及明确的重启和退出操作。诊断保留一个有界活动文件与一个轮换备份。Host 意外退出时，完整应用最多重新启动三次，之后暂停恢复并等待用户决定。

Electron Builder 生成按用户安装的 NSIS x64 安装包，内置运行时，创建开始菜单与桌面快捷方式，允许选择安装目录，并使用标准 ZIP 压缩。卸载保留 Harness 配置与凭据。在提供真实 Authenticode 身份前，公开发行版保持未签名；发行文档说明 SmartScreen 后果，绝不建议降低 Windows 安全设置。

## 曾考虑的替代方案

**只提供浏览器 launcher。** MIT launcher 提供了有价值的就绪、状态和停止思路，但仍要求 Node.js 和外部浏览器，不能满足可下载桌面产品的要求。

**复制社区 C#/WebView 安装器。** 其仓库没有许可证。本项目只将其作为体验参考，不复制其中的代码、模板或资源。

**重写 Agent GUI 和运行时。** 替换 Web profile 会重复实现 Harness 中最复杂、最敏感的安全行为。桌面端改为保留可替换 Host 边界，采用成熟 Agent 应用的客户端/后端分层。

**在首版暴露原生 IPC。** 后续可用 IPC 替换回环传输，但在首个 Windows 安装器中同时改变 Host 协议会扩大验证范围。精确来源的回环传输让首版保持增量和可测试。

## 验证

桌面测试覆盖就绪解析、进程监督、进程树退出、环境过滤、诊断脱敏与轮换、导航决策、恢复预算、启动 HTML、窗口生命周期、打包配置、暂存运行时存在性和发行预检查。Windows 构建还会在暂存和 AfterPack 阶段逐字节比较每个运行所需的 Web 生产文件，确认完整后才生成 NSIS 产物；只排除调试源码映射。

## 后果

用户只需一个安装器，无需单独安装 Node.js，也无需浏览器工作流。应用继续与上游 Harness 的 Agent 核心更新保持一致，不创建第二套运行时实现。

由于内置 Electron 和完整生产 Host 闭包，安装包明显大于联网 bootstrap。未签名社区构建会触发正常的 Windows 发布者警告。首版有意只支持 Windows x64，尚未增加基于 worktree 隔离的桌面多任务或原生 IPC 传输。
