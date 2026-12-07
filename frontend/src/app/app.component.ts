import {IconComponent} from './core/icon.component';
import {LogoComponent} from './core/logo.component';
import {Component,inject,OnDestroy,OnInit} from '@angular/core';
import {NavigationEnd,Router,RouterLink,RouterLinkActive,RouterOutlet} from '@angular/router';
import {CommonModule} from '@angular/common';
import {filter} from 'rxjs';
import {SwUpdate} from '@angular/service-worker';
import {AuthService} from './core/auth/auth.service';
import {ApiService} from './core/api.service';
import {API_BASE_URL} from './core/config/api.config';
import {NetworkService} from './core/network.service';

@Component({
 selector:'app-root',
 standalone:true,
 imports:[LogoComponent,IconComponent,RouterLink,RouterLinkActive,RouterOutlet,CommonModule],
 template:`
 <a class="skip-link" href="#main">Aller au contenu</a>
 <header class="nav">
  <div class="nav-inner">
   <a routerLink="/" class="nav-brand" aria-label="KalanLink, accueil"><app-logo [size]="36" [tagline]="true"/></a>
   <nav class="nav-links" aria-label="Navigation principale">
    @if(canSearch()){<a routerLink="/enseignants" routerLinkActive="on">Trouver un enseignant</a>}
    @if(showJobs()){<a routerLink="/emplois" routerLinkActive="on">Offres d’emploi</a>}
    @if(!auth.isLogged()){<a routerLink="/tarifs" routerLinkActive="on">Tarifs</a><a routerLink="/comment-ca-marche" routerLinkActive="on">Comment ça marche</a>}
    @else{<a [routerLink]="auth.home()" routerLinkActive="on">{{auth.role()==='ADMIN'?'Administration':'Mon espace'}}</a>}
   </nav>
   <div class="nav-right">
    @if(!auth.isLogged()){
     <a routerLink="/inscription" [queryParams]="{role:'TEACHER'}" class="text-link hide-sm hide-md">Devenir enseignant</a>
     <a routerLink="/connexion" class="text-link hide-sm">Connexion</a>
     <a routerLink="/inscription" class="btn small hide-sm">S’inscrire</a>
    } @else {
     <a routerLink="/messages" class="icon-btn hide-sm" aria-label="Messages" title="Messages"><app-icon name="message"/>@if(unreadMessages){<b class="badge">{{unreadMessages}}</b>}</a>
     <div class="bell">
      <button type="button" class="icon-btn" aria-label="Notifications" title="Notifications" (click)="toggleNotifs();$event.stopPropagation()"><app-icon name="bell"/>@if(unreadNotifs){<b class="badge">{{unreadNotifs}}</b>}</button>
      @if(notifsOpen){
       <div class="notif-panel" role="dialog" aria-label="Notifications" (click)="$event.stopPropagation()">
        <div class="notif-head"><strong>Notifications</strong>@if(unreadNotifs){<button type="button" class="text-link" (click)="readAll()">Tout marquer comme lu</button>}</div>
        @for(n of notifs;track n.id){
         <a class="notif" [class.unread]="!n.read" [attr.href]="n.link||'/dashboard'" (click)="open(n,$event)"><strong>{{n.title}}</strong><small>{{n.body}}</small><em>{{n.createdAt | date:'d MMM, HH:mm'}}</em></a>
        } @empty {<p class="empty-inline pad">Aucune nouvelle notification.</p>}
        <a class="notif" routerLink="/notifications" (click)="notifsOpen=false"><strong>Voir toutes les notifications</strong></a>
       </div>
      }
     </div>
     <div class="acct hide-sm">
      <button type="button" class="acct-btn" [attr.aria-expanded]="acctOpen" aria-haspopup="menu" (click)="acctOpen=!acctOpen;notifsOpen=false;$event.stopPropagation()">
       <span class="avatar">{{initials()}}</span><app-icon name="chevron" [size]="16"/>
      </button>
      @if(acctOpen){
       <div class="menu" role="menu" (click)="acctOpen=false">
        <div class="menu-head"><span class="avatar">{{initials()}}</span><div><b>{{auth.user?.firstName}} {{auth.user?.lastName}}</b><small>{{roleName()}}</small></div></div>
        <a [routerLink]="auth.home()" role="menuitem"><app-icon name="grid" [size]="18"/>{{auth.role()==='ADMIN'?'Administration':'Mon espace'}}</a>
        <a routerLink="/messages" role="menuitem"><app-icon name="message" [size]="18"/>Messages @if(unreadMessages){<span class="count">{{unreadMessages}}</span>}</a>
        <a routerLink="/notifications" role="menuitem"><app-icon name="bell" [size]="18"/>Notifications @if(unreadNotifs){<span class="count">{{unreadNotifs}}</span>}</a>
        @if(auth.role()==='TEACHER'){<a routerLink="/accompagnement" role="menuitem"><app-icon name="book" [size]="18"/>Formations et ressources</a><a routerLink="/qualite" role="menuitem"><app-icon name="star" [size]="18"/>Qualité de mes cours</a><a routerLink="/certification" role="menuitem"><app-icon name="shield" [size]="18"/>Certification</a>}
        <hr>
        <a routerLink="/profil" role="menuitem"><app-icon name="user" [size]="18"/>{{profileLabel()}}</a>
        <a routerLink="/parametres" role="menuitem"><app-icon name="settings" [size]="18"/>Paramètres</a>
        <a routerLink="/comment-ca-marche" role="menuitem"><app-icon name="help" [size]="18"/>Aide</a>
        <hr>
        <button type="button" role="menuitem" (click)="auth.logout()"><app-icon name="logout" [size]="18"/>Se déconnecter</button>
       </div>
      }
     </div>
    }
    <button class="burger" type="button" aria-label="Menu" [attr.aria-expanded]="menuOpen" (click)="menuOpen=!menuOpen"><app-icon [name]="menuOpen?'x':'menu'"/></button>
   </div>
  </div>
 </header>
 <div class="drawer" [class.open]="menuOpen" (click)="menuOpen=false">
  @if(!auth.isLogged()){
   <div class="drawer-actions">
    <a routerLink="/connexion" class="btn ghost">Connexion</a>
    <a routerLink="/inscription" class="btn">S’inscrire</a>
   </div>
  }
  @if(canSearch()){<a routerLink="/enseignants"><app-icon name="search"/>Trouver un enseignant</a>}
  @if(showJobs()){<a routerLink="/emplois"><app-icon name="briefcase"/>Offres d’emploi</a>}
  <a routerLink="/tarifs"><app-icon name="wallet"/>Tarifs</a>
  <a routerLink="/comment-ca-marche"><app-icon name="help"/>Comment ça marche</a>
  @if(!auth.isLogged()){
   <a routerLink="/inscription" [queryParams]="{role:'TEACHER'}"><app-icon name="cap"/>Devenir enseignant</a>
  } @else {
   <a [routerLink]="auth.home()"><app-icon name="grid"/>{{auth.role()==='ADMIN'?'Administration':'Mon espace'}}</a>
   @if(auth.role()==='TEACHER'){<a routerLink="/accompagnement"><app-icon name="book"/>Formations et ressources</a><a routerLink="/qualite"><app-icon name="star"/>Qualité de mes cours</a><a routerLink="/certification"><app-icon name="shield"/>Certification</a>}
   <a routerLink="/profil"><app-icon name="user"/>{{profileLabel()}}</a>
   <a routerLink="/parametres"><app-icon name="settings"/>Paramètres</a>
   <button type="button" (click)="auth.logout()"><app-icon name="logout"/>Se déconnecter</button>
  }
 </div>
 @if(!net.online()){<div class="net-banner off" role="status"><app-icon name="wifi-off" [size]="18"/><span><b>Pas de connexion.</b> Les profils déjà consultés restent visibles. Vos messages partiront quand le réseau revient.</span></div>}
 @else if(net.fromCache()){<div class="net-banner" role="status"><app-icon name="wifi-off" [size]="18"/><span>Le réseau est faible : vous voyez la dernière version enregistrée sur ce téléphone.</span><button type="button" class="text-link" (click)="reload()">Réessayer</button></div>}
 @if(waking&&net.online()){<div class="wake-banner" role="status"><span class="spinner"></span>Le serveur se réveille, merci de patienter quelques secondes…</div>}
 <main id="main"><router-outlet/></main>
 <footer class="site-footer">
  <div class="footer-cols">
   <div><a routerLink="/" aria-label="KalanLink, accueil"><app-logo [size]="32" [tagline]="true"/></a><p>Cours particuliers et recrutement d’enseignants au Mali. Bamako, Ségou, Sikasso et en ligne.</p></div>
   <div><h4>Familles</h4><ul>@if(canSearch()){<li><a routerLink="/enseignants">Trouver un enseignant</a></li>}<li><a routerLink="/comment-ca-marche">Comment ça marche</a></li><li><a routerLink="/tarifs">Tarifs</a></li></ul></div>
   <div><h4>Enseignants</h4><ul><li><a routerLink="/inscription" [queryParams]="{role:'TEACHER'}">Donner des cours</a></li><li><a routerLink="/emplois">Offres d’emploi</a></li><li><a routerLink="/certification">Certification KalanLink</a></li></ul></div>
   <div><h4>Écoles</h4><ul><li><a routerLink="/inscription" [queryParams]="{role:'SCHOOL'}">Publier une offre</a></li><li><a routerLink="/tarifs">Abonnements</a></li></ul></div>
  </div>
  <div class="footer-base"><span>© {{year}} KalanLink</span><span>Paiement Orange Money, Moov Money, Wave ou espèces</span></div>
 </footer>
 @if(auth.isLogged()){
 <nav class="tabbar" aria-label="Navigation mobile">
  @if(canSearch()){
  <a routerLink="/" routerLinkActive="on" [routerLinkActiveOptions]="{exact:true}"><app-icon name="home" [size]="22"/>Accueil</a>
  <a routerLink="/enseignants" routerLinkActive="on"><app-icon name="search" [size]="22"/>Rechercher</a>
  }
  <a routerLink="/messages" routerLinkActive="on"><app-icon name="message" [size]="22"/>@if(unreadMessages){<b class="dot"></b>}Messages</a>
  <a [routerLink]="auth.home()" routerLinkActive="on"><app-icon name="grid" [size]="22"/>@if(unreadNotifs){<b class="dot"></b>}Espace</a>
  <a routerLink="/profil" routerLinkActive="on"><app-icon name="user" [size]="22"/>Profil</a>
 </nav>
 }`,
 host:{'(document:keydown.escape)':'closeMenus()','(document:click)':'closeMenus()','class':'shell'}
})
export class AppComponent implements OnInit,OnDestroy{
 auth=inject(AuthService);api=inject(ApiService);router=inject(Router);sw=inject(SwUpdate);net=inject(NetworkService);
 menuOpen=false;notifsOpen=false;acctOpen=false;year=new Date().getFullYear();notifs:any[]=[];unreadNotifs=0;unreadMessages=0;
 private timer:any;private ticks=0;
 reload(){location.reload()}
 /** Must not return false: Angular would then cancel the click (checkboxes, radios, links). */
 closeMenus():void{this.notifsOpen=false;this.acctOpen=false}
 section='Accueil';

 /** Free hosting puts the API to sleep: wake it up immediately and tell the user if it is slow. */
 waking=false;
 private wake(){
  let done=false;
  const slow=setTimeout(()=>{if(!done)this.waking=true},2500);
  const ping=(tries:number)=>this.api.http.get(`${API_BASE_URL}/actuator/health`).subscribe({
   next:()=>{done=true;clearTimeout(slow);this.waking=false},
   error:()=>{if(tries>0)setTimeout(()=>ping(tries-1),5000);else{done=true;this.waking=false}}});
  ping(12);
 }
 ngOnInit(){
  this.wake();
  this.keepFresh();
  this.refresh();
  // Polling costs data: every minute normally, every 5 minutes in data-saver mode, never offline.
  this.timer=setInterval(()=>{if(this.net.online()&&(!this.net.lite()||++this.ticks%5===0))this.refresh()},60000);
  this.section=this.sectionOf(this.router.url);
  // Refresh badges as soon as the user comes back to the tab instead of polling in the background.
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.refresh()});
  this.router.events.pipe(filter(e=>e instanceof NavigationEnd)).subscribe(()=>{this.notifsOpen=false;this.menuOpen=false;this.acctOpen=false;this.section=this.sectionOf(this.router.url);this.refresh()});
 }
 /** Offline cache must never pin an old release: as soon as a new version is downloaded, switch to it. */
 private keepFresh(){
  if(!this.sw.isEnabled)return;
  this.sw.versionUpdates.pipe(filter(e=>e.type==='VERSION_READY')).subscribe(()=>this.sw.activateUpdate().then(()=>location.reload()));
  this.sw.unrecoverable.subscribe(()=>location.reload());
  const check=()=>this.sw.checkForUpdate().catch(()=>{});
  check();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 }
 ngOnDestroy(){clearInterval(this.timer)}
 /** Breadcrumb label of the current page. */
 sectionOf(url:string){
  const seg=url.split(/[/?#]/)[1]||'';
  return ({'':'Accueil',dashboard:'Mon espace',admin:'Administration',enseignants:'Enseignants',emplois:'Emplois',messages:'Messages',
   notifications:'Notifications',profil:'Mon profil',certification:'Certification',tarifs:'Tarifs','comment-ca-marche':'Aide',connexion:'Connexion',inscription:'Inscription','mot-de-passe-oublie':'Mot de passe',reinitialiser:'Mot de passe'} as any)[seg]||'KalanLink';
 }
 initials(){const u=this.auth.user;return ((u?.firstName||'?').charAt(0)+(u?.lastName||'').charAt(0)).toUpperCase()}
 profileLabel(){return this.auth.role()==='TEACHER'?'Mon profil enseignant':this.auth.role()==='SCHOOL'?'Fiche de l’école':'Mon profil'}
 roleName(){return ({TEACHER:'Enseignant',SCHOOL:'École',PARENT:'Parent ou élève',ADMIN:'Administrateur'} as any)[this.auth.role()||'']||''}
 search(q:string){q=q.trim();this.router.navigate(['/enseignants'],{queryParams:q?{subject:q}:{}})}
 refresh(){
  if(document.hidden)return;
  if(!this.auth.isLogged()){this.unreadNotifs=0;this.unreadMessages=0;return}
  this.api.get<any>('/api/v1/notifications/unread-count').subscribe({next:x=>this.unreadNotifs=x.count,error:()=>{}});
  this.api.get<any>('/api/v1/messaging/unread-count').subscribe({next:x=>this.unreadMessages=x.count,error:()=>{}});
 }
 /** School job offers are hidden from parents (B2C space). */
 showJobs(){return this.auth.role()!=='PARENT'}
 /** Teachers cannot look up other teachers. */
 canSearch(){return this.auth.role()!=='TEACHER'}
 /** Opening the bell counts as seeing: the listed notifications are marked read on the server right away (they stay highlighted until the panel closes, then no longer appear). */
 toggleNotifs(){this.notifsOpen=!this.notifsOpen;if(this.notifsOpen)this.api.get<any[]>('/api/v1/notifications?unread=true').subscribe({next:x=>{this.notifs=x.filter(n=>!n.read);this.markSeen(this.notifs)},error:()=>{}})}
 markSeen(list:any[]){if(!list.length)return;this.unreadNotifs=0;let left=list.length;for(const n of list){n.seen=true;this.api.patch(`/api/v1/notifications/${n.id}/read`).subscribe({next:()=>{if(--left===0)this.refresh()},error:()=>{}})}}
 /** Marks the notification read and opens its page (links may carry ?onglet=… or #section, so navigateByUrl rather than routerLink). */
 open(n:any,e?:Event){e?.preventDefault();this.notifsOpen=false;this.notifs=this.notifs.filter(x=>x!==n);if(!n.read&&!n.seen)this.api.patch(`/api/v1/notifications/${n.id}/read`).subscribe({next:()=>this.refresh(),error:()=>{}});this.router.navigateByUrl(n.link||'/dashboard')}
 readAll(){this.api.patch('/api/v1/notifications/read-all').subscribe({next:()=>{this.notifs=[];this.unreadNotifs=0},error:()=>{}})}
}
