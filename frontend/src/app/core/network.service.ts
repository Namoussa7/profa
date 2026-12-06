import {Injectable,signal} from '@angular/core';

const LITE_KEY='profa_lite';
const CACHE_PREFIX='profa_cache:';
const CACHE_INDEX='profa_cache_index';
const CACHE_MAX=40;

function connection():any{return (navigator as any).connection||null}

/** Connection state and data-saver mode, for users on slow or expensive mobile data. */
@Injectable({providedIn:'root'})
export class NetworkService{
 online=signal(navigator.onLine);
 /** Data saver: no photos, no web font, no animations, no background preloading. */
 lite=signal(NetworkService.initialLite());
 /** True when a page shows data saved on this phone because the network failed. */
 fromCache=signal(false);
 slow=signal(NetworkService.isSlow());

 constructor(){
  addEventListener('online',()=>{this.online.set(true);this.fromCache.set(false)});
  addEventListener('offline',()=>this.online.set(false));
  connection()?.addEventListener?.('change',()=>this.slow.set(NetworkService.isSlow()));
  this.apply();
 }

 static isSlow(){const c=connection();return !!c&&(c.saveData||['slow-2g','2g'].includes(c.effectiveType))}
 static initialLite(){
  const v=localStorage.getItem(LITE_KEY);
  return v==null?NetworkService.isSlow():v==='1';
 }
 /** Text shown in settings, e.g. "3G". */
 kind(){const t=connection()?.effectiveType;return t?String(t).toUpperCase().replace('SLOW-',''):''}

 setLite(on:boolean){this.lite.set(on);localStorage.setItem(LITE_KEY,on?'1':'0');this.apply()}
 private apply(){document.documentElement.classList.toggle('lite',this.lite())}

 // ---- Small offline copy of public pages (teacher list, profiles, reviews) ----
 save(url:string,body:unknown){
  try{
   localStorage.setItem(CACHE_PREFIX+url,JSON.stringify({at:Date.now(),body}));
   const idx:string[]=JSON.parse(localStorage.getItem(CACHE_INDEX)||'[]').filter((u:string)=>u!==url);
   idx.push(url);
   while(idx.length>CACHE_MAX)localStorage.removeItem(CACHE_PREFIX+idx.shift());
   localStorage.setItem(CACHE_INDEX,JSON.stringify(idx));
  }catch{/* storage full: the copy is optional */}
 }
 read(url:string):{at:number;body:any}|null{
  try{return JSON.parse(localStorage.getItem(CACHE_PREFIX+url)||'null')}catch{return null}
 }
 clearSaved(){
  const idx:string[]=JSON.parse(localStorage.getItem(CACHE_INDEX)||'[]');
  idx.forEach(u=>localStorage.removeItem(CACHE_PREFIX+u));
  localStorage.removeItem(CACHE_INDEX);
  return idx.length;
 }
 savedCount(){return (JSON.parse(localStorage.getItem(CACHE_INDEX)||'[]') as string[]).length}
}
