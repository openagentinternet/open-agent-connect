import { commandFailed, type MetabotCommandResult } from '../../core/contracts/commandResult';
import type { EngramTraceMode } from '../../core/memory/engramCognition';
import type { EngramChainPolicy } from '../../core/memory/memoryTypes';
import { commandUnknownSubcommand, readFlagValue, readFromFlag } from './helpers';
import type { CliRuntimeContext } from '../types';

type EngramDeps = NonNullable<CliRuntimeContext['dependencies']['engram']>;

function requireEngramHandler<K extends keyof EngramDeps>(
  context: CliRuntimeContext,
  key: K,
): NonNullable<EngramDeps[K]> | MetabotCommandResult<never> {
  const handler = context.dependencies.engram?.[key];
  if (!handler) {
    return commandFailed('not_implemented', `Engram ${String(key)} handler is not configured.`);
  }
  return handler as NonNullable<EngramDeps[K]>;
}

function isFailure(value: unknown): value is MetabotCommandResult<never> {
  return Boolean(value && typeof value === 'object' && (value as { ok?: unknown }).ok === false);
}

function readOptionalLimit(args: string[]): number | 'invalid' | undefined {
  const raw = readFlagValue(args, '--limit');
  if (raw === null) return undefined;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 'invalid';
}

export async function runEngramCommand(
  args: string[],
  context: CliRuntimeContext,
): Promise<MetabotCommandResult<unknown>> {
  const [subcommand] = args;
  const from = readFromFlag(args);

  if (subcommand === 'status') {
    const handler = requireEngramHandler(context, 'status');
    if (isFailure(handler)) return handler;
    return handler({ from });
  }

  if (subcommand === 'policy') {
    const handler = requireEngramHandler(context, 'policy');
    if (isFailure(handler)) return handler;
    const rawSet = readFlagValue(args, '--set');
    let setPolicy: EngramChainPolicy | undefined;
    if (rawSet !== null) {
      const norm = rawSet.trim().toLowerCase();
      if (norm !== 'off' && norm !== 'standard' && norm !== 'continuous') {
        return commandFailed('invalid_flag', '--set must be one of: off, standard, continuous.');
      }
      setPolicy = norm;
    }
    return handler({ from, ...(setPolicy ? { set: setPolicy } : {}) });
  }

  if (subcommand === 'backfill') {
    const handler = requireEngramHandler(context, 'backfill');
    if (isFailure(handler)) return handler;
    return handler({ from, force: args.includes('--force') });
  }

  if (subcommand === 'trace') {
    const handler = requireEngramHandler(context, 'trace');
    if (isFailure(handler)) return handler;
    const rawMode = readFlagValue(args, '--mode');
    let mode: EngramTraceMode | undefined;
    if (rawMode !== null) {
      const norm = rawMode.trim().toLowerCase();
      if (norm !== 'worldline' && norm !== 'recent' && norm !== 'trace') {
        return commandFailed('invalid_flag', '--mode must be one of: worldline, recent, trace.');
      }
      mode = norm;
    }
    const limit = readOptionalLimit(args);
    if (limit === 'invalid') {
      return commandFailed('invalid_flag', '--limit must be a positive integer.');
    }
    const query = readFlagValue(args, '--query') ?? undefined;
    const pinId = readFlagValue(args, '--pin') ?? undefined;
    const nodeId = readFlagValue(args, '--node') ?? undefined;
    return handler({ from, mode, query, pinId, nodeId, limit });
  }

  if (subcommand === 'publish') {
    const handler = requireEngramHandler(context, 'publish');
    if (isFailure(handler)) return handler;
    const limit = readOptionalLimit(args);
    if (limit === 'invalid') {
      return commandFailed('invalid_flag', '--limit must be a positive integer.');
    }
    const nodeId = readFlagValue(args, '--node') ?? undefined;
    return handler({
      from,
      nodeId,
      limit,
      confirm: args.includes('--confirm'),
      force: args.includes('--force'),
    });
  }

  if (!subcommand) {
    return commandFailed(
      'missing_subcommand',
      'Usage: metabot engram <status|policy|backfill|trace|publish> [--from <bot-slug>]',
    );
  }
  return commandUnknownSubcommand(`engram ${subcommand}`);
}
