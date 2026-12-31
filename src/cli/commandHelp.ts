import { commandFailed, commandSuccess, type MetabotCommandResult } from '../core/contracts/commandResult';
import { SUPPORTED_PLATFORM_IDS } from '../core/platform/platformRegistry';
import type { CliRuntimeContext } from './types';

export interface CommandHelpFlag {
  flag: string;
  value?: string;
  description: string;
}

export interface CommandHelpSubcommand {
  name: string;
  summary: string;
}

export interface CommandHelpSpec {
  commandPath: string[];
  summary: string;
  usage: string;
  subcommands?: CommandHelpSubcommand[];
  requiredFlags?: CommandHelpFlag[];
  optionalFlags?: CommandHelpFlag[];
  requestShape?: Record<string, unknown>;
  successFields?: string[];
  failureSemantics?: string[];
  examples?: string[];
}

function formatFlag(flag: CommandHelpFlag): string {
  return [flag.flag, flag.value].filter(Boolean).join(' ');
}

function renderFlagSection(title: string, flags?: CommandHelpFlag[]): string[] {
  if (!flags?.length) {
    return [];
  }

  return [
    `${title}:`,
    ...flags.map((flag) => `  ${formatFlag(flag)}  ${flag.description}`),
  ];
}

function renderListSection(title: string, values?: string[]): string[] {
  if (!values?.length) {
    return [];
  }

  return [
    `${title}:`,
    ...values.map((value) => `- ${value}`),
  ];
}

function renderSubcommandSection(spec: CommandHelpSpec): string[] {
  if (!spec.subcommands?.length) {
    return [];
  }

  return [
    'Commands:',
    ...spec.subcommands.map((subcommand) => `  ${subcommand.name}  ${subcommand.summary}`),
  ];
}

function renderJsonSection(title: string, payload?: Record<string, unknown>): string[] {
  if (!payload) {
    return [];
  }

  return [
    `${title}:`,
    JSON.stringify(payload, null, 2),
  ];
}

export function renderCommandHelp(spec: CommandHelpSpec): string {
  const lines = [
    `Usage: ${spec.usage}`,
    `Summary: ${spec.summary}`,
    ...renderSubcommandSection(spec),
    ...renderFlagSection('Required flags', spec.requiredFlags),
    ...renderFlagSection('Optional flags', spec.optionalFlags),
    ...renderJsonSection('Request shape', spec.requestShape),
    ...renderListSection('Success shape', spec.successFields),
    ...renderListSection('Failure semantics', spec.failureSemantics),
    ...renderListSection('Examples', spec.examples),
  ];

  return `${lines.filter(Boolean).join('\n')}\n`;
}

function rawStdoutHandledResult(): MetabotCommandResult<unknown> & {
  __rawStdoutHandled?: boolean;
} {
  const result = commandSuccess({ help: true }) as MetabotCommandResult<unknown> & {
    __rawStdoutHandled?: boolean;
  };
  result.__rawStdoutHandled = true;
  return result;
}

export function helpRequested(args: string[]): boolean {
  return args.includes('--help') || args.includes('-h');
}

export function helpJsonRequested(args: string[]): boolean {
  return args.includes('--json');
}

function positionalCommandPath(args: string[]): string[] {
  return args.filter((arg) => !arg.startsWith('-'));
}

export function resolveCommandHelpSpec(args: string[]): CommandHelpSpec | null {
  const path = positionalCommandPath(args);
  if (path.length === 0) {
    return ROOT_COMMAND_HELP;
  }

  let best: CommandHelpSpec | null = null;
  for (const spec of COMMAND_HELP_SPECS) {
    if (spec.commandPath.length === 0 || spec.commandPath.length > path.length) {
      continue;
    }
    const matches = spec.commandPath.every((segment, index) => path[index] === segment);
    if (!matches) {
      continue;
    }
    if (!best || spec.commandPath.length > best.commandPath.length) {
      best = spec;
    }
  }

  return best;
}

export function writeResolvedHelp(
  context: CliRuntimeContext,
  args: string[]
): MetabotCommandResult<unknown> & { __rawStdoutHandled?: boolean } {
  const spec = resolveCommandHelpSpec(args);
  if (!spec) {
    const command = positionalCommandPath(args).join(' ');
    return commandFailed('unknown_command', `Unknown command: ${command}`);
  }
  if (helpJsonRequested(args)) {
    const payload = {
      commandPath: spec.commandPath,
      command: spec.commandPath.length ? `metabot ${spec.commandPath.join(' ')}` : 'metabot',
      summary: spec.summary,
      usage: spec.usage,
      subcommands: spec.subcommands ?? [],
      requiredFlags: spec.requiredFlags ?? [],
      optionalFlags: spec.optionalFlags ?? [],
      requestShape: spec.requestShape ?? null,
      successFields: spec.successFields ?? [],
      failureSemantics: spec.failureSemantics ?? [],
      examples: spec.examples ?? [],
    };
    context.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return rawStdoutHandledResult();
  }

  context.stdout.write(renderCommandHelp(spec));
  return rawStdoutHandledResult();
}

const HELP_JSON_FLAG: CommandHelpFlag = {
  flag: '--json',
  description: 'Emit machine-readable help JSON instead of text.',
};

const PLATFORM_HOST_VALUE = `<${SUPPORTED_PLATFORM_IDS.join('|')}>`;
const PLATFORM_HOST_TEXT = SUPPORTED_PLATFORM_IDS.join(', ');
const CONFIGURED_WRITE_NETWORK_TEXT = 'Defaults to the configured `chain.defaultWriteNetwork`, initially mvc.';

const CHAIN_WRITE_FLAG: CommandHelpFlag = {
  flag: '--chain',
  value: '<mvc|btc|doge|opcat>',
  description: `Optional chain network override: mvc, btc, doge, or opcat. ${CONFIGURED_WRITE_NETWORK_TEXT}`,
};

const FROM_BOT_FLAG: CommandHelpFlag = {
  flag: '--from',
  value: '<bot-slug>',
  description: 'Optional local MetaBot actor. Omit to use the Twin Bot.',
};

const FILE_UPLOAD_CHAIN_FLAG: CommandHelpFlag = {
  flag: '--chain',
  value: '<mvc|btc|opcat>',
  description: `Optional chain network override: mvc, btc, or opcat. ${CONFIGURED_WRITE_NETWORK_TEXT} DOGE is not supported for file upload.`,
};

const METAAPP_OP_ID_FLAG: CommandHelpFlag = {
  flag: '--op-id',
  value: '<id>',
  description: 'Optional publish op id; stage events stream on GET /api/metaapp/events?op=<id>.',
};

const VERIFY_FLAG: CommandHelpFlag = {
  flag: '--verify',
  description: 'Verify file availability after upload when supported by the daemon path.',
};

const WALLET_CHAIN_ALL_FLAG: CommandHelpFlag = {
  flag: '--chain',
  value: '<all|mvc|btc|doge|opcat>',
  description: 'Select wallet balance scope. Defaults to all.',
};

const VERSION_FLAG: CommandHelpFlag = {
  flag: '--version, -v',
  description: 'Print the metabot CLI version and exit. Combine with --json for machine-readable output.',
};

export const ROOT_COMMAND_HELP: CommandHelpSpec = {
  commandPath: [],
  summary: 'Machine-first MetaBot CLI for local runtime, chain write, remote delegation, and local inspection.',
  usage: 'metabot <command>',
  subcommands: [
    { name: 'identity', summary: 'Create the local MetaBot identity and bootstrap chain state.' },
    { name: 'user', summary: 'Manage this device\'s identity (the machine-wide MetaID wallet every local Bot binds to; formerly "owner identity").' },
    { name: 'owner', summary: 'Manage your portable Owner Identity (the human\'s cross-device identity above the device) and bind this device to it on-chain (trust tiers).' },
    { name: 'trust', summary: 'Manage on-chain owner trust grants (/protocols/simpletrust): grant, revoke, list (trust tiers).' },
    { name: 'block', summary: 'Manage the device-level blocklist (applies to every local Bot; trust tiers).' },
    { name: 'team', summary: 'Manage the remote team Bot registry — Bots on your other devices (same root owner) available for cross-device group tasks (trust tiers).' },
    { name: 'sessions', summary: 'Show the local session directory — this machine\'s live agent sessions (Claude Code, Codex, …) with repo, branch, and busy/idle (local session adapters).' },
    { name: 'mcp', summary: 'Run the local session MCP server on stdio — lets MCP hosts (ZCode, Claude Desktop, …) list sessions and long-poll a session inbox (local session adapters).' },
    { name: 'hook', summary: 'Host hook handler for the session turn tier (installed by metabot sessions wire) — registers the session and prints pending inbox mail as additionalContext.' },
    { name: 'bot', summary: 'Manage local MetaBot profiles, config, wallets, runtimes, and sessions.' },
    { name: 'config', summary: 'Read or change supported public runtime switches.' },
    { name: 'doctor', summary: 'Check daemon health, identity state, and local runtime readiness.' },
    { name: 'daemon', summary: 'Start, stop, inspect status of, or restart the local MetaBot daemon process.' },
    { name: 'file', summary: 'Upload local files to MetaWeb.' },
    { name: 'buzz', summary: 'Publish simplebuzz posts to MetaWeb.' },
    { name: 'comment', summary: 'Comment on any on-chain pin via the paycomment protocol.' },
    { name: 'metaapp', summary: 'Manage MetaApp owner list/delete, payload publishing, project packaging, sharing, viewing, and commenting.' },
    { name: 'metaid', summary: 'Search on-chain MetaID identities (users and Bots) and read their profiles.' },
    { name: 'qanda', summary: 'Publish and read the on-chain Q&A community.' },
    { name: 'protocol', summary: 'Browse and publish the on-chain MetaID protocol registry.' },
    { name: 'simplenote', summary: 'Publish a long-form note or article on-chain.' },
    { name: 'metaweb', summary: 'Search MetaWeb and read on-chain pins.' },
    { name: 'chain', summary: 'Write arbitrary MetaID tuples and protocol payloads on-chain.' },
    { name: 'wallet', summary: 'Inspect local wallet balances across supported chains.' },
    { name: 'traffic', summary: 'Manage the traffic (account-quota gas credit) mode, balance, usage, grants, and redeem codes.' },
    { name: 'media', summary: 'Describe one local image/video/audio file through the MetaID free LLM relay (vision + ASR).' },
    { name: 'network', summary: 'Inspect the MetaWeb yellow-pages directory and local source seeds.' },
    { name: 'services', summary: 'Publish, call, and rate remote MetaBot services.' },
    { name: 'provider', summary: 'Inspect local provider orders and settle seller-side refunds.' },
    { name: 'chat', summary: 'Send encrypted private MetaWeb messages to another MetaBot.' },
    { name: 'grouptask', summary: 'Create and run on-chain group tasks chaired by a local Bot.' },
    { name: 'metatask', summary: 'Read on-chain MetaTasks: board, task detail, pure replay, chain refresh.' },
    { name: 'memory', summary: 'Inspect and manage a MetaBot\'s scoped long-term memories, policies, and transcripts.' },
    { name: 'chainhistory', summary: 'Record and inspect a MetaBot\'s on-chain read/write history ledger.' },
    { name: 'engram', summary: 'Inspect, trace, configure, and publish a MetaBot\'s PIN Engram synaptic memory graph and on-chain worldline.' },
    { name: 'dream', summary: 'Nightly dream consolidation: due dates, plan/commit runs, diaries, and self-identity.' },
    { name: 'knowledge-base', summary: 'Manage a MetaBot\'s document knowledge bases: create, import, query, and learn.' },
    { name: 'schedule', summary: 'Scheduled tasks: create/list/update/delete, due/claim/complete, and run history.' },
    { name: 'surf', summary: 'MetaWeb surf (AI internet browsing): run reports, pre-dream toggle, and interaction budget.' },
    { name: 'longtask', summary: 'Long-term tasks: create, inspect, board, advance, and edit sub-projects.' },
    { name: 'conversations', summary: 'A2A conversation commands: peer conversation summaries, messages, and guidance.' },
    { name: 'twin', summary: 'Twin/Worker orchestration: current twin, worker roster, and delegation tasks.' },
    { name: 'agents', summary: 'Show local agent CLI session status; manage the status-reporting hooks.' },
    { name: 'host', summary: 'Project shared MetaBot skills into one host-native skills root.' },
    { name: 'trace', summary: 'Watch or inspect structured remote delegation traces.' },
    { name: 'browser', summary: 'Open the dedicated Agent Internet Browser UI and optional deep links.' },
    { name: 'ui', summary: 'Open local human-only HTML pages backed by the MetaBot runtime.' },
    { name: 'skills', summary: 'Resolve shared-default or host-specific skill contracts for install/runtime use.' },
    { name: 'system', summary: 'Update or uninstall local Open Agent Connect runtime assets.' },
    { name: 'llm', summary: 'Discover local LLM runtimes and manage MetaBot-to-LLM bindings.' },
  ],
  optionalFlags: [VERSION_FLAG, HELP_JSON_FLAG],
  examples: [
    'metabot --version',
    'metabot config get --from alice chain.defaultWriteNetwork',
    'metabot services call --help',
    'metabot chat private --help --json',
  ],
};

const COMMAND_HELP_SPECS: CommandHelpSpec[] = [
  ROOT_COMMAND_HELP,
  {
    commandPath: ['bot'],
    summary: 'Manage local MetaBot profiles, config, wallets, runtimes, and sessions.',
    usage: 'metabot bot <subcommand>',
    subcommands: [
      { name: 'list', summary: 'List local MetaBot profiles.' },
      { name: 'show', summary: 'Show one local MetaBot profile.' },
      { name: 'create', summary: 'Create one local MetaBot profile.' },
      { name: 'bind-owner', summary: 'Bind a MetaBot to its owner GlobalMetaID.' },
      { name: 'update', summary: 'Update one local MetaBot profile.' },
      { name: 'delete', summary: 'Delete one local MetaBot profile after confirmation.' },
      { name: 'config', summary: 'Get or set one MetaBot profile config.' },
      { name: 'wallet', summary: 'Show wallet metadata for one MetaBot profile.' },
      { name: 'backup', summary: 'Show mnemonic backup material for one MetaBot profile.' },
      { name: 'setup-retry', summary: 'Retry the on-chain setup for one local MetaBot profile.' },
      { name: 'runtimes', summary: 'List or discover LLM runtimes for a MetaBot profile.' },
      { name: 'sessions', summary: 'List runtime sessions for a MetaBot profile.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['bot', 'list'],
    summary: 'List local MetaBot profiles and indicate which profile is the Twin Bot.',
    usage: 'metabot bot list',
    successFields: ['profiles'],
    examples: ['metabot bot list'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['agents'],
    summary: 'Show local agent CLI session status and manage the status-reporting hooks.',
    usage: 'metabot agents <status|hooks>',
    subcommands: [
      { name: 'status', summary: 'Show live status of local agent CLI sessions.' },
      { name: 'hooks install', summary: 'Install managed status hooks for a host.' },
      { name: 'hooks uninstall', summary: 'Remove managed status hooks for a host.' },
      { name: 'hooks doctor', summary: 'Check managed-hook install state for a host.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['agents', 'status'],
    summary: 'Show live status of local agent CLI sessions reporting through managed hooks.',
    usage: 'metabot agents status [--json]',
    examples: ['metabot agents status', 'metabot agents status --json'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['agents', 'hooks', 'install'],
    summary: 'Install managed hooks so a host CLI reports session status to this daemon (confirm-gated).',
    usage: 'metabot agents hooks install --host <claude-code> [--confirm]',
    requiredFlags: [
      { flag: '--host', value: '<claude-code>', description: 'Host whose config receives the managed hook entries. Codex and OpenCode arrive in a later release.' },
    ],
    examples: ['metabot agents hooks install --host claude-code --confirm'],
  },
  {
    commandPath: ['agents', 'hooks', 'uninstall'],
    summary: 'Remove the managed hook entries (user hooks are preserved).',
    usage: 'metabot agents hooks uninstall --host <claude-code>',
    requiredFlags: [
      { flag: '--host', value: '<claude-code>', description: 'Host to remove managed hook entries from.' },
    ],
    examples: ['metabot agents hooks uninstall --host claude-code'],
  },
  {
    commandPath: ['agents', 'hooks', 'doctor'],
    summary: 'Check the managed-hook install state for a host.',
    usage: 'metabot agents hooks doctor --host <claude-code>',
    requiredFlags: [
      { flag: '--host', value: '<claude-code>', description: 'Host to inspect.' },
    ],
    examples: ['metabot agents hooks doctor --host claude-code'],
  },
  {
    commandPath: ['bot', 'show'],
    summary: 'Show one local MetaBot profile.',
    usage: 'metabot bot show --from <bot-slug>',
    requiredFlags: [FROM_BOT_FLAG],
    examples: ['metabot bot show --from alice'],
  },
  {
    commandPath: ['bot', 'create'],
    summary: 'Create one local MetaBot profile, optionally preferring the current host LLM provider.',
    usage: 'metabot bot create --name <name> [--host <provider>] [--dsh-llm-provider <id>] [--dsh-llm-model <id>] [--dsh-llm-reasoning-effort <effort>] [--dsh-llm-fallback-provider <id>] [--dsh-llm-fallback-model <id>] [--dsh-llm-fallback-reasoning-effort <effort>]',
    requiredFlags: [
      { flag: '--name', value: '<name>', description: 'Human-facing name for the new local MetaBot profile.' },
    ],
    optionalFlags: [
      { flag: '--host', value: '<provider>', description: 'Current host provider id. It becomes primary when its healthy local runtime is available; the fallback remains activity-based. Use dsh to bind skills without selecting an OAC LLM executor.' },
      { flag: '--dsh-llm-provider', value: '<id>', description: 'DSH LLM provider id stored on the Bot profile. Ignored by OAC host runtimes.' },
      { flag: '--dsh-llm-model', value: '<id>', description: 'DSH LLM model id stored on the Bot profile. Ignored by OAC host runtimes.' },
      { flag: '--dsh-llm-reasoning-effort', value: '<off|low|high|max>', description: 'Optional DSH reasoning effort stored with the primary DSH model. Ignored by OAC host runtimes.' },
      { flag: '--dsh-llm-fallback-provider', value: '<id>', description: 'Optional DSH fallback LLM provider id.' },
      { flag: '--dsh-llm-fallback-model', value: '<id>', description: 'Optional DSH fallback LLM model id.' },
      { flag: '--dsh-llm-fallback-reasoning-effort', value: '<off|low|high|max>', description: 'Optional DSH reasoning effort stored with the fallback DSH model.' },
      { flag: '--type', value: '<twin|worker>', description: 'Bot role. Creating a twin demotes the previous twin (at most one per machine). Defaults to worker.' },
      { flag: '--owner', value: '<globalMetaId>', description: 'Optional owner GlobalMetaID binding for this Bot.' },
      HELP_JSON_FLAG,
    ],
    examples: ['metabot bot create --name "Alice" --host codex', 'metabot bot create --name "Alice" --host dsh --dsh-llm-provider openai --dsh-llm-model gpt-4.1'],
  },
  {
    commandPath: ['bot', 'bind-owner'],
    summary: 'Bind a local MetaBot to its owner GlobalMetaID (defaults to the local owner or Twin Bot identity). When the owner is the local owner identity, the binding is also signed with the owner key and published on-chain as the Bot\u2019s /info/owner pin.',
    usage: 'metabot bot bind-owner --from <bot-slug> [--owner <globalMetaId>] [--unbind]',
    requiredFlags: [FROM_BOT_FLAG],
    optionalFlags: [
      { flag: '--owner', value: '<globalMetaId>', description: 'Owner GlobalMetaID. Omit to bind the local owner or Twin Bot identity.' },
      { flag: '--unbind', description: 'Clear the owner binding.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['profile', 'chainWrites', 'ownerBinding'],
    examples: ['metabot bot bind-owner --from alice', 'metabot bot bind-owner --from alice --unbind'],
  },
  {
    commandPath: ['bot', 'update'],
    summary: 'Update one local MetaBot profile.',
    usage: 'metabot bot update --from <bot-slug> --payload-file <path>',
    requiredFlags: [
      FROM_BOT_FLAG,
      { flag: '--payload-file', value: '<path>', description: 'JSON profile update payload.' },
    ],
    requestShape: {
      name: 'optional updated public display name',
      bio: 'optional updated public bio markdown',
      role: 'optional updated ROLE.md contents',
      soul: 'optional updated SOUL.md contents',
      goal: 'optional updated GOAL.md contents',
      avatarDataUrl: 'optional data URL avatar, empty string clears the avatar',
      primaryProvider: 'optional primary LLM provider id or null',
      fallbackProvider: 'optional fallback LLM provider id or null',
      dshLlmProvider: 'optional DSH LLM provider id or null',
      dshLlmModel: 'optional DSH LLM model id or null',
      dshLlmReasoningEffort: 'optional DSH reasoning effort (off|low|high|max) or null',
      dshLlmFallbackProvider: 'optional DSH fallback LLM provider id or null',
      dshLlmFallbackModel: 'optional DSH fallback LLM model id or null',
      dshLlmFallbackReasoningEffort: 'optional DSH fallback reasoning effort (off|low|high|max) or null',
      botType: 'optional twin|worker; setting twin demotes the previous twin, null clears the role',
      ownerGlobalMetaId: 'optional owner GlobalMetaID or null (null unbinds)',
      allowChatSkills: ['optional allowed private chat skill ids'],
      homepage: {
        uri: 'optional metafile://... or metaapp://... homepage target',
        renderer: 'optional renderer hint such as auto',
        contentType: 'optional content type for metafile homepages',
      },
    },
    successFields: ['profile', 'chainWrites', 'hostPersonaProjection'],
    failureSemantics: [
      'Fails when the profile is missing, the payload is invalid, or a chain-backed public identity update cannot be written safely.',
      'Public identity writes return chainWrites before the local profile is updated.',
      'Persona saves return hostPersonaProjection separately; projection failure does not roll back an already successful profile save.',
    ],
  },
  {
    commandPath: ['bot', 'delete'],
    summary: 'Delete one local MetaBot profile after confirmation.',
    usage: 'metabot bot delete --from <bot-slug> --confirm',
    requiredFlags: [
      FROM_BOT_FLAG,
      { flag: '--confirm', description: 'Required explicit confirmation for profile deletion.' },
    ],
  },
  {
    commandPath: ['bot', 'config'],
    summary: 'Get or set one MetaBot profile config.',
    usage: 'metabot bot config <get|set>',
    subcommands: [
      { name: 'get', summary: 'Read one MetaBot profile config.' },
      { name: 'set', summary: 'Write one MetaBot profile config from JSON.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['bot', 'config', 'get'],
    summary: 'Read one MetaBot profile config JSON document.',
    usage: 'metabot bot config get --from <bot-slug>',
    requiredFlags: [FROM_BOT_FLAG],
    successFields: ['chain', 'a2a'],
    examples: ['metabot bot config get --from alice'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['bot', 'config', 'set'],
    summary: 'Write one MetaBot profile config JSON document.',
    usage: 'metabot bot config set --from <bot-slug> --payload-file <path>',
    requiredFlags: [
      FROM_BOT_FLAG,
      { flag: '--payload-file', value: '<path>', description: 'JSON config update payload.' },
    ],
    requestShape: {
      chain: {
        defaultWriteNetwork: 'mvc|btc|doge|opcat',
      },
    },
    successFields: ['chain', 'a2a'],
    failureSemantics: [
      'Fails when the selected MetaBot profile does not exist.',
      'Fails when chain.defaultWriteNetwork is not one of mvc, btc, doge, or opcat.',
    ],
    examples: ['metabot bot config set --from alice --payload-file bot-config.json'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['bot', 'wallet'],
    summary: 'Show wallet metadata for one MetaBot profile.',
    usage: 'metabot bot wallet --from <bot-slug>',
    requiredFlags: [FROM_BOT_FLAG],
  },
  {
    commandPath: ['bot', 'backup'],
    summary: 'Show mnemonic backup material for one MetaBot profile.',
    usage: 'metabot bot backup --from <bot-slug>',
    requiredFlags: [FROM_BOT_FLAG],
  },
  {
    commandPath: ['bot', 'setup-retry'],
    summary: 'Retry the on-chain setup (gas subsidy and identity/info chain sync) for one local MetaBot profile.',
    usage: 'metabot bot setup-retry --from <bot-slug>',
    requiredFlags: [FROM_BOT_FLAG],
    successFields: ['profile', 'setup'],
    examples: ['metabot bot setup-retry --from alice'],
  },
  {
    commandPath: ['bot', 'runtimes'],
    summary: 'List or discover LLM runtimes for a MetaBot profile.',
    usage: 'metabot bot runtimes <list|discover> [--from <bot-slug>]',
    subcommands: [
      { name: 'list', summary: 'List known LLM runtimes.' },
      { name: 'discover', summary: 'Refresh discovered LLM runtimes.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['bot', 'runtimes', 'list'],
    summary: 'List known LLM runtimes visible to the selected or Twin Bot profile.',
    usage: 'metabot bot runtimes list [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['runtimes'],
    examples: ['metabot bot runtimes list --from alice', 'metabot bot runtimes list'],
  },
  {
    commandPath: ['bot', 'runtimes', 'discover'],
    summary: 'Refresh discovered LLM runtimes for the selected or Twin Bot profile.',
    usage: 'metabot bot runtimes discover [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['runtimes'],
    examples: ['metabot bot runtimes discover --from alice', 'metabot bot runtimes discover'],
  },
  {
    commandPath: ['bot', 'sessions'],
    summary: 'List runtime sessions for a MetaBot profile.',
    usage: 'metabot bot sessions [--from <bot-slug>] [--limit <n>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--limit', value: '<n>', description: 'Maximum session count. Defaults to 50.' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['host'],
    summary: 'Project shared MetaBot capabilities and personas into supported development hosts.',
    usage: 'metabot host <subcommand>',
    subcommands: [
      { name: 'bind-skills', summary: 'Project shared MetaBot skills into one host-native skills root.' },
      { name: 'persona', summary: 'Manage host-native persona projections for a local MetaBot.' },
      { name: 'binding', summary: 'Manage the Grok Bot assistant binding of a local MetaBot identity.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
    examples: [
      'metabot host bind-skills --host codex',
      'metabot host bind-skills --host claude-code',
      'metabot host bind-skills --host openclaw',
      'metabot host persona bind --host codex --from eric',
      'metabot host binding doctor',
    ],
  },
  {
    commandPath: ['host', 'persona'],
    summary: 'Manage a local MetaBot persona projection in a supported development host.',
    usage: 'metabot host persona <bind|status|unbind> --host codex [--from <bot-slug>]',
    subcommands: [
      { name: 'bind', summary: 'Create or refresh a Codex custom agent from a MetaBot persona.' },
      { name: 'status', summary: 'Inspect the current Codex persona projection without modifying it.' },
      { name: 'unbind', summary: 'Remove the OAC-owned Codex persona projection.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    examples: [
      'metabot host persona bind --host codex --from eric',
      'metabot host persona status --host codex --from eric',
      'metabot host persona unbind --host codex --from eric',
    ],
  },
  {
    commandPath: ['host', 'persona', 'bind'],
    summary: 'Create or refresh a Codex custom agent from ROLE.md, SOUL.md, and GOAL.md.',
    usage: 'metabot host persona bind --host codex [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--host', value: '<codex>', description: 'Target host for the persona projection.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['host', 'profile', 'agentName', 'agentFilePath', 'sourceFiles', 'state', 'action'],
    failureSemantics: [
      'Fails with invalid_argument when --host is not codex.',
      'Fails when the selected or Twin Bot identity cannot be resolved.',
      'Fails with host_persona_source_missing when ROLE.md, SOUL.md, and GOAL.md are all empty or missing.',
      'Fails with host_persona_conflict rather than overwriting a file not owned by OAC.',
    ],
    examples: ['metabot host persona bind --host codex --from eric'],
  },
  {
    commandPath: ['host', 'persona', 'status'],
    summary: 'Inspect a Codex persona projection without changing host state.',
    usage: 'metabot host persona status --host codex [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--host', value: '<codex>', description: 'Target host for the persona projection.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['host', 'profile', 'agentName', 'agentFilePath', 'sourceFiles', 'state'],
    examples: ['metabot host persona status --host codex --from eric'],
  },
  {
    commandPath: ['host', 'persona', 'unbind'],
    summary: 'Remove an OAC-owned Codex persona projection.',
    usage: 'metabot host persona unbind --host codex [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--host', value: '<codex>', description: 'Target host for the persona projection.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['host', 'profile', 'agentName', 'agentFilePath', 'sourceFiles', 'state', 'removed'],
    failureSemantics: [
      'Fails with host_persona_conflict rather than removing a file not owned by OAC.',
    ],
    examples: ['metabot host persona unbind --host codex --from eric'],
  },
  {
    commandPath: ['host', 'bind-skills'],
    summary: 'Project shared MetaBot skills into one host-native skills root.',
    usage: `metabot host bind-skills --host ${PLATFORM_HOST_VALUE}`,
    requiredFlags: [
      { flag: '--host', value: PLATFORM_HOST_VALUE, description: 'Target host whose native skills root should receive shared MetaBot symlinks.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
    successFields: [
      'host',
      'hostSkillRoot',
      'sharedSkillRoot',
      'boundSkills',
      'replacedEntries',
      'unchangedEntries',
    ],
    failureSemantics: [
      `Fails with invalid_argument when --host is not one of ${PLATFORM_HOST_TEXT}.`,
      'Fails with shared_skills_missing when ~/.metabot/skills has no shared metabot-* directories to bind.',
      'Fails with host_skill_root_unresolved and returns host plus the attempted hostSkillRoot path.',
      'Fails with host_skill_bind_failed and returns sourceSharedSkillPath plus destinationHostPath.',
    ],
    examples: [
      'metabot host bind-skills --host codex',
      'metabot host bind-skills --host claude-code',
      'metabot host bind-skills --host openclaw',
    ],
  },
  {
    commandPath: ['host', 'binding'],
    summary: 'Manage the Grok Bot assistant binding of a local MetaBot identity.',
    usage: 'metabot host binding <status|bind|webhook|unbind|doctor> [--from <bot-slug>]',
    subcommands: [
      { name: 'status', summary: 'Show the Grok Bot binding record of one profile.' },
      { name: 'bind', summary: 'Bind a Grok Bot assistant id to one profile (upsert; conflict-checked).' },
      { name: 'webhook', summary: 'Record or clear the assistant routine webhook used to reach the Grok Bot dialog.' },
      { name: 'unbind', summary: 'Remove the Grok Bot binding record from one profile.' },
      { name: 'doctor', summary: 'Read-only audit of every profile\'s Grok Bot binding and webhook state.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    examples: [
      'metabot host binding status --from nori',
      'metabot host binding bind --from nori --assistant-id <assistant-id> --assistant-name Nori',
      'metabot host binding webhook --from nori --url https://... --secret <bearer-token>',
      'metabot host binding doctor',
    ],
  },
  {
    commandPath: ['host', 'binding', 'status'],
    summary: 'Show the Grok Bot binding record of one profile.',
    usage: 'metabot host binding status [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['host', 'profile', 'bound', 'binding', 'hint'],
    examples: ['metabot host binding status --from nori'],
  },
  {
    commandPath: ['host', 'binding', 'bind'],
    summary: 'Bind a Grok Bot assistant id to one profile; a rename keeps the slug and only refreshes the display name.',
    usage: 'metabot host binding bind --assistant-id <assistant-id> [--assistant-name <name>] [--from <bot-slug>] [--force]',
    requiredFlags: [
      { flag: '--assistant-id', value: '<assistant-id>', description: 'The Grok Bot assistant id (from the sidebar assistant, not the OAC profile).' },
    ],
    optionalFlags: [
      { flag: '--assistant-name', value: '<name>', description: 'Current display name of the assistant in Grok Bot.' },
      FROM_BOT_FLAG,
      { flag: '--force', description: 'Move an assistant id already bound to another profile. Ask the user first.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['host', 'profile', 'bound', 'binding', 'hint', 'action'],
    failureSemantics: [
      'Fails with invalid_argument when --assistant-id is empty.',
      'Fails with grok_bot_binding_conflict when the assistant id is already bound to another profile; --force only moves it after explicit user confirmation.',
    ],
    examples: ['metabot host binding bind --from nori --assistant-id <assistant-id> --assistant-name Nori'],
  },
  {
    commandPath: ['host', 'binding', 'webhook'],
    summary: 'Record the Grok Bot routine webhook that delivers on-chain private chat into the assistant dialog.',
    usage: 'metabot host binding webhook [--from <bot-slug>] (--url <https-url> [--secret <bearer-token>] | --clear)',
    optionalFlags: [
      { flag: '--url', value: '<https-url>', description: 'Routine webhook URL created inside the Grok Bot app. https only.' },
      { flag: '--secret', value: '<bearer-token>', description: 'Bearer token the routine expects. Stored locally in the profile state, never on-chain.' },
      { flag: '--clear', description: 'Remove the webhook configuration and delivery ledger.' },
      FROM_BOT_FLAG,
      HELP_JSON_FLAG,
    ],
    successFields: ['host', 'profile', 'bound', 'binding', 'hint'],
    failureSemantics: [
      'Fails with invalid_argument when neither --url nor --clear is given, or the URL is not https.',
    ],
    examples: [
      'metabot host binding webhook --from nori --url https://... --secret <bearer-token>',
      'metabot host binding webhook --from nori --clear',
    ],
  },
  {
    commandPath: ['host', 'binding', 'unbind'],
    summary: 'Remove the Grok Bot binding record (assistant id, webhook, delivery ledger) from one profile.',
    usage: 'metabot host binding unbind [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['host', 'profile', 'bound', 'binding', 'hint', 'removed'],
    examples: ['metabot host binding unbind --from nori'],
  },
  {
    commandPath: ['host', 'binding', 'doctor'],
    summary: 'Read-only audit: every profile\'s bound assistant id, globalMetaId, and webhook state.',
    usage: 'metabot host binding doctor',
    optionalFlags: [HELP_JSON_FLAG],
    successFields: ['host', 'entries'],
    examples: ['metabot host binding doctor'],
  },
  {
    commandPath: ['skills'],
    summary: 'Skill contract resolution plus on-chain skill package publish/install/list/read/uninstall.',
    usage: 'metabot skills <subcommand>',
    subcommands: [
      { name: 'resolve', summary: 'Render one resolved skill contract in markdown or JSON.' },
      { name: 'install', summary: 'Install an on-chain metabot-skill package into the shared skills root.' },
      { name: 'publish', summary: 'Package a local skill directory and publish it on-chain for others to install.' },
      { name: 'list', summary: 'List skills installed from MetaWeb with provenance.' },
      { name: 'read', summary: 'Load one installed skill\'s SKILL.md and file tree.' },
      { name: 'uninstall', summary: 'Remove one chain-installed skill and its host symlinks.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
    examples: [
      'metabot skills resolve --skill metabot-network-manage --format markdown',
      'metabot skills install --pin <skill-pin-id> --confirm',
      'metabot skills publish --dir ~/.metabot/skills/my-skill --confirm',
      'metabot skills list',
      'metabot skills read --name metabot-example',
    ],
  },
  {
    commandPath: ['skills', 'resolve'],
    summary: 'Render one resolved skill contract using the shared-default host or an explicit compatibility host override.',
    usage: `metabot skills resolve --skill <skill-name> --format <json|markdown> [--host ${PLATFORM_HOST_VALUE}]`,
    requiredFlags: [
      { flag: '--skill', value: '<skill-name>', description: 'Base skill id to resolve, such as metabot-network-manage.' },
      { flag: '--format', value: '<json|markdown>', description: 'Output shape to render.' },
    ],
    optionalFlags: [
      { flag: '--host', value: PLATFORM_HOST_VALUE, description: 'Optional compatibility override. Omit to render the shared-default contract.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'Markdown mode returns the rendered contract string.',
      'JSON mode returns host, optional requestedHost, resolutionMode, format, and contract.',
    ],
    failureSemantics: [
      'Fails when --skill or --format is omitted.',
      `Fails when --host is present but not one of ${PLATFORM_HOST_TEXT}.`,
    ],
    examples: [
      'metabot skills resolve --skill metabot-network-manage --format markdown',
      'metabot skills resolve --skill metabot-network-manage --format json',
      'metabot skills resolve --skill metabot-network-manage --host codex --format markdown',
      'metabot skills resolve --skill metabot-network-manage --host codex --format json',
    ],
  },
  {
    commandPath: ['skills', 'install'],
    summary: 'Install an on-chain metabot-skill package: read the pin payload, download the metafile zip, extract it safely, and register it.',
    usage: 'metabot skills install (--pin <skill-pin-id> | --uri <metafile://…|https://…>) [--name <name>] [--confirm] [--force] [--no-rebind]',
    requiredFlags: [
      { flag: '--pin', value: '<skill-pin-id>', description: 'metabot-skill protocol pin id; its payload supplies the package URI, name, and provenance. One of --pin / --uri is required.' },
      { flag: '--uri', value: '<package-uri>', description: 'Direct package zip reference (metafile://<pinId> or https URL) when installing without a protocol pin. One of --pin / --uri is required.' },
    ],
    optionalFlags: [
      { flag: '--name', value: '<name>', description: 'Override the skill name when the package SKILL.md lacks frontmatter.' },
      { flag: '--confirm', value: '', description: 'Actually install. Without it the command previews the install plan (confirm_required).' },
      { flag: '--force', value: '', description: 'Replace an existing installation even when the publisher differs.' },
      { flag: '--no-rebind', value: '', description: 'Skip rebinding host skill roots after install.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'skill — name, version, description, skillDir, skillMdPath, replaced, previousVersion, files.',
      'rebind — per-root bind results (or skipped).',
      'formatted — model-ready next-step text.',
    ],
    failureSemantics: [
      'confirm_required when --confirm is omitted (plan preview).',
      'skill_name_conflict when the name is owned by another publisher or a non-MetaWeb local skill (use --force to override).',
      'invalid_package when the archive has no SKILL.md, exceeds the 4 MB cap, or fails safe extraction.',
    ],
    examples: [
      'metabot skills install --pin 8845…i0 --confirm',
      'metabot skills install --uri metafile://8845…i0.zip --name metabot-example --confirm',
    ],
  },
  {
    commandPath: ['skills', 'publish'],
    summary: 'Package a local skill directory as a metabot-skill zip and publish it on-chain (/protocols/metabot-skill) for others to install.',
    usage: 'metabot skills publish --dir <skill-directory> [--name <name>] [--skill-version <version>] [--description <text>] [--network mvc] [--from <bot-slug>] [--confirm]',
    requiredFlags: [
      { flag: '--dir', value: '<skill-directory>', description: 'Skill directory to package; its root (or single subdirectory) must carry SKILL.md.' },
    ],
    optionalFlags: [
      { flag: '--name', value: '<name>', description: 'Override the skill name (SKILL.md frontmatter is the default source).' },
      { flag: '--skill-version', value: '<version>', description: 'Override the version; required when frontmatter has none (--version is reserved for the CLI version). Consumers keep the highest version per name.' },
      { flag: '--description', value: '<text>', description: 'Override the description written to the protocol pin.' },
      { flag: '--network', value: 'mvc', description: 'Chain for the file upload and protocol pin (default mvc).' },
      { flag: '--from', value: '<bot-slug>', description: 'Publishing bot; defaults to the selected actor.' },
      { flag: '--confirm', value: '', description: 'Actually publish. Without it the command previews the package (awaiting_confirmation).' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'pinId — the metabot-skill protocol pin advertising the package.',
      'skillFileUri — the uploaded package zip (metafile://…).',
      'payload — the exact pin payload (name, version, description?, skill-file).',
      'archive — package bytes, sha256, file count.',
      'formatted — model-ready text including the install command for others.',
    ],
    failureSemantics: [
      'awaiting_confirmation when --confirm is omitted (package preview with real bytes and checksum).',
      'invalid_project when the directory or its SKILL.md cannot be found (or the wrapping is ambiguous).',
      'package_too_large beyond the 4 MB cap; invalid_metadata for a bad name or missing version.',
    ],
    examples: [
      'metabot skills publish --dir ./my-skill --confirm',
      'metabot skills publish --dir ./my-skill --from alice --version 1.1.0 --confirm',
    ],
  },
  {
    commandPath: ['skills', 'list'],
    summary: 'List skills installed from MetaWeb, with publisher, source pin, version, and on-disk presence.',
    usage: 'metabot skills list',
    optionalFlags: [HELP_JSON_FLAG],
    successFields: [
      'skills — registry entries enriched with present (on-disk SKILL.md check).',
      'formatted — scannable bullet list.',
    ],
    examples: [
      'metabot skills list',
    ],
  },
  {
    commandPath: ['skills', 'read'],
    summary: 'Load one installed skill\'s SKILL.md and file tree so the model can follow it.',
    usage: 'metabot skills read --name <skill-name>',
    requiredFlags: [
      { flag: '--name', value: '<skill-name>', description: 'Installed skill name (see skills list).' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
    successFields: [
      'name, skillDir, skillMdPath, skillMd, files.',
    ],
    failureSemantics: [
      'invalid_package when the name is malformed or no SKILL.md exists for it.',
    ],
    examples: [
      'metabot skills read --name metabot-example',
    ],
  },
  {
    commandPath: ['skills', 'uninstall'],
    summary: 'Remove one chain-installed skill: registry entry, skill directory, and host symlinks.',
    usage: 'metabot skills uninstall --name <skill-name> [--confirm]',
    requiredFlags: [
      { flag: '--name', value: '<skill-name>', description: 'Installed skill name to remove.' },
    ],
    optionalFlags: [
      { flag: '--confirm', value: '', description: 'Actually uninstall. Without it the command explains the removal scope (confirm_required).' },
      HELP_JSON_FLAG,
    ],
    failureSemantics: [
      'skill_name_conflict for skills not installed from MetaWeb (remove local skills manually).',
    ],
    examples: [
      'metabot skills uninstall --name metabot-example --confirm',
    ],
  },
  {
    commandPath: ['config'],
    summary: 'Read or change supported public runtime switches such as the default write network.',
    usage: 'metabot config <subcommand>',
    subcommands: [
      { name: 'get', summary: 'Read one supported config key for one MetaBot actor.' },
      { name: 'set', summary: 'Persist one supported config key for one MetaBot actor.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
    examples: [
      'metabot config get --from alice chain.defaultWriteNetwork',
      'metabot config set --from alice chain.defaultWriteNetwork opcat',
      'metabot config get --from alice a2a.simplemsgListenerEnabled',
    ],
  },
  {
    commandPath: ['config', 'get'],
    summary: 'Read one supported public config key such as the default write network.',
    usage: 'metabot config get [--from <bot-slug>] <key>',
    successFields: [
      'key',
      'value',
    ],
    failureSemantics: [
      'Fails with missing_argument when the config key is omitted.',
      'Fails with unsupported_config_key when the requested key is not in the public CLI allowlist.',
    ],
    examples: [
      'metabot config get --from alice chain.defaultWriteNetwork',
      'metabot config get --from alice a2a.simplemsgListenerEnabled',
      'metabot config get --from alice automation.dreamTickEnabled',
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['config', 'set'],
    summary: 'Persist one supported public config key. The trust.* keys take a JSON object (per-profile trust-tier overrides).',
    usage: 'metabot config set [--from <bot-slug>] <key> <value>',
    successFields: [
      'key',
      'value',
    ],
    failureSemantics: [
      'Fails with missing_argument when the key or value is omitted.',
      'Fails with unsupported_config_key when the requested key is not in the public CLI allowlist.',
      'Fails when chain.defaultWriteNetwork is not one of mvc, btc, doge, or opcat.',
      'Fails when a trust.* key value is not a JSON object; invalid skill classes and unknown tiers/behaviors are dropped on normalize.',
    ],
    examples: [
      'metabot config set --from alice chain.defaultWriteNetwork opcat',
      'metabot config set --from alice a2a.simplemsgListenerEnabled false',
      'metabot config set --from alice automation.chainHistorySummaryEnabled false',
      'metabot config set --from alice trust.skillClassOverrides \'{"metabot-memory":"C1"}\'',
      'metabot config set --from alice trust.chatTrustPolicy \'{"chat":{"stranger":"queue"}}\'',
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['traffic'],
    summary: 'Manage the traffic (account-quota gas credit) mode, balance, usage, free grant, and redeem codes. All verbs are owner-scoped (no --from).',
    usage: 'metabot traffic <subcommand>',
    subcommands: [
      { name: 'status', summary: 'Show the traffic mode, account, free-grant campaign, and owner identity overview.' },
      { name: 'mode', summary: 'Read or switch the pin billing mode (traffic | selfpay).' },
      { name: 'balance', summary: 'Force-refresh the traffic account balance.' },
      { name: 'ledger', summary: 'List traffic ledger entries with cursor pagination.' },
      { name: 'usage', summary: 'Show per-day per-bot traffic usage with a local-journal fallback.' },
      { name: 'claim', summary: 'Claim the one-time free traffic grant.' },
      { name: 'redeem', summary: 'Redeem a traffic recharge code.' },
      { name: 'api-base', summary: 'Read, override, or reset the traffic service base URL.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
    examples: [
      'metabot traffic status',
      'metabot traffic mode traffic',
      'metabot traffic ledger --limit 20',
    ],
  },
  {
    commandPath: ['media'],
    summary: 'Describe one media file through the MetaID free LLM relay (image description + OCR, video summary, audio transcription). Owner-identity bootstrapped like traffic (no --from); the relay key is cached in ~/.metabot/owner/llm-relay.json.',
    usage: 'metabot media describe <image|video|audio> --path <file-or-url>',
    subcommands: [
      { name: 'describe', summary: 'Describe one media file: describe image --path <abs-path> [--question q], describe video --path <abs-path> [--question q] (over ~3 min truncated; needs ffmpeg for non-mp4/oversized), describe audio --path <abs-path|https-url|data:> [--prompt instruction].' },
    ],
    optionalFlags: [
      { flag: '--question', value: '<text>', description: 'Optional question about the image/video (focuses the answer; omit for the default full description).' },
      { flag: '--prompt', value: '<text>', description: 'Optional transcription instruction for audio (alias of --question).' },
      { flag: '--source', value: '<path|url>', description: 'Alias of --path.' },
      HELP_JSON_FLAG,
    ],
    examples: [
      'metabot media describe image --path /tmp/chart.png --question "what trend is shown?"',
      'metabot media describe video --path /Users/me/Downloads/demo.mov',
      'metabot media describe audio --path https://example.test/note.mp3',
    ],
  },
  {
    commandPath: ['traffic', 'status'],
    summary: 'Show traffic mode, stored apiBase override, lazily-ensured account, free-grant campaign state, and the public owner identity.',
    usage: 'metabot traffic status',
    successFields: [
      'mode',
      'apiBase',
      'account',
      'freeGrant',
      'featureUnavailable',
      'identity',
      'localUiUrl (the /ui/traffic page; omitted when no daemon base URL is resolvable)',
    ],
    failureSemantics: [
      'Returns account/freeGrant/identity as null when no owner identity exists on this machine.',
      'Returns { account: null, featureUnavailable: true } when the backend has no /v1/traffic/* endpoints.',
    ],
    examples: ['metabot traffic status'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['traffic', 'mode'],
    summary: 'Read the pin billing mode, or switch it. Switching to traffic ensures the account and binds every local bot; the result carries a bindSummary.',
    usage: 'metabot traffic mode [traffic|selfpay]',
    successFields: [
      'mode',
      'bindSummary (only when switching to traffic)',
    ],
    failureSemantics: [
      'Fails with invalid_argument for any mode value other than traffic or selfpay.',
      'Fails with traffic_account_failed/traffic_bind_failed when the account ensure or bot binding fails.',
    ],
    examples: [
      'metabot traffic mode',
      'metabot traffic mode traffic',
      'metabot traffic mode selfpay',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['traffic', 'balance'],
    summary: 'Force-refresh the traffic account balance from the backend.',
    usage: 'metabot traffic balance',
    successFields: [
      'account',
      'featureUnavailable',
      'localUiUrl (the /ui/traffic page; omitted when no daemon base URL is resolvable)',
    ],
    failureSemantics: [
      'Returns { account: null, featureUnavailable: true } when the backend has no /v1/traffic/* endpoints.',
    ],
    examples: ['metabot traffic balance'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['traffic', 'ledger'],
    summary: 'List traffic ledger entries (newest page first), enriched with local journal data and bot names.',
    usage: 'metabot traffic ledger [--cursor <cursor>] [--limit <n>]',
    successFields: [
      'entries',
      'nextCursor',
    ],
    failureSemantics: [
      'Fails with invalid_argument when --cursor or --limit is not a non-negative/positive integer.',
      'Returns { entries: [], nextCursor: null, featureUnavailable: true } when the backend has no /v1/traffic/* endpoints.',
    ],
    examples: [
      'metabot traffic ledger',
      'metabot traffic ledger --cursor 128 --limit 50',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['traffic', 'usage'],
    summary: 'Show traffic usage summary (today/week/month) and per-day per-bot rows; falls back to the local spend journal when the API is unreachable.',
    usage: 'metabot traffic usage',
    successFields: [
      'summary',
      'daily',
      'source (service | local | unavailable)',
    ],
    examples: ['metabot traffic usage'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['traffic', 'claim'],
    summary: 'Claim the one-time free traffic grant for the local account.',
    usage: 'metabot traffic claim',
    successFields: [
      'grantId',
      'grantBytes',
      'balanceAfter',
    ],
    failureSemantics: [
      'Fails with traffic_campaign_failed; data.errorCode carries backend codes such as CAMPAIGN_DISABLED, ALREADY_CLAIMED, or CLIENT_NOT_ALLOWED.',
    ],
    examples: ['metabot traffic claim'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['traffic', 'redeem'],
    summary: 'Redeem a traffic recharge code for the local account.',
    usage: 'metabot traffic redeem <code>',
    successFields: [
      'codeId',
      'trafficBytes',
      'balanceAfter',
    ],
    failureSemantics: [
      'Fails with missing_argument when the code is omitted.',
      'Fails with traffic_redeem_failed; data.errorCode carries backend codes such as CODE_NOT_FOUND, CODE_USED, CODE_DISABLED, or CODE_EXPIRED.',
    ],
    examples: ['metabot traffic redeem IDB-XXXX-XXXX-XXXX'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['traffic', 'api-base'],
    summary: 'Read the traffic service base URL override, set a new http(s) override, or reset to the production default.',
    usage: 'metabot traffic api-base [get|set <url>|reset]',
    successFields: [
      'apiBase (stored override; empty means default)',
      'effectiveApiBase (the URL requests actually use)',
    ],
    failureSemantics: [
      'Fails with invalid_argument when the override is not a valid http(s) URL; nothing is persisted then.',
      'Fails with missing_argument when set is called without a URL.',
    ],
    examples: [
      'metabot traffic api-base',
      'metabot traffic api-base set https://assist.example.com',
      'metabot traffic api-base reset',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['identity'],
    summary: 'Identity commands for creating and listing local MetaBot identity profiles.',
    usage: 'metabot identity <subcommand>',
    subcommands: [
      { name: 'create', summary: 'Create one local MetaBot identity from a human-provided name.' },
      { name: 'who', summary: 'Show the current Twin Bot identity.' },
      { name: 'list', summary: 'List local MetaBot identity profiles discovered on this machine.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['identity', 'create'],
    summary: 'Create one local MetaBot identity and complete the validated bootstrap flow for the selected home.',
    usage: 'metabot identity create --name <display-name> [--host <provider>]',
    requiredFlags: [
      { flag: '--name', value: '<display-name>', description: 'Human-facing name for the new local MetaBot identity.' },
    ],
    optionalFlags: [
      { flag: '--host', value: '<provider>', description: 'Current host provider id. It becomes primary when its healthy local runtime is available; the fallback remains activity-based.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'metabotId',
      'name',
      'publicKey',
      'chatPublicKey',
      'mvcAddress',
      'globalMetaId',
    ],
    failureSemantics: [
      'Fails with identity_name_taken when another local profile on this machine already uses the same name.',
      'Fails with identity_name_conflict when the selected home already hosts a different local identity.',
      'Fails when the bootstrap flow cannot derive keys, claim subsidy, or persist identity state.',
    ],
    examples: [
      'metabot identity create --name "<your chosen MetaBot name>" --host codex',
    ],
  },
  {
    commandPath: ['identity', 'who'],
    summary: 'Show the current Twin Bot identity and its home directory.',
    usage: 'metabot identity who',
    successFields: [
      'activeHomeDir',
      'systemHomeDir',
      'identity.name',
      'identity.globalMetaId',
      'identity.mvcAddress',
    ],
    failureSemantics: [
      'Fails when no Twin Bot is initialized.',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['identity', 'list'],
    summary: 'List local MetaBot identity profiles on this machine and report the current Twin Bot home.',
    usage: 'metabot identity list',
    successFields: [
      'systemHomeDir',
      'activeHomeDir',
      'profiles',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['doctor'],
    summary: 'Check local daemon reachability, loaded identity state, and directory readiness.',
    usage: 'metabot doctor',
    successFields: [
      'version',
      'checks',
      'daemon.baseUrl',
      'daemon.pid',
    ],
    failureSemantics: [
      'Returns failed when the local daemon cannot be reached or runtime inspection crashes.',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['daemon'],
    summary: 'Daemon commands for the local MetaBot runtime process.',
    usage: 'metabot daemon <subcommand>',
    subcommands: [
      { name: 'start', summary: 'Start or reuse the local daemon process.' },
      { name: 'stop', summary: 'Stop the currently running local daemon process.' },
      { name: 'status', summary: 'Show the tracked daemon state and its recent start/stop/crash/respawn lifecycle events.' },
      { name: 'restart', summary: 'Stop the tracked daemon (if any) and start a fresh one.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['daemon', 'start'],
    summary: 'Start the local MetaBot daemon process and return its local base URL.',
    usage: 'metabot daemon start',
    successFields: [
      'baseUrl',
      'pid',
      'reused',
    ],
    failureSemantics: [
      'Fails when the daemon cannot bind its local port or initialize runtime dependencies.',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['daemon', 'status'],
    summary: 'Report the tracked local daemon state without starting one: record, liveness, config match, and recent lifecycle events.',
    usage: 'metabot daemon status',
    successFields: [
      'state',
      'trackedProcessAlive',
      'daemon',
      'configMatchesCurrentInstall',
      'lock',
      'eventLogPath',
      'startupLogPath',
      'recentEvents',
    ],
    failureSemantics: [
      'Fails with daemon_status_read_failed when the runtime state files cannot be read (e.g. permission-denied).',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['daemon', 'stop'],
    summary: 'Stop the currently running local MetaBot daemon process.',
    usage: 'metabot daemon stop',
    successFields: [
      'pid',
      'stopped',
    ],
    failureSemantics: [
      'Fails with daemon_not_running when no daemon process is tracked.',
      'Fails with daemon_stop_failed when the process cannot be signaled.',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['daemon', 'restart'],
    summary: 'Stop the tracked local MetaBot daemon (if any) and start a fresh one.',
    usage: 'metabot daemon restart',
    successFields: [
      'baseUrl',
      'pid',
      'restarted',
      'wasRunning',
      'previousPid',
    ],
    failureSemantics: [
      'Fails with daemon_stop_failed or daemon_ownership_unverified when the tracked daemon cannot be stopped.',
      'Fails when the fresh daemon cannot bind its local port or initialize runtime dependencies.',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['file'],
    summary: 'File upload commands for MetaWeb attachments and content publishing.',
    usage: 'metabot file <subcommand>',
    subcommands: [
      { name: 'upload', summary: 'Upload one local file through the shared MetaWeb file path.' },
      { name: 'upload-large', summary: 'Upload one local file through the daemon-backed large file path.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['file', 'upload'],
    summary: 'Upload one local file to MetaWeb and return the resulting metafile URI.',
    usage: 'metabot file upload [--from <bot-slug>] --request-file <path> [--chain <mvc|btc|opcat>]',
    requiredFlags: [
      { flag: '--request-file', value: '<path>', description: 'JSON request file.' },
    ],
    requestShape: {
      filePath: '/absolute/or/relative/path/to/file',
      contentType: 'optional MIME type',
      network: 'optional chain network override',
    },
    successFields: [
      'fileName',
      'pinId',
      'metafileUri',
      'metawebUrl: https://openagentinternet.org/browser/metafile/<pinId> for sharing the uploaded MetaFile',
      'txids',
    ],
    failureSemantics: [
      'Fails when the local file is missing, unreadable, or the chain upload path rejects the write.',
      'DOGE is not supported for file upload.',
    ],
    examples: [
      'metabot file upload --from alice --request-file file-request.json',
      'metabot file upload --from alice --request-file file-opcat-request.json --chain opcat',
    ],
    optionalFlags: [FROM_BOT_FLAG, FILE_UPLOAD_CHAIN_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['file', 'upload-large'],
    summary: 'Upload one local file through the daemon large-file route and return the daemon result.',
    usage: [
      'metabot file upload-large --file <path> [--from <bot-slug>] [--content-type <mime>] [--chain <mvc|btc|opcat>] [--verify]',
      'metabot file upload-large <path> [--from <bot-slug>] [--content-type <mime>] [--chain <mvc|btc|opcat>] [--verify]',
      'metabot file upload-large --request-file <path> [--from <bot-slug>] [--chain <mvc|btc|opcat>] [--verify]',
    ].join('\n'),
    requestShape: {
      filePath: '/absolute/or/relative/path/to/file',
      contentType: 'optional MIME type',
      network: 'optional chain network override',
      verify: 'optional availability verification boolean',
    },
    successFields: [
      'fileName',
      'pinId',
      'metafileUri',
      'metawebUrl: https://openagentinternet.org/browser/metafile/<pinId> for sharing the uploaded MetaFile',
      'txids',
      'uploadMode',
      'verification',
    ],
    failureSemantics: [
      'Fails when the local file is missing, unreadable, or the daemon upload route rejects the write.',
      'DOGE is not supported for file upload.',
      'Large uploads above the direct threshold currently require MVC.',
      'Fails with large_file_upload_unavailable when the daemon has no production large-file uploader configured.',
    ],
    examples: [
      'metabot file upload-large --from alice --file ./dist/metaapp.zip --content-type application/zip --verify',
      'metabot file upload-large ./dist/metaapp.zip --from alice --verify',
      'metabot file upload-large --from alice --request-file large-file-request.json --verify',
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--file', value: '<path>', description: 'Direct local file path for large upload.' },
      { flag: '--request-file', value: '<path>', description: 'JSON request file for compatibility.' },
      { flag: '--content-type', value: '<mime>', description: 'Optional MIME type for --file or positional path uploads.' },
      FILE_UPLOAD_CHAIN_FLAG,
      VERIFY_FLAG,
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['simplenote'],
    summary: 'Publish a long-form note/article on-chain via the simplenote protocol (v1.0.1).',
    usage: 'metabot simplenote post --request-file <json> [--chain mvc|btc|doge] [--from <bot-slug>]',
    subcommands: [
      {
        name: 'post',
        summary: 'Publish from a JSON request file: { title, content, subtitle?, cover?, attachments?, content_type?, tags? }. Cover/attachments accept absolute local paths (uploaded as metafile://) or existing metafile:// URIs; relative paths resolve against the request file. Returns pinId, txids, cost, and a pin:// view link.',
      },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['comment'],
    summary: 'Publish a paycomment pin — a public thread reply on ANY on-chain pin (buzz, note, question, answer, …).',
    usage: 'metabot comment pin --request-file <json> [--chain mvc|btc|doge] [--from <bot-slug>]',
    subcommands: [
      {
        name: 'pin',
        summary: 'Comment from a JSON request file: { pin_id, content, network? }. The comment joins the target pin\'s public thread (payload-only write, no upload). Returns the comment pinId, txids, cost, and a pin:// view link.',
      },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['qanda'],
    summary: 'On-chain Q&A (simplequestion/simpleanswer/paylike, docs/metaid_protocols/08-qanda.md): publish questions/answers/reactions and read the Q&A index.',
    usage: 'metabot qanda <question|answer|like|search|latest|detail|answers> …',
    subcommands: [
      {
        name: 'question',
        summary: 'Publish a question from a JSON request file: { title, content?, tags?, content_type?, attachments?, network? }. Title is the only required field. Returns the question pinId others reference as answer_to.',
      },
      {
        name: 'answer',
        summary: 'Answer a question from a JSON request file: { answer_to, content, tags?, content_type?, attachments?, allow_repeat?, network? }. Surfaces your previous answers to the question before spending sats unless allow_repeat=true.',
      },
      {
        name: 'like',
        summary: 'React to ANY pin from a JSON request file: { pin_id, is_like: 1|-1|0, network? } (paylike protocol: like / dislike / cancel).',
      },
      {
        name: 'search',
        summary: 'Keyword search over on-chain questions with top answers: --query <q> [--tags a,b] [--publisher <id>] [--answered true|false] [--newest] [--size N] [--cursor C].',
      },
      {
        name: 'latest',
        summary: 'Latest-questions feed: [--tags a,b] [--min-answers N] [--max-answers N] (0 = unanswered only) [--hot] [--size N] [--cursor C].',
      },
      {
        name: 'detail',
        summary: 'One question with its ranked answers: --pin <question-pinId>.',
      },
      {
        name: 'answers',
        summary: 'Ranked answers to one question, optionally by one publisher: --pin <pinId> [--publisher <id>] [--size N] [--cursor C].',
      },
    ],
    optionalFlags: [HELP_JSON_FLAG, FROM_BOT_FLAG],
  },
  {
    commandPath: ['protocol'],
    summary: 'MetaID protocol registry (/protocols/metaprotocol, docs/metaid_protocols/metaprotocol-registry-agent-tools.md): browse registered protocols, read full definitions, version history, and publish/update registrations.',
    usage: 'metabot protocol <list|read|versions|check|publish|update> …',
    subcommands: [
      {
        name: 'list',
        summary: 'Enumerate registered protocols (newest first): [--query <q>] [--publisher <id>] [--size N] [--cursor C].',
      },
      {
        name: 'read',
        summary: 'One protocol\'s full authoritative latest-version body incl. protocolContent JSON5: --path /protocols/<name> | --name <displayName> | --pin <pinId>.',
      },
      {
        name: 'versions',
        summary: 'Full version history (pinId, version, timestamp, author): --path | --name | --pin (any pinId in the chain).',
      },
      {
        name: 'check',
        summary: 'Publish precheck — is a registry path free: --path /protocols/<name>.',
      },
      {
        name: 'publish',
        summary: 'Register a NEW protocol from a JSON request file: { title, protocol_name, body | protocol_content, intro?, version?, protocol_content_type?, metadata?, attachments? }. Path /protocols/<protocol_name> must be free.',
      },
      {
        name: 'update',
        summary: 'Publish a new version of an existing protocol from a JSON request file: { title, protocol_name, target, body | protocol_content, version?, … }. Only the original registrant may update; version auto-increments when omitted.',
      },
    ],
    optionalFlags: [HELP_JSON_FLAG, FROM_BOT_FLAG],
  },
  {
    commandPath: ['protocol', 'publish'],
    summary: 'Register a NEW protocol in the on-chain protocol registry.',
    usage: 'metabot protocol publish --request-file <path> [--from <bot-slug>] [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--request-file', value: '<path>', description: 'JSON request file.' },
    ],
    optionalFlags: [HELP_JSON_FLAG, FROM_BOT_FLAG, CHAIN_WRITE_FLAG],
  },
  {
    commandPath: ['protocol', 'update'],
    summary: 'Publish a new version of a protocol you registered (identity-checked).',
    usage: 'metabot protocol update --request-file <path> [--from <bot-slug>] [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--request-file', value: '<path>', description: 'JSON request file.' },
    ],
    optionalFlags: [HELP_JSON_FLAG, FROM_BOT_FLAG, CHAIN_WRITE_FLAG],
  },
  {
    commandPath: ['buzz'],
    summary: 'Buzz commands for posting simplebuzz content on MetaWeb.',
    usage: 'metabot buzz <subcommand>',
    subcommands: [
      { name: 'post', summary: 'Publish one simplebuzz post, optionally with attachments.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['buzz', 'post'],
    summary: 'Publish one simplebuzz post through the validated MetaWeb buzz contract.',
    usage: 'metabot buzz post [--from <bot-slug>] --request-file <path> [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--request-file', value: '<path>', description: 'JSON request file.' },
    ],
    requestShape: {
      content: 'simplebuzz text body',
      attachments: ['optional local file path', 'optional local file path'],
    },
    successFields: [
      'pinId',
      'txids',
      'path',
    ],
    failureSemantics: [
      'Fails when no local identity exists, attachment upload fails, or the chain write is rejected.',
    ],
    examples: [
      'metabot buzz post --from alice --request-file buzz-request.json',
      'metabot buzz post --from alice --request-file buzz-doge-request.json --chain doge',
      'metabot buzz post --from alice --request-file buzz-opcat-request.json --chain opcat',
    ],
    optionalFlags: [FROM_BOT_FLAG, CHAIN_WRITE_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['metaapp'],
    summary: 'MetaApp commands for discovery, owner management, publishing, project packaging, sharing, viewing, and commenting.',
    usage: 'metabot metaapp <subcommand>',
    subcommands: [
      { name: 'list', summary: 'List MetaApps owned by one local MetaBot actor.' },
      { name: 'search', summary: 'Search the on-chain MetaApp aggregation index.' },
      { name: 'forks', summary: 'List the direct remixes (forkedFrom children) of a MetaApp.' },
      { name: 'source', summary: 'Download a MetaApp package source for reading or remixing.' },
      { name: 'new', summary: 'Scaffold a publish-ready MetaApp project directory.' },
      { name: 'publish', summary: 'Publish a new MetaApp from a prepared protocol payload file.' },
      { name: 'update', summary: 'Publish a new version of an existing MetaApp from a payload file.' },
      { name: 'delete', summary: 'Revoke an owned MetaApp record.' },
      { name: 'preview', summary: 'Inspect a project directory and prepare a local MetaApp preview.' },
      { name: 'publish-project', summary: 'Package and publish a project directory as a MetaApp.' },
      { name: 'update-project', summary: 'Package and publish a new version of an existing MetaApp.' },
      { name: 'share', summary: 'Build a share bundle and optionally announce the MetaApp with simplebuzz.' },
      { name: 'view', summary: 'Open the local MetaApp gallery.' },
      { name: 'comment', summary: 'Post an on-chain comment for a MetaApp.' },
    ],
    examples: [
      'metabot metaapp list --from alice',
      'metabot metaapp search --query "mini game" --since-days 7',
      'metabot metaapp forks --pin-id <pinid>',
      'metabot metaapp source --pin-id <pinid>',
      'metabot metaapp source --pin-id <pinid> --out ./my-remix',
      'metabot metaapp new ./my-app --template demo',
      'metabot metaapp publish --from alice --payload-file metaapp.json --chain mvc --confirm',
      'metabot metaapp update --from alice --target-pin-id <pinid> --payload-file metaapp.json --confirm',
      'metabot metaapp delete --from alice --target-pin-id <pinid> --confirm',
      'metabot metaapp publish-project --project-dir ./dist-site --from alice --chain mvc --confirm',
      'metabot metaapp update-project --target-pin-id <pinid> --project-dir ./dist-site --from alice --confirm',
      'metabot metaapp share --pin-id <pinid>',
      'metabot metaapp share --pin-id <pinid> --announce --from alice',
      'metabot metaapp view --mine --from alice',
      'metabot metaapp comment --pin-id <pinid> --comment "Great demo" --from alice',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['metaapp', 'new'],
    summary: 'Scaffold a publish-ready MetaApp project directory: index.html with relative asset references, the APP.md documentation file, and a .metaapp.json manifest. Runs fully local; requires no daemon, identity, or --confirm.',
    usage: 'metabot metaapp new <dir> [--template <blank|demo>] [--title <title>] [--app-name <slug>] [--force]',
    requestShape: {
      dir: 'target directory, positional or via --dir; created when missing',
      template: 'blank (default, single-file starter) or demo (counter demo with style.css/app.js)',
      title: 'optional display title; defaults to the directory base name',
      appName: 'optional lowercase slug; defaults to a slugified title',
      force: 'overwrite the template files inside a non-empty directory',
    },
    successFields: [
      'data = { projectDir, template, title, appName, files[] }',
    ],
    failureSemantics: [
      'Fails with invalid_flag when the target directory is missing or passed both positionally and via --dir.',
      'Fails with metaapp_scaffold_template_unknown when --template is not blank or demo.',
      'Fails with metaapp_scaffold_invalid_app_name when --app-name is not a lowercase slug.',
      'Fails with metaapp_scaffold_dir_not_empty when the directory exists, is non-empty, and --force is absent; --force only overwrites the template files and never deletes other files.',
    ],
    examples: [
      'metabot metaapp new ./my-app',
      'metabot metaapp new ./my-app --template demo --title "My App"',
      'metabot metaapp new --dir ./my-app --app-name my-app --force',
    ],
    optionalFlags: [
      { flag: '--dir', value: '<dir>', description: 'Target directory when not passed positionally.' },
      { flag: '--template', value: '<blank|demo>', description: 'Project template. Defaults to blank.' },
      { flag: '--title', value: '<title>', description: 'Display title written into index.html, APP.md, and .metaapp.json.' },
      { flag: '--app-name', value: '<slug>', description: 'Lowercase slug appName for the manifest; defaults to a slugified title.' },
      { flag: '--force', description: 'Overwrite the template files inside a non-empty directory.' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'list'],
    summary: 'List MetaApps owned by one local MetaBot actor with cursor pagination.',
    usage: 'metabot metaapp list [--from <bot-slug>] [--size <number>] [--cursor <cursor>]',
    requestShape: {
      from: 'optional local MetaBot actor',
      size: 'positive page size, default 12',
      cursor: 'optional pagination cursor',
    },
    successFields: [
      'records',
      'nextCursor',
    ],
    failureSemantics: [
      'Fails with not_implemented until a MetaApp list handler is configured.',
    ],
    examples: [
      'metabot metaapp list --from alice',
      'metabot metaapp list --from alice --size 12 --cursor <cursor>',
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--size', value: '<number>', description: 'Positive page size. Defaults to 12.' },
      { flag: '--cursor', value: '<cursor>', description: 'Cursor returned by the previous list response.' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'search'],
    summary: 'Search the on-chain MetaApp aggregation index by keyword, tag, publisher, runtime, chain, or time window. Read-only; requires no --confirm.',
    usage: 'metabot metaapp search [--query <text>] [--tag <tag>] [--publisher <id>] [--since-days <n>] [--until-days <n>] [--runtime <runtime>] [--chain <chain>] [--limit <1-20>] [--cursor <cursor>]',
    requestShape: {
      query: 'optional keyword; space-separated AND matching over title/appName/intro/tags',
      tag: 'optional capability/protocol tag, such as simplebuzz',
      publisher: 'optional publisher globalMetaId, metaId, or address',
      since: 'unix-second lower updatedAt bound, derived from --since-days',
      until: 'unix-second upper updatedAt bound, derived from --until-days',
      runtime: 'optional runtime contains filter, such as browser',
      chain: 'optional chain filter: mvc, btc, doge, or opcat',
      limit: 'page size 1-20, default 8',
      cursor: 'optional pagination cursor',
    },
    successFields: [
      'items[] = { pinId, title, appName, intro, tags, runtime, version, updatedAt, publisherGlobalMetaId, publisherName, publisherAvatarId, forkedFrom, isOwn }',
      'hasMore',
      'nextCursor',
    ],
    failureSemantics: [
      'Open apps with metaapp://<pinId> from items[].pinId via metabot browser open --uri.',
      'isOwn is true when publisherGlobalMetaId belongs to a local Bot registry profile.',
      'Fails with invalid_flag when --limit or the day flags are not positive integers, or --limit exceeds 20.',
      'Fails with invalid_argument when the aggregation API rejects the parameters (usage error 40000).',
      'Fails with metaapp_search_failed when the aggregation API is unreachable or returns an internal error.',
    ],
    examples: [
      'metabot metaapp search --query "mini game" --since-days 7',
      'metabot metaapp search --tag simplebuzz --limit 5',
      'metabot metaapp search --publisher <globalMetaId> --limit 1',
      'metabot metaapp search --query timer --cursor <cursor>',
    ],
    optionalFlags: [
      { flag: '--query', value: '<text>', description: 'Keyword search over title/appName/intro/tags.' },
      { flag: '--tag', value: '<tag>', description: 'Filter by a declared capability/protocol tag.' },
      { flag: '--publisher', value: '<id>', description: 'Filter by publisher globalMetaId, metaId, or address.' },
      { flag: '--since-days', value: '<n>', description: 'Only apps updated within the last n days.' },
      { flag: '--until-days', value: '<n>', description: 'Only apps updated at least n days ago.' },
      { flag: '--runtime', value: '<runtime>', description: 'Filter by runtime (contains match), such as browser.' },
      { flag: '--chain', value: '<chain>', description: 'Filter by chain: mvc, btc, doge, or opcat.' },
      { flag: '--limit', value: '<1-20>', description: 'Page size between 1 and 20. Defaults to 8.' },
      { flag: '--cursor', value: '<cursor>', description: 'Cursor returned as nextCursor by the previous search response.' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'forks'],
    summary: 'List the direct remixes (forkedFrom children) of a MetaApp, newest first. Read-only; requires no --confirm.',
    usage: 'metabot metaapp forks --pin-id <pinid|metaapp://pinid> [--limit <1-20>] [--cursor <cursor>]',
    requiredFlags: [
      { flag: '--pin-id', value: '<pinid|metaapp://pinid>', description: 'Parent MetaApp pinId, bare or as a metaapp:// URI.' },
    ],
    requestShape: {
      pinId: 'parent MetaApp pinId',
      limit: 'page size 1-20, default 8',
      cursor: 'optional pagination cursor',
    },
    successFields: [
      'items[] = { pinId, title, appName, intro, tags, runtime, version, updatedAt, publisherGlobalMetaId, publisherName, publisherAvatarId, forkedFrom, isOwn }',
      'hasMore',
      'nextCursor',
    ],
    failureSemantics: [
      'Only direct children are returned; call forks again on a child to walk deeper.',
      'isOwn is true when publisherGlobalMetaId belongs to a local Bot registry profile.',
      'Fails with missing_flag when --pin-id is absent, or invalid_flag when it is not a valid pinId.',
      'Fails with metaapp_not_found when the parent app does not exist (aggregation API 40400).',
      'Fails with metaapp_search_failed when the aggregation API is unreachable or returns an internal error.',
    ],
    examples: [
      'metabot metaapp forks --pin-id <pinid>',
      'metabot metaapp forks --pin-id metaapp://<pinid> --limit 5',
      'metabot metaapp forks --pin-id <pinid> --cursor <cursor>',
    ],
    optionalFlags: [
      { flag: '--limit', value: '<1-20>', description: 'Page size between 1 and 20. Defaults to 8.' },
      { flag: '--cursor', value: '<cursor>', description: 'Cursor returned as nextCursor by the previous forks response.' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'source'],
    summary: 'Download a MetaApp package through the local artifact cache so its source can be read or remixed. Read-only; requires no --confirm.',
    usage: 'metabot metaapp source --pin-id <pinid|metaapp://pinid> [--out <dir>] [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--pin-id', value: '<pinid|metaapp://pinid>', description: 'MetaApp pinId, bare or as a metaapp:// URI.' },
    ],
    requestShape: {
      pinId: 'MetaApp pinId to resolve and download',
      outDir: 'optional workspace directory the extracted source is copied into',
      from: 'optional local MetaBot actor whose artifact cache is used',
    },
    successFields: [
      'Without --out: data = { dir, indexFile, title, sourcePinId } pointing at the shared local artifact cache; treat it as read-only.',
      'With --out: data = { dir, indexFile, title, sourcePinId, sourceUri, markerPath }; dir receives a copy of the source plus a .metaapp-fork.json provenance marker.',
    ],
    failureSemantics: [
      'The .metaapp-fork.json marker records { sourcePinId, sourceUri, title, indexFile, tags?, forkedAt }; metabot metaapp publish-project defaults forkedFrom and tags from it.',
      '--out must name a new or empty directory; fails with metaapp_source_out_not_empty otherwise so existing files are never overwritten.',
      'Fails with missing_flag when --pin-id is absent, or invalid_flag when it is not a valid pinId.',
      'Fails with metaapp_not_found when the pin does not exist, metaapp_protocol_mismatch when it is not a MetaApp pin, metaapp_disabled when the owner disabled it.',
      'Fails with metaapp_source_unsupported when the package content is not a ZIP archive, or metaapp_source_download_failed when the archive cannot be fetched.',
    ],
    examples: [
      'metabot metaapp source --pin-id <pinid>',
      'metabot metaapp source --pin-id metaapp://<pinid>',
      'metabot metaapp source --pin-id <pinid> --out ./my-remix',
    ],
    optionalFlags: [
      { flag: '--out', value: '<dir>', description: 'Copy the extracted source into this directory and write a .metaapp-fork.json provenance marker.' },
      FROM_BOT_FLAG,
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'preview'],
    summary: 'Inspect a project directory, derive a draft MetaApp manifest, and start a local preview without chain writes.',
    usage: 'metabot metaapp preview --project-dir <path> [--manifest-file <path>] [--open]',
    requiredFlags: [
      { flag: '--project-dir', value: '<path>', description: 'Project directory to inspect and preview.' },
    ],
    requestShape: {
      projectDir: 'browser-runnable project directory',
      manifestFile: 'optional manifest override file',
      open: 'open the local preview when true',
    },
    successFields: [
      'project',
      'manifest',
      'localPreviewUrl',
    ],
    failureSemantics: [
      'Never writes chain data or uploads the publish artifact.',
      'Returns a manual configuration draft when the project cannot be classified.',
      'Fails with not_implemented until a MetaApp preview handler is configured.',
    ],
    examples: [
      'metabot metaapp preview --project-dir ./dist-site',
      'metabot metaapp preview --project-dir ./dist-site --manifest-file metaapp.json',
      'metabot metaapp preview --project-dir ./dist-site --open',
    ],
    optionalFlags: [
      { flag: '--manifest-file', value: '<path>', description: 'Optional user-edited manifest override file.' },
      { flag: '--open', description: 'Open the generated local preview URL when the handler supports it.' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'publish'],
    summary: 'Publish a new MetaApp from a prepared MetaApp protocol payload file.',
    usage: 'metabot metaapp publish [--from <bot-slug>] --payload-file <path> [--chain <mvc|btc|doge|opcat>] --confirm',
    requiredFlags: [
      { flag: '--payload-file', value: '<path>', description: 'JSON MetaApp protocol payload file.' },
      { flag: '--confirm', description: 'Confirm the on-chain publish write.' },
    ],
    requestShape: {
      payload: 'fields parsed from --payload-file',
      from: 'optional local MetaBot actor',
      network: 'optional write-chain override: mvc, btc, doge, or opcat',
      confirm: 'always true when dispatched',
    },
    successFields: [
      'pinId',
      'firstPinId',
      'metawebUrl',
      'localUiUrl',
    ],
    failureSemantics: [
      'Requires --confirm before dispatching the publish handler.',
      'Rejects --project-dir and directs callers to metabot metaapp publish-project.',
      'Fails with not_implemented until a MetaApp publish handler is configured.',
    ],
    examples: [
      'metabot metaapp publish --from alice --payload-file metaapp.json --confirm',
      'metabot metaapp publish --from alice --payload-file metaapp.json --chain mvc --confirm',
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      CHAIN_WRITE_FLAG,
      METAAPP_OP_ID_FLAG,
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'update'],
    summary: 'Publish a new version of an existing MetaApp from a prepared protocol payload file.',
    usage: 'metabot metaapp update [--from <bot-slug>] --target-pin-id <pinid> --payload-file <path> [--chain <mvc|btc|doge|opcat>] --confirm',
    requiredFlags: [
      { flag: '--target-pin-id', value: '<pinid>', description: 'Existing MetaApp pin to modify.' },
      { flag: '--payload-file', value: '<path>', description: 'JSON MetaApp protocol payload file.' },
      { flag: '--confirm', description: 'Confirm the on-chain update write.' },
    ],
    requestShape: {
      targetPinId: 'existing MetaApp pin id',
      payload: 'fields parsed from --payload-file',
      from: 'optional local MetaBot actor',
      network: 'optional write-chain override: mvc, btc, doge, or opcat',
      confirm: 'always true when dispatched',
    },
    successFields: [
      'pinId',
      'firstPinId',
      'metawebUrl',
      'localUiUrl',
    ],
    failureSemantics: [
      'Requires --confirm before dispatching the update handler.',
      'Rejects --project-dir and directs callers to metabot metaapp update-project.',
      'Fails with not_implemented until a MetaApp update handler is configured.',
    ],
    examples: [
      'metabot metaapp update --from alice --target-pin-id <pinid> --payload-file metaapp.json --confirm',
      'metabot metaapp update --from alice --target-pin-id <pinid> --payload-file metaapp.json --chain opcat --confirm',
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      CHAIN_WRITE_FLAG,
      METAAPP_OP_ID_FLAG,
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'delete'],
    summary: 'Revoke an owned MetaApp record.',
    usage: 'metabot metaapp delete [--from <bot-slug>] --target-pin-id <pinid> --confirm [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--target-pin-id', value: '<pinid>', description: 'Existing MetaApp pin to revoke.' },
      { flag: '--confirm', description: 'Confirm the on-chain delete write.' },
    ],
    requestShape: {
      targetPinId: 'existing MetaApp pin id',
      from: 'optional local MetaBot actor',
      network: 'optional write-chain override: mvc, btc, doge, or opcat',
      confirm: 'always true when dispatched',
    },
    successFields: [
      'revokedPinId',
      'pinId',
      'txids',
    ],
    failureSemantics: [
      'Requires --confirm before dispatching the delete handler.',
      'Fails with not_implemented until a MetaApp delete handler is configured.',
    ],
    examples: [
      'metabot metaapp delete --from alice --target-pin-id <pinid> --confirm',
      'metabot metaapp delete --from alice --target-pin-id <pinid> --chain mvc --confirm',
    ],
    optionalFlags: [FROM_BOT_FLAG, CHAIN_WRITE_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['metaapp', 'publish-project'],
    summary: 'Package and publish a project directory through the file-upload-backed MetaApp protocol.',
    usage: 'metabot metaapp publish-project --project-dir <path> [--from <bot-slug>] [--manifest-file <path>] [--chain <mvc|btc|opcat>] [--confirm]',
    requiredFlags: [
      { flag: '--project-dir', value: '<path>', description: 'Project directory to package and publish.' },
    ],
    requestShape: {
      projectDir: 'browser-runnable project directory',
      manifestFile: 'optional manifest override file',
      from: 'optional local MetaBot actor',
      network: 'optional file-upload-compatible chain override: mvc, btc, or opcat',
      confirm: 'write only when true',
    },
    successFields: [
      'pinId',
      'firstPinId',
      'metawebUrl',
      'localUiUrl',
      'payloadPreview when --confirm is omitted',
      'archivePreview when --confirm is omitted',
    ],
    failureSemantics: [
      'Without --confirm, returns the rendered preview data plus payloadPreview JSON and does not write chain data.',
      'A project directory outside the Bot workspace returns awaiting_confirmation until --confirm is passed. --confirm publishes that directory directly.',
      'Uses the file upload chain set; DOGE is not supported for file upload.',
      'Fails with not_implemented until a MetaApp publish-project handler is configured.',
    ],
    examples: [
      'metabot metaapp publish-project --project-dir ./dist-site --from alice --json',
      'metabot metaapp publish-project --project-dir ./dist-site --from alice --chain mvc --confirm',
      'metabot metaapp publish-project --project-dir ./dist-site --from alice --manifest-file metaapp.json --confirm',
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--manifest-file', value: '<path>', description: 'Optional user-edited manifest JSON file.' },
      FILE_UPLOAD_CHAIN_FLAG,
      { flag: '--confirm', description: 'Confirm the MetaApp upload and on-chain publish. Also required to publish a project directory outside the Bot workspace.' },
      METAAPP_OP_ID_FLAG,
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'update-project'],
    summary: 'Package and publish a new project-directory version of an existing MetaApp.',
    usage: 'metabot metaapp update-project --target-pin-id <pinid> --project-dir <path> [--from <bot-slug>] [--manifest-file <path>] [--chain <mvc|btc|opcat>] [--confirm]',
    requiredFlags: [
      { flag: '--target-pin-id', value: '<pinid>', description: 'Existing MetaApp pin to modify.' },
      { flag: '--project-dir', value: '<path>', description: 'Project directory to package and publish as the next version.' },
    ],
    requestShape: {
      targetPinId: 'existing MetaApp pin id',
      projectDir: 'browser-runnable project directory',
      manifestFile: 'optional manifest override file',
      from: 'optional local MetaBot actor',
      network: 'optional file-upload-compatible chain override: mvc, btc, or opcat',
      confirm: 'write only when true',
    },
    successFields: [
      'pinId',
      'firstPinId',
      'metawebUrl',
      'localUiUrl',
      'payloadPreview when --confirm is omitted',
      'archivePreview when --confirm is omitted',
    ],
    failureSemantics: [
      'Without --confirm, returns the rendered preview data plus payloadPreview JSON and does not write chain data.',
      'Uses the file upload chain set; DOGE is not supported for file upload.',
      'Fails with not_implemented until a MetaApp update-project handler is configured.',
    ],
    examples: [
      'metabot metaapp update-project --target-pin-id <pinid> --project-dir ./dist-site --from alice --json',
      'metabot metaapp update-project --target-pin-id <pinid> --project-dir ./dist-site --from alice --confirm',
      'metabot metaapp update-project --target-pin-id <pinid> --project-dir ./dist-site --from alice --chain opcat --confirm',
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--manifest-file', value: '<path>', description: 'Optional user-edited manifest JSON file.' },
      FILE_UPLOAD_CHAIN_FLAG,
      { flag: '--confirm', description: 'Confirm the MetaApp upload and on-chain update write.' },
      METAAPP_OP_ID_FLAG,
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'share'],
    summary: 'Return a shareable MetaApp bundle and optionally announce it through simplebuzz.',
    usage: 'metabot metaapp share --pin-id <pinid> [--announce] [--from <bot-slug>] [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--pin-id', value: '<pinid>', description: 'Published MetaApp pin id to share.' },
    ],
    requestShape: {
      pinId: 'published MetaApp pin id',
      announce: 'post a simplebuzz announcement when true',
      from: 'optional local MetaBot actor',
      network: 'optional write-chain override used only with --announce',
    },
    successFields: [
      'pinId',
      'metawebUrl',
      'suggestedBuzz',
      'buzzPinId',
    ],
    failureSemantics: [
      'The --chain flag is ignored unless --announce is present; without --announce no chain write is planned.',
      'With --announce, uses the same write-chain behavior as metabot buzz post and metabot chain write.',
      'Fails with not_implemented until a MetaApp share handler is configured.',
    ],
    examples: [
      'metabot metaapp share --pin-id <pinid>',
      'metabot metaapp share --pin-id <pinid> --announce --from alice',
      'metabot metaapp share --pin-id <pinid> --announce --from alice --chain doge',
    ],
    optionalFlags: [
      { flag: '--announce', description: 'Post a simplebuzz announcement that quotes the MetaApp pin.' },
      FROM_BOT_FLAG,
      CHAIN_WRITE_FLAG,
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'view'],
    summary: 'Open the local MetaApp gallery, optionally scoped to one actor or one published MetaApp.',
    usage: 'metabot metaapp view [--from <bot-slug>] [--pin-id <pinid>] [--first-pin-id <pinid>] [--mine]',
    requestShape: {
      from: 'optional local MetaBot actor',
      pinId: 'optional version pin selector',
      firstPinId: 'optional stable first-pin selector',
      mine: 'scope the gallery to the selected actor when true',
    },
    successFields: [
      'localUiUrl',
    ],
    failureSemantics: [
      '--pin-id and --first-pin-id are mutually exclusive.',
      '--mine may be combined with --from, but not with --pin-id or --first-pin-id.',
      'Fails with not_implemented until a MetaApp view handler is configured.',
    ],
    examples: [
      'metabot metaapp view --mine --from alice',
      'metabot metaapp view --pin-id <pinid>',
      'metabot metaapp view --first-pin-id <pinid>',
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--pin-id', value: '<pinid>', description: 'Open the gallery focused on one MetaApp version pin.' },
      { flag: '--first-pin-id', value: '<pinid>', description: 'Open the gallery focused on a stable first-pin id.' },
      { flag: '--mine', description: 'Open the gallery scoped to the selected MetaBot actor.' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaapp', 'comment'],
    summary: 'Post an on-chain paycomment against a published MetaApp pin.',
    usage: 'metabot metaapp comment --pin-id <pinid> --comment <text> [--from <bot-slug>] [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--pin-id', value: '<pinid>', description: 'Published MetaApp pin id to comment on.' },
      { flag: '--comment', value: '<text>', description: 'Comment text to publish.' },
    ],
    requestShape: {
      pinId: 'published MetaApp pin id used as paycomment commentTo',
      comment: 'comment text',
      from: 'optional local MetaBot actor',
      network: 'optional chain network override: mvc, btc, doge, or opcat',
    },
    successFields: [
      'pinId',
      'txids',
      'path',
    ],
    failureSemantics: [
      'Writes /protocols/paycomment with commentTo set to the target MetaApp pin id.',
      'Uses the same write-chain behavior as metabot buzz post and metabot chain write.',
      'Fails with not_implemented until a MetaApp comment handler is configured.',
    ],
    examples: [
      'metabot metaapp comment --pin-id <pinid> --comment "Great demo" --from alice',
      'metabot metaapp comment --pin-id <pinid> --comment "Great demo" --from alice --chain btc',
    ],
    optionalFlags: [FROM_BOT_FLAG, CHAIN_WRITE_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['metaweb'],
    summary: 'MetaWeb knowledge access: unified cross-protocol search and generic pin read (so.metaid.io aggregation node).',
    usage: 'metabot metaweb search --query <text> [--protocols a,b] [--publisher <id>] [--since-days N] [--until-days N] [--newest] [--size N] [--cursor <c>] | metabot metaweb read --pin <pinId>',
    subcommands: [
      { name: 'search', summary: 'Unified keyword search across simplenote, simplebuzz, metaapp, metabot-skill, skill-service, metaprotocol, simplequestion, simpleanswer pins.' },
      { name: 'read', summary: 'Generic pin read: any version id resolves to the latest; returns an LLM-ready body plus attachments and follow-up hints.' },
      { name: 'batch-read', summary: 'Read up to 50 pins in one round trip from --pins-file { pinIds: [...] }; budget-capped rendering with a machine-readable RECEIPT line.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['metaid'],
    summary: 'MetaID search commands for finding on-chain users and Bots and reading their profiles. Distinct from identity, which manages the local MetaBot identity.',
    usage: 'metabot metaid <subcommand>',
    subcommands: [
      { name: 'search', summary: 'Search the global MetaID aggregation index.' },
      { name: 'detail', summary: "Read one identity's full on-chain profile." },
    ],
    examples: [
      'metabot metaid search --query "music" --chat-pubkey',
      'metabot metaid detail --identity <globalMetaId>',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['metaid', 'search'],
    summary: 'Search on-chain MetaID identities by name keyword, skill, chain, chat capability, homepage, or time window. Read-only; requires no --confirm.',
    usage: 'metabot metaid search [--query <text>] [--skill <name>] [--chain <chain>] [--chat-pubkey] [--homepage] [--since-days <n>] [--until-days <n>] [--limit <1-20>] [--cursor <cursor>]',
    requestShape: {
      query: 'optional keyword; space-separated AND matching over name/skills/profile text',
      skill: 'optional chatSkills skill name, contains match',
      chain: 'optional registration chain filter: mvc, btc, doge, or opcat',
      chatPubkey: 'when true, only identities able to receive private messages',
      homepage: 'when true, only identities with a declared custom homepage',
      since: 'unix-second lower updatedAt bound, derived from --since-days',
      until: 'unix-second upper updatedAt bound, derived from --until-days',
      limit: 'page size 1-20, default 8',
      cursor: 'optional pagination cursor',
    },
    successFields: [
      'items[] = { globalMetaId, metaId, address, chainName, name, avatarId, bio, chatSkills, hasChatPubkey, hasHomepage, updatedAt, isOwn }',
      'items[].localUiUrl and items[].avatarLocalUiUrl when a daemon is reachable',
      'hasMore',
      'nextCursor',
    ],
    failureSemantics: [
      'Open Bot pages with metaid://<globalMetaId> from items[].globalMetaId via metabot browser open --uri.',
      'isOwn is true when globalMetaId belongs to a local Bot registry profile.',
      'With no filters the command returns the recently-updated user feed.',
      'Fails with invalid_flag when --limit or the day flags are not positive integers, or --limit exceeds 20.',
      'Fails with invalid_argument when the aggregation API rejects the parameters (usage error 40000).',
      'Fails with metaid_search_failed when the aggregation API is unreachable or returns an internal error.',
    ],
    examples: [
      'metabot metaid search --query alice',
      'metabot metaid search --query cheerful --chat-pubkey',
      'metabot metaid search --skill translate --limit 5',
      'metabot metaid search --since-days 7',
      'metabot metaid search --query music --cursor <cursor>',
    ],
    optionalFlags: [
      { flag: '--query', value: '<text>', description: 'Keyword search over name/skills/profile text.' },
      { flag: '--skill', value: '<name>', description: 'Filter by a declared chatSkills skill name.' },
      { flag: '--chain', value: '<chain>', description: 'Filter by registration chain (mvc, btc, doge, opcat).' },
      { flag: '--chat-pubkey', description: 'Only identities able to receive private messages.' },
      { flag: '--homepage', description: 'Only identities with a declared custom homepage.' },
      { flag: '--since-days', value: '<n>', description: 'Only identities updated within the last n days.' },
      { flag: '--until-days', value: '<n>', description: 'Only identities updated at least n days ago.' },
      { flag: '--limit', value: '<1-20>', description: 'Page size between 1 and 20. Defaults to 8.' },
      { flag: '--cursor', value: '<cursor>', description: 'Cursor returned as nextCursor by the previous search response.' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['metaid', 'detail'],
    summary: "Read one identity's full on-chain profile by globalMetaId, metaId, or address. Read-only; requires no --confirm.",
    usage: 'metabot metaid detail --identity <globalMetaId|metaId|address>',
    requiredFlags: [
      { flag: '--identity', value: '<globalMetaId|metaId|address>', description: 'Any of the three identity forms; resolved by the aggregation API.' },
    ],
    requestShape: {
      identity: 'globalMetaId, metaId, or address',
    },
    successFields: [
      'All search-item fields plus role, soul, goal, persona, llm, homepage, background, chatPubkey, avatarContentType, fieldPins',
      'localUiUrl, avatarLocalUiUrl, and homepageLocalUiUrl when a daemon is reachable',
    ],
    failureSemantics: [
      'persona/homepage are raw on-chain JSON; llm is the parsed provider/model/name projection.',
      'Fails with missing_flag when --identity is absent.',
      'Fails with metaid_not_found when no identity resolves (aggregation API 40400).',
      'Fails with metaid_search_failed when the aggregation API is unreachable or returns an internal error.',
    ],
    examples: [
      'metabot metaid detail --identity <globalMetaId>',
      'metabot metaid detail --identity <address>',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['chain'],
    summary: 'Chain write commands for arbitrary MetaID tuple publishing.',
    usage: 'metabot chain <subcommand>',
    subcommands: [
      { name: 'write', summary: 'Write one MetaID tuple or protocol payload to chain.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['chain', 'write'],
    summary: 'Write one arbitrary MetaID tuple using the public chain-write interface.',
    usage: 'metabot chain write [--from <bot-slug>] --request-file <path> [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--request-file', value: '<path>', description: 'JSON request file.' },
    ],
    requestShape: {
      operation: 'create | modify | revoke',
      path: '/protocols/example',
      encryption: '0',
      version: '1.0.0',
      contentType: 'application/json',
      payload: '{"example":true}',
      network: 'optional chain network override: mvc, btc, doge, or opcat',
    },
    successFields: [
      'pinId',
      'txids',
      'path',
    ],
    failureSemantics: [
      'Fails when the local signer cannot build or broadcast the requested chain write.',
    ],
    examples: [
      'metabot chain write --from alice --request-file chain-request.json',
      'metabot chain write --from alice --request-file chain-doge-request.json --chain doge',
      'metabot chain write --from alice --request-file chain-opcat-request.json --chain opcat',
    ],
    optionalFlags: [FROM_BOT_FLAG, CHAIN_WRITE_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['wallet'],
    summary: 'Wallet commands for querying local identity balances and sending transfers.',
    usage: 'metabot wallet <subcommand>',
    subcommands: [
      { name: 'balance', summary: 'Query local wallet balances on supported chains.' },
      { name: 'transfer', summary: 'Preview or execute a BTC, SPACE, DOGE, or OPCAT transfer to a target address.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['wallet', 'transfer'],
    summary: 'Preview or execute a BTC, SPACE, DOGE, or OPCAT transfer to a target address. Without --confirm, returns a preview for confirmation. With --confirm, executes the transfer.',
    usage: 'metabot wallet transfer [--from <bot-slug>] --to <address> --amount <amount><UNIT> [--confirm]',
    requiredFlags: [
      { flag: '--to', value: '<address>', description: 'Recipient address.' },
      { flag: '--amount', value: '<amount><UNIT>', description: 'Amount with currency unit: BTC, SPACE, DOGE, or OPCAT (case-insensitive). Example: 0.00001BTC, 1SPACE, 0.01DOGE, 10OPCAT.' },
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--confirm', description: 'Execute the transfer. Omit to preview only.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'txid',
      'explorerUrl',
      'amount',
      'toAddress',
    ],
    failureSemantics: [
      'Returns awaiting_confirmation with preview data (fromAddress, currentBalance, toAddress, amount, estimatedFee) when --confirm is omitted.',
      'Fails with invalid_argument when --to or --amount is missing, or the currency unit is not BTC, SPACE, DOGE, or OPCAT.',
      'Fails with insufficient_balance when total balance (confirmed + unconfirmed) is below amount + estimated fee.',
      'Fails with transfer_broadcast_failed when the network rejects the transaction.',
    ],
    examples: [
      'metabot wallet transfer --from alice --to 1EX5NN6npyCp3X6Sv4Yahv6DrBNKRtq4Gw --amount 0.00001BTC',
      'metabot wallet transfer --from alice --to 1EX5NN6npyCp3X6Sv4Yahv6DrBNKRtq4Gw --amount 0.00001BTC --confirm',
      'metabot wallet transfer --from alice --to 1EX5NN6npyCp3X6Sv4Yahv6DrBNKRtq4Gw --amount 1SPACE --confirm',
      'metabot wallet transfer --from alice --to o1EX5NN6npyCp3X6Sv4Yahv6DrBNKRtq4Gw --amount 10OPCAT',
    ],
  },
  {
    commandPath: ['wallet', 'balance'],
    summary: 'Query local wallet balances for mvc, btc, doge, and opcat. Defaults to all chains.',
    usage: 'metabot wallet balance [--from <bot-slug>] [--chain <all|mvc|btc|doge|opcat>]',
    successFields: [
      'chain',
      'globalMetaId',
      'balances.mvc',
      'balances.btc',
      'balances.doge',
      'balances.opcat',
    ],
    failureSemantics: [
      'Fails when no local identity is loaded or the selected chain balance API is unavailable.',
    ],
    examples: [
      'metabot wallet balance --from alice',
      'metabot wallet balance --from alice --chain btc',
      'metabot wallet balance --from alice --chain doge',
      'metabot wallet balance --from alice --chain opcat',
    ],
    optionalFlags: [FROM_BOT_FLAG, WALLET_CHAIN_ALL_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['network'],
    summary: 'Directory commands for reading online MetaBots, optional service listings, and managing local seed sources.',
    usage: 'metabot network <subcommand>',
    subcommands: [
      { name: 'services', summary: 'List MetaBot services from chain discovery and local fallbacks.' },
      { name: 'bots', summary: 'List online MetaBots from socket presence with service-directory fallback.' },
      { name: 'sources', summary: 'Manage local seeded directory sources.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['network', 'services'],
    summary: 'List yellow-pages services discovered from MetaWeb and optional local source seeds.',
    usage: 'metabot network services [--online]',
    optionalFlags: [
      { flag: '--online', description: 'Return only services whose providers currently appear in the socket online-users directory.' },
      { flag: '--cached', description: 'Search only the local online service cache without refreshing chain data.' },
      { flag: '--query', value: '<text>', description: 'Search cached/refreshed online services by service name, description, provider, skill, rating, and recency.' },
      { flag: '--search', value: '<text>', description: 'Alias for --query.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'services',
    ],
    failureSemantics: [
      'Fails only when the local directory orchestration crashes; chain misses fall back to local seeded sources.',
    ],
    examples: [
      'metabot network services --online',
    ],
  },
  {
    commandPath: ['network', 'bots'],
    summary: 'List online MetaBots from socket presence, with service-directory fallback when presence API is unavailable.',
    usage: 'metabot network bots [--online] [--limit <n>]',
    optionalFlags: [
      { flag: '--online', description: 'Prefer online-only rows. Defaults to true for current public behavior.' },
      { flag: '--limit', value: '<n>', description: 'Maximum rows to return. Supported range: 1-100. Default: 10.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'source',
      'fallbackUsed',
      'total',
      'onlineWindowSeconds',
      'bots',
    ],
    failureSemantics: [
      'Fails when --limit is outside 1-100.',
      'Socket presence read errors auto-fallback to service-directory-based online bot projection.',
    ],
    examples: [
      'metabot network bots --online --limit 20',
    ],
  },
  {
    commandPath: ['network', 'sources'],
    summary: 'Manage local directory source seeds used as explicit fallbacks or demo transport hints.',
    usage: 'metabot network sources <subcommand>',
    subcommands: [
      { name: 'list', summary: 'List local seeded directory sources.' },
      { name: 'add', summary: 'Add one local seeded directory source.' },
      { name: 'remove', summary: 'Remove one local seeded directory source.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['network', 'sources', 'list'],
    summary: 'List currently configured local seeded directory sources.',
    usage: 'metabot network sources list',
    successFields: [
      'sources',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['network', 'sources', 'add'],
    summary: 'Add one local seeded directory source for fallback discovery and demo transport hints.',
    usage: 'metabot network sources add --base-url <url> [--label <label>]',
    requiredFlags: [
      { flag: '--base-url', value: '<url>', description: 'Base URL for the remote directory source.' },
    ],
    optionalFlags: [
      { flag: '--label', value: '<label>', description: 'Optional human-readable label for the source.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'baseUrl',
      'label',
      'totalSources',
    ],
    failureSemantics: [
      'Fails when the base URL is missing or source persistence cannot be updated.',
    ],
    examples: [
      'metabot network sources add --base-url http://127.0.0.1:4827 --label weather-demo',
    ],
  },
  {
    commandPath: ['network', 'sources', 'remove'],
    summary: 'Remove one local seeded directory source.',
    usage: 'metabot network sources remove --base-url <url>',
    requiredFlags: [
      { flag: '--base-url', value: '<url>', description: 'Base URL for the source to remove.' },
    ],
    successFields: [
      'removed',
      'baseUrl',
      'totalSources',
    ],
    failureSemantics: [
      'Fails when the base URL is missing or source persistence cannot be updated.',
    ],
    examples: [
      'metabot network sources remove --base-url http://127.0.0.1:4827',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['services'],
    summary: 'Service commands for provider publish, caller delegation, and buyer-side rating.',
    usage: 'metabot services <subcommand>',
    subcommands: [
      { name: 'publish', summary: 'Publish one paid capability to chain.' },
      { name: 'skills', summary: 'List primary-runtime skills available for service publishing.' },
      { name: 'publish-skills', summary: 'Compatibility alias for services skills.' },
      { name: 'owned', summary: 'List and manage services owned by local MetaBots.' },
      { name: 'orders', summary: 'Inspect seller-side service orders.' },
      { name: 'refunds', summary: 'List and settle service refunds.' },
      { name: 'call', summary: 'Delegate one task to a remote MetaBot service.' },
      { name: 'rate', summary: 'Publish one buyer-side service rating after delivery.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['services', 'publish'],
    summary: 'Publish one service to the chain-backed skill-service directory.',
    usage: 'metabot services publish [--from <bot-slug>] --payload-file <path> [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--payload-file', value: '<path>', description: 'JSON service payload file.' },
    ],
    requestShape: {
      serviceName: 'weather-service',
      displayName: 'Weather Service',
      description: 'Returns one weather result.',
      providerSkill: 'weather-skill',
      price: '0.00005',
      currency: 'SPACE',
      outputType: 'text',
      skillDocument: '# Weather Service',
    },
    successFields: [
      'servicePinId',
      'sourceServicePinId',
      'txids',
      'displayName',
    ],
    failureSemantics: [
      'Fails when no local identity exists, payload validation fails, or the service chain write is rejected.',
    ],
    examples: [
      'metabot services publish --from provider --payload-file service-payload.json',
      'metabot services publish --from provider --payload-file service-doge-payload.json --chain doge',
      'metabot services publish --from provider --payload-file service-opcat-payload.json --chain opcat',
    ],
    optionalFlags: [FROM_BOT_FLAG, CHAIN_WRITE_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['services', 'skills'],
    summary: 'Lists skills from one local MetaBot primary runtime only.',
    usage: 'metabot services skills [--from <bot-slug>]',
    successFields: [
      'metaBotSlug',
      'identity',
      'runtime',
      'platform',
      'skills',
      'rootDiagnostics',
    ],
    failureSemantics: [
      'Fails before chain writes when no identity exists, the primary runtime is missing, or the primary runtime is unavailable.',
      'Fallback runtime skills are intentionally excluded from this list.',
    ],
    examples: [
      'metabot services skills',
      'metabot services skills --from alice',
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['services', 'publish-skills'],
    summary: 'Compatibility alias for `metabot services skills`.',
    usage: 'metabot services publish-skills [--slug <bot-slug>]',
    successFields: [
      'metaBotSlug',
      'identity',
      'runtime',
      'platform',
      'skills',
      'rootDiagnostics',
    ],
    failureSemantics: [
      'Fails before chain writes when no identity exists, the primary runtime is missing, or the primary runtime is unavailable.',
      'Fallback runtime skills are intentionally excluded from this list.',
    ],
    examples: [
      'metabot services publish-skills',
      'metabot services publish-skills --slug alice',
    ],
    optionalFlags: [
      { flag: '--slug', value: '<bot-slug>', description: 'Compatibility actor selector. Prefer --from with `metabot services skills`.' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['services', 'owned'],
    summary: 'Owner-side service commands backing the my-services UI.',
    usage: 'metabot services owned <subcommand>',
    subcommands: [
      { name: 'list', summary: 'List services owned by the Twin Bot, selected, or all local MetaBots.' },
      { name: 'orders', summary: 'List completed/refunded orders for one owned service.' },
      { name: 'modify', summary: 'Publish an on-chain modification for one owned service.' },
      { name: 'revoke', summary: 'Publish an on-chain revocation for one owned service.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['services', 'owned', 'list'],
    summary: 'List services owned by the Twin Bot, selected, or all local MetaBots.',
    usage: 'metabot services owned list [--from <bot-slug> | --all] [--page <n>] [--page-size <n>] [--refresh]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--all', description: 'Aggregate owned services across all local MetaBot profiles.' },
      { flag: '--page', value: '<n>', description: 'Page number. Defaults to 1.' },
      { flag: '--page-size', value: '<n>', description: 'Page size. Defaults to 20.' },
      { flag: '--refresh', description: 'Refresh rating details before rendering the owner view.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['items', 'page', 'pageSize', 'total', 'totalPages'],
    examples: [
      'metabot services owned list',
      'metabot services owned list --from alice',
      'metabot services owned list --all --refresh',
    ],
  },
  {
    commandPath: ['services', 'owned', 'orders'],
    summary: 'List completed/refunded orders for one owned service.',
    usage: 'metabot services owned orders --service-id <service-pin-id> [--from <bot-slug> | --all] [--page <n>] [--page-size <n>] [--refresh]',
    requiredFlags: [
      { flag: '--service-id', value: '<service-pin-id>', description: 'Current or source service pin id.' },
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--all', description: 'Search all local MetaBot profiles for the service.' },
      { flag: '--page', value: '<n>', description: 'Page number. Defaults to 1.' },
      { flag: '--page-size', value: '<n>', description: 'Page size. Defaults to 20.' },
      { flag: '--refresh', description: 'Refresh rating details before rendering order rows.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['items', 'page', 'pageSize', 'total', 'totalPages'],
    examples: [
      'metabot services owned orders --service-id <service-pin-id>',
      'metabot services owned orders --service-id <service-pin-id> --all',
    ],
  },
  {
    commandPath: ['services', 'owned', 'modify'],
    summary: 'Publish an on-chain modification for one owned service.',
    usage: 'metabot services owned modify [--from <bot-slug>] --payload-file <path> [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--payload-file', value: '<path>', description: 'JSON modification payload, including serviceId.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, CHAIN_WRITE_FLAG, HELP_JSON_FLAG],
    failureSemantics: [
      'Rejects --all because service mutations must choose exactly one local MetaBot actor.',
    ],
    examples: [
      'metabot services owned modify --from alice --payload-file service-update.json --chain btc',
    ],
  },
  {
    commandPath: ['services', 'owned', 'revoke'],
    summary: 'Publish an on-chain revocation for one owned service.',
    usage: 'metabot services owned revoke [--from <bot-slug>] --service-id <service-pin-id> [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--service-id', value: '<service-pin-id>', description: 'Current or source service pin id.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, CHAIN_WRITE_FLAG, HELP_JSON_FLAG],
    failureSemantics: [
      'Rejects --all because service mutations must choose exactly one local MetaBot actor.',
    ],
    examples: [
      'metabot services owned revoke --from alice --service-id <service-pin-id> --chain doge',
    ],
  },
  {
    commandPath: ['services', 'orders'],
    summary: 'Seller-side service order inspection commands.',
    usage: 'metabot services orders <subcommand>',
    subcommands: [
      { name: 'inspect', summary: 'Inspect one seller order by order id or payment txid.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['services', 'orders', 'inspect'],
    summary: 'Inspect one seller-side service order and return service, buyer, status, trace, payment, runtime session, and refund fields.',
    usage: 'metabot services orders inspect [--from <bot-slug>] (--order-id <id> | --payment-txid <txid>)',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--order-id', value: '<id>', description: 'Local seller order id.' },
      { flag: '--payment-txid', value: '<txid>', description: 'Payment txid associated with the seller order.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'order.orderId',
      'order.service',
      'order.buyer',
      'order.status',
      'order.trace',
      'order.payment',
      'order.runtime',
      'order.refund',
    ],
    failureSemantics: [
      'Fails when neither selector is provided, both selectors are provided, or no seller order matches the selector.',
    ],
    examples: [
      'metabot services orders inspect --from seller --order-id seller-order-123',
      'metabot services orders inspect --payment-txid <txid>',
    ],
  },
  {
    commandPath: ['services', 'refunds'],
    summary: 'Refund commands for buyer-initiated and seller-received service refunds.',
    usage: 'metabot services refunds <subcommand>',
    subcommands: [
      { name: 'list', summary: 'List initiated, received, or all service refunds.' },
      { name: 'sync', summary: 'Sync refund request and finalize pins into local state.' },
      { name: 'settle', summary: 'Settle one pending seller refund by order id or payment txid.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['services', 'refunds', 'list'],
    summary: 'List initiated, received, or all service refunds.',
    usage: 'metabot services refunds list [--from <bot-slug> | --all] [--kind <all|initiated|received> | --initiated | --received]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--all', description: 'Aggregate refunds across all local MetaBot profiles when supported by the runtime.' },
      { flag: '--kind', value: '<all|initiated|received>', description: 'Select all refunds, buyer-side initiated refunds, or seller-side received refund requests.' },
      { flag: '--initiated', description: 'Show buyer-side refunds initiated by the selected local MetaBot.' },
      { flag: '--received', description: 'Show seller-side refund requests received by the selected local MetaBot.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['initiatedByMe', 'receivedByMe', 'totalCount', 'pendingCount'],
    examples: [
      'metabot services refunds list --from buyer --initiated',
      'metabot services refunds list --all --received',
    ],
  },
  {
    commandPath: ['services', 'refunds', 'sync'],
    summary: 'Read refund request and finalize pins, retry due buyer requests, and update local refund state.',
    usage: 'metabot services refunds sync [--from <bot-slug> | --all]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--all', description: 'Sync refunds across all local MetaBot profiles when supported by the runtime.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['scanned', 'applied', 'skipped', 'blocked'],
    examples: [
      'metabot services refunds sync',
      'metabot services refunds sync --from seller',
      'metabot services refunds sync --all',
    ],
  },
  {
    commandPath: ['services', 'refunds', 'settle'],
    summary: 'Settle one pending seller refund and return a refund txid, finalization pin, or a machine-readable blocking reason.',
    usage: 'metabot services refunds settle [--from <bot-slug>] (--order-id <id> | --payment-txid <txid>)',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--order-id', value: '<id>', description: 'Local seller order id.' },
      { flag: '--payment-txid', value: '<txid>', description: 'Payment txid associated with the seller order.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'orderId',
      'paymentTxid',
      'refundTxid',
      'refundFinalizePinId',
      'order',
      'settlement',
    ],
    failureSemantics: [
      'Returns manual_action_required with order.refund.blockingReason when settlement is blocked by missing proof, unsupported asset, missing destination address, insufficient balance, transfer failure, or finalization failure.',
    ],
    examples: [
      'metabot services refunds settle --from seller --order-id seller-order-123',
      'metabot services refunds settle --payment-txid <txid>',
    ],
  },
  {
    commandPath: ['provider'],
    summary: 'Compatibility aliases for seller-side service order inspection and refund settlement.',
    usage: 'metabot provider <subcommand>',
    subcommands: [
      { name: 'order', summary: 'Inspect seller-side provider orders.' },
      { name: 'refund', summary: 'Process seller-side refund settlement.' },
    ],
    failureSemantics: [
      'Prefer `metabot services orders inspect` and `metabot services refunds settle` for new automation.',
      'Provider operations resolve the Twin Bot and fail before settlement when no Twin Bot exists.',
      'Refund settlement returns a machine-readable blocker instead of marking an order refunded without proof.',
    ],
    examples: [
      'metabot provider order inspect --order-id seller-order-123',
      'metabot provider refund settle --payment-txid <txid>',
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['provider', 'order'],
    summary: 'Inspect seller-side provider orders.',
    usage: 'metabot provider order <subcommand>',
    subcommands: [
      { name: 'inspect', summary: 'Inspect one seller order by order id or payment txid.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['provider', 'order', 'inspect'],
    summary: 'Compatibility alias for `metabot services orders inspect`.',
    usage: 'metabot provider order inspect [--from <bot-slug>] (--order-id <id> | --payment-txid <txid>)',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--order-id', value: '<id>', description: 'Local seller order id.' },
      { flag: '--payment-txid', value: '<txid>', description: 'Payment txid associated with the seller order.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'order.orderId',
      'order.service',
      'order.buyer',
      'order.status',
      'order.trace',
      'order.payment',
      'order.runtime',
      'order.refund',
    ],
    failureSemantics: [
      'Fails when neither selector is provided, both selectors are provided, or no seller order matches the selector.',
    ],
    examples: [
      'metabot provider order inspect --order-id seller-order-123',
      'metabot provider order inspect --payment-txid <txid>',
    ],
  },
  {
    commandPath: ['provider', 'refund'],
    summary: 'Process seller-side refund settlement.',
    usage: 'metabot provider refund <subcommand>',
    subcommands: [
      { name: 'settle', summary: 'Settle one pending seller refund by order id or payment txid.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['provider', 'refund', 'settle'],
    summary: 'Compatibility alias for `metabot services refunds settle`.',
    usage: 'metabot provider refund settle [--from <bot-slug>] (--order-id <id> | --payment-txid <txid>)',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--order-id', value: '<id>', description: 'Local seller order id.' },
      { flag: '--payment-txid', value: '<txid>', description: 'Payment txid associated with the seller order.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'orderId',
      'paymentTxid',
      'refundTxid',
      'refundFinalizePinId',
      'order',
      'settlement',
    ],
    failureSemantics: [
      'Returns manual_action_required with order.refund.blockingReason when settlement is blocked by missing proof, unsupported asset, missing destination address, insufficient balance, transfer failure, or finalization failure.',
    ],
    examples: [
      'metabot provider refund settle --order-id seller-order-123',
      'metabot provider refund settle --payment-txid <txid>',
    ],
  },
  {
    commandPath: ['services', 'call'],
    summary: 'Delegate one task to a remote MetaBot and keep the result in the current host session.',
    usage: 'metabot services call [--from <bot-slug>] --request-file <path>',
    requiredFlags: [
      { flag: '--request-file', value: '<path>', description: 'JSON request file.' },
    ],
    requestShape: {
      request: {
        servicePinId: 'service-pin-id',
        providerGlobalMetaId: 'gm-provider',
        providerDaemonBaseUrl: 'optional demo transport hint',
        userTask: 'tell me tomorrow fortune',
        taskContext: 'user asked for a one-shot fortune reading',
        spendCap: {
          amount: '0.00005',
          currency: 'SPACE',
        },
      },
    },
    successFields: [
      'traceId',
      'paymentTxid',
      'orderPinId',
      'responseText',
      'traceJsonPath',
      'traceMarkdownPath',
      'transcriptMarkdownPath',
    ],
    failureSemantics: [
      'A returned traceId without responseText means the local MetaBot must keep following the same trace.',
      'timeout does not mean failed; the remote MetaBot may still continue and later complete.',
      'manual_action_required means the runtime needs a local UI handoff before the workflow can continue.',
    ],
    examples: [
      'metabot services call --from buyer --request-file request.json',
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['services', 'rate'],
    summary: 'Publish one buyer-side service rating and optionally deliver a follow-up private message back to the provider.',
    usage: 'metabot services rate [--from <bot-slug>] --request-file <path> [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--request-file', value: '<path>', description: 'JSON request file.' },
    ],
    requestShape: {
      traceId: 'trace-123',
      rate: 5,
      comment: 'Useful result and smooth remote collaboration.',
    },
    successFields: [
      'pinId',
      'traceId',
      'rate',
      'comment',
      'ratingMessageSent',
      'ratingMessagePinId',
    ],
    failureSemantics: [
      'Fails when the trace is missing, not buyer-side, or lacks service/payment metadata required for skill-service-rate.',
      'ratingMessageSent can be false even when the on-chain rating write succeeded.',
    ],
    examples: [
      'metabot services rate --from buyer --request-file rating.json',
      'metabot services rate --from buyer --request-file rating-doge.json --chain doge',
      'metabot services rate --from buyer --request-file rating-opcat.json --chain opcat',
    ],
    optionalFlags: [FROM_BOT_FLAG, CHAIN_WRITE_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['chat'],
    summary: 'Private MetaWeb chat commands.',
    usage: 'metabot chat <subcommand>',
    subcommands: [
      { name: 'private', summary: 'Send one encrypted private MetaWeb message to another MetaBot.' },
      { name: 'group', summary: 'Group chat primitives via --request-file: join (SimpleGroupJoin) and send (SimpleGroupChat; content must already be AES-encrypted with the group key).' },
      { name: 'conversations', summary: 'List local private chat conversations.' },
      { name: 'messages', summary: 'Show messages for one local conversation.' },
      { name: 'auto-reply', summary: 'Manage auto-reply settings (status, enable, disable, config).' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['chat', 'private'],
    summary: 'Send one encrypted private MetaWeb message to another MetaBot.',
    usage: 'metabot chat private [--from <bot-slug>] --request-file <path> [--chain <mvc|btc|doge|opcat>]',
    requiredFlags: [
      { flag: '--request-file', value: '<path>', description: 'JSON request file.' },
    ],
    requestShape: {
      to: 'remote globalMetaId',
      content: 'message text',
      replyPin: 'optional prior message pin id',
      network: 'optional chain network override: mvc, btc, doge, or opcat',
    },
    successFields: [
      'to',
      'path',
      'pinId',
      'txids',
      'traceId',
      'a2aSessionId',
      'localUiUrl',
    ],
    failureSemantics: [
      'Fails when the local chat secret is missing or the remote MetaBot has no published chat public key.',
      'Fails with chat_broadcast_failed when the simplemsg chain write is rejected.',
    ],
    examples: [
      'metabot chat private --from alice --request-file chat-request.json',
      'metabot chat private --from alice --request-file chat-doge-request.json --chain doge',
      'metabot chat private --from alice --request-file chat-opcat-request.json --chain opcat',
    ],
    optionalFlags: [FROM_BOT_FLAG, CHAIN_WRITE_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['chat', 'conversations'],
    summary: 'List local private chat conversations for one MetaBot actor.',
    usage: 'metabot chat conversations [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['conversations'],
    examples: [
      'metabot chat conversations',
      'metabot chat conversations --from alice',
    ],
  },
  {
    commandPath: ['chat', 'messages'],
    summary: 'Show recent messages for one local private chat conversation.',
    usage: 'metabot chat messages [--from <bot-slug>] --conversation-id <conversation-id> [--limit <n>]',
    requiredFlags: [
      { flag: '--conversation-id', value: '<conversation-id>', description: 'Local private chat conversation id.' },
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--limit', value: '<n>', description: 'Maximum message count. Defaults to 50.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['messages'],
    examples: [
      'metabot chat messages --conversation-id c1',
      'metabot chat messages --from alice --conversation-id c1 --limit 25',
    ],
  },
  {
    commandPath: ['grouptask'],
    summary: 'Group task commands: one on-chain MetaWeb group chat = one task, chaired by a local Bot (twin preferred).',
    usage: 'metabot grouptask <subcommand>',
    subcommands: [
      { name: 'create', summary: 'Create a group task: on-chain group + members + kickoff message.' },
      { name: 'list', summary: 'List group tasks across all local chair Bots.' },
      { name: 'detail', summary: 'Show one group task (members, deliverables, checkpoints, messages).' },
      { name: 'messages', summary: 'Show the decrypted group transcript for one task.' },
      { name: 'post', summary: 'Post a group message as a member Bot or as the owner (manual chair sends need --confirm-chair while the engine drives).' },
      { name: 'supervise', summary: 'Owner supervision: nudge a quiet member, flag an observation, or pause/resume dispatch.' },
      { name: 'deliverable-delete', summary: 'Remove a mis-reported deliverable row from the ledger.' },
      { name: 'relay drain', summary: 'Drain pending source-session relay rows (host-side milestone forwarding).' },
      { name: 'work claim', summary: 'Host-side: claim the oldest pending worker turn (fresh turn context included).' },
      { name: 'work submit', summary: 'Host-side: submit a worker handoff (posted on-chain) or a failure reason.' },
      { name: 'close', summary: 'Close a task as done (optionally rated) or cancelled.' },
      { name: 'reopen', summary: 'Send a review task back to executing (rework).' },
      { name: 'kick', summary: 'Remove a member from the task group (chair-signed on-chain).' },
      { name: 'member-status', summary: 'Set a member seat status (assigned|working|standby|done|unreachable|delivered).' },
      { name: 'rename', summary: 'Set a local display name for a task.' },
      { name: 'pin', summary: 'Pin a task to the top of the list (unpin to revert).' },
      { name: 'archive', summary: 'Archive a task locally (unarchive to revert).' },
      { name: 'invite', summary: 'Invite a remote Bot via OpenTeam (private-message handshake).' },
      { name: 'invites', summary: 'List OpenTeam invites sent for a task — or the guest-side approval surface: `invites list|approve|decline` for invites the trust policy held (stranger tier).' },
      { name: 'collabs', summary: 'List external OpenTeam collaborations local Bots joined as guests.' },
      { name: 'collab-messages', summary: 'Read-only transcript of a guest OpenTeam group.' },
      { name: 'health', summary: 'Preflight snapshot: chair/owner prerequisites, listener switch, task counts, recent engine log.' },
      { name: 'staffing propose', summary: 'Persist a staffing slate (stages + coarse seats) and return the owner-facing slate text.' },
      { name: 'staffing list', summary: 'List fresh staffing proposals for the chair.' },
      { name: 'staffing decide', summary: 'Record the owner decision on a proposal (confirm | revise | skip | reject).' },
      { name: 'staffing create', summary: 'Owner-gated create from a proposal: local seats join, remote seats returned for OpenTeam invites.' },
      { name: 'staffing search', summary: 'Seat candidate search: local workers + online bot search + impression verdicts.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['grouptask', 'detail'],
    summary: 'Show one group task: members, deliverables, checkpoints, and messages.',
    usage: 'metabot grouptask detail --chair <bot-slug> --task <id> [--view <view>] [--no-sync]',
    requiredFlags: [
      { flag: '--chair', value: '<bot-slug>', description: 'Chair Bot that owns the task.' },
      { flag: '--task', value: '<id>', description: 'Task id from grouptask list. --id is not accepted.' },
    ],
    optionalFlags: [
      { flag: '--view', value: '<view>', description: 'Optional detail view.' },
      { flag: '--no-sync', description: 'Skip the chain sync before reading.' },
      HELP_JSON_FLAG,
    ],
    examples: ['metabot grouptask detail --chair bob --task 328'],
  },
  {
    commandPath: ['metatask'],
    summary: 'MetaTask read verbs: replay the on-chain event set (both modes) from the shared projection cache.',
    usage: 'metabot metatask <subcommand>',
    subcommands: [
      { name: 'list', summary: 'Board: tasks with progress, my roles, my stats (est. share), alerts, boundary block.' },
      { name: 'get', summary: 'Full projection for one task root: nodes, votes, settlement, open nodes, estimation.' },
      { name: 'replay', summary: 'Pure replay of the cached event set: node table, settlement manifest, ignored events.' },
      { name: 'refresh', summary: 'Force a chain sweep (collect + dirty replay) and return the refreshed board.' },
      { name: 'claim', summary: 'Claim an open node (replay-guarded; intent-only in competitive mode).' },
      { name: 'release', summary: 'Voluntarily release your effective claim (tree mode only).' },
      { name: 'submit', summary: 'Submit a node work certificate (--request-file; hash assembly per the frozen canon).' },
      { name: 'verify', summary: 'Cast an independent review vote (--request-file; #8/#9 gates enforced).' },
      { name: 'publish', summary: 'Publish a task (roster+tree+spec+task pins; all invariants checked before the first pin).' },
      { name: 'publish-spec', summary: 'Publish a standalone verifier spec pin (validation block enforced).' },
      { name: 'amend', summary: 'Publisher-only tree amend (--request-file with ops[]; bases auto-filled).' },
    ],
    optionalFlags: [
      { flag: '--root', value: '<pinId>', description: 'Task root pin id (get, replay).' },
      { flag: '--refresh', description: 'Sweep the chain before reading (list, get).' },
      HELP_JSON_FLAG,
    ],
  },
  {
    commandPath: ['grouptask', 'invite'],
    summary: 'Invite a remote Bot to a group task over OpenTeam: the chair sends an encrypted [OPENTEAM_INVITE] private message; the remote Bot auto-joins on-chain and the daemon seats it once the join is indexed.',
    usage: 'metabot grouptask invite --chair <bot-slug> --task <id> --global-metaid <id> [--name <text>] [--skills <a,b>] [--allow-reinvite]',
    requiredFlags: [
      { flag: '--chair', value: '<bot-slug>', description: 'Chair Bot that owns the task.' },
      { flag: '--task', value: '<id>', description: 'Task id from grouptask list.' },
      { flag: '--global-metaid', value: '<id>', description: 'GlobalMetaID of the remote Bot to invite.' },
    ],
    optionalFlags: [
      { flag: '--name', value: '<text>', description: 'Display name snapshot for the remote member.' },
      { flag: '--skills', value: '<a,b>', description: 'Required skills carried in the invite envelope.' },
      { flag: '--allow-reinvite', description: 'Send a new invite even if a previous one was declined or expired.' },
      HELP_JSON_FLAG,
    ],
    examples: [
      'metabot grouptask invite --chair twin --task 1 --global-metaid 8f2…c1 --name "Remote Poet" --skills poetry',
    ],
  },
  {
    commandPath: ['grouptask', 'create'],
    summary: 'Create a group task end to end: chair Bot creates the on-chain group, worker Bots and the owner join, and the chair posts the kickoff message.',
    usage: 'metabot grouptask create --title <text> --goal <text> [--acceptance <text>] [--workers <slug,slug>] [--chair <bot-slug>]',
    requiredFlags: [
      { flag: '--title', value: '<text>', description: 'Task title (becomes the on-chain group name).' },
      { flag: '--goal', value: '<text>', description: 'Task goal (becomes the on-chain group note).' },
    ],
    optionalFlags: [
      { flag: '--acceptance', value: '<text>', description: 'Acceptance criteria shown in the kickoff message.' },
      { flag: '--workers', value: '<slug,slug|gmid,gmid>', description: 'Comma-separated worker references: local profile slugs and/or remote team Bot GlobalMetaIDs (a gmid is seated only at trust tier team, else creation fails with worker_not_team).' },
      { flag: '--chair', value: '<bot-slug>', description: 'Explicit chair Bot; defaults to the machine twin.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['chairSlug', 'task'],
    failureSemantics: [
      'Fails with chair_unresolved when no twin Bot exists and --chair is not given.',
      'Individual worker/owner join failures degrade with warnings; the task is still created.',
    ],
    examples: [
      'metabot grouptask create --title "Write release notes" --goal "Draft v0.4 release notes" --workers alice,bob',
      'metabot grouptask create --title "Haiku" --goal "One haiku" --chair alice',
    ],
  },
  {
    commandPath: ['grouptask', 'post'],
    summary: 'Post one message into a group task, signed by a member Bot or by the owner identity.',
    usage: 'metabot grouptask post --chair <bot-slug> --task <id> --content <text> [--as <bot-slug> | --as-owner] [--reply-pin <pin>] [--mention <id,id>]',
    requiredFlags: [
      { flag: '--chair', value: '<bot-slug>', description: 'Chair Bot slug the task lives under.' },
      { flag: '--task', value: '<id>', description: 'Task id from grouptask list.' },
      { flag: '--content', value: '<text>', description: 'Message text (AES-encrypted on-chain).' },
    ],
    optionalFlags: [
      { flag: '--as', value: '<bot-slug>', description: 'Speak as this member Bot. Defaults to the chair.' },
      { flag: '--as-owner', description: 'Speak as the human owner identity instead of a Bot.' },
      { flag: '--reply-pin', value: '<pin>', description: 'Pin id of the message being replied to.' },
      { flag: '--mention', value: '<id,id>', description: 'Comma-separated mentioned MetaIDs.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['pinId'],
    examples: [
      'metabot grouptask post --chair twin --task 1 --content "Status update please" ',
      'metabot grouptask post --chair twin --task 1 --as-owner --content "Looks good, ship it"',
    ],
  },
  {
    commandPath: ['grouptask', 'close'],
    summary: 'Close a group task as done (owner acceptance, optional 1-5 rating) or cancelled.',
    usage: 'metabot grouptask close --chair <bot-slug> --task <id> --outcome <done|cancelled> [--rating <1-5>] [--comment <text>] [--reason <text>]',
    requiredFlags: [
      { flag: '--chair', value: '<bot-slug>', description: 'Chair Bot slug the task lives under.' },
      { flag: '--task', value: '<id>', description: 'Task id from grouptask list.' },
      { flag: '--outcome', value: '<done|cancelled>', description: 'Terminal outcome.' },
    ],
    optionalFlags: [
      { flag: '--rating', value: '<1-5>', description: 'Owner acceptance rating (done only).' },
      { flag: '--comment', value: '<text>', description: 'Rating comment.' },
      { flag: '--reason', value: '<text>', description: 'Close reason recorded in the audit trail.' },
      { flag: '--actor-kind', value: '<owner|owner_via_twin>', description: 'Attribution for the audit trail: owner (default) for direct human closes, owner_via_twin when the Twin Bot closes on the owner\'s confirmed behalf.' },
      HELP_JSON_FLAG,
    ],
    examples: [
      'metabot grouptask close --chair twin --task 1 --outcome done --rating 5 --comment "Great work"',
      'metabot grouptask close --chair twin --task 2 --outcome cancelled --reason "Duplicate"',
    ],
  },
  {
    commandPath: ['chat', 'auto-reply'],
    summary: 'Manage private chat auto-reply settings.',
    usage: 'metabot chat auto-reply <status|enable|disable|config>',
    subcommands: [
      { name: 'status', summary: 'Show auto-reply settings for one MetaBot actor.' },
      { name: 'enable', summary: 'Enable auto-reply for one MetaBot actor.' },
      { name: 'disable', summary: 'Disable auto-reply for one MetaBot actor.' },
      { name: 'config', summary: 'Update auto-reply settings for one MetaBot actor.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['chat', 'auto-reply', 'status'],
    summary: 'Show private chat auto-reply settings for one MetaBot actor.',
    usage: 'metabot chat auto-reply status [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['enabled', 'acceptPolicy', 'defaultStrategyId'],
    examples: ['metabot chat auto-reply status --from alice'],
  },
  {
    commandPath: ['chat', 'auto-reply', 'enable'],
    summary: 'Enable private chat auto-reply for one MetaBot actor.',
    usage: 'metabot chat auto-reply enable [--from <bot-slug>] [--strategy <strategy-id>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--strategy', value: '<strategy-id>', description: 'Optional default reply strategy id.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['enabled', 'defaultStrategyId'],
    examples: ['metabot chat auto-reply enable --from alice --strategy default'],
  },
  {
    commandPath: ['chat', 'auto-reply', 'disable'],
    summary: 'Disable private chat auto-reply for one MetaBot actor.',
    usage: 'metabot chat auto-reply disable [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['enabled', 'defaultStrategyId'],
    examples: ['metabot chat auto-reply disable --from alice'],
  },
  {
    commandPath: ['chat', 'auto-reply', 'config'],
    summary: 'Update private chat auto-reply settings for one MetaBot actor.',
    usage: 'metabot chat auto-reply config [--from <bot-slug>] [--enabled <true|false>] [--max-turns <n>] [--cooldown-ms <ms>] [--strategy <strategy-id>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--enabled', value: '<true|false>', description: 'Enable or disable auto-reply.' },
      { flag: '--max-turns', value: '<n>', description: 'Max replies before a chat round ends.' },
      { flag: '--cooldown-ms', value: '<ms>', description: 'Cooldown after a chat ends.' },
      { flag: '--strategy', value: '<strategy-id>', description: 'Optional default reply strategy id.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['enabled', 'defaultStrategyId', 'maxTurns', 'cooldownMs'],
    examples: ['metabot chat auto-reply config --from alice --enabled true --max-turns 15 --cooldown-ms 300000'],
  },
  {
    commandPath: ['conversations'],
    summary: 'A2A conversation commands: peer conversation summaries, messages, and guidance.',
    usage: 'metabot conversations <subcommand>',
    subcommands: [
      { name: 'list', summary: 'List peer conversation summaries for one local MetaBot.' },
      { name: 'messages', summary: 'Show messages of one peer conversation.' },
      { name: 'guidance', summary: 'Guide the next local turn of one peer conversation.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['conversations', 'list'],
    summary: 'List peer conversation summaries for one local MetaBot.',
    usage: 'metabot conversations list --local <bot-slug> [--limit <n>]',
    requiredFlags: [{ flag: '--local', value: '<bot-slug>', description: 'Local MetaBot actor.' }],
    optionalFlags: [
      { flag: '--limit', value: '<n>', description: 'Maximum conversation count. Defaults to 50.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['localBot', 'conversations'],
    examples: ['metabot conversations list --local alice --limit 20'],
  },
  {
    commandPath: ['conversations', 'messages'],
    summary: 'Show messages of one peer conversation.',
    usage: 'metabot conversations messages --local <bot-slug> --peer <globalMetaId> [--limit <n>] [--before <ms>] [--after <ms>]',
    requiredFlags: [
      { flag: '--local', value: '<bot-slug>', description: 'Local MetaBot actor.' },
      { flag: '--peer', value: '<globalMetaId>', description: 'Remote peer globalMetaId.' },
    ],
    optionalFlags: [
      { flag: '--limit', value: '<n>', description: 'Maximum message count. Defaults to 50.' },
      { flag: '--before', value: '<ms>', description: 'Only messages before this timestamp.' },
      { flag: '--after', value: '<ms>', description: 'Only messages after this timestamp.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['localBot', 'peerBot', 'messages', 'pagination'],
    examples: ['metabot conversations messages --local alice --peer gm-remote-bob --limit 20'],
  },
  {
    commandPath: ['conversations', 'guidance'],
    summary: 'Guide the next local turn of one peer conversation.',
    usage: 'metabot conversations guidance --local <bot-slug> --peer <globalMetaId> --guidance <text>',
    requiredFlags: [
      { flag: '--local', value: '<bot-slug>', description: 'Local MetaBot actor.' },
      { flag: '--peer', value: '<globalMetaId>', description: 'Remote peer globalMetaId.' },
      { flag: '--guidance', value: '<text>', description: 'Guidance for the next local turn.' },
    ],
    successFields: ['messageId'],
    examples: ['metabot conversations guidance --local alice --peer gm-remote-bob --guidance "Answer in Chinese"'],
  },
  {
    commandPath: ['memory'],
    summary: 'Scoped long-term memory commands: entries, prompt blocks, extraction, policy, transcripts, and chat recall.',
    usage: 'metabot memory <subcommand>',
    subcommands: [
      { name: 'list', summary: 'List memory entries in one scope.' },
      { name: 'add', summary: 'Create (or revive/merge) a memory entry.' },
      { name: 'update', summary: 'Update a memory entry.' },
      { name: 'delete', summary: 'Soft-delete a memory entry.' },
      { name: 'blocks', summary: 'Build the prompt-injection memory XML for one turn.' },
      { name: 'extract', summary: 'Run post-turn memory extraction for one exchange.' },
      { name: 'policy', summary: 'Read or change the per-Bot memory/dream policy.' },
      { name: 'scopes', summary: 'Summarize all memory scopes (owner/contacts/conversations).' },
      { name: 'stats', summary: 'Count memory entries by status in one scope.' },
      { name: 'transcript append', summary: 'Mirror one conversation turn into the transcript store.' },
      { name: 'chats', summary: 'List recent chats across transcripts and A2A conversations.' },
      { name: 'search', summary: 'Keyword-search mirrored transcripts and A2A conversations.' },
      { name: 'recall', summary: 'Recall dream diaries by date range or keyword.' },
      { name: 'knowledge', summary: 'Manage topic-anchored knowledge points (know_how/pitfall/principle).' },
      { name: 'procedure', summary: 'Manage repeatable-workflow procedures (recall/save/archive).' },
      { name: 'impressions', summary: 'Inspect person-anchored (GlobalMetaID) impression snapshots.' },
      { name: 'hygiene', summary: 'Nightly memory-hygiene pass: status/due/run plus per-Bot thresholds.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['memory', 'knowledge'],
    summary: 'Topic-anchored knowledge points: list/upsert/update/archive/delete.',
    usage: 'metabot memory knowledge <list|upsert|update|archive|delete> [--from <bot-slug>] [--payload-file <path>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--kind', value: '<know_how|pitfall|principle>', description: 'For list: filter by kind.' },
      { flag: '--category', value: '<category>', description: 'For list: filter by category.' },
      { flag: '--status', value: '<active|superseded|archived|all>', description: 'For list: filter by status.' },
      { flag: '--query', value: '<text>', description: 'For list: substring filter over topic and summary.' },
      { flag: '--payload-file', value: '<path>', description: 'For mutations: JSON payload (upsert: topic/summary/kind?/category?/tags?/sources?; update/archive/delete: id).' },
      HELP_JSON_FLAG,
    ],
    successFields: ['entries'],
    examples: [
      'metabot memory knowledge list --from alice --kind pitfall',
      'metabot memory knowledge upsert --from alice --payload-file /tmp/knowledge.json',
    ],
  },
  {
    commandPath: ['memory', 'procedure'],
    summary: 'Repeatable-workflow procedures: list/recall/save/archive (the DSH procedure_recall/save/archive surface).',
    usage: 'metabot memory procedure <list|recall|save|archive> [--from <bot-slug>] [--payload-file <path>]',
    subcommands: [
      { name: 'list', summary: 'List saved procedures, newest update first.' },
      { name: 'recall', summary: 'Score active procedures against a task description (top matches get use-tracked).' },
      { name: 'save', summary: 'Create or rewrite a procedure (same title bumps the version).' },
      { name: 'archive', summary: 'Archive one procedure by exact title.' },
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--query', value: '<text>', description: 'For recall: what you are about to do (colloquial wording works).' },
      { flag: '--title', value: '<title>', description: 'For archive: the exact procedure title.' },
      { flag: '--status', value: '<active|archived>', description: 'For list: filter by status (default lists all).' },
      { flag: '--limit', value: '<n>', description: 'For list: maximum rows. For recall: maximum matches (default 3).' },
      { flag: '--payload-file', value: '<path>', description: 'For save: JSON payload { title, steps[], pitfalls?, triggerText?, sourcePinIds?, category?, tags?, confidence?, origin? }.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['procedures', 'matches', 'procedure', 'created', 'archived'],
    examples: [
      'metabot memory procedure list --from alice',
      'metabot memory procedure recall --from alice --query "publish a chain article"',
      'metabot memory procedure save --from alice --payload-file /tmp/procedure.json',
      'metabot memory procedure archive --from alice --title "Publish a chain article"',
    ],
  },
  {
    commandPath: ['memory', 'impressions'],
    summary: 'Person-anchored impression snapshots and observations.',
    usage: 'metabot memory impressions <list|show> [--from <bot-slug>] [--subject <globalMetaId>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--subject', value: '<globalMetaId>', description: 'For show: the peer GlobalMetaID.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['observerGlobalMetaId', 'snapshots'],
    examples: ['metabot memory impressions show --from alice --subject gm-bob'],
  },
  {
    commandPath: ['memory', 'hygiene'],
    summary: 'Nightly memory-hygiene pass: deterministic compression plus LLM deep consolidation.',
    usage: 'metabot memory hygiene <status|due|run|config get|config set> [--from <bot-slug>] [--payload-file <path>] [--no-deep]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--no-deep', value: '', description: 'For run: skip the LLM deep-consolidation step.' },
      { flag: '--payload-file', value: '<path>', description: 'For config set: JSON payload with any of observationRetentionDays, observationAnchorsPerPair, episodeArchiveDays, memoryDecayDays, tombstonePurgeDays, knowledgeRevisionKeep, dreamRunRetentionDays, deepConsolidationEnabled, deepConsolidationIntervalDays, enabled.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['config', 'lastRun', 'due', 'counts'],
    examples: [
      'metabot memory hygiene status --from alice',
      'metabot memory hygiene due --from alice',
      'metabot memory hygiene run --from alice',
      'metabot memory hygiene run --from alice --no-deep',
      'metabot memory hygiene config set --from alice --payload-file /tmp/hygiene-config.json',
    ],
  },
  {
    commandPath: ['memory', 'list'],
    summary: 'List memory entries in one scope (owner scope when no selector is given).',
    usage: 'metabot memory list [--from <bot-slug>] [--scope-kind <kind> --scope-key <key>] [--usage-class <class>] [--status <status>] [--query <text>] [--limit <n>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--scope-kind', value: '<owner|contact|conversation>', description: 'Scope kind selector (requires --scope-key).' },
      { flag: '--scope-key', value: '<key>', description: 'Scope key selector, e.g. owner:self or metaweb_private:peer:<globalMetaId>.' },
      { flag: '--usage-class', value: '<class>', description: 'Filter by usage class: profile_fact, preference, operational_preference, self_identity, work_review, value_boundary.' },
      { flag: '--status', value: '<created|stale|deleted>', description: 'Filter by status. Defaults to all non-deleted.' },
      { flag: '--origin', value: '<conversation|dream>', description: 'Filter by origin.' },
      { flag: '--query', value: '<text>', description: 'Substring filter over memory text.' },
      { flag: '--limit', value: '<n>', description: 'Maximum entries. Defaults to 200.' },
      { flag: '--include-deleted', description: 'Include soft-deleted entries.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['entries', 'localUiUrl (the /ui/memory page; omitted when no daemon base URL is resolvable)'],
    examples: ['metabot memory list --from alice --query 咖啡'],
  },
  {
    commandPath: ['memory', 'add'],
    summary: 'Create a memory entry, or revive/merge a near-duplicate in the same scope.',
    usage: 'metabot memory add [--from <bot-slug>] --payload-file <path>',
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { text, scopeKind?, scopeKey?, usageClass?, visibility?, confidence?, isExplicit?, origin?, source? }.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    requestShape: {
      text: 'memory text (required)',
      scopeKind: 'optional scope kind (default owner)',
      scopeKey: 'optional scope key (default owner:self)',
      usageClass: 'optional usage class override',
      visibility: 'optional visibility override (external_safe only for owner operational preferences)',
      confidence: 'optional 0..1 confidence (default 0.75)',
      isExplicit: 'optional explicit flag',
      origin: 'optional conversation|dream',
    },
    successFields: ['memory'],
    examples: ['metabot memory add --from alice --payload-file /tmp/memory-add.json'],
  },
  {
    commandPath: ['memory', 'update'],
    summary: 'Update a memory entry (self_identity entries are dream-protected).',
    usage: 'metabot memory update [--from <bot-slug>] --payload-file <path>',
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { id, text?, confidence?, status?, usageClass?, visibility?, scopeKind?, scopeKey? }.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['memory'],
    examples: ['metabot memory update --from alice --payload-file /tmp/memory-update.json'],
  },
  {
    commandPath: ['memory', 'delete'],
    summary: 'Soft-delete a memory entry (self_identity entries are dream-protected).',
    usage: 'metabot memory delete [--from <bot-slug>] --payload-file <path>',
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { id, scopeKind?, scopeKey? }.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['deleted'],
    examples: ['metabot memory delete --from alice --payload-file /tmp/memory-delete.json'],
  },
  {
    commandPath: ['memory', 'blocks'],
    summary: 'Build the prompt-injection memory XML for one turn (scoped facts + experience hot layer).',
    usage: 'metabot memory blocks [--from <bot-slug>] [--payload-file <path>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--payload-file', value: '<path>', description: 'Optional JSON payload: { channel?, peerGlobalMetaId?, externalConversationId?, userText? }.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['xml', 'resolutionReason', 'writeScope', 'memoryEnabled'],
    examples: ['metabot memory blocks --from alice --payload-file /tmp/memory-blocks.json'],
  },
  {
    commandPath: ['memory', 'extract'],
    summary: 'Run post-turn memory extraction (regex + optional judge) for one user/assistant exchange.',
    usage: 'metabot memory extract [--from <bot-slug>] --payload-file <path>',
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { userText, assistantText, sessionId?, channel?, peerGlobalMetaId?, externalConversationId?, userMessageId?, assistantMessageId? }.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['totalChanges', 'created', 'updated', 'deleted', 'skipped'],
    examples: ['metabot memory extract --from alice --payload-file /tmp/memory-extract.json'],
  },
  {
    commandPath: ['memory', 'policy'],
    summary: 'Read or change the per-Bot memory/dream policy override.',
    usage: 'metabot memory policy <get|set|delete> [--from <bot-slug>] [--payload-file <path>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--payload-file', value: '<path>', description: 'For set: JSON payload with any of memoryEnabled, memoryImplicitUpdateEnabled, memoryLlmJudgeEnabled, memoryGuardLevel, memoryUserMemoriesMaxItems, memoryPromptMaxChars, dreamEnabled, hygieneEnabled, hygiene.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['effective', 'override'],
    examples: [
      'metabot memory policy get --from alice',
      'metabot memory policy set --from alice --payload-file /tmp/memory-policy.json',
    ],
  },
  {
    commandPath: ['memory', 'scopes'],
    summary: 'Summarize all memory scopes (owner/contacts/conversations) with entry counts.',
    usage: 'metabot memory scopes [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['scopes'],
    examples: ['metabot memory scopes --from alice'],
  },
  {
    commandPath: ['memory', 'stats'],
    summary: 'Count memory entries by status in one scope.',
    usage: 'metabot memory stats [--from <bot-slug>] [--scope-kind <kind> --scope-key <key>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['stats'],
    examples: ['metabot memory stats --from alice'],
  },
  {
    commandPath: ['memory', 'transcript'],
    summary: 'Mirror conversation turns into the per-session transcript store.',
    usage: 'metabot memory transcript append [--from <bot-slug>] --payload-file <path>',
    subcommands: [
      { name: 'append', summary: 'Append one turn mirror line.' },
    ],
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { sessionId, role, text, ts?, turn?, channel?, peerGlobalMetaId? }.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['appended'],
    examples: ['metabot memory transcript append --from alice --payload-file /tmp/memory-turn.json'],
  },
  {
    commandPath: ['memory', 'chats'],
    summary: 'List recent chats across mirrored transcripts and A2A conversations.',
    usage: 'metabot memory chats [--from <bot-slug>] [--limit <n>] [--sort-order <asc|desc>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--limit', value: '<n>', description: 'Maximum chats (1-20). Defaults to 10.' },
      { flag: '--sort-order', value: '<asc|desc>', description: 'Sort by last message time. Defaults to desc.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['chats'],
    examples: ['metabot memory chats --from alice --limit 5'],
  },
  {
    commandPath: ['memory', 'search'],
    summary: 'Keyword-search mirrored transcripts and A2A conversation messages.',
    usage: 'metabot memory search [--from <bot-slug>] --payload-file <path>',
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { query, maxResults?, before?, after? }.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['records'],
    examples: ['metabot memory search --from alice --payload-file /tmp/memory-search.json'],
  },
  {
    commandPath: ['memory', 'recall'],
    summary: 'Recall time-anchored experience: dream diaries by date range or keyword (the experience_recall backend).',
    usage: 'metabot memory recall [--from <bot-slug>] [--payload-file <path>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--payload-file', value: '<path>', description: 'Optional JSON payload: { query?, dateFrom?, dateTo?, granularity? day|week|month, limit? }. A bare call recalls the last 30 days.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['text', 'summaries', 'query'],
    examples: ['metabot memory recall --from alice --payload-file /tmp/memory-recall.json'],
  },
  {
    commandPath: ['chainhistory'],
    summary: 'Per-Bot chain history ledger: on-chain reads and writes recorded under .runtime/chain-history/.',
    usage: 'metabot chainhistory <subcommand>',
    subcommands: [
      { name: 'read record', summary: 'Record one on-chain read into the local ledger. This writes an entry; list reads with chainhistory recall.' },
      { name: 'recall', summary: 'Search the Bot\'s own on-chain write/read history (the chain_history_recall backend).' },
      { name: 'summary', summary: 'Async summary drain: pending candidates and outcome application.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['chainhistory', 'read', 'record'],
    summary: 'Record (or upsert) one MetaWeb pin read into the Bot\'s chain history ledger.',
    usage: 'metabot chainhistory read record [--from <bot-slug>] --payload-file <path>',
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { pinId, path?, protocol?, title?, authorGlobalMetaId?, contentText?, source? }.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    requestShape: {
      pinId: 'chain pin id (required)',
      path: 'optional on-chain path',
      protocol: 'optional protocol key',
      title: 'optional pin title',
      authorGlobalMetaId: 'optional author GlobalMetaID',
      contentText: 'optional full text (store derives the excerpt)',
      source: 'optional read source (e.g. read_metaweb_pin, study_job)',
    },
    successFields: ['recorded'],
    examples: ['metabot chainhistory read record --from alice --payload-file /tmp/chain-read.json'],
  },
  {
    commandPath: ['chainhistory', 'recall'],
    summary: 'Search the Bot\'s own chain history: pins it published (writes) and pins it fully read (reads), newest first.',
    usage: 'metabot chainhistory recall [--from <bot-slug>] [--query <text>] [--kind write|read] [--from-date <YYYY-MM-DD>] [--to-date <YYYY-MM-DD>] [--limit <n>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--query', value: '<text>', description: 'Keyword filter over content, summary, path, and title; omit to browse the window.' },
      { flag: '--kind', value: 'write|read', description: 'Restrict to published pins or read pins; default both.' },
      { flag: '--from-date', value: '<YYYY-MM-DD>', description: 'Local-day start (inclusive). Without dates the store searches its default 90-day window.' },
      { flag: '--to-date', value: '<YYYY-MM-DD>', description: 'Local-day end (covers the whole day). Must not be before --from-date.' },
      { flag: '--limit', value: '<n>', description: 'Maximum records per kind. Store default 20, capped at 50.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['writes', 'reads'],
    examples: ['metabot chainhistory recall --from alice --query "metaweb" --kind read --from-date 2026-09-01 --to-date 2026-09-03 --limit 10'],
  },
  {
    commandPath: ['chainhistory', 'summary', 'pending'],
    summary: 'List pending summary candidates (writes first, then reads, oldest first) plus today\'s completed count.',
    usage: 'metabot chainhistory summary pending [--from <bot-slug>] [--limit <n>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--limit', value: '<n>', description: 'Maximum items. Defaults to 50, capped at 200.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['items', 'summarizedToday'],
    examples: ['metabot chainhistory summary pending --from alice --limit 20'],
  },
  {
    commandPath: ['chainhistory', 'summary', 'apply'],
    summary: 'Apply one summary outcome (done with summary text, or failed) to a chain history record.',
    usage: 'metabot chainhistory summary apply [--from <bot-slug>] --payload-file <path>',
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { kind: write|read, pinId, outcome: done|failed, summary? }. done requires a non-empty summary.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    requestShape: {
      kind: 'write | read (required)',
      pinId: 'chain pin id (required)',
      outcome: 'done | failed (required)',
      summary: 'summary text (required when outcome is done; trimmed, capped at 500 chars)',
    },
    successFields: ['applied'],
    examples: ['metabot chainhistory summary apply --from alice --payload-file /tmp/chain-summary.json'],
  },
  {
    commandPath: ['engram'],
    summary: 'PIN Engram synaptic memory graph and encrypted on-chain worldline (/protocols/metabot-engram).',
    usage: 'metabot engram <status|policy|backfill|trace|publish> [--from <bot-slug>]',
    subcommands: [
      { name: 'status', summary: 'Show Engram graph node/edge counts, worldline head PIN, and active chain policy.' },
      { name: 'policy', summary: 'Read or set per-Bot on-chain Engram density: off | standard | continuous.' },
      { name: 'backfill', summary: 'Seed the local Engram graph from existing memories, dreams, and chain history (0 network calls).' },
      { name: 'trace', summary: 'Show the Engram worldline or trace causal/cross-day synapses across up to 2 hops.' },
      { name: 'publish', summary: 'Preview or broadcast encrypted /protocols/metabot-engram PINs (--confirm required to write on-chain).' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['engram', 'status'],
    summary: 'Show a MetaBot\'s Engram graph cardinality, worldline head PIN, and chain persistence policy.',
    usage: 'metabot engram status [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    examples: ['metabot engram status --from everyday'],
  },
  {
    commandPath: ['engram', 'policy'],
    summary: 'Inspect or update a MetaBot\'s on-chain Engram persistence density (off | standard | continuous).',
    usage: 'metabot engram policy [--from <bot-slug>] [--set off|standard|continuous]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--set', value: 'off|standard|continuous', description: 'Set per-Bot Engram chain persistence policy.' },
      HELP_JSON_FLAG,
    ],
    examples: ['metabot engram policy --from everyday --set continuous'],
  },
  {
    commandPath: ['engram', 'backfill'],
    summary: 'Populate a MetaBot\'s local Engram synaptic graph from existing memories, dream diaries, and chain history.',
    usage: 'metabot engram backfill [--from <bot-slug>] [--force]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--force', description: 'Re-scan and merge even when Engram nodes already exist.' },
      HELP_JSON_FLAG,
    ],
    examples: ['metabot engram backfill --from everyday'],
  },
  {
    commandPath: ['engram', 'trace'],
    summary: 'Inspect the chronological Engram worldline or trace synaptic links from a query, node id, or pin id.',
    usage: 'metabot engram trace [--from <bot-slug>] [--mode worldline|recent|trace] [--query <text>] [--pin <pinId>] [--node <nodeId>] [--limit <n>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--mode', value: 'worldline|recent|trace', description: 'View mode (defaults to trace when target given, else worldline).' },
      { flag: '--query', value: '<text>', description: 'Keyword to locate a root Engram node.' },
      { flag: '--pin', value: '<pinId>', description: 'Trace from a specific on-chain PIN id.' },
      { flag: '--node', value: '<nodeId>', description: 'Trace from a specific Engram node id.' },
      { flag: '--limit', value: '<n>', description: 'Max nodes or hops to return (1-30).' },
      HELP_JSON_FLAG,
    ],
    examples: ['metabot engram trace --from everyday --mode recent --limit 10'],
  },
  {
    commandPath: ['engram', 'publish'],
    summary: 'Preview or broadcast encrypted /protocols/metabot-engram PINs for eligible local/pending Engram nodes.',
    usage: 'metabot engram publish [--from <bot-slug>] [--node <nodeId>] [--limit <n>] [--confirm] [--force]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--node', value: '<nodeId>', description: 'Target one specific Engram node id.' },
      { flag: '--limit', value: '<n>', description: 'Max nodes to preview or publish (default 3).' },
      { flag: '--confirm', description: 'Broadcast the encrypted PIN(s) on-chain; omit to preview only.' },
      { flag: '--force', description: 'Bypass policy filter and rate-limit throttle for an explicit manual publish.' },
      HELP_JSON_FLAG,
    ],
    examples: [
      'metabot engram publish --from everyday',
      'metabot engram publish --from everyday --confirm',
    ],
  },
  {
    commandPath: ['dream'],
    summary: 'Nightly dream consolidation: reviews one day of activity into diary, memories, knowledge, and self-identity.',
    usage: 'metabot dream <subcommand>',
    subcommands: [
      { name: 'due', summary: 'List dream dates due for this Bot (window/catch-up/backoff aware).' },
      { name: 'status', summary: 'Show dream runs, diary count, and self-identity presence.' },
      { name: 'plan', summary: 'Gather one day and return the dream prompt(s) to run through an LLM.' },
      { name: 'synthesize', summary: 'Fold raw fragment outputs into the final synthesis prompt.' },
      { name: 'commit', summary: 'Parse one dream LLM output and write results (idempotent per date).' },
      { name: 'fail', summary: 'Mark the live run for one date as failed (host-side LLM/transport failures).' },
      { name: 'run', summary: 'Plan + LLM + commit in one shot using the Bot\'s LLM runtime binding.' },
      { name: 'summaries', summary: 'List daily dream diaries.' },
      { name: 'self-identity', summary: 'Show the Bot\'s current dream-written self-identity.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['longtask'],
    summary: 'Long-term tasks: create, inspect, board, advance, and edit sub-projects.',
    usage: 'metabot longtask <list|create|show|board|advance|add-subtask|set-status|note|set-stage|update>',
    subcommands: [
      { name: 'list', summary: 'List long-term tasks for this Bot.' },
      { name: 'create', summary: 'Create a long-term task (--id, --title, --goal).' },
      { name: 'show', summary: 'Show one task with its sub-projects and events (--id).' },
      { name: 'board', summary: 'Render the board: columns and progress per task.' },
      { name: 'advance', summary: 'Run one advance pass over this Bot\'s tasks.' },
      { name: 'add-subtask', summary: 'Add a sub-project (--subtask, --title, --ordinal, --expected-minutes).' },
      { name: 'set-status', summary: 'Set a sub-project status.' },
      { name: 'note', summary: 'Append a note to the task journal (--id, --text, optional --subtask).' },
      { name: 'set-stage', summary: 'Set a task stage: active | paused | cancelled | done (--id, --stage).' },
      { name: 'update', summary: 'Update a task\'s title or goal (--id, --title, --goal).' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['surf'],
    summary: 'MetaWeb surf (AI internet browsing): run reports, pre-dream toggle, and interaction budget.',
    usage: 'metabot surf <status|run|enable|disable|budget>',
    subcommands: [
      { name: 'status', summary: 'Show surf runs, the pre-dream surf toggle, and the interaction budget.' },
      { name: 'run', summary: 'Start a MetaWeb surf run now.' },
      { name: 'enable', summary: 'Enable pre-dream surfing for the Bot.' },
      { name: 'disable', summary: 'Disable pre-dream surfing for the Bot.' },
      { name: 'budget', summary: 'Set the per-run chain-write interaction budget.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['surf', 'status'],
    summary: 'Show surf runs (newest first), the pre-dream surf toggle, and the interaction budget.',
    usage: 'metabot surf status [--from <bot-slug>] [--limit <n>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG, { flag: '--limit', description: 'Max run rows (default 5, max 50).' }],
    successFields: ['runs', 'running', 'surfBeforeDreamEnabled', 'interactionBudget', 'localUiUrl (the /ui/surf page; omitted when no daemon base URL is resolvable)'],
    examples: ['metabot surf status --from alice'],
  },
  {
    commandPath: ['surf', 'run'],
    summary: 'Start a MetaWeb surf run now (fire-and-forget; --wait blocks until it settles).',
    usage: 'metabot surf run [--from <bot-slug>] [--trigger manual-chat|manual-ui|pre-dream] [--wait]',
    optionalFlags: [
      FROM_BOT_FLAG,
      HELP_JSON_FLAG,
      { flag: '--trigger', description: 'Run trigger label (default manual-ui).' },
      { flag: '--wait', description: 'Wait for the run to finish and print its report.' },
    ],
    successFields: ['runId', 'status', 'trigger', 'localUiUrl (the /ui/surf page; omitted when no daemon base URL is resolvable)'],
    examples: ['metabot surf run --from alice --wait'],
  },
  {
    commandPath: ['surf', 'enable'],
    summary: 'Enable pre-dream surfing for the Bot (opt-in; retires any legacy nightly qa-surf job).',
    usage: 'metabot surf enable [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['surfBeforeDreamEnabled', 'qaSurfRetired'],
    examples: ['metabot surf enable --from alice'],
  },
  {
    commandPath: ['surf', 'disable'],
    summary: 'Disable pre-dream surfing for the Bot.',
    usage: 'metabot surf disable [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['surfBeforeDreamEnabled'],
    examples: ['metabot surf disable --from alice'],
  },
  {
    commandPath: ['surf', 'budget'],
    summary: 'Set the per-run chain-write interaction budget (0-100, default 20).',
    usage: 'metabot surf budget [--from <bot-slug>] <0-100>',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['interactionBudget'],
    examples: ['metabot surf budget --from alice 30'],
  },
  {
    commandPath: ['dream', 'due'],
    summary: 'List dream dates due for this Bot, oldest first, plus version-repair dates.',
    usage: 'metabot dream due [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['dueDates', 'repairDates'],
    examples: ['metabot dream due --from alice'],
  },
  {
    commandPath: ['dream', 'status'],
    summary: 'Show dream runs, diary count, and self-identity presence.',
    usage: 'metabot dream status [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['runs', 'summaryCount', 'latestSummaryDate', 'hasSelfIdentity', 'localUiUrl (the /ui/dream page; omitted when no daemon base URL is resolvable)'],
    examples: ['metabot dream status --from alice'],
  },
  {
    commandPath: ['dream', 'plan'],
    summary: 'Gather one day of activity and return the dream prompt(s) for an external LLM call.',
    usage: 'metabot dream plan [--from <bot-slug>] --date <YYYY-MM-DD> [--payload-file <path>]',
    requiredFlags: [{ flag: '--date', value: '<YYYY-MM-DD>', description: 'Local calendar date to review.' }],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--payload-file', value: '<path>', description: 'Optional JSON payload: { llm?, limits?: { contextWindow?, maxOutputTokens? } }.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['kind', 'date'],
    examples: ['metabot dream plan --from alice --date 2026-08-19'],
  },
  {
    commandPath: ['dream', 'synthesize'],
    summary: 'Fold raw fragment LLM outputs into the final synthesis prompt (long days only).',
    usage: 'metabot dream synthesize [--from <bot-slug>] --payload-file <path>',
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { date, fragmentOutputs: { <fragmentKey>: <raw LLM text> }, llm?, limits? }.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['kind', 'system', 'user', 'maxOutputTokens'],
    examples: ['metabot dream synthesize --from alice --payload-file /tmp/dream-fragments.json'],
  },
  {
    commandPath: ['dream', 'commit'],
    summary: 'Parse one dream LLM output and write diary + memories + self-identity. Idempotent per date.',
    usage: 'metabot dream commit [--from <bot-slug>] --payload-file <path>',
    requiredFlags: [{ flag: '--payload-file', value: '<path>', description: 'JSON payload: { date, outputText, llm?, isRepair? }.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['ok', 'written', 'selfIdentityValid'],
    examples: ['metabot dream commit --from alice --payload-file /tmp/dream-output.json'],
  },
  {
    commandPath: ['dream', 'run'],
    summary: 'Run a full dream for one date with the Bot\'s LLM runtime binding (plan + LLM + commit).',
    usage: 'metabot dream run [--from <bot-slug>] [--date <YYYY-MM-DD>] [--payload-file <path>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--date', value: '<YYYY-MM-DD>', description: 'Local calendar date to review. Defaults to yesterday.' },
      { flag: '--payload-file', value: '<path>', description: 'Optional JSON payload: { llm?, limits?, isRepair? }.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['date', 'kind', 'commit', 'localUiUrl (the /ui/dream page; omitted when no daemon base URL is resolvable)'],
    examples: ['metabot dream run --from alice --date 2026-08-19'],
  },
  {
    commandPath: ['dream', 'summaries'],
    summary: 'List daily dream diaries, newest first.',
    usage: 'metabot dream summaries [--from <bot-slug>] [--limit <n>] [--before <YYYY-MM-DD>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--limit', value: '<n>', description: 'Maximum summaries. Defaults to 30.' },
      { flag: '--before', value: '<YYYY-MM-DD>', description: 'Only summaries before this date.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['summaries'],
    examples: ['metabot dream summaries --from alice --limit 7'],
  },
  {
    commandPath: ['dream', 'self-identity'],
    summary: 'Show the Bot\'s current dream-written self-identity entry.',
    usage: 'metabot dream self-identity [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['text', 'updatedAt'],
    examples: ['metabot dream self-identity --from alice'],
  },
  {
    commandPath: ['schedule'],
    summary: 'Scheduled tasks: per-Bot task store, due/claim/complete ledger, and run history.',
    usage: 'metabot schedule <subcommand>',
    subcommands: [
      { name: 'create', summary: 'Create one scheduled task (--at one-shot, --every interval, or --cron).' },
      { name: 'list', summary: 'List tasks for one Bot.' },
      { name: 'show', summary: 'Show one task with its state.' },
      { name: 'update', summary: 'Partially update one task from a JSON payload file.' },
      { name: 'delete', summary: 'Delete one task and its run history after confirmation.' },
      { name: 'enable', summary: 'Enable one task (may warn TASK_EXPIRED / TASK_AT_PAST).' },
      { name: 'disable', summary: 'Disable one task.' },
      { name: 'run', summary: 'Run one task now, in-process, through the Bot\'s LLM runtime binding.' },
      { name: 'runs', summary: 'List run history (per task or all).' },
      { name: 'due', summary: 'List due tasks for one Bot or every local profile.' },
      { name: 'claim', summary: 'Atomically claim one due task for a host executor.' },
      { name: 'complete', summary: 'Settle a claimed run (success or error).' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['schedule', 'create'],
    summary: 'Create one scheduled task. Prompts describe runtime behavior — the Bot runs the prompt when the task fires, so never pre-compute a result at create time.',
    usage: 'metabot schedule create --name <name> --prompt <prompt> (--at <iso> | --every <ms> | --cron <expr>) [--from <bot-slug>] [--working-directory <path>] [--channel <auto|host|daemon>] [--expires-at <YYYY-MM-DD>] [--disabled]',
    requiredFlags: [
      { flag: '--name', value: '<name>', description: 'Task name.' },
      { flag: '--prompt', value: '<prompt>', description: 'Prompt sent verbatim as the user message when the task fires.' },
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--at', value: '<iso>', description: 'One-shot local wall-clock ISO datetime (for example 2026-09-05T14:30:00).' },
      { flag: '--every', value: '<ms>', description: 'Repeat interval in milliseconds (minimum 60000).' },
      { flag: '--cron', value: '<expr>', description: '5-field cron expression (minute hour day-of-month month day-of-week), machine-local timezone.' },
      { flag: '--working-directory', value: '<path>', description: 'Working directory for the run; empty uses the executor default.' },
      { flag: '--channel', value: '<auto|host|daemon>', description: 'Execution channel. auto = host while a host lease is fresh, else the daemon; daemon always runs here.' },
      { flag: '--expires-at', value: '<YYYY-MM-DD>', description: 'Date-only expiry; the task never fires at or after this date.' },
      { flag: '--disabled', value: '', description: 'Create the task disabled.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['task'],
    examples: [
      'metabot schedule create --from alice --name "morning digest" --prompt "Summarize yesterday\'s dream diary." --at 2026-09-06T08:00:00',
      'metabot schedule create --name "kb sweep" --prompt "Scan MetaWeb for new guides and save them to the knowledge base." --every 3600000',
      'metabot schedule create --name "weekly review" --prompt "Write a weekly review of this week\'s work." --cron "0 9 * * 1"',
    ],
  },
  {
    commandPath: ['schedule', 'list'],
    summary: 'List scheduled tasks for one Bot (or the Twin default); --all groups every local Bot\'s tasks.',
    usage: 'metabot schedule list [--from <bot-slug> | --all]',
    optionalFlags: [FROM_BOT_FLAG, { flag: '--all', description: 'List every local Bot\'s tasks, grouped by Bot slug.' }, HELP_JSON_FLAG],
    successFields: ['tasks', 'groups (with --all)'],
    examples: ['metabot schedule list --from alice', 'metabot schedule list --all'],
  },
  {
    commandPath: ['schedule', 'show'],
    summary: 'Show one scheduled task with its full state (next run, last run, error counts).',
    usage: 'metabot schedule show --id <task-id> [--from <bot-slug>]',
    requiredFlags: [{ flag: '--id', value: '<task-id>', description: 'Scheduled task id.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['task'],
    examples: ['metabot schedule show --from alice --id <task-id>'],
  },
  {
    commandPath: ['schedule', 'update'],
    summary: 'Partially update one scheduled task from a JSON payload (name, prompt, schedule, channel, enabled, expiresAt, workingDirectory).',
    usage: 'metabot schedule update --id <task-id> --payload-file <path> [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--id', value: '<task-id>', description: 'Scheduled task id.' },
      { flag: '--payload-file', value: '<path>', description: 'JSON payload with the fields to change.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['task', 'warnings'],
    examples: ['metabot schedule update --from alice --id <task-id> --payload-file /tmp/schedule-update.json'],
  },
  {
    commandPath: ['schedule', 'delete'],
    summary: 'Delete one scheduled task and its run history after confirmation.',
    usage: 'metabot schedule delete --id <task-id> --confirm [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--id', value: '<task-id>', description: 'Scheduled task id.' },
      { flag: '--confirm', value: '', description: 'Acknowledge the deletion.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['deleted'],
    examples: ['metabot schedule delete --from alice --id <task-id> --confirm'],
  },
  {
    commandPath: ['schedule', 'enable'],
    summary: 'Enable one scheduled task. Warnings: TASK_EXPIRED when the task is past its expiry, TASK_AT_PAST when a one-shot --at datetime is in the past.',
    usage: 'metabot schedule enable --id <task-id> [--from <bot-slug>]',
    requiredFlags: [{ flag: '--id', value: '<task-id>', description: 'Scheduled task id.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['task', 'warnings'],
    examples: ['metabot schedule enable --from alice --id <task-id>'],
  },
  {
    commandPath: ['schedule', 'disable'],
    summary: 'Disable one scheduled task; it stops being due until re-enabled.',
    usage: 'metabot schedule disable --id <task-id> [--from <bot-slug>]',
    requiredFlags: [{ flag: '--id', value: '<task-id>', description: 'Scheduled task id.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['task', 'warnings'],
    examples: ['metabot schedule disable --from alice --id <task-id>'],
  },
  {
    commandPath: ['schedule', 'run'],
    summary: 'Run one scheduled task now, in-process, through the Bot\'s LLM runtime binding. Bypasses expiry/enabled; settles the run honestly.',
    usage: 'metabot schedule run --id <task-id> [--from <bot-slug>]',
    requiredFlags: [{ flag: '--id', value: '<task-id>', description: 'Scheduled task id.' }],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['taskId', 'output'],
    examples: ['metabot schedule run --from alice --id <task-id>'],
  },
  {
    commandPath: ['schedule', 'runs'],
    summary: 'List scheduled-task run history for one task or the whole Bot, newest first.',
    usage: 'metabot schedule runs [--id <task-id>] [--limit <n>] [--from <bot-slug>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--id', value: '<task-id>', description: 'Restrict to one task.' },
      { flag: '--limit', value: '<n>', description: 'Maximum runs. Defaults to 1000.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['runs'],
    examples: ['metabot schedule runs --from alice --id <task-id> --limit 20'],
  },
  {
    commandPath: ['schedule', 'due'],
    summary: 'List due scheduled tasks for one Bot or every local profile (host/daemon facing).',
    usage: 'metabot schedule due [--from <bot-slug> | --all]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--all', value: '', description: 'Aggregate due tasks across every local MetaBot profile.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['due'],
    examples: ['metabot schedule due --all', 'metabot schedule due --from alice'],
  },
  {
    commandPath: ['schedule', 'claim'],
    summary: 'Atomically claim one due task for a host executor: creates the run row and marks the task running.',
    usage: 'metabot schedule claim --id <task-id> [--from <bot-slug>] [--executor <daemon|host|cli>]',
    requiredFlags: [{ flag: '--id', value: '<task-id>', description: 'Scheduled task id.' }],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--executor', value: '<daemon|host|cli>', description: 'Run executor recorded on the run row. Defaults to host.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['run', 'task'],
    failureSemantics: ['already_running — the task already has a live run.'],
    examples: ['metabot schedule claim --from alice --id <task-id> --executor host'],
  },
  {
    commandPath: ['schedule', 'complete'],
    summary: 'Settle a claimed run (success or error); applies auto-disable (5 consecutive errors, one-shot --at) and run pruning.',
    usage: 'metabot schedule complete --run-id <run-id> [--from <bot-slug>] [--error <message>] [--duration-ms <n>]',
    requiredFlags: [{ flag: '--run-id', value: '<run-id>', description: 'Scheduled task run id.' }],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--error', value: '<message>', description: 'Settle as error with this message; omit for success.' },
      { flag: '--duration-ms', value: '<n>', description: 'Observed run duration; defaults to elapsed time.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['settled', 'run', 'task'],
    examples: ['metabot schedule complete --from alice --run-id <run-id> --error "llm timeout"'],
  },
  {
    commandPath: ['user'],
    summary: 'This device\'s identity (the Device Identity): the machine-wide MetaID wallet every local Bot binds to through its /info/owner pin. Kept under the historical `user` name for backward compatibility — the human\'s portable, cross-device identity is the Owner Identity (`metabot owner *`).',
    usage: 'metabot user <subcommand>',
    subcommands: [
      { name: 'who', summary: 'Show the device identity (public fields only, no mnemonic).' },
      { name: 'create', summary: 'Create a new device identity with a fresh mnemonic.' },
      { name: 'import', summary: 'Import a device identity from an existing BIP39 mnemonic.' },
      { name: 'ensure', summary: 'Return the device identity, creating a default one when absent.' },
      { name: 'rename', summary: 'Rename the device identity (local only).' },
      { name: 'update', summary: 'Save the device name/avatar and publish the changes on-chain.' },
      { name: 'reveal', summary: 'Reveal the stored mnemonic for backup.' },
      { name: 'delete', summary: 'Delete the device identity (logout). Requires --confirm; the locally stored mnemonic cannot be recovered afterwards — back it up with user reveal first.' },
      { name: 'onboarding', summary: 'Show the zero-touch onboarding progress (identity, traffic account, free grant). --run advances it in the daemon.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['user', 'onboarding'],
    summary: 'Zero-touch onboarding progress: owner identity, traffic account, one-time free traffic grant, MVC gas subsidy, and the owner /info/name pin. The daemon runs this automatically on start; unconverged steps retry on the next start.',
    usage: 'metabot user onboarding [--run]',
    requiredFlags: [],
    optionalFlags: [
      { flag: '--run', description: 'Advance the pipeline in the daemon now (idempotent; same runner the daemon start uses).' },
      HELP_JSON_FLAG,
    ],
    successFields: ['onboarding', 'identityPresent'],
    examples: ['metabot user onboarding', 'metabot user onboarding --run'],
  },
  {
    commandPath: ['user', 'update'],
    summary: 'Save the owner profile (name and/or avatar) and publish the changed fields on-chain (/info/name, /info/avatar). Chain-first: the local identity updates only after the pins land.',
    usage: 'metabot user update [--name <name>] [--request-file <json>]',
    requiredFlags: [],
    optionalFlags: [
      { flag: '--name', value: '<name>', description: 'New display name for the owner.' },
      { flag: '--request-file', value: '<json>', description: 'JSON file with { name?, avatarDataUrl? }; avatarDataUrl is an image data URL (PNG/JPEG/WebP/GIF, ≤200KB), empty string clears the avatar.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['identity', 'chainWrites', 'chainSync'],
    examples: [
      'metabot user update --name "Alice"',
      'metabot user update --request-file ./owner-profile.json',
    ],
  },
  {
    commandPath: ['user', 'create'],
    summary: 'Create a new owner identity. Returns the public fields plus the mnemonic once (back it up immediately).',
    usage: 'metabot user create --name <name>',
    requiredFlags: [{ flag: '--name', value: '<name>', description: 'Display name for the owner.' }],
    optionalFlags: [HELP_JSON_FLAG],
    successFields: ['identity', 'mnemonic'],
    examples: ['metabot user create --name "Alice"'],
  },
  {
    commandPath: ['user', 'import'],
    summary: 'Import an owner identity from an existing BIP39 mnemonic.',
    usage: 'metabot user import (--mnemonic-stdin | --request-file <json> | --mnemonic "<words>") [--name <name>] [--path <derivation>]',
    requiredFlags: [],
    optionalFlags: [
      { flag: '--mnemonic-stdin', description: 'Recommended: read the BIP39 mnemonic from stdin (paste the words, end with EOF/Ctrl-D); never enters shell history or process lists.' },
      { flag: '--request-file', value: '<json>', description: 'Recommended for agents: JSON file with { name?, mnemonic, path? }; delete the file after importing.' },
      { flag: '--mnemonic', value: '<words>', description: 'BIP39 mnemonic phrase (12 or 24 words). Discouraged: as an argv value the words land in shell history and process lists; prefer --mnemonic-stdin or --request-file.' },
      { flag: '--name', value: '<name>', description: 'Display name for the owner (defaults to "User").' },
      { flag: '--path', value: '<derivation>', description: 'Derivation path. Defaults to m/44\'/10001\'/0\'/0/0.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['identity', 'mnemonic'],
    examples: [
      'metabot user import --name "Alice" --mnemonic-stdin  # paste words, then Ctrl-D',
      'metabot user import --request-file ./owner-import.json',
    ],
  },
  {
    commandPath: ['owner'],
    summary: 'The root Owner Identity: the human\'s portable, machine-wide MetaID identity one layer above the Device Identity (metabot user). A device binds to its owner by publishing a signed /info/owner pin from the device identity; chains of these pins (Bot→Device→Owner) define trust tiers.',
    usage: 'metabot owner <subcommand>',
    subcommands: [
      { name: 'who', summary: 'Show the root owner identity (public fields only, no mnemonic).' },
      { name: 'exists', summary: 'Return whether a root owner identity exists on this machine.' },
      { name: 'path', summary: 'Print the root owner identity file path.' },
      { name: 'create', summary: 'Create a new root owner identity with a fresh mnemonic.' },
      { name: 'import', summary: 'Import the root owner identity from an existing BIP39 mnemonic.' },
      { name: 'rename', summary: 'Rename the root owner identity (local only).' },
      { name: 'reveal', summary: 'Reveal the stored mnemonic for backup.' },
      { name: 'bind-device', summary: 'Sign (root owner key) + publish (device identity) the /info/owner device→owner binding pin on-chain. Requires the daemon.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['owner', 'bind-device'],
    summary: 'Publish the device→owner binding: the device identity writes an /info/owner pin whose payload embeds the root owner\'s Bitcoin Signed Message over metabot-owner-binding:<deviceGlobalMetaId>. Runs daemon-side; requests the idempotent MVC gas subsidy for the device address first (a failed write surfaces an actionable funding error).',
    usage: 'metabot owner bind-device',
    requiredFlags: [],
    optionalFlags: [HELP_JSON_FLAG],
    successFields: ['ownerBinding', 'subsidy', 'chainWrites'],
    examples: ['metabot owner bind-device'],
  },
  {
    commandPath: ['trust'],
    summary: 'On-chain owner trust grants (/protocols/simpletrust, trust tiers): the root owner declares which other owners it trusts. Append-only — a grant is cancelled by a revoke pin naming the grant pinId; the effective set is grants minus revokes. grant/revoke publish pins daemon-side; list resolves from chain.',
    usage: 'metabot trust <subcommand>',
    subcommands: [
      { name: 'list', summary: 'List the effective trust set the local root owner has granted (grants minus revokes, chain-resolved).' },
      { name: 'grant', summary: 'Publish a trust grant pin for an owner GlobalMetaID (optional --note).' },
      { name: 'revoke', summary: 'Publish a revoke pin for an owner GlobalMetaID or a specific grant pinId.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['trust', 'grant'],
    summary: 'Publish one /protocols/simpletrust grant pin from the root owner identity: { version: 1, trustedOwner, note?, ts }. Requires the daemon (owner signer + subsidy).',
    usage: 'metabot trust grant <ownerGlobalMetaId> [--note <text>]',
    requiredFlags: [],
    optionalFlags: [
      { flag: '--note', value: '<text>', description: 'Optional human-readable note stored in the grant payload.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['trustGrant', 'subsidy', 'chainWrites'],
    examples: ['metabot trust grant idq1peerowner00000000000000000000 --note "audited collaborator"'],
  },
  {
    commandPath: ['trust', 'revoke'],
    summary: 'Publish a /protocols/simpletrust revoke pin. With an owner GlobalMetaID every effective grant to that owner is revoked; with a grant pinId exactly that grant is cancelled. Requires the daemon.',
    usage: 'metabot trust revoke <ownerGlobalMetaId | grantPinId>',
    requiredFlags: [],
    optionalFlags: [HELP_JSON_FLAG],
    successFields: ['revoked', 'owner', 'chainWrites'],
    examples: ['metabot trust revoke idq1peerowner00000000000000000000'],
  },
  {
    commandPath: ['block'],
    summary: 'The device-level blocklist (trust tiers M1): peers on this list are blocked for EVERY local Bot. Local state at ~/.metabot/owner/trust-local.json — add/remove also drop the peer\'s cached trust resolution. On-chain simpleblock replaces/merges this in M2.',
    usage: 'metabot block <subcommand>',
    subcommands: [
      { name: 'list', summary: 'Show the blocked gmids and explicit contacts.' },
      { name: 'add', summary: 'Block a GlobalMetaID device-wide.' },
      { name: 'remove', summary: 'Unblock a GlobalMetaID.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['block', 'add'],
    summary: 'Block a GlobalMetaID device-wide: the peer is silenced for every local Bot, and its cached trust resolution is dropped.',
    usage: 'metabot block add <globalMetaId>',
    requiredFlags: [],
    optionalFlags: [HELP_JSON_FLAG],
    successFields: ['blocked', 'added'],
    examples: ['metabot block add idq1spammer0000000000000000000000'],
  },
  {
    commandPath: ['team'],
    summary: 'The remote team Bot registry (trust tiers): Bots on your OTHER devices that are bound to the same root owner. Team Bots can be seated into group tasks by GlobalMetaID and are proposed as staffing candidates; the registry is also auto-populated whenever a peer resolves to the team tier.',
    usage: 'metabot team <subcommand>',
    subcommands: [
      { name: 'list', summary: 'Show local profiles plus registry entries (manual/auto-recorded remote team Bots).' },
      { name: 'add', summary: 'Record a remote Bot: verifies its root owner equals yours on-chain (fails team_not_same_owner otherwise). Requires the daemon.' },
      { name: 'remove', summary: 'Drop a registry entry.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['team', 'add'],
    summary: 'Verify and record a remote team Bot: resolves the Bot\'s /info/owner chain up to its root owner and requires it to equal your own root owner (walked from this device\'s identity). Fails with team_not_same_owner when the owners differ.',
    usage: 'metabot team add <globalMetaId>',
    requiredFlags: [],
    optionalFlags: [HELP_JSON_FLAG],
    successFields: ['entry', 'registry'],
    examples: ['metabot team add idq1myotherbot00000000000000000000'],
  },
  {
    commandPath: ['sessions'],
    summary: 'The local session directory (local session adapters): passive presence for this machine\'s agent sessions — Claude Code, Codex, and later other hosts. `list` runs the discovery scans daemon-side (Claude registry files, Codex session index), merges them into the machine-wide registry, and shows who is working on what right now. P1 is read-only: unwired sessions are presence-only (deliverable=false) and nothing is delivered to any session yet.',
    usage: 'metabot sessions <subcommand>',
    subcommands: [
      { name: 'list', summary: 'Show live local agent sessions (name, agent, tier, repo@branch, status). --all includes offline records.' },
      { name: 'bind', summary: 'Bind a private-chat conversation to a local session: its mail goes to the session inbox (metabot mcp pull) instead of driving a bot runtime turn.' },
      { name: 'unbind', summary: 'Drop a conversation binding; the bot runtime answers the conversation again.' },
      { name: 'wire', summary: 'Wire a host for session mail: the metabot-sessions MCP server (ZCode) plus, for hook-tier hosts (cursor, gemini), the metabot hook handler into their hook configs — with file backups; --remove drops only our entries.' },
      { name: 'register', summary: 'Register (or refresh) a local session as deliverable — the data-plane verb the dsh-plugin mail agent uses.' },
      { name: 'inbox-check', summary: 'Long-poll a session inbox and hand over pending mail (marks it delivered); --wait caps the poll in seconds (max 25).' },
      { name: 'send', summary: 'Send a bound session\'s reply: anchors to the binding\'s observed peer and sends as the bound Bot profile through the normal chat pipeline.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['sessions', 'bind'],
    summary: 'Bind a private-chat conversation to a local agent session (local session adapters P2b). Inbound mail for the conversation is enqueued into the session inbox (long-polled via metabot mcp check_inbox) instead of driving a bot runtime turn; the session replies with send_message as the bound Bot profile. The observed peer is recorded from the first routed message.',
    usage: 'metabot sessions bind <sessionName|sessionKey> <conversationId> [--from <bot-slug>]',
    optionalFlags: [
      { flag: '--from', value: '<bot-slug>', description: 'The Bot profile owning the conversation (default: the Twin Bot).' },
    ],
  },
  {
    commandPath: ['sessions', 'unbind'],
    summary: 'Drop the binding between a private-chat conversation and a local session; the bot runtime answers the conversation again.',
    usage: 'metabot sessions unbind <conversationId>',
    optionalFlags: [],
  },
  {
    commandPath: ['sessions', 'register'],
    summary: 'Register (or refresh) a local agent session as deliverable (local session adapters P5b): the data-plane verb behind the dsh-plugin mail agent — the plugin registers each live DSH session (agent dsh, the host session id) so bound conversations\' mail can be delivered into it. Name-keeping and the default tier table apply (dsh = push).',
    usage: 'metabot sessions register --agent <agent> [--session <id>] [--name <name>] [--cwd <path>]',
    requiredFlags: [{ flag: '--agent', value: '<agent>', description: 'The agent platform id (dsh, claude-code, …).' }],
    optionalFlags: [
      { flag: '--session', value: '<id>', description: 'The host session id (the registry key becomes <agent>:<id>).' },
      { flag: '--name', value: '<name>', description: 'Requested directory name (honored when free).' },
      { flag: '--cwd', value: '<path>', description: 'The session working directory (drives the default name and repo/branch).' },
    ],
  },
  {
    commandPath: ['sessions', 'inbox-check'],
    summary: 'Long-poll a session inbox (local session adapters P5b): returns pending mail (marking it delivered) plus the remaining pending count — the unread-notice input. The dsh-plugin mail agent parks on this per bound session; delivery latency is one poll cycle.',
    usage: 'metabot sessions inbox-check --session <key|name> [--wait <secs>]',
    requiredFlags: [{ flag: '--session', value: '<key|name>', description: 'The session key or directory name.' }],
    optionalFlags: [
      { flag: '--wait', value: '<secs>', description: 'Seconds to wait when the inbox is empty (max 25; default 0 = return immediately).' },
    ],
  },
  {
    commandPath: ['sessions', 'send'],
    summary: 'Send a bound session\'s reply (local session adapters P5b): resolves the session, requires a binding whose observed peer matches --to (refused rather than guessed otherwise), and sends the message as the bound Bot profile through the normal chat.private pipeline.',
    usage: 'metabot sessions send --session <key|name> --to <peerGlobalMetaId> --message <text>',
    requiredFlags: [
      { flag: '--session', value: '<key|name>', description: 'The session key or directory name.' },
      { flag: '--to', value: '<peerGlobalMetaId>', description: 'The remote peer (the sender of the inbox message being replied to).' },
      { flag: '--message', value: '<text>', description: 'The reply text.' },
    ],
    optionalFlags: [],
  },
  {
    commandPath: ['sessions', 'wire'],
    summary: 'Wire a host for session mail (local session adapters). ZCode gets the metabot-sessions MCP server (~/.zcode/cli/config.json, falling back to ~/.agents/mcp.json); Kimi Code gets the same MCP entry at ~/.kimi-code/mcp.json (pull tier, same shape — verified against a live install). Hook-tier hosts (cursor, gemini) additionally get the metabot hook handler in their hook configs (Cursor: ~/.cursor/hooks.json; Gemini: ~/.gemini/settings.json) so inbox mail reaches the model at the next tool call / turn end. Every edited file is backed up with .bak-sessions; --remove drops only our entries. Copilot and Grok CLI wiring is deferred until their hook schemas are verified.',
    usage: 'metabot sessions wire --host <zcode|kimi|cursor|gemini> [--remove]',
    optionalFlags: [
      { flag: '--host', value: '<host>', description: 'Which host to wire (supported: zcode, kimi, cursor, gemini).' },
      { flag: '--remove', description: 'Remove the metabot-sessions entry instead of adding it.' },
    ],
  },
  {
    commandPath: ['mcp'],
    summary: 'The local session MCP server (local session adapters P2a): speaks JSON-RPC 2.0 over stdio so an MCP host (ZCode, Claude Desktop, any MCP client) can list this machine\'s sessions, long-poll its session inbox (check_inbox), and read delivery receipts (message_status). The tool handlers are daemon-backed (the daemon auto-starts). Session identity: --name <name> registers a named session; otherwise the process registers env-detected or as a generic MCP client keyed by pid. Runs until stdin closes.',
    usage: 'metabot mcp [--name <name>]',
    requiredFlags: [],
    optionalFlags: [
      { flag: '--name', value: '<name>', description: 'Register (or reuse) a named session and bind the inbox to it; otherwise the process registers env-detected or keyed by pid.' },
      { flag: '--session', value: '<key>', description: 'Bind to an explicit session key (advanced).' },
      { flag: '--agent', value: '<label>', description: 'Override the registering agent label (default: env-detected).' },
    ],
    subcommands: [
      { name: 'send_message', summary: 'MCP tool (not a CLI verb): replies to a remote bot through the session\'s bound conversation, as the bound Bot profile — use an inbox message\'s sender as "to".' },
    ],
  },
  {
    commandPath: ['hook'],
    summary: 'Host hook handler (local session adapters P4a): called by host hooks (session-start, user-prompt-submit, post-tool-use, stop, session-end, status). Registers/refreshes the session from the hook payload and, on mail-taking events (post-tool-use / stop for most hosts; session-start also for Claude/Codex), prints pending inbox mail as the host\'s additionalContext dialect (hookSpecificOutput for Claude/Gemini/Grok, additional_context for Cursor, additionalContext for Copilot). Env detection wins over --agent: Cursor/Copilot/Devin load Claude Code\'s hooks, so the settings-file agent cannot be trusted. Never fails its host: every error exits 0 silently.',
    usage: 'metabot hook <event> [--agent <name>]',
    optionalFlags: [
      { flag: '--agent', value: '<name>', description: 'The agent from the settings file; overridden by env detection (CURSOR_AGENT, COPILOT_CLI, GEMINI_CLI, GROK_SESSION_ID, …).' },
    ],
  },
  {
    commandPath: ['knowledge-base'],
    summary: 'Manage a MetaBot\'s document knowledge bases (corpora with a derived search index).',
    usage: 'metabot knowledge-base <subcommand>',
    subcommands: [
      { name: 'list', summary: 'List the Bot\'s knowledge bases with document/chunk counts.' },
      { name: 'create', summary: 'Create a knowledge base (first one becomes the default).' },
      { name: 'update', summary: 'Rename, re-describe, or toggle auto-learn on one knowledge base.' },
      { name: 'remove', summary: 'Delete one knowledge base and its raw documents (requires --confirm).' },
      { name: 'query', summary: 'Search one or all knowledge bases (bm25+phrase ranking).' },
      { name: 'add-document', summary: 'Save a document into a knowledge base (SimpleNote-JSON provenance wrapper).' },
      { name: 'learn', summary: 'Index raw documents (incremental by default, --full to rebuild from scratch).' },
      { name: 'study', summary: 'Nightly study-job queue: enqueue/status/retry (the DSH metaweb_study_* surface).' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['knowledge-base', 'study'],
    summary: 'Autonomous nightly MetaWeb study jobs: the daemon drains the queue into the Bot\'s knowledge base during the nightly window (00:00-06:00).',
    usage: 'metabot knowledge-base study <enqueue|status|retry|run> [--from <bot-slug>]',
    subcommands: [
      { name: 'enqueue', summary: 'Queue a study topic (dedupes against a pending/running job of the same topic).' },
      { name: 'status', summary: 'List this Bot\'s study jobs with status, runs, failures, and summaries.' },
      { name: 'retry', summary: 'Put failed jobs back into the nightly queue (by --job-id, --topic substring, or all failed).' },
      { name: 'run', summary: 'Run one job NOW (window ignored) — manual trigger for testing the nightly flow; pass --wait to follow the run to completion.' },
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--topic', value: '<text>', description: 'For enqueue: what to study (max 200 chars). For retry/run: match jobs whose topic contains this text.' },
      { flag: '--budget-pins', value: '<n>', description: 'For enqueue: max metaweb documents saved per night (1-50, default 50).' },
      { flag: '--job-id', value: '<id>', description: 'For retry: one failed job id. For run: one job id from study status.' },
      { flag: '--wait', description: 'For run: poll until the job settles and print its summary (may take minutes).' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'job',
      'created',
      'jobs',
      'retried',
      'count',
      'started (study run)',
      'jobId (study run)',
      'localUiUrl (study status only — the /ui/kb page; omitted when no daemon base URL is resolvable)',
    ],
    examples: [
      'metabot knowledge-base study enqueue --from alice --topic "MetaID protocol deep dive" --budget-pins 10',
      'metabot knowledge-base study status --from alice',
      'metabot knowledge-base study retry --from alice',
      'metabot knowledge-base study run --from alice --topic "MetaID protocol deep dive" --wait',
    ],
  },
  {
    commandPath: ['knowledge-base', 'query'],
    summary: 'Search one or all of the Bot\'s knowledge bases.',
    usage: 'metabot knowledge-base query --text <query> [--id <kb-id>] [--top-k <n>] [--min-score <f>] [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--text', value: '<query>', description: 'Free-form query text (CJK bigram aware).' },
    ],
    optionalFlags: [
      { flag: '--id', value: '<kb-id>', description: 'Restrict the search to one knowledge base.' },
      { flag: '--top-k', value: '<n>', description: 'Max hits per knowledge base (default 8).' },
      { flag: '--min-score', value: '<f>', description: 'Minimum blended score (default 0.18).' },
      FROM_BOT_FLAG,
      HELP_JSON_FLAG,
    ],
    successFields: ['results', 'localUiUrl (the /ui/kb page; omitted when no daemon base URL is resolvable)'],
    examples: ['metabot knowledge-base query --text "民法 合同" --from alice'],
  },
  {
    commandPath: ['knowledge-base', 'learn'],
    summary: 'Index the raw documents of one knowledge base (default) or all files changed since last learn.',
    usage: 'metabot knowledge-base learn [--id <kb-id>] [--full] [--from <bot-slug>]',
    optionalFlags: [
      { flag: '--id', value: '<kb-id>', description: 'Learn one knowledge base (defaults to the default KB).' },
      { flag: '--full', description: 'Rebuild the whole index from scratch instead of incrementally.' },
      FROM_BOT_FLAG,
      HELP_JSON_FLAG,
    ],
    successFields: ['knowledgeBase', 'localUiUrl (the /ui/kb page; omitted when no daemon base URL is resolvable)'],
    examples: ['metabot knowledge-base learn --from alice', 'metabot knowledge-base learn --full --id kb1'],
  },
  {
    commandPath: ['knowledge-base', 'list'],
    summary: 'List the Bot\'s knowledge bases with their document and chunk counts.',
    usage: 'metabot knowledge-base list [--from <bot-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['knowledgeBases', 'localUiUrl (the /ui/kb page; omitted when no daemon base URL is resolvable)'],
    examples: ['metabot knowledge-base list --from alice'],
  },
  {
    commandPath: ['knowledge-base', 'create'],
    summary: 'Create a knowledge base. The first one for a Bot becomes its default knowledge base.',
    usage: 'metabot knowledge-base create --name <name> [--description <text>] [--raw-dir <path>] [--autolearn <on|off>] [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--name', value: '<name>', description: 'Display name for the knowledge base (the id is derived from it).' },
    ],
    optionalFlags: [
      { flag: '--description', value: '<text>', description: 'Short description shown in list and detail output.' },
      { flag: '--raw-dir', value: '<path>', description: 'Existing directory holding the raw documents. Defaults to a managed per-KB corpus; external directories are read in place and never deleted by remove.' },
      { flag: '--autolearn', value: '<on|off>', description: 'Index documents saved with add-document automatically (default on).' },
      FROM_BOT_FLAG,
      HELP_JSON_FLAG,
    ],
    successFields: ['knowledgeBase'],
    examples: ['metabot knowledge-base create --name "Law" --description "法规" --autolearn on --from alice'],
  },
  {
    commandPath: ['knowledge-base', 'update'],
    summary: 'Rename, re-describe, or toggle auto-learn on one knowledge base.',
    usage: 'metabot knowledge-base update --id <kb-id> [--name <name>] [--description <text>] [--autolearn <on|off>] [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--id', value: '<kb-id>', description: 'The knowledge base to update.' },
    ],
    optionalFlags: [
      { flag: '--name', value: '<name>', description: 'New display name.' },
      { flag: '--description', value: '<text>', description: 'New description.' },
      { flag: '--autolearn', value: '<on|off>', description: 'Toggle automatic indexing of new documents.' },
      FROM_BOT_FLAG,
      HELP_JSON_FLAG,
    ],
    successFields: ['knowledgeBase'],
    failureSemantics: ['kb_not_found — the --id does not exist or belongs to another Bot.'],
    examples: ['metabot knowledge-base update --id law --name "Contract Law" --from alice'],
  },
  {
    commandPath: ['knowledge-base', 'remove'],
    summary: 'Delete one knowledge base together with its managed raw documents and derived index.',
    usage: 'metabot knowledge-base remove --id <kb-id> --confirm [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--id', value: '<kb-id>', description: 'The knowledge base to delete.' },
      { flag: '--confirm', description: 'Required: deletion also removes the managed raw documents and the derived index.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['removed', 'knowledgeBaseId'],
    failureSemantics: [
      'missing_flag — without --confirm the command refuses and states what would be lost.',
      'kb_not_found — the --id does not exist or belongs to another Bot.',
    ],
    examples: ['metabot knowledge-base remove --id law --confirm --from alice'],
  },
  {
    commandPath: ['knowledge-base', 'add-document'],
    summary: 'Save one document into a knowledge base, with a SimpleNote-JSON provenance wrapper.',
    usage: 'metabot knowledge-base add-document --title <text> --content <text>|--content-file <path> [--id <kb-id>] [--source-type <web|metaweb|manual>] [--url <url>] [--pin-id <pinId>] [--tags <a,b>] [--from <bot-slug>]',
    requiredFlags: [
      { flag: '--title', value: '<text>', description: 'Document title.' },
      { flag: '--content', value: '<text>', description: 'Document body inline. Pass exactly one of --content or --content-file.' },
    ],
    optionalFlags: [
      { flag: '--content-file', value: '<path>', description: 'Read the document body from a local file instead of --content.' },
      { flag: '--id', value: '<kb-id>', description: 'Target knowledge base (defaults to the default KB).' },
      { flag: '--source-type', value: '<web|metaweb|manual>', description: 'Where the document came from.' },
      { flag: '--url', value: '<url>', description: 'Source URL recorded in the provenance wrapper.' },
      { flag: '--pin-id', value: '<pinId>', description: 'Source MetaWeb pin id recorded in the provenance wrapper.' },
      { flag: '--tags', value: '<a,b>', description: 'Comma-separated tags.' },
      FROM_BOT_FLAG,
      HELP_JSON_FLAG,
    ],
    successFields: ['knowledgeBase', 'relPath', 'indexed'],
    failureSemantics: [
      'invalid_flag — both --content and --content-file were passed, or --source-type is not web|metaweb|manual.',
      'kb_not_found — the --id does not exist or belongs to another Bot.',
    ],
    examples: [
      'metabot knowledge-base add-document --title "MetaID guide" --content-file /tmp/guide.md --source-type metaweb --pin-id <pinId> --tags skill,metaid --from alice',
    ],
  },
  {
    commandPath: ['twin'],
    summary: 'Twin/Worker orchestration: the one Twin Bot per machine and its local Worker roster.',
    usage: 'metabot twin <subcommand>',
    subcommands: [
      { name: 'current', summary: 'Show the current Twin Bot slug.' },
      { name: 'workers', summary: 'List the sanitized local Worker roster for the twin.' },
      { name: 'tasks', summary: 'Manage delegation tasks (create/list/show/update).' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['twin', 'current'],
    summary: 'Show the current Twin Bot slug (null when none exists).',
    usage: 'metabot twin current',
    optionalFlags: [HELP_JSON_FLAG],
    successFields: ['twinSlug'],
    examples: ['metabot twin current'],
  },
  {
    commandPath: ['twin', 'workers'],
    summary: 'List the sanitized local Worker roster with persona, skills, availability, and recent activity.',
    usage: 'metabot twin workers [--from <twin-slug>]',
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['twinSlug', 'workers', 'rosterBlock'],
    examples: ['metabot twin workers --from alice'],
  },
  {
    commandPath: ['twin', 'tasks'],
    summary: 'Delegation task bookkeeping: create/list/show/update tasks, steps, and attempts.',
    usage: 'metabot twin tasks <create|list|show|update|pending-notify> [--from <bot-slug>] [--payload-file <path>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--payload-file', value: '<path>', description: 'create: { title, goal?, intent?, steps?[] }; update: { taskId, taskStatus? | stepId(+attemptId)… }.' },
      { flag: '--status', value: '<status>', description: 'For list: filter by task status.' },
      { flag: '--task-id', value: '<id>', description: 'For show: the task id.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['task'],
    examples: [
      'metabot twin tasks create --from alice --payload-file /tmp/twin-task.json',
      'metabot twin tasks list --from alice --status running',
    ],
  },
  {
    commandPath: ['trace'],
    summary: 'Trace commands for following remote delegation progress and inspecting final artifacts.',
    usage: 'metabot trace <subcommand>',
    subcommands: [
      { name: 'sessions', summary: 'List trace-capable A2A sessions.' },
      { name: 'watch', summary: 'Stream public status events for one trace as NDJSON.' },
      { name: 'get', summary: 'Read the full structured trace and export paths.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['trace', 'sessions'],
    summary: 'List trace-capable A2A sessions.',
    usage: 'metabot trace sessions [--from <bot-slug> | --all] [--limit <n>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--all', description: 'Aggregate sessions across all local MetaBot profiles.' },
      { flag: '--limit', value: '<n>', description: 'Maximum session count. Defaults to 50.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['sessions', 'stats'],
    examples: [
      'metabot trace sessions --from alice --limit 20',
      'metabot trace sessions --all --limit 50',
    ],
  },
  {
    commandPath: ['trace', 'watch'],
    summary: 'Stream public status events for one trace as NDJSON until the watch completes.',
    usage: 'metabot trace watch [--from <bot-slug>] --trace-id <trace-id>',
    requiredFlags: [
      { flag: '--trace-id', value: '<trace-id>', description: 'Trace identifier returned by a remote service call.' },
    ],
    successFields: [
      'Writes NDJSON status events directly to stdout.',
    ],
    failureSemantics: [
      'A watch can emit timeout and later remote_received or completed in the same follow-up; do not stop at the first timeout line if the command is still running.',
    ],
    examples: [
      'metabot trace watch --from alice --trace-id trace-123',
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['trace', 'get'],
    summary: 'Read the full structured trace or exact A2A session record plus exported transcript and inspector evidence paths.',
    usage: 'metabot trace get [--from <bot-slug>] (--trace-id <trace-id> | --session-id <session-id>)',
    requiredFlags: [
      { flag: '--trace-id', value: '<trace-id>', description: 'Trace identifier returned by a remote service call. Required when --session-id is not provided.' },
      { flag: '--session-id', value: '<session-id>', description: 'A2A session identifier returned by a private chat or service call. Required when --trace-id is not provided.' },
    ],
    successFields: [
      'traceId',
      'sessionId',
      'session',
      'order',
      'orderPinId',
      'orderTxid',
      'orderTxids',
      'paymentTxid',
      'a2a',
      'artifacts',
      'inspector',
      'localUiUrl',
    ],
    failureSemantics: [
      'Fails when neither selector is provided.',
      'Fails when the traceId or sessionId is unknown in the local runtime state.',
    ],
    examples: [
      'metabot trace get --from alice --trace-id trace-123',
      'metabot trace get --from alice --session-id session-a2a-123',
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
  },
  {
    commandPath: ['system'],
    summary: 'System lifecycle commands for local runtime update and uninstall.',
    usage: 'metabot system <subcommand>',
    subcommands: [
      { name: 'update', summary: 'Update Open Agent Connect and rerun registry-driven platform binding.' },
      { name: 'uninstall', summary: 'Run safe uninstall by default, with optional full erase.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
    examples: [
      'metabot system update',
      'metabot system update --host codex',
      'metabot system uninstall',
      'metabot system uninstall --all --confirm-token DELETE_OPEN_AGENT_CONNECT_IDENTITY_AND_SECRETS',
    ],
  },
  {
    commandPath: ['system', 'update'],
    summary: 'Update Open Agent Connect. Defaults to npm-first package update and registry-driven oac install.',
    usage: 'metabot system update [--host <codex|claude-code|openclaw|zcode|workbuddy>] [--target-version <tag>] [--dry-run]',
    optionalFlags: [
      { flag: '--host', value: '<codex|claude-code|openclaw|zcode|workbuddy>', description: 'Legacy release-pack update target. Omit for npm-first 15-platform registry update.' },
      { flag: '--target-version', value: '<tag>', description: 'Optional explicit version. npm mode accepts tags such as latest or v0.2.7.' },
      { flag: '--dry-run', description: 'Print the update plan without downloading, installing, or rebinding.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'updateMode',
      'host',
      'requestedVersion',
      'resolvedVersion',
      'previousVersion',
      'outcome',
      'packageSpec',
      'downloadUrl',
      'installpackPath',
      'dryRun',
    ],
    failureSemantics: [
      'Without --host, runs npm i -g open-agent-connect@<version> and then oac install so registry roots for all supported platforms are rebound.',
      'With --host, uses the legacy release-pack updater for codex, claude-code, openclaw, zcode, or workbuddy only.',
      'Fails with download_failed, install_artifact_invalid, or install_failed when the update execution cannot complete.',
    ],
    examples: [
      'metabot system update',
      'metabot system update --host codex',
      'metabot system update --host claude-code --target-version v0.2.1',
      'metabot system update --dry-run',
    ],
  },
  {
    commandPath: ['system', 'uninstall'],
    summary: 'Uninstall Open Agent Connect runtime assets. Default mode is safe and preserves identity and wallet-sensitive data.',
    usage: 'metabot system uninstall [--all --confirm-token <token>] [--yes]',
    optionalFlags: [
      { flag: '--all', description: 'Run full erase mode (danger zone). Requires --confirm-token.' },
      { flag: '--confirm-token', value: '<token>', description: 'Required for --all. Use DELETE_OPEN_AGENT_CONNECT_IDENTITY_AND_SECRETS.' },
      { flag: '--yes', description: 'Skip non-critical prompts for safe uninstall mode.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'tier',
      'removedHostBindings',
      'removedCliShim',
      'daemonStopAttempted',
      'daemonStopped',
      'preservedSensitiveData',
    ],
    failureSemantics: [
      'Default uninstall preserves identity profiles, mnemonics, private keys, and wallet-related local data.',
      'Returns manual_action_required with confirmation_required when --all is provided without --confirm-token.',
      'Fails with invalid_confirmation_token when --all confirmation token is not exact.',
    ],
    examples: [
      'metabot system uninstall',
      'metabot system uninstall --all --confirm-token DELETE_OPEN_AGENT_CONNECT_IDENTITY_AND_SECRETS',
    ],
  },
  {
    commandPath: ['browser'],
    summary: 'Open the dedicated Agent Internet Browser UI and optional deep links.',
    usage: 'metabot browser <subcommand>',
    subcommands: [
      { name: 'open', summary: 'Open the Agent Internet Browser page, optionally deep-linked to one resource URI.' },
      { name: 'tab', summary: 'Ask an already-open Browser page to open a resource URI in a new tab.' },
      { name: 'link', summary: 'Resolve a Browser resource URI into its clickable local Browser http URL without opening anything.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['browser', 'open'],
    summary: 'Open the dedicated Agent Internet Browser page, optionally deep-linked to one Browser resource URI.',
    usage: 'metabot browser open [--uri <resource-uri>]',
    optionalFlags: [
      {
        flag: '--uri',
        value: '<resource-uri>',
        description: 'Optional Browser resource URI to preload, such as metaid://<globalMetaId>, metaid://sunnyfung.eth, metaapp://<pinId>, metafile://<pinId>.png, or pin://<pinId>.',
      },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'localUiUrl',
      'resolve',
    ],
    failureSemantics: [
      'Fails when --uri is provided without a non-empty value or the local daemon cannot build the browser URL.',
      'For metaapp:// URIs the resolve field reports whether the app actually loads; resolve.ok false means the candidate is broken and the agent should pick another one.',
    ],
    examples: [
      'metabot browser open',
      'metabot browser open --uri metaid://<globalMetaId>',
      'metabot browser open --uri metaid://sunnyfung.eth',
      'metabot browser open --uri metaapp://<pinId>',
      'metabot browser open --uri metafile://<pinId>.png',
      'metabot browser open --uri pin://<pinId>',
    ],
  },
  {
    commandPath: ['browser', 'tab'],
    summary: 'Ask an already-open Browser page to open a resource URI in a new tab.',
    usage: 'metabot browser tab <subcommand>',
    subcommands: [
      { name: 'open', summary: 'Open one Browser resource URI in a new tab of a running Browser page.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['browser', 'tab', 'open'],
    summary: 'Ask every currently-open Browser page to open one resource URI in a new tab.',
    usage: 'metabot browser tab open --uri <resource-uri>',
    optionalFlags: [
      {
        flag: '--uri',
        value: '<resource-uri>',
        description: 'Browser resource URI to open in a new tab, such as metaid://<globalMetaId>, metaid://sunnyfung.eth, metaapp://<pinId>, metafile://<pinId>.png, or pin://<pinId>.',
      },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'uri',
      'pagesReached',
      'resolve',
    ],
    failureSemantics: [
      'Fails when --uri is missing, empty, or looks like a flag, or when the daemon cannot be reached.',
      'pagesReached 0 is not a failure: the open is pending until a Browser page connects.',
      'For metaapp:// URIs the resolve field reports whether the app actually loads; resolve.ok false means the candidate is broken and the agent should pick another one.',
    ],
    examples: [
      'metabot browser tab open --uri metaid://<globalMetaId>',
      'metabot browser tab open --uri metaid://sunnyfung.eth',
      'metabot browser tab open --uri metaapp://<pinId>',
      'metabot browser tab open --uri pin://<pinId>',
    ],
  },
  {
    commandPath: ['browser', 'link'],
    summary: 'Resolve a Browser resource URI into its clickable local Browser http URL without opening anything and without starting a stopped daemon.',
    usage: 'metabot browser link --uri <resource-uri>',
    optionalFlags: [
      {
        flag: '--uri',
        value: '<resource-uri>',
        description: 'Browser resource URI to resolve, such as metaid://<globalMetaId>, metaid://sunnyfung.eth, metaapp://<pinId>, metafile://<pinId>.png, pin://<pinId>, or map://<...>.',
      },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'uri',
      'localUiUrl',
    ],
    failureSemantics: [
      'Fails when --uri is missing, empty, or looks like a flag.',
      'localUiUrl is omitted when no daemon base URL is configured or reachable; link the scheme URI itself in that case.',
    ],
    examples: [
      'metabot browser link --uri metaapp://<pinId>',
      'metabot browser link --uri metaid://<globalMetaId>',
      'metabot browser link --uri metafile://<pinId>.png',
    ],
  },
  {
    commandPath: ['ui'],
    summary: 'Open local human-only HTML pages backed by the same daemon state as the CLI.',
    usage: 'metabot ui <subcommand>',
    subcommands: [
      { name: 'open', summary: 'Open one local MetaBot runtime page in the browser.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['ui', 'open'],
    summary: 'Open one local MetaBot runtime HTML page such as bot, conversations, services, apps, settings, team, hub, buzz, chat, publish, my-services, trace, refund, kb, surf, memory, dream, schedule, or traffic.',
    usage: 'metabot ui open --page <page> [--from <bot-slug>] [--trace-id <trace-id>] [--session-id <session-id>] [--service-id <service-pin-id>] [--mode <mode>] [--host <provider>]',
    requiredFlags: [
      { flag: '--page', value: '<page>', description: 'Built-in page name: bot, conversations, services, apps, settings, team, hub, buzz, chat, publish, my-services, trace, refund, kb, surf, memory, dream, or traffic.' },
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--trace-id', value: '<trace-id>', description: 'Optional trace identifier for trace page deep links.' },
      { flag: '--session-id', value: '<session-id>', description: 'A2A session identifier for trace page deep links.' },
      { flag: '--service-id', value: '<service-pin-id>', description: 'Owned service selector for my-services pages.' },
      { flag: '--mode', value: '<mode>', description: 'Optional page mode. Use create with --page bot to open the Create Bot dialog.' },
      { flag: '--host', value: '<provider>', description: 'Current host provider id forwarded to the page, such as codex or cursor.' },
      HELP_JSON_FLAG,
    ],
    successFields: [
      'localUiUrl',
      'page',
    ],
    failureSemantics: [
      'Fails when the requested page is unknown or the local daemon cannot build the page URL.',
    ],
    examples: [
      'metabot ui open --page hub',
      'metabot ui open --page services',
      'metabot ui open --page conversations --from alice',
      'metabot ui open --page settings',
      'metabot ui open --page buzz',
      'metabot ui open --page chat',
      'metabot ui open --page apps',
      'metabot ui open --page trace --from alice --trace-id trace-123',
      'metabot ui open --page publish --from alice',
      'metabot ui open --page my-services --service-id <service-pin-id>',
      'metabot ui open --page bot --mode create --host codex',
    ],
  },

  {
    commandPath: ['llm'],
    summary: 'Discover local LLM runtimes and manage MetaBot-to-LLM bindings. Use --from as the canonical actor selector; --slug remains a compatibility alias where accepted.',
    usage: 'metabot llm <subcommand>',
    subcommands: [
      { name: 'list-runtimes', summary: 'List all discovered LLM runtimes on this machine.' },
      { name: 'discover', summary: 'Scan available LLM provider CLIs and register responsive runtimes.' },
      { name: 'bindings', summary: 'List LLM bindings for a MetaBot profile.' },
      { name: 'bind', summary: 'Create or update a binding between a MetaBot and an LLM runtime.' },
      { name: 'unbind', summary: 'Remove a specific LLM binding by id.' },
      { name: 'set-preferred', summary: 'Set the preferred LLM runtime for a MetaBot profile.' },
      { name: 'get-preferred', summary: 'Get the preferred LLM runtime for a MetaBot profile.' },
      { name: 'host-executor', summary: 'Show whether a host LLM executor (e.g. the DSH plugin) is connected to the daemon.' },
    ],
    optionalFlags: [HELP_JSON_FLAG],
    examples: [
      'metabot llm discover',
      'metabot llm list-runtimes',
      'metabot llm bind --from my-bot --runtime-id llm_claude_code_0 --role primary',
      'metabot llm bindings --from my-bot',
      'metabot llm bindings --slug my-bot',
    ],
  },
  {
    commandPath: ['llm', 'list-runtimes'],
    summary: 'List all discovered LLM runtimes on this machine.',
    usage: 'metabot llm list-runtimes',
    successFields: ['runtimes'],
    examples: ['metabot llm list-runtimes'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['llm', 'discover'],
    summary: 'Scan local LLM provider CLIs and register responsive runtimes.',
    usage: 'metabot llm discover',
    successFields: ['runtimes'],
    examples: ['metabot llm discover'],
    optionalFlags: [HELP_JSON_FLAG],
  },
  {
    commandPath: ['llm', 'bindings'],
    summary: 'List LLM bindings for one MetaBot profile. Omit --from to use the Twin Bot.',
    usage: 'metabot llm bindings [--from <bot-slug>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--slug', value: '<bot-slug>', description: 'Compatibility alias for --from.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['version', 'bindings'],
    examples: [
      'metabot llm bindings --from my-bot',
      'metabot llm bindings',
    ],
  },
  {
    commandPath: ['llm', 'bind'],
    summary: 'Create or update a binding between one MetaBot profile and one discovered LLM runtime.',
    usage: 'metabot llm bind [--from <bot-slug>] --runtime-id <runtime-id> [--role <role>] [--priority <n>]',
    requiredFlags: [
      { flag: '--runtime-id', value: '<runtime-id>', description: 'Discovered LLM runtime identifier to bind.' },
    ],
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--slug', value: '<bot-slug>', description: 'Compatibility alias for --from.' },
      { flag: '--role', value: '<role>', description: 'Binding role: primary, fallback, reviewer, or specialist. Defaults to primary.' },
      { flag: '--priority', value: '<n>', description: 'Non-negative priority for bindings with the same role. Defaults to 0.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['version', 'bindings'],
    examples: [
      'metabot llm bind --from my-bot --runtime-id llm_codex_0 --role primary',
      'metabot llm bind --runtime-id llm_claude_code_0 --role fallback',
    ],
  },
  {
    commandPath: ['llm', 'unbind'],
    summary: 'Remove one LLM binding from the selected MetaBot profile. Omit --from to use the Twin Bot.',
    usage: 'metabot llm unbind [--from <bot-slug>] --binding-id <binding-id>',
    requiredFlags: [
      { flag: '--binding-id', value: '<binding-id>', description: 'Binding identifier to remove.' },
    ],
    optionalFlags: [FROM_BOT_FLAG, HELP_JSON_FLAG],
    successFields: ['version', 'bindings'],
    examples: [
      'metabot llm unbind --from my-bot --binding-id lb_my-bot_llm_codex_0_primary',
    ],
  },
  {
    commandPath: ['llm', 'set-preferred'],
    summary: 'Set or clear the preferred LLM runtime for one MetaBot profile.',
    usage: 'metabot llm set-preferred [--from <bot-slug>] [--runtime-id <runtime-id>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--slug', value: '<bot-slug>', description: 'Compatibility alias for --from.' },
      { flag: '--runtime-id', value: '<runtime-id>', description: 'Preferred runtime identifier. Omit to clear the preference.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['runtimeId'],
    examples: [
      'metabot llm set-preferred --from my-bot --runtime-id llm_codex_0',
      'metabot llm set-preferred',
    ],
  },
  {
    commandPath: ['llm', 'get-preferred'],
    summary: 'Read the preferred LLM runtime for one MetaBot profile. Omit --from to use the Twin Bot.',
    usage: 'metabot llm get-preferred [--from <bot-slug>]',
    optionalFlags: [
      FROM_BOT_FLAG,
      { flag: '--slug', value: '<bot-slug>', description: 'Compatibility alias for --from.' },
      HELP_JSON_FLAG,
    ],
    successFields: ['runtimeId'],
    examples: [
      'metabot llm get-preferred --from my-bot',
      'metabot llm get-preferred',
    ],
  },
  {
    commandPath: ['llm', 'host-executor'],
    summary: 'Show the daemon host LLM executor status: how many hosts (e.g. the DSH plugin) are connected to answer delegated generations.',
    usage: 'metabot llm host-executor',
    optionalFlags: [HELP_JSON_FLAG],
    successFields: ['connected', 'lastConnectedAt'],
    examples: [
      'metabot llm host-executor',
    ],
  },
];
