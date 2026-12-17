import {spawnSync} from 'node:child_process';
import {resolve,join,basename,dirname} from 'node:path';
import {readFileSync,copyFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';
import {loadAndParseConfig} from '@cloudflare/config';
import {cleanBuildOutputDir,getWorkerBundleDir,writeRootConfig,writeWorkerConfig,writeAssets,readBuildOutput} from '@cloudflare/build-output-utils';

const root=process.cwd();
const context={isPreview:false,mode:'beta'};
const {result}=await loadAndParseConfig(resolve('cloudflare.config.ts'),context);
if (!result.success) throw result.error;
const {worker,settings}=result.data;
if(worker.name!=='pichea-migration-c041') throw Error('Beta only');
function run(...args) {
  const child=spawnSync(process.execPath,args,{stdio:'inherit',env:{...process.env,PICHEA_WORKERS:'1',NEXT_TELEMETRY_DISABLED:'1'}});
  if(child.status!==0) throw child.error || Error('Build failed');
}
if(!process.argv.includes('--package-only')){
  run('node_modules/next/dist/bin/next','build');
  run('node_modules/@opennextjs/cloudflare/dist/cli/index.js','build','--skipNextBuild','--skipWranglerConfigCheck');
}
await cleanBuildOutputDir(root);
const outfile=join(getWorkerBundleDir(root),'index.mjs');
const binaries=new Map();
const modules={'index.mjs':{type:'esm'}};
await build({entryPoints:['workers/beta.mjs'],bundle:true,format:'esm',platform:'node',target:'es2022',
  plugins:[{name:'worker-modules',setup(api){
    api.onResolve({filter:/\.(wasm|bin)(\?module)?$/},args=>{
      const path=args.path.split('?')[0];
      const name=basename(path);
      binaries.set(name,resolve(args.resolveDir,path));
      modules[name]={type:name.endsWith('.wasm')?'wasm':'data'};
      return {path:'./'+name,external:true};
    });
  }}],
  conditions:['workerd','worker'],external:['cloudflare:*'],minify:true,outfile,
  banner:{js:"import {createRequire as __cfRequire} from 'node:module';const require=__cfRequire('file:///index.mjs');"}});
for(const [name,source] of binaries) copyFileSync(source,join(dirname(outfile),name));
await writeAssets({root,sourceDirectory:resolve('.open-next/assets')});
await writeWorkerConfig({root,config:worker,manifest:{type:'complete',mainModule:'index.mjs',modules}});
await writeRootConfig(root,settings,context);
await readBuildOutput(root);
console.log('Worker gzip bytes:',gzipSync(readFileSync(outfile)).length);
