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
@lppx/aliff/0.0.0 win32-x64 node-v24.22.2
$ aff --help [COMMAND]
USAGE
  $ aff COMMAND
...
```
<!-- usagestop -->

# 命令

<!-- commands -->
* [`aff autocomplete [SHELL]`](#aff-autocomplete-shell)
* [`aff check`](#aff-check)
* [`aff config edit`](#aff-config-edit)
* [`aff config set [AK]`](#aff-config-set-ak)
* [`aff config show`](#aff-config-show)
* [`aff config switch [NAME]`](#aff-config-switch-name)
* [`aff help [COMMAND]`](#aff-help-command)
* [`aff item overview`](#aff-item-overview)
* [`aff item score`](#aff-item-score)
* [`aff item search`](#aff-item-search)
* [`aff item shop-data`](#aff-item-shop-data)
* [`aff opportunities`](#aff-opportunities)
* [`aff order account`](#aff-order-account)
* [`aff order confirm`](#aff-order-confirm)
* [`aff order create`](#aff-order-create)
* [`aff order detail`](#aff-order-detail)
* [`aff order invalidate`](#aff-order-invalidate)
* [`aff order list`](#aff-order-list)
* [`aff order refund`](#aff-order-refund)
* [`aff order reject`](#aff-order-reject)
* [`aff order sign`](#aff-order-sign)
* [`aff order summary`](#aff-order-summary)
* [`aff prod-detail`](#aff-prod-detail)
* [`aff publish`](#aff-publish)
* [`aff search`](#aff-search)
* [`aff shop-daily`](#aff-shop-daily)
* [`aff shops`](#aff-shops)
* [`aff supplier search`](#aff-supplier-search)
* [`aff trend`](#aff-trend)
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

## `aff check`

检查1688 AK、店铺绑定与数据目录是否就绪

```
USAGE
  $ aff check [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  检查1688 AK、店铺绑定与数据目录是否就绪

EXAMPLES
  $ aff check
```

_See code: [src/commands/check.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/check.ts)_

## `aff config edit`

编辑用户配置文件, 默认启动内置 TUI 编辑器, 也可选择系统中的外部编辑器

```
USAGE
  $ aff config edit [--json] [-e]

FLAGS
  -e, --editor  交互式选择系统中可用的外部编辑器进行编辑

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  编辑用户配置文件, 默认启动内置 TUI 编辑器, 也可选择系统中的外部编辑器

ALIASES
  $ aff cf edit

EXAMPLES
  $ aff config edit

  $ aff config edit --editor
```

_See code: [src/commands/config/edit.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/config/edit.ts)_

## `aff config set [AK]`

配置或查看1688 AK(写入当前激活的 aliff 配置档案)

```
USAGE
  $ aff config set [AK] [--json]

ARGUMENTS
  [AK]  明文 AK；省略时只查看当前配置状态

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  配置或查看1688 AK(写入当前激活的 aliff 配置档案)

ALIASES
  $ aff cf set

EXAMPLES
  $ aff config set YOUR_AK

  $ aff config set
```

_See code: [src/commands/config/set.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/config/set.ts)_

## `aff config show`

列出所有的配置

```
USAGE
  $ aff config show [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  列出所有的配置

ALIASES
  $ aff cf ls
  $ aff cf show

EXAMPLES
  $ aff config show
```

_See code: [src/commands/config/show.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/config/show.ts)_

## `aff config switch [NAME]`

切换配置文件中的默认(当前激活)配置档案

```
USAGE
  $ aff config switch [NAME] [--json]

ARGUMENTS
  [NAME]  要切换到的配置档案名, 省略时进入交互式选择

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  切换配置文件中的默认(当前激活)配置档案

ALIASES
  $ aff cf sw
  $ aff cf use

EXAMPLES
  $ aff config switch work

  $ aff config switch
```

_See code: [src/commands/config/switch.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/config/switch.ts)_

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

## `aff item overview`

查询店铺商品概览统计（商品总数、销售额等）

```
USAGE
  $ aff item overview [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询店铺商品概览统计（商品总数、销售额等）

EXAMPLES
  $ aff item overview
```

_See code: [src/commands/item/overview.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/item/overview.ts)_

## `aff item score`

按五维评分圈选重点运营商品

```
USAGE
  $ aff item score [--json] [--limit <value>] [--strategy comprehensive|sales|all] [--shop-total <value>]
    [--top-n <value>]

FLAGS
  --limit=<value>       [default: 100] 获取商品数量上限
  --shop-total=<value>  店铺维度数据 JSON；省略时自动查询店铺数据
  --strategy=<option>   [default: comprehensive] 查询策略: comprehensive(综合) / sales(按销售额) / all(全部商品)
                        <options: comprehensive|sales|all>
  --top-n=<value>       [default: 10] 输出排名前 N 的商品

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  按五维评分圈选重点运营商品

EXAMPLES
  $ aff item score --top-n 3

  $ aff item score --strategy all --limit 200 --top-n 5
```

_See code: [src/commands/item/score.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/item/score.ts)_

## `aff item search`

按关键词搜索店铺商品

```
USAGE
  $ aff item search [--json] [-k <value>] [--page <value>] [--page-size <value>]

FLAGS
  -k, --keyword=<value>    搜索关键词；省略时交互输入
      --page=<value>       [default: 1] 页码
      --page-size=<value>  [default: 10] 每页数量

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  按关键词搜索店铺商品

EXAMPLES
  $ aff item search --keyword "露营椅"

  $ aff item search
```

_See code: [src/commands/item/search.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/item/search.ts)_

## `aff item shop-data`

查询店铺维度数据（支付金额、买家数等）

```
USAGE
  $ aff item shop-data [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询店铺维度数据（支付金额、买家数等）

EXAMPLES
  $ aff item shop-data
```

_See code: [src/commands/item/shop-data.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/item/shop-data.ts)_

## `aff opportunities`

查看1688即时商机热榜

```
USAGE
  $ aff opportunities [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查看1688即时商机热榜

EXAMPLES
  $ aff opportunities
```

_See code: [src/commands/opportunities.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/opportunities.ts)_

## `aff order account`

查询 88 生意通账号状态（主账号/签约/实名/绑卡）

```
USAGE
  $ aff order account [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询 88 生意通账号状态（主账号/签约/实名/绑卡）

EXAMPLES
  $ aff order account
```

_See code: [src/commands/order/account.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/account.ts)_

## `aff order confirm`

买家确认收货（涉及资金结算）

```
USAGE
  $ aff order confirm [--json] [--draft-no <value>] [-y]

FLAGS
  -y, --yes               跳过二次确认直接执行
      --draft-no=<value>  采购单号；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  买家确认收货（涉及资金结算）

EXAMPLES
  $ aff order confirm --draft-no 88SYT20260324419012
```

_See code: [src/commands/order/confirm.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/confirm.ts)_

## `aff order create`

创建 88 生意通采购单

```
USAGE
  $ aff order create [--json] [--counterparty <value>] [--items <value>] [-r BUYER|SELLER] [-y]

FLAGS
  -r, --role=<option>         起草方角色：BUYER(买家) / SELLER(卖家)；省略时交互选择
                              <options: BUYER|SELLER>
  -y, --yes                   跳过二次确认直接执行
      --counterparty=<value>  对方 1688 会员登录名；省略时交互输入
      --items=<value>         采购清单 JSON；省略时交互输入。示例: --items
                              '[{"productName":"商品","quantity":10,"unitPrice":"1.00"}]'

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  创建 88 生意通采购单

EXAMPLES
  $ aff order create --role BUYER --counterparty "对方登录名" --items '[{"productName":"商品","quantity":10,"unitPrice":"1.00"}]'

  $ aff order create
```

_See code: [src/commands/order/create.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/create.ts)_

## `aff order detail`

查询 88 生意通采购单详情

```
USAGE
  $ aff order detail [--json] [--draft-no <value>]

FLAGS
  --draft-no=<value>  采购单号（88SYT 开头）；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询 88 生意通采购单详情

EXAMPLES
  $ aff order detail --draft-no 88SYT20260324419012

  $ aff order detail
```

_See code: [src/commands/order/detail.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/detail.ts)_

## `aff order invalidate`

将 88 生意通采购单标记为失效

```
USAGE
  $ aff order invalidate [--json] [--draft-no <value>] [-y]

FLAGS
  -y, --yes               跳过二次确认直接执行
      --draft-no=<value>  采购单号；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  将 88 生意通采购单标记为失效

EXAMPLES
  $ aff order invalidate --draft-no 88SYT20260324419012
```

_See code: [src/commands/order/invalidate.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/invalidate.ts)_

## `aff order list`

查询 88 生意通采购单列表

```
USAGE
  $ aff order list [--json] [-p <value>] [-r BUYER|SELLER] [-s <value>]

FLAGS
  -p, --page=<value>   [default: 1] 页码
  -r, --role=<option>  查询角色：BUYER(买家) / SELLER(卖家)；省略时交互选择
                       <options: BUYER|SELLER>
  -s, --size=<value>   [default: 10] 每页条数

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询 88 生意通采购单列表

EXAMPLES
  $ aff order list --role BUYER --page 1 --size 10

  $ aff order list
```

_See code: [src/commands/order/list.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/list.ts)_

## `aff order refund`

对 88 生意通采购单发起退款申请

```
USAGE
  $ aff order refund [--json] [--draft-no <value>] [-y]

FLAGS
  -y, --yes               跳过二次确认直接执行
      --draft-no=<value>  采购单号；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  对 88 生意通采购单发起退款申请

EXAMPLES
  $ aff order refund --draft-no 88SYT20260324419012
```

_See code: [src/commands/order/refund.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/refund.ts)_

## `aff order reject`

拒绝签署 88 生意通采购单

```
USAGE
  $ aff order reject [--json] [--draft-no <value>] [-y]

FLAGS
  -y, --yes               跳过二次确认直接执行
      --draft-no=<value>  采购单号；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  拒绝签署 88 生意通采购单

EXAMPLES
  $ aff order reject --draft-no 88SYT20260324419012
```

_See code: [src/commands/order/reject.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/reject.ts)_

## `aff order sign`

签署/确认 88 生意通采购单

```
USAGE
  $ aff order sign [--json] [--draft-no <value>] [-y]

FLAGS
  -y, --yes               跳过二次确认直接执行
      --draft-no=<value>  采购单号；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  签署/确认 88 生意通采购单

EXAMPLES
  $ aff order sign --draft-no 88SYT20260324419012
```

_See code: [src/commands/order/sign.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/sign.ts)_

## `aff order summary`

查询 88 生意通采购单汇总信息

```
USAGE
  $ aff order summary [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询 88 生意通采购单汇总信息

EXAMPLES
  $ aff order summary
```

_See code: [src/commands/order/summary.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/order/summary.ts)_

## `aff prod-detail`

查询1688商品详情，支持按 data-id 回读已保存的快照

```
USAGE
  $ aff prod-detail [--json] [--data-id <value>] [--item-ids <value>]

FLAGS
  --data-id=<value>   已保存商品详情的 data_id
  --item-ids=<value>  商品ID列表，逗号分隔；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询1688商品详情，支持按 data-id 回读已保存的快照

EXAMPLES
  $ aff prod-detail --item-ids "991122553819,894138137003"

  $ aff prod-detail --data-id 20260101_120000_000

  $ aff prod-detail
```

_See code: [src/commands/prod-detail.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/prod-detail.ts)_

## `aff publish`

把选品商品铺货到指定的下游店铺

```
USAGE
  $ aff publish [--json] [--data-id <value>] [--dry-run] [--item-ids <value>] [--shop-code <value>]

FLAGS
  --data-id=<value>    选品结果的 data_id(从 search 获取)；省略时交互选择商品来源
  --dry-run            仅做预检查，不执行实际铺货
  --item-ids=<value>   商品ID列表，逗号分隔；省略时交互选择商品来源
  --shop-code=<value>  目标店铺代码；省略时交互选择

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  把选品商品铺货到指定的下游店铺

EXAMPLES
  $ aff publish --shop-code 123456 --data-id 20260101_120000_000 --dry-run

  $ aff publish --shop-code 123456 --item-ids "991122553819"

  $ aff publish
```

_See code: [src/commands/publish.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/publish.ts)_

## `aff search`

在1688搜索商品，保存选品快照并返回商品列表,这个接口是标题字面分词匹配，不是语义搜索.长句/多概念会被拆词，命中任意一个词就算,未做相关性排序

```
USAGE
  $ aff search [--json] [-c douyin|pinduoduo|taobao|xiaohongshu] [-q <value>]

FLAGS
  -c, --channel=<option>  下游渠道(可选，未识别渠道意图时留空)
                          <options: douyin|pinduoduo|taobao|xiaohongshu>
  -q, --query=<value>     搜索关键词(自然语言描述)；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  在1688搜索商品，保存选品快照并返回商品列表,这个接口是标题字面分词匹配，不是语义搜索.长句/多概念会被拆词，命中任意一个
  词就算,未做相关性排序

EXAMPLES
  $ aff search --query "录音卡" --channel douyin

  $ aff search
```

_See code: [src/commands/search.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/search.ts)_

## `aff shop-daily`

生成店铺经营日报：动销情况、主营商品矩阵与精选商机洞察

```
USAGE
  $ aff shop-daily [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  生成店铺经营日报：动销情况、主营商品矩阵与精选商机洞察

EXAMPLES
  $ aff shop-daily
```

_See code: [src/commands/shop-daily.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/shop-daily.ts)_

## `aff shops`

查询已绑定的下游店铺(抖店/拼多多/小红书/淘宝)

```
USAGE
  $ aff shops [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询已绑定的下游店铺(抖店/拼多多/小红书/淘宝)

EXAMPLES
  $ aff shops
```

_See code: [src/commands/shops.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/shops.ts)_

## `aff supplier search`

查询 1688 供应商与工厂信息

```
USAGE
  $ aff supplier search [--json] [-q <value>]

FLAGS
  -q, --query=<value>  供应商名称或查询关键字；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询 1688 供应商与工厂信息

EXAMPLES
  $ aff supplier search --query "灯具供应商"

  $ aff supplier search --query "常州工厂"
```

_See code: [src/commands/supplier/search.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/supplier/search.ts)_

## `aff trend`

查询类目/行业的周期趋势与价格分布

```
USAGE
  $ aff trend [--json] [-q <value>]

FLAGS
  -q, --query=<value>  关键词(类目/品类/品牌，尽量宽泛)；省略时交互输入

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  查询类目/行业的周期趋势与价格分布

EXAMPLES
  $ aff trend --query "大码女装"

  $ aff trend
```

_See code: [src/commands/trend.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/trend.ts)_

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
