import {Component,inject,OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {Router,RouterLink} from '@angular/router';
import {ApiService} from '../core/api.service';
import {AuthService} from '../core/auth/auth.service';
import {IconComponent} from '../core/icon.component';
import {NetworkService} from '../core/network.service';
import {CITIES,SUBJECTS,initials,list,stars} from '../core/labels';

@Component({
 standalone:true,
 imports:[CommonModule,FormsModule,RouterLink,IconComponent],
 template:`
 <section class="hero2">
  <div class="hero2-inner">
   <div>
    <h1>Des cours particuliers avec des enseignants que vous pouvez vérifier</h1>
    <p class="sub">Maths, français, anglais, préparation au DEF et au BAC. À la maison, chez l’enseignant ou en ligne, payé en Orange Money, Moov, Wave ou en espèces.</p>
    <form class="searchbar" (ngSubmit)="search()" role="search">
     <label><app-icon name="book" [size]="18"/><input name="subject" [(ngModel)]="subject" list="home-subjects" placeholder="Quelle matière ?" aria-label="Matière"></label>
     <datalist id="home-subjects">@for(s of SUBJECTS;track s){<option [value]="s"></option>}</datalist>
     <label><app-icon name="pin" [size]="18"/><input name="city" [(ngModel)]="city" list="home-cities" placeholder="Ville ou quartier" aria-label="Ville"></label>
     <datalist id="home-cities">@for(c of CITIES;track c){<option [value]="c"></option>}</datalist>
     <button class="btn">Rechercher</button>
    </form>
    <div class="popular"><span>Souvent recherché :</span>@for(s of popular;track s){<a [routerLink]="['/enseignants']" [queryParams]="{subject:s}">{{s}}</a>}</div>
   </div>
   <aside class="hero-panel">
    <h2>Ce que nous vérifions avant de publier un profil</h2>
    <ul>
     <li><span><app-icon name="file" [size]="18"/></span><div><b>Les diplômes</b>Nous les lisons un par un avant d’accorder le badge « Vérifié ».</div></li>
     <li><span><app-icon name="shield" [size]="18"/></span><div><b>Un test dans la matière</b>30 minutes chronométrées, 70 % minimum pour réussir.</div></li>
     <li><span><app-icon name="home" [size]="18"/></span><div><b>Le casier judiciaire</b>Obligatoire pour donner des cours à domicile.</div></li>
    </ul>
   </aside>
  </div>
 </section>

 <section class="block2">
  <h2>Choisissez une matière</h2>
  <p class="intro">@if(total){{{total}} enseignants inscrits à ce jour.}@else{Du primaire au lycée, et pour adultes.}</p>
  <div class="subjects">
   @for(t of tiles;track t.name){<a [routerLink]="['/enseignants']" [queryParams]="{subject:t.name}"><span>{{t.name}}<small>{{counts[t.name]!=null?counts[t.name]+' enseignant'+(counts[t.name]>1?'s':''):t.hint}}</small></span><app-icon name="arrow" [size]="18"/></a>}
  </div>
 </section>

 <section class="block2">
  <h2>Comment ça se passe</h2>
  <p class="intro">Pas d’abonnement pour les familles : vous payez le cours, rien d’autre.</p>
  <ol class="howto">
   <li><h3>Comparez les profils</h3><p>Tarif à l’heure, niveau enseigné, quartier, avis des autres parents. Filtrez par mode de cours.</p></li>
   <li><h3>Écrivez à l’enseignant</h3><p>Posez vos questions dans la messagerie, puis réservez un créneau ou envoyez une demande.</p></li>
   <li><h3>Payez après confirmation</h3><p>En Mobile Money ou en espèces. Après le cours, laissez un avis pour les autres familles.</p></li>
  </ol>
 </section>

 @if(featured.length){
 <section class="block2">
  <div class="section-row"><h2 style="margin:0">Enseignants disponibles</h2><a routerLink="/enseignants" class="text-link">Voir tous les profils</a></div>
  <div class="tcards">
   @for(t of featured;track t.id){
    <a class="tcard" [routerLink]="['/enseignants',t.id]">
     <div class="who"><span class="avatar">@if(t.avatarUrl&&!net.lite()){<img [src]="t.avatarUrl" alt="" loading="lazy" decoding="async">}@else{{{ini(t)}}}</span><div><b>{{t.firstName}} {{t.lastName}}</b><small>{{t.city||'Mali'}}</small></div></div>
     <div>{{subj(t).slice(0,2).join(', ')||t.headline||'Soutien scolaire'}}</div>
     <div class="meta"><span>@if(t.reviewCount){<span class="stars">★</span> {{t.ratingAvg}} ({{t.reviewCount}})}@else{Nouveau}</span><strong>{{t.hourlyRate||0 | number}} FCFA/h</strong></div>
     @if(t.verified){<span class="badge-v"><app-icon name="check" [size]="12"/>Vérifié</span>}
    </a>
   }
  </div>
 </section>
 }

 <section class="block2">
  <div class="bands">
   <div class="band teach">
    <h3>Vous enseignez ?</h3>
    <p>Fixez votre tarif, choisissez vos quartiers et vos horaires. Les familles vous contactent directement.</p>
    <ul><li>Inscription gratuite</li><li>Paiement en Mobile Money</li><li>Accès aux offres des écoles</li></ul>
    <a class="btn dark" routerLink="/inscription" [queryParams]="{role:'TEACHER'}">Créer mon profil enseignant</a>
   </div>
   <div class="band school">
    <h3>Vous dirigez une école ?</h3>
    <p>Publiez vos postes et recevez des candidatures d’enseignants dont les diplômes ont déjà été contrôlés.</p>
    <ul><li>Suivi des candidatures au même endroit</li><li>Profils avec test de matière</li><li>Gratuit pendant le lancement</li></ul>
    <a class="btn ghost" routerLink="/inscription" [queryParams]="{role:'SCHOOL'}">Créer un compte école</a>
   </div>
  </div>
 </section>

 <section class="block2">
  <h2>Questions fréquentes</h2>
  <div class="faq2">
   <details><summary>Combien coûte un cours ?</summary><p>Chaque enseignant fixe son tarif horaire, affiché sur son profil. Beaucoup proposent le premier cours gratuitement.</p></details>
   <details><summary>Comment savoir si un enseignant est sérieux ?</summary><p>Regardez les badges « Vérifié » et « Certifié KalanLink », puis les avis laissés par les familles après un cours terminé.</p></details>
   <details><summary>Quels moyens de paiement sont acceptés ?</summary><p>Orange Money, Moov Money, Wave, ou espèces remises à l’enseignant.</p></details>
   <details><summary>Je peux annuler un cours ?</summary><p>Oui, l’annulation est gratuite tant que le cours n’a pas commencé.</p></details>
  </div>
 </section>`
})
export class HomeComponent implements OnInit{
 net=inject(NetworkService);
 api=inject(ApiService);router=inject(Router);auth=inject(AuthService);
 SUBJECTS=SUBJECTS;CITIES=CITIES;stars=stars;
 popular=['Mathématiques','Français','Anglais','Physique-Chimie','Préparation BAC'];
 tiles=[
  {name:'Mathématiques',hint:'Du primaire au BAC'},
  {name:'Français',hint:'Rédaction, grammaire'},
  {name:'Anglais',hint:'Scolaire et oral'},
  {name:'Physique-Chimie',hint:'Collège et lycée'},
  {name:'SVT',hint:'Collège et lycée'},
  {name:'Informatique',hint:'Bureautique, code'},
  {name:'Préparation DEF',hint:'9e année'},
  {name:'Préparation BAC',hint:'Terminale'},
 ];
 subject='';city='';featured:any[]=[];total=0;counts:{[k:string]:number}={};
 ngOnInit(){
  this.api.get<any>('/api/v1/teachers',{sort:'relevance',size:4}).subscribe({next:x=>{this.featured=(x?.content||[]).slice(0,4);this.total=x?.totalElements??0},error:()=>{}});
  for(const t of this.tiles)this.api.get<any>('/api/v1/teachers',{subject:t.name,size:1}).subscribe({next:x=>this.counts={...this.counts,[t.name]:x?.totalElements??0},error:()=>{}});
 }
 search(){this.router.navigate(['/enseignants'],{queryParams:{subject:this.subject||null,city:this.city||null}})}
 ini(t:any){return initials(t.firstName,t.lastName)}
 subj(t:any){return list(t.subjects)}
}
