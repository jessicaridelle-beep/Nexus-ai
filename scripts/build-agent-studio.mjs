import fs from 'node:fs';
import {resolve} from 'node:path';
const read=path=>fs.readFileSync(new URL('../agent/'+path,import.meta.url),'utf8');
const out=read('index.html').replace('<link rel="stylesheet" href="studio.css?v=1">',()=>'<style>'+read('studio.css')+'</style>')
 .replace(/<script src="([^"?]+)\?v=\d+"><\/script>/g,(_,path)=>'<script>'+read(path).replace(/<\/script/gi,'<\\/script')+'</script>');
if(out.includes('<script src=')||out.includes('<link rel="stylesheet"'))throw Error('Unresolved files in the portable studio.');
fs.writeFileSync(resolve(process.argv[2]||'ORIVANE-Agent-Studio.html'),out);
