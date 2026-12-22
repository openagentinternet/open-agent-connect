import { commandFailed, type MetabotCommandResult } from '../../core/contracts/commandResult';
import { commandMissingFlag, commandUnknownSubcommand, readChainWriteFlag, readFlagValue, readPublishActor, readJsonFile, redactSensitiveArgs } from './helpers';
import type { CliRuntimeContext } from '../types';

export async function runChainCommand(args: string[], context: CliRuntimeContext): Promise<MetabotCommandResult<unknown>> {
  if (args[0] !== 'write') {
    return commandUnknownSubcommand(`chain ${redactSensitiveArgs(args).join(' ')}`.trim());
  }

  const requestFile = readFlagValue(args, '--request-file');
  if (!requestFile) {
    return commandMissingFlag('--request-file');
  }

  const chainFlag = readChainWriteFlag(args);
  if (chainFlag.error) {
    return chainFlag.error;
  }

  const handler = context.dependencies.chain?.write;
  if (!handler) {
    return commandFailed('not_implemented', 'Chain write handler is not configured.');
  }

  const request = await readJsonFile(context, requestFile);
  const { from, error } = readPublishActor(context, args, request);
  if (error) return error;
  return handler({
    ...request,
    ...(chainFlag.chain ? { network: chainFlag.chain } : {}),
    ...(from ? { from } : {}),
  });
}
