@lppx/aliff
=================

面向 1688 商家的开发者友好型命令行工具：选品调研、店铺经营分析、重点品圈选、铺货与 88 生意通采购单管理。

[![oclif](https://img.shields.io/badge/cli-oclif-brightgreen.svg)](https://oclif.io)
[![Version](https://img.shields.io/npm/v/@lppx/aliff.svg)](https://npmjs.org/package/@lppx/aliff)
[![Downloads/week](https://img.shields.io/npm/dw/@lppx/aliff.svg)](https://npmjs.org/package/@lppx/aliff)

<!-- toc -->
* [简介](#简介)
* [功能模块](#功能模块)
* [环境要求](#环境要求)
* [安装](#安装)
* [快速开始](#快速开始)
* [配置](#配置)
* [全局约定](#全局约定)
* [命令行用法](#命令行用法)
* [命令](#命令)
* [开发](#开发)
* [许可证](#许可证)
<!-- tocstop -->

# 简介

`aliff`（命令名 `aff`）把 1688 的选品、店铺经营、重点品圈选、铺货和 88 生意通采购能力收敛到一套命令里：

- 人读模式直接输出 Markdown 报表，便于复制到文档或 IM 中；
- 加 `--json` 输出统一信封，便于脚本、Agent 或其他程序消费；
- 必填参数缺失时自动进入交互补全，`--json` 或非交互终端下则直接报错提示应传哪个参数；
- 选品与铺货结果会落地为本地快照，可用 `data_id` 回读、复查和复盘。

# 功能模块

- 选品与商机：`search` 关键词选品并保存快照、`prod-detail` 查看商品详情、`trend` 类目趋势与价格分布、`opportunities` 即时商机热榜。
- 店铺经营：`shops` 查看已绑定下游店铺、`shop-daily` 生成店铺经营日报、`check` 检查 AK 与店铺绑定状态。
- 重点品运营：`item overview` 商品概览、`item search` 店铺商品搜索、`item shop-data` 店铺维度数据、`item score` 五维评分圈选重点商品。
- 铺货：`publish` 将选品结果或指定商品铺货到下游店铺，支持 `--dry-run` 预检查。
- 88 生意通：`order account/list/detail/summary` 查询账号与采购单，`order create/sign/reject/confirm/refund/invalidate` 完成交易动作。
- 供应商：`supplier search` 查询 1688 供应商与工厂信息。
- 配置：`config set/show/switch/edit` 管理 AK 与多套配置档案。

# 环境要求

- Node.js >= 18（通过 npm 安装时）。
- 可用的 1688 AK。
- 铺货、店铺相关命令需要在 1688 AI 版 APP 中预先绑定下游店铺（抖店 / 拼多多 / 小红书 / 淘宝）。

# 安装

通过 npm 全局安装：

```sh-session
$ npm install -g @lppx/aliff
```

也可以从 GitHub Releases 下载 Windows 安装包（`.exe`）或 Debian 安装包（`.deb`）。

安装完成后命令名为 `aff`。

# 快速开始

**1. 配置 1688 AK**（写入当前激活的配置档案）

```sh
aff config set YOUR_AK
```

**2. 检查 AK、店铺绑定与数据目录是否就绪**

```sh
aff check
```

**3. 关键词选品**，结果会保存为本地快照并返回 `data_id`

```sh
aff search --query "露营椅"
```

**4. 把选品结果铺货到指定店铺**，先用 `--dry-run` 做预检查

```sh
aff publish --shop-code 123456 --data-id 20260101_120000_000 --dry-run
```

**5. 圈选重点运营商品**

```sh
aff item score --top-n 5
```

**6. 查看采购单列表**

```sh
aff order list --role BUYER --page 1 --size 10
```

# 配置

配置文件为 YAML，位于 oclif 配置目录：

- Windows：`%LOCALAPPDATA%\aliff\config.yml`
- macOS / Linux：`~/.config/aliff/config.yml`

配置文件支持多套档案，通过 `current` 指定当前激活档案：

```yaml
current: default
profiles:
  - name: default
    documentsPath: C:\Users\you\Documents\tool
    shop1688Ak: YOUR_AK
```

AK 的读取优先级为：环境变量 `ALI_1688_AK` > 当前档案的 `shop1688Ak`。

配置管理命令：

- `aff config set YOUR_AK`：写入当前档案；不带参数时只查看当前配置状态。
- `aff config show`：打印配置文件路径与原始 YAML。
- `aff config switch [name]`：切换激活档案；省略档案名进入模糊搜索选择，输入新名称可直接新建。
- `aff config edit`：使用内置 TUI 编辑配置，`--editor` 可改用系统中的外部编辑器。

日志配置位于同目录的 `logger.json`，默认开启控制台、按天滚动的文件日志（`logs/app.*.log` 与 `logs/error.*.log`）与可选的 MongoDB 日志，可自行调整级别、保留天数与开关。

选品与铺货快照默认保存在配置目录下的 `1688-skill-data/`，按 `products`、`prod_detail`、`publish` 分类存放。

# 全局约定

- `--json`：所有业务命令（config、选品、店铺、铺货、采购单等）都支持，成功时 stdout 输出 `{ok: true, command, durationMs, data}`，失败时输出 `{ok: false, command, durationMs, error}` 并以非 0 退出码结束。
- 交互补全：省略必填参数（如 `--query`、`--draft-no`）时会自动提示输入；`--json` 或非 TTY 环境下不弹交互，直接报错并给出应显式传入的参数。
- 短别名：常用命令提供隐藏别名，例如 `aff s`（`search`）、`aff ck`（`check`）、`aff tr`（`trend`）、`aff ol`（`order list`）。
- 帮助与补全：`aff --help`、`aff help <command>` 查看说明，`aff autocomplete` 安装 shell 自动补全。

# 命令行用法

<!-- usage -->
```sh-session
$ npm install -g @lppx/aliff
$ aff COMMAND
running command...
$ aff (--version)
@lppx/aliff/0.0.0 linux-x64 node-v24.22.3
$ aff --help [COMMAND]
USAGE
  $ aff COMMAND
...
```
<!-- usagestop -->

# 命令

<!-- commands -->
* [`aff autocomplete [SHELL]`](#aff-autocomplete-shell)
* [`aff help [COMMAND]`](#aff-help-command)
* [`aff version`](#aff-version)

## `aff autocomplete [SHELL]`

Display autocomplete installation instructions.

```
USAGE
  $ aff autocomplete [SHELL] [-r]

ARGUMENTS
  [SHELL]  (zsh|bash|powershell) Shell type

FLAGS
  -r, --refresh-cache  Refresh cache (ignores displaying instructions)

DESCRIPTION
  Display autocomplete installation instructions.

EXAMPLES
  $ aff autocomplete

  $ aff autocomplete bash

  $ aff autocomplete zsh

  $ aff autocomplete powershell

  $ aff autocomplete --refresh-cache
```

_See code: [@oclif/plugin-autocomplete](https://github.com/oclif/plugin-autocomplete/blob/v4.0.6/src/commands/autocomplete/index.ts)_

## `aff help [COMMAND]`

Display help for aff.

```
USAGE
  $ aff help [COMMAND...] [-n]

ARGUMENTS
  [COMMAND...]  Command to show help for.

FLAGS
  -n, --nested-commands  Include all nested commands in the output.

DESCRIPTION
  Display help for aff.
```

_See code: [@oclif/plugin-help](https://github.com/oclif/plugin-help/blob/6.3.0/src/commands/help.ts)_

## `aff version`

```
USAGE
  $ aff version [--json] [--verbose]

FLAGS
  --verbose  Show additional information about the CLI.

GLOBAL FLAGS
  --json  Format output as json.

FLAG DESCRIPTIONS
  --verbose  Show additional information about the CLI.

    Additionally shows the architecture, node version, operating system, and versions of plugins that the CLI is using.
```

_See code: [@oclif/plugin-version](https://github.com/oclif/plugin-version/blob/3.0.11/src/commands/version.ts)_
<!-- commandsstop -->

# 开发

```sh-session
$ npm install
$ npm run build:debug   # 编译并重新生成 oclif.manifest.json
$ npm test              # mocha 测试（结束后自动执行 lint）
$ npm run lint
```

# 许可证

BSL，以 `package.json` 中的 `license` 字段为准。仓库地址：[lipanpan-hub/aliff](https://github.com/lipanpan-hub/aliff)。
