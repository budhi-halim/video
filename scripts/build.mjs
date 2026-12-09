import {build} from 'esbuild';
import {mkdir,copyFile,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
await mkdir(path.join(root,'assets'),{recursive:true});
await build({entryPoints:[path.join(root,'src/app.js')],outfile:path.join(root,'assets/app.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['chrome120','edge120'],legalComments:'linked',logLevel:'info'});
await writeFile(path.join(root,'.nojekyll'),'');
console.log('Built static site: index.html, styles.css, assets/.');
