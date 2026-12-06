import {Component,inject,OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {ApiService,errorMessage} from '../core/api.service';
import {stars} from '../core/labels';
import {MODULES} from './training-data';

/** Teacher: course quality from parents' and students' reviews, with replies and advice. */
@Component({
 standalone:true,
 imports:[CommonModule,FormsModule,RouterLink],
 template:`
 <section class="page">
  <h1>Qualité de mes cours</h1>
  <p class="muted" style="margin:0 0 24px">Après chaque cours terminé, la famille peut noter quatre points. Ces notes ne servent qu’à vous aider à progresser et à rassurer les nouvelles familles.</p>
  @if(error){<p class="error" role="alert">{{error}}</p>}
  @if(!s&&!error){<div class="skel" style="height:160px"></div>}

  @if(s){
   @if(!s.count){
    <div class="panel empty-panel">
     <h2>Pas encore d’évaluation</h2>
     <p class="hint">Les familles peuvent vous évaluer une fois le cours marqué comme terminé. En attendant, le module « Réussir le premier cours » vous aide à bien démarrer.</p>
     <a class="btn" routerLink="/accompagnement" [queryParams]="{module:'premier-cours'}">Commencer le module</a>
    </div>
   } @else {
   <div class="q-kpis">
    <div class="q-kpi"><small>Note globale</small><strong>{{fmt(s.average)}}<span>/5</span></strong><em class="stars">{{stars(s.average)}}</em></div>
    <div class="q-kpi"><small>Recommandent</small><strong>@if(s.recommendRate!=null){{{s.recommendRate}}<span>%</span>}@else{–}</strong><em>des familles qui ont répondu</em></div>
    <div class="q-kpi"><small>Évaluations</small><strong>{{s.count}}</strong><em>dont {{s.byStudents}} par des élèves</em></div>
    <div class="q-kpi"><small>30 derniers jours</small><strong>@if(s.last30!=null){{{fmt(s.last30)}}<span>/5</span>}@else{–}</strong><em>@if(trend()>0){<span class="up">en hausse</span>}@else if(trend()<0){<span class="down">en baisse</span>}@else{stable ou pas assez d’avis}</em></div>
   </div>

   <div class="q-grid">
    <div class="panel">
     <h2>Détail par critère</h2>
     @for(c of s.criteria;track c.key){
      <div class="crit"><span>{{c.label}}</span><span class="crit-bar"><span [style.width.%]="(c.average||0)*20" [class.low]="c.average!=null&&c.average<3.5"></span></span><b>@if(c.average!=null){{{fmt(c.average)}}}@else{–}</b></div>
     }
     <p class="hint" style="margin-top:12px">Les avis laissés avant la mise en place des critères ne comptent que dans la note globale.</p>
    </div>
    <div class="panel">
     <h2>Répartition des notes</h2>
     @for(n of [5,4,3,2,1];track n){
      <div class="crit"><span>{{n}} ★</span><span class="crit-bar"><span [style.width.%]="pct(n)"></span></span><b>{{s.distribution[n-1]}}</b></div>
     }
    </div>
   </div>

   @if(s.weakest){
    <div class="panel advice-panel">
     <div><h2>Point à travailler : {{label(s.weakest)}}</h2><p class="hint" style="margin:0">C’est le critère le moins bien noté par les familles. Une formation courte existe sur ce sujet.</p></div>
     @if(moduleFor(s.weakest);as m){<a class="btn" routerLink="/accompagnement" [queryParams]="{module:m.id}">{{m.title}}</a>}
    </div>
   }

   <div class="panel">
    <div class="section-row"><h2 style="margin:0">Avis reçus</h2>@if(s.unanswered){<span class="pill soft">{{s.unanswered}} sans réponse</span>}</div>
    @for(r of reviews;track r.id){
     <div class="review q-review">
      <div class="review-head"><strong>{{r.authorName}}</strong>@if(r.reviewer==='ELEVE'){<span class="pill soft">Élève</span>}<span class="stars">{{stars(r.rating)}}</span><small>{{r.createdAt | date:'d MMM y'}}</small></div>
      @if(r.pedagogy||r.punctuality||r.communication||r.progress){
       <div class="crit-inline">@if(r.pedagogy){<span>Explications {{r.pedagogy}}/5</span>}@if(r.punctuality){<span>Ponctualité {{r.punctuality}}/5</span>}@if(r.communication){<span>Communication {{r.communication}}/5</span>}@if(r.progress){<span>Progrès {{r.progress}}/5</span>}@if(r.wouldRecommend===true){<span class="yes">Recommande</span>}@if(r.wouldRecommend===false){<span class="no">Ne recommande pas</span>}</div>
      }
      @if(r.comment){<p>{{r.comment}}</p>}
      @if(r.teacherReply){<div class="reply"><b>Votre réponse</b>{{r.teacherReply}}</div>}
      @else if(replyFor===r.id){
       <form class="reply-form" (ngSubmit)="send(r)">
        <textarea name="reply" rows="3" [(ngModel)]="replyText" maxlength="1000" placeholder="Remerciez la famille, ou expliquez ce que vous allez changer. Votre réponse sera visible sur votre profil."></textarea>
        <div class="save-row"><button type="button" class="text-link" (click)="replyFor=null">Annuler</button><button class="btn small" [disabled]="!replyText.trim()||busy">Publier la réponse</button></div>
       </form>
      } @else {<button type="button" class="text-link" (click)="replyFor=r.id;replyText=''">Répondre</button>}
     </div>
    }
   </div>
   }
  }
 </section>`
})
export class QualityComponent implements OnInit{
 api=inject(ApiService);stars=stars;
 s:any=null;reviews:any[]=[];error='';replyFor:string|null=null;replyText='';busy=false;
 ngOnInit(){this.load()}
 load(){this.api.get<any>('/api/v1/reviews/me/quality').subscribe({next:x=>{this.s=x.summary;this.reviews=x.reviews||[]},error:e=>this.error=errorMessage(e,'Impossible de charger vos évaluations.')})}
 fmt(v:number){return v==null?'–':String(v).replace('.',',')}
 pct(n:number){const max=Math.max(...this.s.distribution,1);return 100*this.s.distribution[n-1]/max}
 trend(){const a=this.s?.last30,b=this.s?.before30;if(a==null||b==null)return 0;return a-b>=0.2?1:b-a>=0.2?-1:0}
 label(k:string){return this.s.criteria.find((c:any)=>c.key===k)?.label||k}
 moduleFor(k:string){return MODULES.find(m=>m.criterion===k)}
 send(r:any){
  this.busy=true;
  this.api.post<any>(`/api/v1/reviews/${r.id}/reply`,{reply:this.replyText}).subscribe({
   next:v=>{Object.assign(r,v);this.replyFor=null;this.busy=false;this.s.unanswered=Math.max(0,this.s.unanswered-1)},
   error:e=>{this.busy=false;this.error=errorMessage(e,'La réponse n’a pas pu être publiée.')}});
 }
}
