import {Injectable,inject} from '@angular/core';
import {PreloadingStrategy,Route} from '@angular/router';
import {Observable,EMPTY} from 'rxjs';
import {NetworkService} from './network.service';

/** Preload the other pages in the background only on a good connection with data saver off. */
@Injectable({providedIn:'root'})
export class LitePreloading implements PreloadingStrategy{
 net=inject(NetworkService);
 preload(_r:Route,load:()=>Observable<any>){return this.net.lite()||this.net.slow()?EMPTY:load()}
}
