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
$ aliff COMMAND
running command...
$ aliff (--version)
@lppx/aliff/0.0.0 win32-x64 node-v24.22.2
$ aliff --help [COMMAND]
USAGE
  $ aliff COMMAND
...
```
<!-- usagestop -->
# Commands
<!-- commands -->
* [`aliff hello PERSON`](#aliff-hello-person)
* [`aliff hello world`](#aliff-hello-world)
* [`aliff help [COMMAND]`](#aliff-help-command)
* [`aliff plugins`](#aliff-plugins)
* [`aliff plugins add PLUGIN`](#aliff-plugins-add-plugin)
* [`aliff plugins:inspect PLUGIN...`](#aliff-pluginsinspect-plugin)
* [`aliff plugins install PLUGIN`](#aliff-plugins-install-plugin)
* [`aliff plugins link PATH`](#aliff-plugins-link-path)
* [`aliff plugins remove [PLUGIN]`](#aliff-plugins-remove-plugin)
* [`aliff plugins reset`](#aliff-plugins-reset)
* [`aliff plugins uninstall [PLUGIN]`](#aliff-plugins-uninstall-plugin)
* [`aliff plugins unlink [PLUGIN]`](#aliff-plugins-unlink-plugin)
* [`aliff plugins update`](#aliff-plugins-update)

## `aliff hello PERSON`

Say hello

```
USAGE
  $ aliff hello PERSON -f <value>

ARGUMENTS
  PERSON  Person to say hello to

FLAGS
  -f, --from=<value>  (required) Who is saying hello

DESCRIPTION
  Say hello

EXAMPLES
  $ aliff hello friend --from oclif
  hello friend from oclif! (./src/commands/hello/index.ts)
```

_See code: [src/commands/hello/index.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/hello/index.ts)_

## `aliff hello world`

Say hello world

```
USAGE
  $ aliff hello world

DESCRIPTION
  Say hello world

EXAMPLES
  $ aliff hello world
  hello world! (./src/commands/hello/world.ts)
```

_See code: [src/commands/hello/world.ts](https://github.com/lipanpan-hub/aliff/blob/v0.0.0/src/commands/hello/world.ts)_

## `aliff help [COMMAND]`

Display help for aliff.

```
USAGE
  $ aliff help [COMMAND...] [-n]

ARGUMENTS
  [COMMAND...]  Command to show help for.

FLAGS
  -n, --nested-commands  Include all nested commands in the output.

DESCRIPTION
  Display help for aliff.
```

_See code: [@oclif/plugin-help](https://github.com/oclif/plugin-help/blob/6.3.0/src/commands/help.ts)_

## `aliff plugins`

List installed plugins.

```
USAGE
  $ aliff plugins [--json] [--core]

FLAGS
  --core  Show core plugins.

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  List installed plugins.

EXAMPLES
  $ aliff plugins
```

_See code: [@oclif/plugin-plugins](https://github.com/oclif/plugin-plugins/blob/5.5.2/src/commands/plugins/index.ts)_

## `aliff plugins add PLUGIN`

Installs a plugin into aliff.

```
USAGE
  $ aliff plugins add PLUGIN... [--json] [-f] [-h] [-s | -v]

ARGUMENTS
  PLUGIN...  Plugin to install.

FLAGS
  -f, --force    Force npm to fetch remote resources even if a local copy exists on disk.
  -h, --help     Show CLI help.
  -s, --silent   Silences npm output.
  -v, --verbose  Show verbose npm output.

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Installs a plugin into aliff.

  Uses npm to install plugins.

  Installation of a user-installed plugin will override a core plugin.

  Use the ALIFF_NPM_LOG_LEVEL environment variable to set the npm loglevel.
  Use the ALIFF_NPM_REGISTRY environment variable to set the npm registry.

ALIASES
  $ aliff plugins add

EXAMPLES
  Install a plugin from npm registry.

    $ aliff plugins add myplugin

  Install a plugin from a github url.

    $ aliff plugins add https://github.com/someuser/someplugin

  Install a plugin from a github slug.

    $ aliff plugins add someuser/someplugin
```

## `aliff plugins:inspect PLUGIN...`

Displays installation properties of a plugin.

```
USAGE
  $ aliff plugins inspect PLUGIN...

ARGUMENTS
  PLUGIN...  [default: .] Plugin to inspect.

FLAGS
  -h, --help     Show CLI help.
  -v, --verbose

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Displays installation properties of a plugin.

EXAMPLES
  $ aliff plugins inspect myplugin
```

_See code: [@oclif/plugin-plugins](https://github.com/oclif/plugin-plugins/blob/5.5.2/src/commands/plugins/inspect.ts)_

## `aliff plugins install PLUGIN`

Installs a plugin into aliff.

```
USAGE
  $ aliff plugins install PLUGIN... [--json] [-f] [-h] [-s | -v]

ARGUMENTS
  PLUGIN...  Plugin to install.

FLAGS
  -f, --force    Force npm to fetch remote resources even if a local copy exists on disk.
  -h, --help     Show CLI help.
  -s, --silent   Silences npm output.
  -v, --verbose  Show verbose npm output.

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Installs a plugin into aliff.

  Uses npm to install plugins.

  Installation of a user-installed plugin will override a core plugin.

  Use the ALIFF_NPM_LOG_LEVEL environment variable to set the npm loglevel.
  Use the ALIFF_NPM_REGISTRY environment variable to set the npm registry.

ALIASES
  $ aliff plugins add

EXAMPLES
  Install a plugin from npm registry.

    $ aliff plugins install myplugin

  Install a plugin from a github url.

    $ aliff plugins install https://github.com/someuser/someplugin

  Install a plugin from a github slug.

    $ aliff plugins install someuser/someplugin
```

_See code: [@oclif/plugin-plugins](https://github.com/oclif/plugin-plugins/blob/5.5.2/src/commands/plugins/install.ts)_

## `aliff plugins link PATH`

Links a plugin into the CLI for development.

```
USAGE
  $ aliff plugins link PATH [-h] [--install] [-v]

ARGUMENTS
  PATH  [default: .] path to plugin

FLAGS
  -h, --help          Show CLI help.
  -v, --verbose
      --[no-]install  Install dependencies after linking the plugin.

DESCRIPTION
  Links a plugin into the CLI for development.

  Installation of a linked plugin will override a user-installed or core plugin.

  e.g. If you have a user-installed or core plugin that has a 'hello' command, installing a linked plugin with a 'hello'
  command will override the user-installed or core plugin implementation. This is useful for development work.


EXAMPLES
  $ aliff plugins link myplugin
```

_See code: [@oclif/plugin-plugins](https://github.com/oclif/plugin-plugins/blob/5.5.2/src/commands/plugins/link.ts)_

## `aliff plugins remove [PLUGIN]`

Removes a plugin from the CLI.

```
USAGE
  $ aliff plugins remove [PLUGIN...] [-h] [-v]

ARGUMENTS
  [PLUGIN...]  plugin to uninstall

FLAGS
  -h, --help     Show CLI help.
  -v, --verbose

DESCRIPTION
  Removes a plugin from the CLI.

ALIASES
  $ aliff plugins unlink
  $ aliff plugins remove

EXAMPLES
  $ aliff plugins remove myplugin
```

## `aliff plugins reset`

Remove all user-installed and linked plugins.

```
USAGE
  $ aliff plugins reset [--hard] [--reinstall]

FLAGS
  --hard       Delete node_modules and package manager related files in addition to uninstalling plugins.
  --reinstall  Reinstall all plugins after uninstalling.
```

_See code: [@oclif/plugin-plugins](https://github.com/oclif/plugin-plugins/blob/5.5.2/src/commands/plugins/reset.ts)_

## `aliff plugins uninstall [PLUGIN]`

Removes a plugin from the CLI.

```
USAGE
  $ aliff plugins uninstall [PLUGIN...] [-h] [-v]

ARGUMENTS
  [PLUGIN...]  plugin to uninstall

FLAGS
  -h, --help     Show CLI help.
  -v, --verbose

DESCRIPTION
  Removes a plugin from the CLI.

ALIASES
  $ aliff plugins unlink
  $ aliff plugins remove

EXAMPLES
  $ aliff plugins uninstall myplugin
```

_See code: [@oclif/plugin-plugins](https://github.com/oclif/plugin-plugins/blob/5.5.2/src/commands/plugins/uninstall.ts)_

## `aliff plugins unlink [PLUGIN]`

Removes a plugin from the CLI.

```
USAGE
  $ aliff plugins unlink [PLUGIN...] [-h] [-v]

ARGUMENTS
  [PLUGIN...]  plugin to uninstall

FLAGS
  -h, --help     Show CLI help.
  -v, --verbose

DESCRIPTION
  Removes a plugin from the CLI.

ALIASES
  $ aliff plugins unlink
  $ aliff plugins remove

EXAMPLES
  $ aliff plugins unlink myplugin
```

## `aliff plugins update`

Update installed plugins.

```
USAGE
  $ aliff plugins update [-h] [-v]

FLAGS
  -h, --help     Show CLI help.
  -v, --verbose

DESCRIPTION
  Update installed plugins.
```

_See code: [@oclif/plugin-plugins](https://github.com/oclif/plugin-plugins/blob/5.5.2/src/commands/plugins/update.ts)_
<!-- commandsstop -->
