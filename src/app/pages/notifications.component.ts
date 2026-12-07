import {Component,inject,OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {Router} from '@angular/router';
import {ApiService} from '../core/api.service';

@Component({
 standalone:true,
 imports:[CommonModule],
 template:`
 <section class="page">
   <div class="page-hero"><div><div class="eyebrow">ACTIVITÉ</div><h1>Notifications</h1><p>Demandes, réservations, paiements, candidatures et messages.</p></div>@if(hasUnread()){<button class="btn ghost" (click)="readAll()">Tout marquer comme lu</button>}</div>
   <div class="card">
     @for(n of items;track n.id){
       <a class="notif" [class.unread]="!n.read" [attr.href]="n.link||'/dashboard'" (click)="open(n,$event)"><strong>{{n.title}}</strong><small>{{n.body}}</small><em>{{n.createdAt | date:'d MMM y, HH:mm'}}</em></a>
     } @empty {<p class="empty-inline">Aucune nouvelle notification. Celles que vous avez ouvertes ne s’affichent plus ici.</p>}
   </div>
 </section>`
})
export class NotificationsComponent implements OnInit{
 api=inject(ApiService);router=inject(Router);items:any[]=[];
 ngOnInit(){this.api.get<any[]>('/api/v1/notifications?unread=true').subscribe({next:x=>this.items=x.filter(n=>!n.read),error:()=>{}})}
 hasUnread(){return this.items.some(n=>!n.read)}
 open(n:any,e:Event){e.preventDefault();this.items=this.items.filter(x=>x!==n);if(!n.read){n.read=true;this.api.patch(`/api/v1/notifications/${n.id}/read`).subscribe({error:()=>{}})}this.router.navigateByUrl(n.link||'/dashboard')}
 readAll(){this.api.patch('/api/v1/notifications/read-all').subscribe({next:()=>this.items=[],error:()=>{}})}
}
