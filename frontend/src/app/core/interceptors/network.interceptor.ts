import {HttpErrorResponse,HttpInterceptorFn,HttpResponse} from '@angular/common/http';
import {inject} from '@angular/core';
import {catchError,of,retry,tap,throwError,timeout,timer} from 'rxjs';
import {NetworkService} from '../network.service';

/** Public pages worth keeping on the phone for when the network drops. */
const CACHEABLE=/\/api\/v1\/(teachers(\/[^/?]+)?|reviews\/teacher\/[^?]+)(\?|$)/;

/**
 * For unstable mobile connections: one automatic retry on network failure,
 * a time limit so pages do not hang, and a saved copy of public pages served when offline.
 */
export const networkInterceptor:HttpInterceptorFn=(req,next)=>{
 const net=inject(NetworkService);
 if(req.method!=='GET')return next(req);
 const key=req.urlWithParams.replace(/[?&]ngsw-bypass=true/,'');
 const cacheable=CACHEABLE.test(key)&&!key.includes('/teachers/me');
 return next(req).pipe(
  timeout(net.slow()?45000:25000),
  retry({count:1,delay:(e)=>e instanceof HttpErrorResponse&&e.status===0||e?.name==='TimeoutError'?timer(1500):throwError(()=>e)}),
  tap(ev=>{if(cacheable&&ev instanceof HttpResponse&&ev.ok){net.save(key,ev.body);net.fromCache.set(false)}}),
  catchError(e=>{
   const network=e?.name==='TimeoutError'||(e instanceof HttpErrorResponse&&e.status===0);
   const saved=cacheable&&network?net.read(key):null;
   if(saved){net.fromCache.set(true);return of(new HttpResponse({status:200,body:saved.body,url:key}))}
   if(e?.name==='TimeoutError')return throwError(()=>new HttpErrorResponse({status:0,statusText:'timeout',url:key,error:{message:'La connexion est trop lente. Réessayez dans un instant.'}}));
   return throwError(()=>e);
  }));
};
