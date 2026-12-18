import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync,spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'stp-reservation-test-'))
const tool=fileURLToPath(new URL('../scripts/stp-reservation.mjs',import.meta.url))
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
const origin=join(dir,'origin.git'),first=join(dir,'first'),second=join(dir,'second')
const registryBranch='feature/stp-unified-engine-studio-v1'
const configDir=join(first,'web-chapter','public','production')
const missions=join(configDir,'missions.json')
try{
 git(dir,'init','--bare',origin)
 for(const path of [first,second]){
  mkdirSync(path);git(path,'init','--initial-branch=work')
  git(path,'config','user.name','STP test')
  git(path,'config','user.email','stp-qa@example.invalid')
  git(path,'remote','add','origin',origin)
 }
 writeFileSync(join(first,'work.txt'),'checkpoint input')
 git(first,'add','work.txt');git(first,'commit','-m','test source')
 git(first,'push','origin','work')
 const src=git(first,'rev-parse','HEAD')
 mkdirSync(configDir,{recursive:true})
 writeFileSync(missions,JSON.stringify({schema:1,missions:[{id:'one',scopes:['shared','world']},{id:'two',scopes:['shared','animations']},{id:'three',scopes:['unrelated']}]}))
 git(first,'add','web-chapter');git(first,'commit','-m','Canonical production registry')
 git(first,'push','origin','HEAD:refs/heads/'+registryBranch)
 const env=process.env
 const call=(cwd,...args)=>JSON.parse(execFileSync(process.execPath,[tool,...args],{cwd,env,encoding:'utf8',stdio:['ignore','pipe','pipe']}))
 const background=(cwd,...args)=>new Promise(resolve=>{
  const child=spawn(process.execPath,[tool,...args],{cwd,env})
  let o='',e='';child.stdout.on('data',b=>o+=b);child.stderr.on('data',b=>e+=b)
  child.on('close',code=>resolve({code,o,e}))
 })
 const pair=await Promise.all([background(first,'claim','one','astra'),background(second,'claim','two','dot')])
 assert.equal(pair.filter(x=>x.code===0).length,1,JSON.stringify(pair))
 const win=JSON.parse(pair.find(x=>x.code===0).o),other=win.mission==='one'?'two':'one'
 assert.throws(()=>call(second,'claim',other,'later'))
 const who=win.owner==='astra'?first:second
 assert(call(who,'check',win.mission,win.owner,win.token).ok)
 assert.throws(()=>call(who,'check',win.mission,'another-agent',win.token))
 const isolated=call(second,'claim','three','independent');assert(isolated.token)
 const source=join(dir,'point.json')
 writeFileSync(source,JSON.stringify({branch:'work',commit:src,files:['work.txt'],tests:['test'],decisions:['keep'],blockers:[],next:['resume']}))
 const saved=call(who,'checkpoint',win.mission,win.owner,win.token,source)
 assert.equal(saved.checkpoint.commit,src)
 assert.throws(()=>call(who,'check',win.mission,win.owner,win.token))
 assert.throws(()=>call(who,'release',win.mission,win.owner,win.token))
 assert(call(who,'release',win.mission,win.owner,saved.token).released)
 const state=call(who,'status',win.mission);assert(state.locks.every(l=>!l.active))
 assert.equal(state.archived.commit,src)
 const resumed=call(second,'claim',win.mission,'new-agent');assert.equal(resumed.checkpoint.commit,src)
 assert.equal(resumed.owner,'new-agent')
 assert(call(second,'release',win.mission,'new-agent',resumed.token).released)
 console.log('STP Production: 1 concurrent winner, conflict blocked, nonoverlapping scope independent, stale token refused, checkpoint survived release, resumed by another agent.')
}finally{rmSync(dir,{recursive:true,force:true})}
