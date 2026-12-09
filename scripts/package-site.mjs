import {cp,mkdir,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const destination=path.join(root,'_site');
await rm(destination,{recursive:true,force:true});
await mkdir(destination,{recursive:true});
for(const name of ['index.html','styles.css','.nojekyll','assets','src','scripts','diagnostics','previews','third_party','package.json','package-lock.json','README.md','LICENSE','THIRD_PARTY_NOTICES.md','Start-preview.cmd']){
  await cp(path.join(root,name),path.join(destination,name),{recursive:true});
}
console.log('Prepared _site with the film and corresponding editable source.');
