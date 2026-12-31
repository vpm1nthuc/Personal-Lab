import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const mime={'.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2',
  '.md':'text/plain;charset=utf-8','.gs':'text/plain;charset=utf-8','.zip':'application/zip',
  '.json':'application/json','.html':'text/html;charset=utf-8'};

export function buildPortable(dist) {
  const files={};
  function add(key, file=key) {
    const data=fs.readFileSync(path.join(dist,file));
    files['./'+key]=[mime[path.extname(file)],data.toString('base64')];
  }
  for(const dir of ['assets/covers','docs']){
    for(const name of fs.readdirSync(path.join(dist,dir)))add(dir+'/'+name);
  }
  for(const file of ['data/seed-projects.json','data/news.json','assets/studio/inbox.svg',
    'assets/group-inbox/mail-bridge.gs','assets/group-inbox/Facebook_Comment_Assistant.zip',
    'assets/goc-co.html','assets/ga-dem/index.html'])add(file);
  for(const [id,built] of [['dream-town','pho-mong-mo'],['tram-do','tram-do'],['bong-vong','bong-vong'],['day-may','day-may']])
    add('assets/'+id+'/index.html','assets/'+built+'.html');
  const styles=['main','studio','workspace','ai-usage','career','agent','report'].map(name=>fs.readFileSync(path.join(dist,'styles',name+'.css'),'utf8')
    .replace(/url\(\s*(["']?)([^)'"]+)\1\s*\)/g,(original,_q,url)=>{
      if(/^(data:|#|https?:)/.test(url))return original;
      const file=path.resolve(dist,'styles',url);
      return 'url("data:'+mime[path.extname(file)]+';base64,'+fs.readFileSync(file).toString('base64')+'")';
    })).join('\n');
  const modules=fs.readdirSync(path.join(dist,'src'),{recursive:true}).map(name=>String(name).replaceAll('\\','/')).filter(name=>name.endsWith('.js')).map(name=>{
    const input=fs.readFileSync(path.join(dist,'src',name),'utf8');
    const {outputText}=ts.transpileModule(input,{fileName:name,compilerOptions:{
      allowJs:true,target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,removeComments:false
    }});
    return JSON.stringify('./'+name)+':function(module,exports,require){\n'+outputText+'\n}';
  });
  const script=`(function(){
    const files=${JSON.stringify(files)}, urls=new Map(), cache=new Map();
    globalThis.__labAsset=path=>{
      if(!Object.hasOwn(files,path))return path;
      if(!urls.has(path)){
        const [type,base64]=files[path], bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
        urls.set(path,URL.createObjectURL(new Blob([bytes],{type})));
      }
      return urls.get(path);
    };
    const modules={${modules.join(',\n')}};
    function load(id){
      if(cache.has(id))return cache.get(id).exports;
      const source=modules[id];if(!source)throw Error('Thiếu module '+id);
      const module={exports:{}};cache.set(id,module);
      // Modules sit in folders, so each one resolves its imports from its own place.
      const near=spec=>{const parts=id.split('/').slice(1,-1);for(const part of spec.split('/')){if(part==='..')parts.pop();else if(part!=='.')parts.push(part);}return load('./'+parts.join('/'));};
      source(module,module.exports,near);return module.exports;
    }
    const pristine=document.documentElement.cloneNode(true);
    globalThis.__labTemplate='<!doctype html>\\n'+pristine.outerHTML;
    load('./app/main.js');
  })();`;
  const sprite=fs.readFileSync(path.join(dist,'assets/studio/lucide.svg'),'utf8').replace('<svg ', '<svg style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" ');
  const icon='data:image/svg+xml;base64,'+fs.readFileSync(path.join(dist,'favicon.svg')).toString('base64');
  const credits=fs.readdirSync(path.join(dist,'assets/studio')).filter(f=>f.endsWith('.txt'))
    .map(n=>fs.readFileSync(path.join(dist,'assets/studio',n),'utf8')).join('\n\n');
  const page=fs.readFileSync(path.join(dist,'index.html'),'utf8')
    .replace(/\s*<link rel="(?:stylesheet|manifest|apple-touch-icon)"[^>]+>/g,'')
    .replace('href="/favicon.svg"','href="'+icon+'"')
    .replace('</head>',()=>'<style>'+styles+'</style>\n</head>')
    .replace('<body>',()=>'<body>'+sprite+'\n<script id="lab-baked-data" type="application/json">null</script>\n<script type="text/plain" id="lab-design-licenses">'+credits.replace(/<\/script/gi,'<\\/script')+'</script>')
    .replace(/<script type="module" src="\/src\/app\/main\.js"><\/script>/,()=>'<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script>');
  if(page.includes('src="/src/app/main.js"') || !page.includes('lab-baked-data'))throw Error('Không thể tạo bản di động.');
  fs.mkdirSync(path.join(dist,'portable'),{recursive:true});
  fs.writeFileSync(path.join(dist,'portable/index.html'),page);
}
