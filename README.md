@lppx/aliff
=================

A developer-friendly multi-command CLI tool


[![oclif](https://img.shields.io/badge/cli-oclif-brightgreen.svg)](https://oclif.io)
[![Version](https://img.shields.io/npm/v/@lppx/aliff.svg)](https://npmjs.org/package/@lppx/aliff)
[![Downloads/week](https://img.shields.io/npm/dw/@lppx/aliff.svg)](https://npmjs.org/package/@lppx/aliff)


<!-- toc -->
* [Usage](#usage)
* [Commands](#commands)
<!-- tocstop -->
# Usage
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
# Commands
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
