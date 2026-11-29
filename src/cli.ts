#!/usr/bin/env node

import { commandInit } from './commands/init.js';
import { commandClassField } from './commands/class-field.js';
import { commandList } from './commands/list.js';
import { commandShow } from './commands/show.js';
import { commandDelete } from './commands/delete.js';
import { commandStatus } from './commands/status.js';
import { commandDiff } from './commands/diff.js';
import { commandRefs } from './commands/refs.js';
import { commandView } from './commands/view.js';
import { commandLogin } from './commands/login.js';
import { commandLogout } from './commands/logout.js';
import { commandPush } from './commands/push.js';
import { commandPull } from './commands/pull.js';
import { commandLink } from './commands/link.js';
import { commandShare } from './commands/share.js';
import { commandSetup } from './commands/setup.js';
import { commandUpdate } from './commands/update.js';
import { commandOrg } from './commands/org.js';
import { commandValidate } from './commands/validate.js';
import { commandTree } from './commands/tree.js';
import { commandRead, commandWrite } from './commands/read-write.js';
import { commandConfig } from './commands/config.js';
import { commandExport } from './commands/export.js';

const GLOBAL_COMMANDS = ['init', 'setup', 'update', 'list', 'show', 'delete', 'status', 'diff', 'refs', 'validate', 'export', 'view', 'login', 'logout', 'push', 'pull', 'link', 'share', 'org', 'read', 'write', 'tree', 'config', 'help'];

function printHelp(): void {
  const help = `
oh-my-mermaid (omm) — Architecture mirror for vibe coding

Usage:
  omm init                          Initialize .omm/ directory (usually not needed)
  omm setup [platform]              Register skills with AI coding tools
  omm setup --list                  Show detected platforms
  omm setup --teardown              Unregister from all platforms
  omm update                        Update CLI + plugins to latest version
  omm list                          List perspectives
  omm tree <path>                   Show element tree
  omm read <path> <field>           Read a field (stdout)
  omm write <path> <field> <text|-> Write a field
  omm show <path>                   Show all fields for an element
  omm delete <path>                 Delete an element
  omm status                        Show overview of all elements
  omm diff <path>                   Compare current vs previous diagram
  omm refs <path>                   Show elements that reference this element
  omm validate [path]               Validate diagram(s) for syntax and conventions
  omm export [path] [--format md|mmd] [-o <file>]  Export Mermaid diagram(s)
  omm view [--port <port>]         Start web viewer (default: 3000)

Cloud:
  omm login                         Log in to omm.dev
  omm logout                        Log out
  omm link [org/slug]                Link project to a cloud slug
  omm push                          Push .omm/ to cloud
  omm pull                          Pull .omm/ from cloud
  omm share                         Print the shareable URL
  omm org list                      List your organizations
  omm org switch <slug>             Set default organization
  omm org members [slug]            View members (opens web)

Paths: use / for nested elements (e.g. overall-architecture/main-process)
Fields: description, diagram, constraint, concern, context, todo, note
`;
  process.stdout.write(help.trim() + '\n');
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === 'help' || args[0] === '--help' || args[0] === '-h') {
    printHelp();
    return;
  }

  if (args[0] === '--version' || args[0] === '-v' || args[0] === 'version') {
    const { createRequire } = await import('node:module');
    const require = createRequire(import.meta.url);
    const pkg = require('../package.json');
    process.stdout.write(`omm ${pkg.version}\n`);
    return;
  }

  const cmd = args[0];

  switch (cmd) {
    case 'init':
      commandInit();
      return;

    case 'setup':
      await commandSetup(args.slice(1));
      return;

    case 'update':
      await commandUpdate();
      return;

    case 'list':
      commandList();
      return;

    case 'tree':
      commandTree(args[1]);
      return;

    case 'config':
      commandConfig(args.slice(1));
      return;

    case 'read':
      commandRead(args[1], args[2]);
      return;

    case 'write':
      await commandWrite(args[1], args[2], args.slice(3));
      return;

    case 'show':
      if (!args[1]) {
        process.stderr.write('error: omm show <path>\n');
        process.exit(1);
      }
      commandShow(args[1]);
      return;

    case 'delete':
      if (!args[1]) {
        process.stderr.write('error: omm delete <path>\n');
        process.exit(1);
      }
      commandDelete(args[1]);
      return;

    case 'status':
      commandStatus();
      return;

    case 'diff':
      if (!args[1]) {
        process.stderr.write('error: omm diff <path>\n');
        process.exit(1);
      }
      commandDiff(args[1]);
      return;

    case 'validate':
      commandValidate(args[1]);
      return;

    case 'export':
      commandExport(args.slice(1));
      return;

    case 'refs': {
      let reverse = false;
      let elementPath = args[1];
      if (args[1] === '--reverse') {
        reverse = true;
        elementPath = args[2];
      }
      if (!elementPath) {
        process.stderr.write('error: omm refs [--reverse] <path>\n');
        process.exit(1);
      }
      commandRefs(elementPath, reverse);
      return;
    }

    case 'view': {
      let port = 3000;
      const viewArgs = args.slice(1);
      for (let i = 0; i < viewArgs.length; i++) {
        const arg = viewArgs[i];
        let rawPort: string | undefined;
        if ((arg === '--port' || arg === '-p') && viewArgs[i + 1]) {
          rawPort = viewArgs[++i];
        } else if (arg.startsWith('--port=')) {
          rawPort = arg.slice('--port='.length);
        }
        if (rawPort !== undefined) {
          port = Number(rawPort);
          if (!Number.isInteger(port) || port < 1 || port > 65535) {
            process.stderr.write('error: invalid port number (expected 1-65535)\n');
            process.exit(1);
          }
        }
      }
      commandView(port);
      return;
    }

    case 'login':
      await commandLogin();
      return;

    case 'logout':
      commandLogout();
      return;

    case 'link':
      await commandLink(args[1]);
      return;

    case 'push':
      await commandPush();
      return;

    case 'pull':
      await commandPull();
      return;

    case 'share':
      commandShare();
      return;

    case 'org':
      await commandOrg(args[1], args[2]);
      return;

    default:
      // Legacy alias: omm <path> <field> [content] → read/write
      if (args.length >= 2 && !GLOBAL_COMMANDS.includes(cmd)) {
        const targetPath = cmd;
        const field = args[1];
        if (args.length >= 3) {
          await commandWrite(targetPath, field, args.slice(2));
        } else {
          commandRead(targetPath, field);
        }
        return;
      }

      process.stderr.write(`error: unknown command '${cmd}'. Run 'omm help' for usage.\n`);
      process.exit(1);
  }
}

main().catch(err => {
  process.stderr.write(`error: ${err.message}\n`);
  process.exit(1);
});
