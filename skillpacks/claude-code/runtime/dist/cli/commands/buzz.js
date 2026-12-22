"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runBuzzCommand = runBuzzCommand;
const node_path_1 = __importDefault(require("node:path"));
const commandResult_1 = require("../../core/contracts/commandResult");
const helpers_1 = require("./helpers");
function resolveMaybeRelativePath(baseDir, filePath) {
    if (typeof filePath !== 'string')
        return undefined;
    return node_path_1.default.isAbsolute(filePath) ? filePath : node_path_1.default.resolve(baseDir, filePath);
}
function resolveAttachmentPaths(baseDir, value) {
    if (!Array.isArray(value)) {
        return value;
    }
    return value.map((entry) => resolveMaybeRelativePath(baseDir, entry) ?? entry);
}
async function runBuzzCommand(args, context) {
    if (args[0] !== 'post') {
        return (0, helpers_1.commandUnknownSubcommand)(`buzz ${(0, helpers_1.redactSensitiveArgs)(args).join(' ')}`.trim());
    }
    const requestFile = (0, helpers_1.readFlagValue)(args, '--request-file');
    if (!requestFile) {
        return (0, helpers_1.commandMissingFlag)('--request-file');
    }
    const chainFlag = (0, helpers_1.readChainWriteFlag)(args);
    if (chainFlag.error) {
        return chainFlag.error;
    }
    const handler = context.dependencies.buzz?.post;
    if (!handler) {
        return (0, commandResult_1.commandFailed)('not_implemented', 'Buzz post handler is not configured.');
    }
    const request = await (0, helpers_1.readJsonFile)(context, requestFile);
    const { from, error } = (0, helpers_1.readPublishActor)(context, args, request);
    if (error)
        return error;
    const requestDir = node_path_1.default.dirname(node_path_1.default.isAbsolute(requestFile) ? requestFile : node_path_1.default.resolve(context.cwd, requestFile));
    const resolvedAttachments = resolveAttachmentPaths(requestDir, request.attachments);
    const resolvedRequest = {
        ...request,
        ...(resolvedAttachments === undefined ? {} : { attachments: resolvedAttachments }),
        ...(chainFlag.chain ? { network: chainFlag.chain } : {}),
        ...(from ? { from } : {}),
    };
    return handler(resolvedRequest);
}
