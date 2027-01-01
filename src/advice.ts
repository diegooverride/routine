/** Future opt-in advice boundary: aggregate-only, local by default, no credentials or network in the app.
 * A future authenticated first-party transport must be injected; there is intentionally none today.
 */
import type { MonthlyStats } from './tracking';

export type AdviceCategory='general'|'reading'|'learning'|'movement';
export type DurationBand='short'|'medium'|'long';
export type TimeWindow='morning'|'afternoon'|'evening';
export type AdviceInput={
  locale:'pt-BR';
  planned:number;completed:number;unrecorded:number;open:number;future:number;
  category?:AdviceCategory;durationBand?:DurationBand;timeWindow?:TimeWindow;
};
export type AdviceKind='start-small'|'resume-gently'|'take-one-step'|'celebrate'|'choose-context';
export type AdviceResult={kind:AdviceKind;message:string;source:'local'|'remote'};
export interface AdviceProvider{generate(input:AdviceInput,signal?:AbortSignal):Promise<AdviceResult>}
export type AdviceAccess={authenticated:boolean;consent:boolean};
export type AdviceConfig={enabled:boolean;endpoint?:string;timeoutMs?:number};
export type AdviceRequest={url:string;method:'POST';headers:{'Content-Type':'application/json'};body:string;signal:AbortSignal};
/** The future auth layer must enforce its own first-party destination and session. */
export type AuthenticatedAdviceTransport=(request:AdviceRequest)=>Promise<unknown>;

const categories=['general','reading','learning','movement'] as const;
const durationBands=['short','medium','long'] as const;
const timeWindows=['morning','afternoon','evening'] as const;
const kinds=['start-small','resume-gently','take-one-step','celebrate','choose-context'] as const;
const validCount=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=1_000_000;
const oneOf=<T extends string>(v:unknown,values:readonly T[]):v is T=>typeof v==='string'&&values.includes(v as T);
type AdvicePreferences={category?:AdviceCategory;durationBand?:DurationBand;timeWindow?:TimeWindow};
export function adviceInputFromStats(stats:MonthlyStats,preferences:AdvicePreferences={}):AdviceInput{
  // Never pass routine objects, titles, IDs, event data or notes across this boundary.
  return {locale:'pt-BR',planned:stats.planned,completed:stats.completed,unrecorded:stats.unrecorded,open:stats.open,future:stats.future,
    ...(oneOf(preferences.category,categories)?{category:preferences.category}:{}),
    ...(oneOf(preferences.durationBand,durationBands)?{durationBand:preferences.durationBand}:{}),
    ...(oneOf(preferences.timeWindow,timeWindows)?{timeWindow:preferences.timeWindow}:{})};
}
function whitelist(input:AdviceInput):AdviceInput|undefined{
  if(input.locale!=='pt-BR'||![input.planned,input.completed,input.unrecorded,input.open,input.future].every(validCount))return undefined;
  if(input.planned!==input.completed+input.unrecorded+input.open+input.future)return undefined;
  // Construct a fresh payload; unknown fields cannot leak even if a caller has extra runtime properties.
  return {locale:'pt-BR',planned:input.planned,completed:input.completed,unrecorded:input.unrecorded,open:input.open,future:input.future,
    ...(oneOf(input.category,categories)?{category:input.category}:{}),
    ...(oneOf(input.durationBand,durationBands)?{durationBand:input.durationBand}:{}),
    ...(oneOf(input.timeWindow,timeWindows)?{timeWindow:input.timeWindow}:{})};
}
function renderAdvice(kind:AdviceKind,input:AdviceInput,source:'local'|'remote'):AdviceResult{
  // The response chooses a constrained action, not arbitrary external text.
  const completed=validCount(input.completed)?input.completed:0;
  switch(kind){
    case 'start-small':return {kind,source,message:'Comece com alguns minutos que cabem no seu dia. Você pode ajustar a duração no seu próprio ritmo.'};
    case 'resume-gently':return {kind,source,message:'Se estiver difícil manter o ritmo, experimente diminuir a duração ou mudar o horário. Retomar também conta.'};
    case 'take-one-step':return {kind,source,message:'Se ainda couber no seu dia, escolha um momento em aberto. Alguns minutos podem ser um bom começo.'};
    case 'celebrate':return {kind,source,message:'Você já registrou '+completed+' '+(completed===1?'momento concluído':'momentos concluídos')+'. Continue no ritmo que cabe no seu dia.'};
    case 'choose-context':return {kind,source,message:'Escolha uma atividade curta e encaixe no momento do dia que já faz parte da sua rotina.'};
  }
}
export function localAdvice(input:AdviceInput):AdviceResult{
  const safe=whitelist(input);
  if(!safe||!safe.planned)return renderAdvice('choose-context',input,'local');
  const due=safe.completed+safe.unrecorded+safe.open;
  // One missed opportunity is not failure; no inference about cause or ideal duration.
  if(safe.unrecorded>=2&&due>0&&safe.completed/due<.6)return renderAdvice('resume-gently',safe,'local');
  if(safe.open>0)return renderAdvice('take-one-step',safe,'local');
  if(safe.completed>0)return renderAdvice('celebrate',safe,'local');
  return renderAdvice('start-small',safe,'local');
}
export const localAdviceProvider:AdviceProvider={async generate(input){return localAdvice(input);}};
export function publicAdviceConfig(env:{EXPO_PUBLIC_INSIGHTS_AI_ENABLED?:string;EXPO_PUBLIC_INSIGHTS_AI_URL?:string}):AdviceConfig{
  return {enabled:env.EXPO_PUBLIC_INSIGHTS_AI_ENABLED==='true',endpoint:env.EXPO_PUBLIC_INSIGHTS_AI_URL?.trim()};
}
function httpsEndpoint(value:string|undefined):string|undefined{
  if(!value)return undefined;
  try{
    const url=new URL(value);
    if(url.protocol!=='https:'||!url.hostname||url.username||url.password||url.search||url.hash)return undefined;
    // Never point the public application directly at a model provider.
    if(/(^|\.)(openai\.com|anthropic\.com|googleapis\.com|x\.ai)$/.test(url.hostname))return undefined;
    return url.toString();
  }catch{return undefined;}
}
function responseKind(value:unknown):AdviceKind|undefined{
  if(!value||typeof value!=='object'||Array.isArray(value))return undefined;
  const obj=value as Record<string,unknown>;
  if(Object.keys(obj).length!==1||!oneOf(obj.kind,kinds))return undefined;
  return obj.kind;
}
/** Fail closed. This client-side gating is not authorization: the future server must verify
 * the actual authenticated session, consent, rate/usage limits and allowlisted request again.
 * No automatic retries, no network if disabled/missing/invalid/offline, and no remote text.
 */
export function createAdviceProvider(options:{
  config:AdviceConfig;getAccess?:()=>AdviceAccess;transport?:AuthenticatedAdviceTransport;isOnline?:()=>boolean;
}):AdviceProvider{
  return {async generate(input,signal){
    const fallback=localAdvice(input);
    const payload=whitelist(input),endpoint=httpsEndpoint(options.config.endpoint);
    let access:AdviceAccess|undefined;
    try{access=options.getAccess?.();}catch{return fallback;}
    if(!payload||!endpoint||!options.config.enabled||access?.authenticated!==true||access?.consent!==true
      ||!options.transport||signal?.aborted)return fallback;
    try{if(options.isOnline?.()===false)return fallback;}catch{return fallback;}
    const controller=new AbortController();
    const timeout=Math.min(10_000,Math.max(20,options.config.timeoutMs??2500));
    let timer:ReturnType<typeof setTimeout>|undefined;
    let aborted:()=>void=()=>{};
    const cancel=new Promise<never>((_,reject)=>{
      aborted=()=>{controller.abort();reject(new Error('cancelled'));};
      signal?.addEventListener('abort',aborted,{once:true});
      timer=setTimeout(aborted,timeout);
    });
    try{
      const result=await Promise.race([
        options.transport({url:endpoint,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal}),
        cancel,
      ]);
      // Consent/session may have changed during a request. Discard the response if so.
      const current=options.getAccess?.();
      const kind=responseKind(result);
      if(controller.signal.aborted||!kind||current?.authenticated!==true||current?.consent!==true)return fallback;
      return renderAdvice(kind,payload,'remote');
    }catch{return fallback;}
    finally{if(timer)clearTimeout(timer);signal?.removeEventListener('abort',aborted);}
  }};
}
