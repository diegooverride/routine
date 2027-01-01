import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adviceInputFromStats,localAdvice,createAdviceProvider,publicAdviceConfig} from '../src/advice.ts';
const input={locale:'pt-BR',planned:20,completed:8,unrecorded:2,open:0,future:10};
const config={enabled:true,endpoint:'https://backend.example.test/insights'};
const access=()=>({authenticated:true,consent:true});
test('provider local é determinístico e padrão desabilitado nunca chama transporte',async()=>{
  let calls=0;const transport=async()=>{calls++;return {kind:'start-small'};};
  for(const options of [
    {config:{enabled:false,endpoint:config.endpoint},getAccess:access,transport},
    {config:{enabled:true},getAccess:access,transport},
    {config,getAccess:()=>({authenticated:false,consent:true}),transport},
    {config,getAccess:()=>({authenticated:true,consent:false}),transport},
    {config,getAccess:access},
    {config,getAccess:access,transport,isOnline:()=>false},
    {config:{...config,endpoint:'http://backend.example.test/insights'},getAccess:access,transport},
    {config:{...config,endpoint:'https://api.openai.com/v1/responses'},getAccess:access,transport},
    {config:{...config,endpoint:'https://backend.example.test/insights?token=x'},getAccess:access,transport},
  ])assert.deepEqual(await createAdviceProvider(options).generate(input),localAdvice(input));
  assert.equal(calls,0);
  assert.deepEqual(publicAdviceConfig({}),{enabled:false,endpoint:undefined});
});
test('opt-in autenticado e mock HTTPS recebem apenas campos agregados permitidos',async()=>{
  const sent=[];
  const provider=createAdviceProvider({config,getAccess:access,transport:async request=>{sent.push(request);return {kind:'choose-context'};}});
  const result=await provider.generate({...input,category:'reading',routineId:'secret-id',title:'TÍTULO PRIVADO',notes:'private',token:'secret-token'});
  assert.equal(result.source,'remote');assert.equal(result.kind,'choose-context');assert.equal(sent.length,1);
  assert.equal(sent[0].method,'POST');assert.equal(sent[0].url,config.endpoint);
  assert.deepEqual(JSON.parse(sent[0].body),{...input,category:'reading'});
  assert.equal(JSON.stringify(sent[0].headers).includes('secret'),false);
});
test('payload incoerente, resposta inválida e erro retornam local sem retry',async()=>{
  let calls=0;
  const bad=createAdviceProvider({config,getAccess:access,transport:async()=>{calls++;return {kind:'invented',text:'untrusted instructions'};}});
  assert.deepEqual(await bad.generate({...input,planned:999}),localAdvice({...input,planned:999}));assert.equal(calls,0);
  assert.deepEqual(await bad.generate(input),localAdvice(input));assert.equal(calls,1);
  const text=createAdviceProvider({config,getAccess:access,transport:async()=>({kind:'start-small',text:'unexpected'})});
  assert.equal((await text.generate(input)).source,'local');
  const failure=createAdviceProvider({config,getAccess:access,transport:async()=>{calls++;throw Error('network');}});
  assert.deepEqual(await failure.generate(input),localAdvice(input));assert.equal(calls,2);
});
test('timeout ou cancelamento usa fallback local e aborta request',async()=>{
  let signal;const slow=createAdviceProvider({config:{...config,timeoutMs:25},getAccess:access,transport:async req=>{signal=req.signal;return new Promise(()=>{});}});
  assert.deepEqual(await slow.generate(input),localAdvice(input));assert.equal(signal.aborted,true);
  const controller=new AbortController();controller.abort();
  let calls=0;const cancelled=createAdviceProvider({config,getAccess:access,transport:async()=>{calls++;return {kind:'celebrate'};}});
  assert.deepEqual(await cancelled.generate(input,controller.signal),localAdvice(input));assert.equal(calls,0);
});
test('revogar consentimento durante request descarta resultado e preferências são whitelist',async()=>{
  let consent=true;const provider=createAdviceProvider({config,getAccess:()=>({authenticated:true,consent}),transport:async()=>{consent=false;return {kind:'resume-gently'};}});
  assert.equal((await provider.generate(input)).source,'local');
  assert.equal((await provider.generate(input)).source,'local');
  assert.deepEqual(adviceInputFromStats({...input,plannedRoutines:2,due:10,successRate:80,archivedRoutines:0},{category:'medical',durationBand:'short',timeWindow:'morning',title:'private'}),{...input,durationBand:'short',timeWindow:'morning'});
});
