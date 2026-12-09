import {appendFile} from 'node:fs/promises';
const repository=process.env.GITHUB_REPOSITORY;
if(!repository)throw Error('GITHUB_REPOSITORY is required.');
const response=await fetch(`https://api.github.com/repos/${repository}/pages`,{
  headers:{Accept:'application/vnd.github+json',Authorization:`Bearer ${process.env.GH_TOKEN}`,'X-GitHub-Api-Version':'2022-11-28'}
});
let enabled=false;
if(response.ok){const pages=await response.json();enabled=pages.build_type==='workflow';}
else if(response.status!==404)throw Error(`Cannot read Pages settings: HTTP ${response.status}`);
await appendFile(process.env.GITHUB_OUTPUT,`enabled=${enabled}\n`);
if(!enabled){
  const message='The complete downloadable project is ready. To publish, open repository Settings → Pages, choose GitHub Actions as the source, then rerun this workflow.';
  console.log(message);
  if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,`${message}\n`);
}
