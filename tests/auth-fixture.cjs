'use strict';
// Dedicated disposable server/account per process (or explicit create), never localhost:8011.
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
function create(){
 const dir=fs.mkdtempSync(path.join(process.env.TMPDIR||require('node:os').tmpdir(),'weekend-auth-test-'));
 const server=spawn('python3',[path.join(__dirname,'auth_fixture_server.py'),dir],{stdio:'ignore'});server.unref();
 process.on('exit',()=>{server.kill();fs.rmSync(dir,{recursive:true,force:true});});
 const deadline=Date.now()+10000;
 let base;
 while(!base){
  try{
   const value=fs.readFileSync(path.join(dir,'ready'),'utf8');
   // Existence alone does not guarantee a complete URL handoff.
   if(/^http:\/\/127\.0\.0\.1:[1-9][0-9]*$/.test(value)){
    const url=new URL(value);if(Number(url.port)>0&&Number(url.port)<=65535)base=value;
   }
  }catch(error){if(error.code!=='ENOENT'&&error.code!=='ERR_INVALID_URL')throw error;}
  if(base)break;
  if(Date.now()>deadline)throw Error('isolated auth fixture failed to start');
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,20);
 }
 let cookies;
 async function context(browser,options){const ctx=await browser.newContext(options);if(!cookies){const response=await ctx.request.post(base+'/api/auth/login',{headers:{Origin:base},data:{username:'test010',password:'synthetic-fixture-only-not-user-account'}});if(response.status()!==200)throw Error('fixture login failed');cookies=await ctx.cookies();}else await ctx.addCookies(cookies);return ctx;}
 return {base,context,password:'synthetic-fixture-only-not-user-account'};
}
module.exports={...create(),create};
