import {IconComponent} from '../core/icon.component';
import {NetworkService} from '../core/network.service';
import {Component,inject,OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {ApiService} from '../core/api.service';
import {AuthService} from '../core/auth/auth.service';
import {CITIES,LEVELS,MODES,SUBJECTS,initials,list,modes,stars} from '../core/labels';

@Component({
 standalone:true,
 imports:[IconComponent,CommonModule,FormsModule,RouterLink],
 template:`
 <section class="page">
  <div class="search-top">
   <div><h1>@if(f.subject){Professeurs de {{f.subject}}}@else{Trouver un enseignant}@if(f.city){ à {{f.city}}}</h1>
    <p>{{total}} enseignant{{total>1?'s':''}} @if(f.subject||f.city){correspondent à votre recherche}@else{disponibles}</p></div>
   <button type="button" class="btn ghost small filter-toggle" (click)="filtersOpen=!filtersOpen"><app-icon name="filter" [size]="16"/>Filtres</button>
  </div>
  <div class="search-layout">
   <aside class="filter-panel" [class.open]="filtersOpen" aria-label="Filtres">
    <h2>Filtres @if(active()){<button type="button" class="text-link" (click)="reset()">Tout effacer</button>}</h2>
    <label>Matière<input name="subject" [(ngModel)]="f.subject" (ngModelChange)="typed()" list="t-subjects" placeholder="Ex. Mathématiques"></label>
    <datalist id="t-subjects">@for(s of SUBJECTS;track s){<option [value]="s"></option>}</datalist>
    <label>Ville ou quartier<input name="city" [(ngModel)]="f.city" (ngModelChange)="typed()" list="t-cities" placeholder="Ex. Bamako"></label>
    <datalist id="t-cities">@for(c of CITIES;track c){<option [value]="c"></option>}</datalist>
    <label>Niveau<select [(ngModel)]="f.level" (ngModelChange)="apply()"><option value="">Tous les niveaux</option>@for(l of LEVELS;track l){<option [value]="l">{{l}}</option>}</select></label>
    <label>Lieu du cours<select [(ngModel)]="f.mode" (ngModelChange)="apply()"><option value="">Peu importe</option>@for(m of modeKeys;track m){<option [value]="m">{{MODES[m]}}</option>}</select></label>
    <label>Tarif maximum (FCFA / h)<input type="number" min="0" step="500" [(ngModel)]="f.maxRate" (ngModelChange)="typed()" placeholder="Ex. 5000"></label>
    <fieldset><legend>Garanties</legend>
     <label class="check"><input type="checkbox" [(ngModel)]="f.verified" (ngModelChange)="apply()">Diplômes vérifiés</label>
     <label class="check"><input type="checkbox" [(ngModel)]="f.certified" (ngModelChange)="apply()">Test de matière réussi</label>
     <label class="check"><input type="checkbox" [(ngModel)]="f.trial" (ngModelChange)="apply()">Premier cours gratuit</label>
    </fieldset>
   </aside>

   <div>
    <div class="results-head"><span>Trier par</span>
     <select [(ngModel)]="f.sort" (ngModelChange)="apply()" aria-label="Trier par"><option value="relevance">Recommandés</option><option value="rating">Meilleures notes</option><option value="price_asc">Prix le plus bas</option><option value="price_desc">Prix le plus haut</option><option value="experience">Plus d’expérience</option></select>
    </div>
    @if(error){<p class="error" role="alert">{{error}}</p>}
    <div class="results" [class.loading]="loading">
     @for(t of teachers;track t.id){
      <article class="rcard">
       <a class="avatar" [routerLink]="['/enseignants',t.id]">@if(t.avatarUrl&&!net.lite()){<img [src]="t.avatarUrl" alt="" loading="lazy" decoding="async">}@else{<span>{{ini(t)}}</span>}</a>
       <div>
        <a [routerLink]="['/enseignants',t.id]"><h3>{{t.firstName}} {{t.lastName}}
         @if(t.verified){<span class="badge-v"><app-icon name="check" [size]="12"/>Vérifié</span>}
         @if(t.certified){<span class="badge-c"><app-icon name="shield" [size]="12"/>Certifié</span>}</h3></a>
        <p class="headline">{{t.headline||subj(t).slice(0,3).join(', ')||'Soutien scolaire'}}</p>
        <div class="facts-line">
         <span>@if(t.reviewCount){<span class="stars">★</span> <b>{{t.ratingAvg}}</b> ({{t.reviewCount}} avis)}@else{<b>Nouveau</b>}</span>
         <span><app-icon name="pin" [size]="14"/> {{t.city||'Mali'}}</span>
         @if(t.experienceYears){<span>{{t.experienceYears}} an{{t.experienceYears>1?'s':''}} d’expérience</span>}
         @if(md(t).length){<span>{{md(t).join(' · ')}}</span>}
        </div>
        <p class="bio">{{(t.bio||'') | slice:0:180}}{{(t.bio||'').length>180?'…':''}}</p>
       </div>
       <div class="side">
        <div class="price">{{t.hourlyRate||0 | number}} FCFA <small>/ heure</small></div>
        @if(t.trialLessonFree){<span class="pill gold">1er cours gratuit</span>}
        <a class="btn small" [routerLink]="['/enseignants',t.id]">Voir le profil</a>
        <button type="button" class="fav" [class.on]="favs.has(t.userId)" (click)="toggleFav(t)" [attr.aria-label]="favs.has(t.userId)?'Retirer des favoris':'Ajouter aux favoris'"><app-icon name="heart" [size]="16"/></button>
       </div>
      </article>
     } @empty {
      @if(!loading){<div class="empty"><span><app-icon name="search" [size]="28"/></span><h3>Aucun enseignant ne correspond</h3><p>Élargissez la ville, retirez un filtre ou augmentez le tarif maximum.</p>@if(active()){<button class="btn ghost" (click)="reset()">Effacer les filtres</button>}</div>}
     }
     @if(loading&&!teachers.length){@for(i of [1,2,3,4];track i){<div class="skel"></div>}}
    </div>
    @if(page+1<totalPages){<div class="load-more"><button class="btn ghost" (click)="more()" [disabled]="loading">{{loading?'Chargement…':'Afficher plus'}}</button><small>{{teachers.length}} sur {{total}}</small></div>}
   </div>
  </div>
 </section>`
})
export class TeachersComponent implements OnInit{
 net=inject(NetworkService);
 api=inject(ApiService);auth=inject(AuthService);route=inject(ActivatedRoute);router=inject(Router);
 SUBJECTS=SUBJECTS;CITIES=CITIES;LEVELS=LEVELS;MODES=MODES;modeKeys=Object.keys(MODES);stars=stars;
 filtersOpen=false;teachers:any[]=[];favs=new Set<string>();loading=false;error='';page=0;total=0;totalPages=0;
 private debounce:any;private seq=0;
 f:any={subject:'',city:'',level:'',mode:'',maxRate:null,verified:false,certified:false,trial:false,sort:'relevance'};

 ngOnInit(){
  this.route.queryParamMap.subscribe(q=>{
   this.f={subject:q.get('subject')||'',city:q.get('city')||'',level:q.get('level')||'',mode:q.get('mode')||'',maxRate:q.get('maxRate')?+q.get('maxRate')!:null,verified:q.get('verified')==='true',certified:q.get('certified')==='true',trial:q.get('trial')==='true',sort:q.get('sort')||'relevance'};
   this.load();
  });
  if(this.auth.isLogged())this.api.get<string[]>('/api/v1/favorites').subscribe({next:x=>this.favs=new Set(x),error:()=>{}});
 }
 /** Filters live in the URL so a search can be shared or bookmarked. */
 apply(){const f=this.f;this.router.navigate([],{queryParams:{subject:f.subject||null,city:f.city||null,level:f.level||null,mode:f.mode||null,maxRate:f.maxRate||null,verified:f.verified||null,certified:f.certified||null,trial:f.trial||null,sort:f.sort!=='relevance'?f.sort:null}})}
 reset(){this.router.navigate([],{queryParams:{}})}
 active(){const f=this.f;return !!(f.subject||f.city||f.level||f.mode||f.maxRate||f.verified||f.certified||f.trial)}
 /** Search while typing (300 ms pause) without spamming the API. */
 typed(){clearTimeout(this.debounce);this.debounce=setTimeout(()=>this.apply(),350)}
 load(append=false){
  if(!append)this.page=0;
  const mine=++this.seq;this.loading=true;this.error='';
  this.api.get<any>('/api/v1/teachers',{...this.f,page:this.page,size:12}).subscribe({
   next:x=>{if(mine!==this.seq)return;this.teachers=append?[...this.teachers,...x.content]:x.content;this.total=x.totalElements;this.totalPages=x.totalPages;this.loading=false},
   error:()=>{if(mine!==this.seq)return;this.error='Impossible de charger les enseignants. Réessayez dans un instant.';this.loading=false}});
 }
 more(){this.page++;this.load(true)}
 toggleFav(t:any){
  if(!this.auth.isLogged()){this.router.navigate(['/connexion'],{queryParams:{next:this.router.url}});return}
  const on=this.favs.has(t.userId);
  (on?this.api.delete<any>(`/api/v1/favorites/${t.userId}`):this.api.post<any>(`/api/v1/favorites/${t.userId}`)).subscribe({next:()=>{on?this.favs.delete(t.userId):this.favs.add(t.userId)},error:()=>{}});
 }
 ini(t:any){return initials(t.firstName,t.lastName)}
 subj(t:any){return list(t.subjects)}
 md(t:any){return modes(t.teachingModes)}
}
