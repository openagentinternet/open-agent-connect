import path from 'node:path';
import { commandFailed, type MetabotCommandResult } from '../../core/contracts/commandResult';
import { commandMissingFlag, commandUnknownSubcommand, readChainWriteFlag, readFlagValue, readPublishActor, readJsonFile, redactSensitiveArgs } from './helpers';
import type { CliRuntimeContext } from '../types';

function resolveMaybeRelativePath(baseDir: string, filePath: unknown): string | undefined {
  if (typeof filePath !== 'string') return undefined;
  return path.isAbsolute(filePath) ? filePath : path.resolve(baseDir, filePath);
}

function resolveAttachmentPaths(baseDir: string, value: unknown): unknown {
  if (!Array.isArray(value)) {
    return value;
  }
  return value.map((entry) => resolveMaybeRelativePath(baseDir, entry) ?? entry);
}

export async function runBuzzCommand(args: string[], context: CliRuntimeContext): Promise<MetabotCommandResult<unknown>> {
  if (args[0] !== 'post') {
    return commandUnknownSubcommand(`buzz ${redactSensitiveArgs(args).join(' ')}`.trim());
  }

  const requestFile = readFlagValue(args, '--request-file');
  if (!requestFile) {
    return commandMissingFlag('--request-file');
  }

  const chainFlag = readChainWriteFlag(args);
  if (chainFlag.error) {
    return chainFlag.error;
  }

  const handler = context.dependencies.buzz?.post;
  if (!handler) {
    return commandFailed('not_implemented', 'Buzz post handler is not configured.');
  }

  const request = await readJsonFile(context, requestFile);
  const { from, error } = readPublishActor(context, args, request);
  if (error) return error;
  const requestDir = path.dirname(path.isAbsolute(requestFile) ? requestFile : path.resolve(context.cwd, requestFile));
  const resolvedAttachments = resolveAttachmentPaths(requestDir, request.attachments);
  const resolvedRequest = {
    ...request,
    ...(resolvedAttachments === undefined ? {} : { attachments: resolvedAttachments }),
    ...(chainFlag.chain ? { network: chainFlag.chain } : {}),
    ...(from ? { from } : {}),
  };
  return handler(resolvedRequest);
}
