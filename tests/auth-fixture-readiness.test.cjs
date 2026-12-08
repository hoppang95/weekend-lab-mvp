'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
for(const handoff of ['', 'http://127.0.'])test(`auth fixture waits past ${handoff?'partial':'empty'} ready handoff`,()=>{
  // Deterministically expose the existence-before-complete-write window, using a real isolated server.
  const result=spawnSync(process.execPath,['-e',`
    const fs=require('node:fs'),original=fs.readFileSync;let injected=false;
    fs.readFileSync=function(file,...args){
      if(String(file).endsWith('/ready')&&!injected){injected=true;return ${JSON.stringify(handoff)};}
      return original.call(this,file,...args);
    };
    const fixture=require('./auth-fixture.cjs');
    const url=new URL(fixture.base);
    require('node:assert/strict').equal(url.hostname,'127.0.0.1');
    require('node:assert/strict').ok(Number(url.port)>0);
    require('node:assert/strict').ok(injected);
  `],{cwd:__dirname,encoding:'utf8',timeout:15000});
  assert.equal(result.status,0,result.stderr||String(result.error));
});
