import {spawn} from 'node:child_process';
import {isAbsolute,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {access} from 'node:fs/promises';
const project=process.argv[2];
if(!project||!isAbsolute(project)||process.argv.length!==3)throw Error('Provide one absolute path to your authorized local .cany workspace.');
const cli=process.env.APPFORGE_CRAFT_CLI??fileURLToPath(new URL('../.craft-engine/craft-anything-cli',import.meta.url));
await access(cli);
// This is a local stdio MCP process, not an HTTP endpoint. No global consent flag.
// Clean-room mode is preserved. The upstream server reports unavailable tools.
const child=spawn(cli,['--clean-room','--project',resolve(project),'mcp','--all-tools'],{stdio:'inherit',shell:false});
child.on('error',e=>{console.error(e.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
