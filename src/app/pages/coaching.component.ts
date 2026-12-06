import {Component,inject,OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {ApiService} from '../core/api.service';
import {AuthService} from '../core/auth/auth.service';
import {IconComponent} from '../core/icon.component';
import {CRITERION_LABEL,Lesson,Module,MODULES,Resource,RESOURCES} from './training-data';

interface Advice{module:Module;reason:string}

/** Teacher coaching: short text lessons, printable worksheets, suggestions based on reviews and profile. */
@Component({
 standalone:true,
 imports:[CommonModule,RouterLink,IconComponent],
 template:`
 <section class="page">
  @if(!mod&&!res){
  <h1>Formations et ressources</h1>
  <p class="muted" style="margin:0 0 24px">Des leçons courtes à lire sur le téléphone, et des fiches à imprimer pour vos cours.</p>

  <div class="coach-top">
   <div class="panel">
    <h2>Votre progression</h2>
    <div class="completion"><div class="bar"><span [style.width.%]="overall()"></span></div><b>{{overall()}} %</b></div>
    <p class="hint" style="margin:8px 0 0">{{doneCount()}} leçon{{doneCount()>1?'s':''}} terminée{{doneCount()>1?'s':''}} sur {{lessonCount}}. Votre progression est enregistrée sur cet appareil.</p>
   </div>
   <div class="panel">
    <h2>Conseillé pour vous</h2>
    @for(a of advice;track a.module.id){
     <button type="button" class="advice" (click)="open(a.module)"><span><b>{{a.module.title}}</b><small>{{a.reason}}</small></span><app-icon name="arrow" [size]="18"/></button>
    } @empty {<p class="hint">Vous avez terminé les modules conseillés. Les nouveaux avis des familles mettront à jour ces suggestions.</p>}
   </div>
  </div>

  <div class="seg" role="tablist">
   <button type="button" role="tab" [class.active]="tab==='formations'" (click)="setTab('formations')">Formations ({{modules.length}})</button>
   <button type="button" role="tab" [class.active]="tab==='ressources'" (click)="setTab('ressources')">Fiches pratiques ({{resources.length}})</button>
  </div>

  @if(tab==='formations'){
  <div class="module-grid">
   @for(m of modules;track m.id){
    <button type="button" class="module-card" (click)="open(m)">
     <span class="pill soft">{{m.level}}</span>
     <h3>{{m.title}}</h3>
     <p>{{m.summary}}</p>
     <span class="module-meta"><span>{{m.lessons.length}} leçons · {{minutes(m)}} min</span>@if(progress(m)===100){<span class="badge-v"><app-icon name="check" [size]="12"/>Terminé</span>}@else if(progress(m)){<span>{{progress(m)}} %</span>}</span>
     <span class="mini-bar"><span [style.width.%]="progress(m)"></span></span>
    </button>
   }
  </div>
  } @else {
  <div class="res-list">
   @for(r of resources;track r.id){
    <button type="button" class="res-row" (click)="openRes(r)"><app-icon name="file" [size]="20"/><span><b>{{r.title}}</b><small>{{r.use}}</small></span><app-icon name="arrow" [size]="18"/></button>
   }
  </div>
  }
  <div class="panel" style="margin-top:24px">
   <h2>Besoin d’un avis sur votre façon d’enseigner ?</h2>
   <p class="hint">Consultez vos évaluations détaillées : les points que les familles apprécient et ceux qu’elles aimeraient voir progresser.</p>
   <a class="btn ghost" routerLink="/qualite">Voir la qualité de mes cours</a>
  </div>
  }

  @if(mod){
   <a class="text-link no-print" (click)="close()" href="javascript:void(0)"><app-icon name="chevron" [size]="16" style="transform:rotate(90deg)"/>Toutes les formations</a>
   <div class="lesson-layout">
    <nav class="side-nav lesson-nav" aria-label="Leçons">
     <p class="side-title">{{mod.title}}</p>
     @for(l of mod.lessons;track l.id;let i=$index){
      <button type="button" [class.active]="lesson===l" (click)="lesson=l"><span class="num" [class.ok]="isDone(mod,l)">@if(isDone(mod,l)){<app-icon name="check" [size]="14"/>}@else{{{i+1}}}</span>{{l.title}}</button>
     }
    </nav>
    @if(lesson){
    <article class="panel lesson">
     <p class="eyebrow-s">Leçon {{idx()+1}} sur {{mod.lessons.length}} · {{lesson.minutes}} min de lecture</p>
     <h1>{{lesson.title}}</h1>
     @for(p of lesson.body;track $index){<p>{{p}}</p>}
     <div class="todo"><b>À mettre en pratique</b>{{lesson.todo}}</div>
     <div class="save-row">
      @if(idx()>0){<button type="button" class="btn ghost" (click)="lesson=mod.lessons[idx()-1]">Précédente</button>}
      <button type="button" class="btn" (click)="finish()">{{finishLabel()}}</button>
     </div>
    </article>
    }
   </div>
  }

  @if(res){
   <a class="text-link no-print" (click)="close()" href="javascript:void(0)"><app-icon name="chevron" [size]="16" style="transform:rotate(90deg)"/>Toutes les fiches</a>
   <article class="panel sheet">
    <div class="section-row"><div><h1 style="margin:0">{{res.title}}</h1><p class="hint" style="margin:4px 0 0">{{res.use}}</p></div><button type="button" class="btn ghost no-print" (click)="print()"><app-icon name="download" [size]="18"/>Imprimer ou enregistrer en PDF</button></div>
    @for(s of res.sections;track s.h){
     <h2>{{s.h}}</h2>
     @for(l of s.lines;track $index){<p class="sheet-line">{{l}}</p>}
    }
    <p class="sheet-foot">KalanLink · fiche pratique pour enseignants</p>
   </article>
  }
 </section>`
})
export class CoachingComponent implements OnInit{
 api=inject(ApiService);auth=inject(AuthService);route=inject(ActivatedRoute);router=inject(Router);
 modules=MODULES;resources=RESOURCES;tab:'formations'|'ressources'='formations';
 mod:Module|null=null;lesson:Lesson|null=null;res:Resource|null=null;
 lessonCount=MODULES.reduce((n,m)=>n+m.lessons.length,0);
 done=new Set<string>();advice:Advice[]=[];
 private quality:any=null;private teacher:any=null;

 private get key(){return 'profa_training_'+(this.auth.userId()||'me')}

 ngOnInit(){
  try{this.done=new Set(JSON.parse(localStorage.getItem(this.key)||'[]'))}catch{}
  this.route.queryParamMap.subscribe(q=>{
   const m=MODULES.find(x=>x.id===q.get('module'));const r=RESOURCES.find(x=>x.id===q.get('fiche'));
   this.mod=m||null;this.res=r||null;
   this.lesson=m?(m.lessons.find(l=>!this.isDone(m,l))||m.lessons[0]):null;
   if(q.get('onglet')==='ressources')this.tab='ressources';
  });
  this.api.get<any>('/api/v1/reviews/me/quality').subscribe({next:x=>{this.quality=x?.summary;this.suggest()},error:()=>this.suggest()});
  this.api.get<any>('/api/v1/teachers/me').subscribe({next:t=>{this.teacher=t;this.suggest()},error:()=>{}});
 }

 /** Up to three unfinished modules, chosen from the reviews first, then from the profile. */
 suggest(){
  const out:Advice[]=[];const add=(id:string,reason:string)=>{const m=MODULES.find(x=>x.id===id);if(m&&this.progress(m)<100&&!out.some(a=>a.module.id===id))out.push({module:m,reason})};
  const q=this.quality;
  if(q?.weakest){
   const c=q.criteria?.find((x:any)=>x.key===q.weakest);
   const reason=`Les familles vous donnent ${String(c?.average).replace('.',',')}/5 en « ${CRITERION_LABEL[q.weakest].toLowerCase()} ».`;
   MODULES.filter(m=>m.criterion===q.weakest).forEach(m=>add(m.id,reason));
  }
  if(!q||!q.count)add('premier-cours','Vous débutez sur KalanLink : le module pour bien démarrer avec un nouvel élève.');
  const t=this.teacher;
  if(t&&/BAC|DEF/i.test((t.levels||'')+(t.subjects||'')))add('examens','Vous préparez des élèves aux examens.');
  if(t&&/ONLINE/.test(t.teachingModes||''))add('distance','Vous proposez des cours en ligne.');
  add('suivi','Les familles qui voient les progrès laissent de meilleurs avis.');
  this.advice=out.slice(0,3);
 }

 setTab(t:'formations'|'ressources'){this.tab=t;this.router.navigate([],{queryParams:{onglet:t==='ressources'?t:null},replaceUrl:true})}
 open(m:Module){this.router.navigate([],{queryParams:{module:m.id}})}
 openRes(r:Resource){this.router.navigate([],{queryParams:{fiche:r.id}})}
 close(){this.router.navigate([],{queryParams:this.res?{onglet:'ressources'}:{}})}
 print(){window.print()}

 isDone(m:Module,l:Lesson){return this.done.has(m.id+'/'+l.id)}
 progress(m:Module){return Math.round(100*m.lessons.filter(l=>this.isDone(m,l)).length/m.lessons.length)}
 minutes(m:Module){return m.lessons.reduce((n,l)=>n+l.minutes,0)}
 doneCount(){return this.done.size}
 overall(){return Math.round(100*this.done.size/this.lessonCount)}
 idx(){return this.mod&&this.lesson?this.mod.lessons.indexOf(this.lesson):0}

 finishLabel(){const m=this.mod!,l=this.lesson!;return !this.isDone(m,l)?'J’ai terminé cette leçon':this.idx()===m.lessons.length-1?'Retour aux formations':'Leçon suivante'}
 finish(){
  const m=this.mod,l=this.lesson;if(!m||!l)return;
  const last=this.idx()===m.lessons.length-1;
  if(this.isDone(m,l)&&last){this.close();this.suggest();return}
  this.done.add(m.id+'/'+l.id);
  localStorage.setItem(this.key,JSON.stringify([...this.done]));
  if(!last)this.lesson=m.lessons[this.idx()+1];
  scrollTo({top:0});
 }
}
