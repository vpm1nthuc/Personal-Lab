import fs from 'node:fs';import path from 'node:path';
// frontend/ holds the site as it is served; dist/ is the copy that Vercel publishes.
const repo=path.resolve(import.meta.dirname,'..'),root=path.join(repo,'frontend'),out=path.join(repo,'dist');
let data=fs.readFileSync(path.join(root,'src/app/data.js'),'utf8');const start=data.indexOf('export const research='),end=data.indexOf('export const categories=');data=data.slice(0,start)+'export const research='+fs.readFileSync(path.join(root,'data/research.json'),'utf8')+';\nexport const initialSources='+fs.readFileSync(path.join(root,'data/feeds.json'),'utf8')+';\n'+data.slice(end);
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});for(const n of ['index.html','favicon.svg','_headers','manifest.webmanifest','usage-sw.js'])fs.copyFileSync(path.join(root,n),path.join(out,n));for(const f of ['src','styles','data','assets'])fs.cpSync(path.join(root,f),path.join(out,f),{recursive:true});fs.cpSync(path.join(repo,'docs'),path.join(out,'docs'),{recursive:true});fs.writeFileSync(path.join(out,'src/app/data.js'),data);console.log('Production ready:',out);
// A truly standalone download of the new game: no packages, assets or network.
const gameRoot=path.join(root,'assets/dream-town'),read=n=>fs.readFileSync(path.join(gameRoot,n),'utf8');
const bundle=(file,name)=>{const code=read(file),names=[...code.matchAll(/export (?:const|(?:async )?function) (\w+)/g)].map(m=>m[1]);return `const ${name}=(()=>{${code.replace(/export /g,'')}\nreturn {${names.join(',')}};})();\n`;};
const gameJs=bundle('engine.js','Engine')+bundle('art.js','Art')+bundle('motion.js','Motion')+bundle('flow.js','Flow')+bundle('presenter.js','Presenter')+read('game.js').replace(/import \{([^}]+)\} from '\.\/engine.js';/, 'const {$1}=Engine;').replace(/import \{([^}]+)\} from '\.\/art.js';/, 'const {$1}=Art;').replace(/import \{([^}]+)\} from '\.\/motion.js';/, 'const {$1}=Motion;').replace(/import \{([^}]+)\} from '\.\/flow.js';/, 'const {$1}=Flow;').replace(/import \{([^}]+)\} from '\.\/presenter.js';/, 'const {$1}=Presenter;');
const standalone=read('index.html').replace('<link rel="stylesheet" href="./style.css">',`<style>${read('style.css')}</style>`).replace('<script type="module" src="./game.js"></script>',`<script type="module">${gameJs.replaceAll('</script','<\\/script')}</script>`);
fs.writeFileSync(path.join(out,'assets/pho-mong-mo.html'),standalone);


function standaloneGame(directory, modules) {
  const readGame = name => fs.readFileSync(path.join(root, 'assets', directory, name), 'utf8');
  const source = modules.map(readGame).join('\n').replace(/^export /gm, '') +
    '\n' + readGame('game.js').replace(/^import .* from '\.\/[^']+';\n/gm, '');
  fs.writeFileSync(path.join(out, 'assets', directory + '.html'), readGame('index.html')
    .replace('<link rel="stylesheet" href="./style.css">', () => '<style>' + readGame('style.css') + '</style>')
    .replace('<script type="module" src="./game.js"></script>', () =>
      '<script type="module">' + source.replaceAll('</script', '<\\/script') + '</script>'));
}
standaloneGame('bong-vong', ['engine.js']);
standaloneGame('tram-do', ['engine.js', 'fallback.js']);
standaloneGame('day-may', ['engine.js']);
const {buildPortable}=await import('./portable.mjs');
buildPortable(out);
