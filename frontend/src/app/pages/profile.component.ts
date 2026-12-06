import {IconComponent} from '../core/icon.component';
import {Component,inject,OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {ApiService,errorMessage} from '../core/api.service';
import {AuthService} from '../core/auth/auth.service';
import {CITIES,LEVELS,MODES,SUBJECTS,initials,list,} from '../core/labels';

@Component({
 standalone:true,
 imports:[IconComponent,CommonModule,FormsModule,RouterLink],
 template: `
 <section class="page">
  <h1>{{title()}}</h1>
  <p class="muted" style="margin:0 0 24px">{{teacher?'Ces informations sont visibles par les familles et les écoles.':school?'Cette fiche accompagne chacune de vos offres d’emploi.':'Les informations liées à votre compte KalanLink.'}}</p>
  @if(onboarding){<p class="notice"><app-icon name="sparkle" [size]="18"/> Dernière étape : complétez {{profile?.role==='SCHOOL'?'la fiche de votre école':'votre profil'}} pour apparaître dans les recherches.</p>}
  @if(error){<p class="error" role="alert">{{error}}</p>}

  @if(profile){
  <div class="side-layout">
   <aside class="profile-card">
    <div class="avatar xl">@if(teacher?.avatarUrl){<img [src]="teacher.avatarUrl" alt="Photo de profil">}@else if(school?.logoUrl){<img [src]="school.logoUrl" alt="Logo">}@else{<span>{{ini()}}</span>}</div>
    <h2>{{school?.name||(profile.firstName+' '+profile.lastName)}}</h2>
    <span class="role-badge">{{roleLabel}}</span>
    @if(verified()){<span class="badge-v"><app-icon name="check" [size]="12"/>Vérifié</span>}@else{<span class="pill gold">Vérification en attente</span>}
    @if(teacher){
     <div class="completion"><small>Profil complété à {{completion()}} %</small><div class="bar"><i [style.width.%]="completion()"></i></div>@if(completion()<100){<small>{{nextStep()}}</small>}</div>
     <a [routerLink]="['/enseignants',teacher.id]" class="btn ghost full" style="margin-top:12px"><app-icon name="eye" [size]="16"/>Voir mon profil public</a>
    }
    <a routerLink="/parametres" class="text-link" style="margin-top:8px">Paramètres du compte</a>
   </aside>

   <div>
    @if(teacher){
    <form class="panel" (ngSubmit)="saveTeacher('t1')">
     <h2>Présentation</h2>
     <p class="hint">La première chose que lisent les familles. Soyez précis : diplômes, années d’enseignement, résultats.</p>
     <div class="form-grid">
      <label class="full">Titre<input name="headline" [(ngModel)]="teacher.headline" maxlength="120" placeholder="Ex. Professeur de maths au lycée, prépare au BAC depuis 8 ans"></label>
      <label class="full">À propos de vous<textarea name="bio" rows="6" [(ngModel)]="teacher.bio" maxlength="5000" placeholder="Votre parcours, votre façon d’expliquer, ce que vos élèves ont obtenu…"></textarea></label>
      <label>Photo (lien)<input type="url" name="avatarUrl" [(ngModel)]="teacher.avatarUrl" placeholder="https://…/photo.jpg"></label>
      <label>Vidéo de présentation (lien)<input type="url" name="introVideoUrl" [(ngModel)]="teacher.introVideoUrl" placeholder="YouTube, TikTok…">
       <small class="muted">2 à 3 minutes. @switch(teacher.videoStatus){@case('PENDING'){<b>En cours de vérification.</b>}@case('APPROVED'){<b class="ok-text">Validée.</b>}@case('REJECTED'){<b class="ko-text">Refusée : {{teacher.videoRejectionReason}}</b>}}</small></label>
     </div>
     <div class="save-row">@if(message.t1){<span class="success">{{message.t1}}</span>}<button class="btn" [disabled]="saving">Enregistrer</button></div>
    </form>

    <form class="panel" (ngSubmit)="saveTeacher('t2')">
     <h2>Matières et niveaux</h2>
     <p class="hint">Cochez uniquement ce que vous enseignez réellement : c’est ce qui fait apparaître votre profil.</p>
     <fieldset class="full" style="border:0;padding:0;margin:0 0 16px"><legend style="font-weight:700;margin-bottom:8px">Matières</legend><div class="chip-select">@for(s of SUBJECTS;track s){<button type="button" class="chip" [class.on]="has('subjects',s)" (click)="toggle('subjects',s)">{{s}}</button>}</div></fieldset>
     <fieldset class="full" style="border:0;padding:0;margin:0"><legend style="font-weight:700;margin-bottom:8px">Niveaux</legend><div class="chip-select">@for(l of LEVELS;track l){<button type="button" class="chip" [class.on]="has('levels',l)" (click)="toggle('levels',l)">{{l}}</button>}</div></fieldset>
     <div class="save-row">@if(message.t2){<span class="success">{{message.t2}}</span>}<button class="btn" [disabled]="saving">Enregistrer</button></div>
    </form>

    <form class="panel" (ngSubmit)="saveTeacher('t3')">
     <h2>Tarif et lieu des cours</h2>
     <p class="hint">Votre adresse exacte reste privée. Seuls la ville et le quartier sont affichés.</p>
     <div class="form-grid">
      <label>Tarif horaire (FCFA)<input type="number" min="0" step="500" name="hourlyRate" [(ngModel)]="teacher.hourlyRate"></label>
      <label>Années d’expérience<input type="number" min="0" max="70" name="experienceYears" [(ngModel)]="teacher.experienceYears"></label>
      <label>Ville<input name="city" list="p-cities" [(ngModel)]="teacher.city"></label>
      <datalist id="p-cities">@for(c of CITIES;track c){<option [value]="c"></option>}</datalist>
      <label>Quartier<input name="district" [(ngModel)]="teacher.district" placeholder="Ex. ACI 2000"></label>
      <fieldset class="full" style="border:0;padding:0;margin:0"><legend style="font-weight:700;margin-bottom:8px">Où donnez-vous cours ?</legend><div class="chip-select">@for(m of modeKeys;track m){<button type="button" class="chip" [class.on]="has('teachingModes',m)" (click)="toggle('teachingModes',m)">{{MODES[m]}}</button>}</div></fieldset>
      <label class="check full"><input type="checkbox" name="trial" [(ngModel)]="teacher.trialLessonFree"> Je propose le premier cours gratuitement</label>
     </div>
     <div class="save-row">@if(message.t3){<span class="success">{{message.t3}}</span>}<button class="btn" [disabled]="saving">Enregistrer</button></div>
    </form>

    <form class="panel" (ngSubmit)="saveTeacher('t4')">
     <h2>Disponibilités et langues</h2>
     <div class="form-grid">
      <label class="full">Disponibilités<textarea name="availability" rows="2" [(ngModel)]="teacher.availabilityJson" placeholder="Ex. du lundi au vendredi de 17 h à 20 h, samedi matin"></textarea></label>
      <label>Langues parlées<input name="languages" [(ngModel)]="teacher.languages" placeholder="Français, bambara, anglais"></label>
      <label>Salaire souhaité en école (FCFA / mois)<input type="number" min="0" name="salaryExpectation" [(ngModel)]="teacher.salaryExpectation"><small class="muted">Visible uniquement par les écoles.</small></label>
     </div>
     <div class="save-row">@if(message.t4){<span class="success">{{message.t4}}</span>}<button class="btn" [disabled]="saving">Enregistrer</button></div>
    </form>
    }

    @if(school){
    <form class="panel" (ngSubmit)="saveSchool()">
     <h2>Fiche de l’école</h2>
     <p class="hint">Les candidats la voient sur chacune de vos offres.</p>
     <div class="form-grid">
      <label class="full">Nom de l’école<input name="name" [(ngModel)]="school.name" required></label>
      <label>Ville<input name="city" list="s-cities" [(ngModel)]="school.city"></label>
      <datalist id="s-cities">@for(c of CITIES;track c){<option [value]="c"></option>}</datalist>
      <label>Quartier<input name="district" [(ngModel)]="school.district"></label>
      <label class="full">Adresse<input name="address" [(ngModel)]="school.address"></label>
      <label>Téléphone<input name="phone" type="tel" [(ngModel)]="school.phone"></label>
      <label>Site web<input name="website" type="url" [(ngModel)]="school.website" placeholder="https://"></label>
      <label>Logo (lien)<input name="logoUrl" type="url" [(ngModel)]="school.logoUrl" placeholder="https://…/logo.png"></label>
      <label>Nombre d’employés<input name="employeeCount" type="number" min="0" [(ngModel)]="school.employeeCount"></label>
      <label class="full">Présentation<textarea name="description" rows="4" [(ngModel)]="school.description" placeholder="Cycles proposés, effectifs, valeurs de l’établissement…"></textarea></label>
     </div>
     <div class="save-row">@if(message.school){<span class="success">{{message.school}}</span>}<button class="btn" [disabled]="saving">Enregistrer</button></div>
    </form>
    }

    @if(!teacher&&!school){
    <div class="panel">
     <h2>Vos informations</h2>
     <dl class="kv"><dt>Nom</dt><dd>{{profile.firstName}} {{profile.lastName}}</dd><dt>E-mail</dt><dd>{{profile.email}}</dd><dt>Téléphone</dt><dd>{{profile.phone||'Non renseigné'}}</dd><dt>Compte</dt><dd>{{roleLabel}}</dd></dl>
     <div class="save-row"><a class="btn ghost" routerLink="/parametres">Modifier dans les paramètres</a></div>
    </div>
    }
   </div>
  </div>
  }
 </section>`
})
export class ProfileComponent implements OnInit{
 api=inject(ApiService);auth=inject(AuthService);route=inject(ActivatedRoute);
 SUBJECTS=SUBJECTS;LEVELS=LEVELS;CITIES=CITIES;MODES=MODES;modeKeys=Object.keys(MODES);
 profile:any=null;form:any={};teacher:any=null;school:any=null;saving=false;message:any={};error='';
 onboarding=!!this.route.snapshot.queryParamMap.get('onboarding');

 ngOnInit(){
  this.api.get<any>('/api/v1/profile').subscribe({next:p=>{
   this.profile=p;this.form={firstName:p.firstName,lastName:p.lastName,phone:p.phone||''};
   if(p.role==='TEACHER')this.api.get<any>('/api/v1/teachers/me').subscribe({next:t=>this.teacher=t,error:()=>{}});
   if(p.role==='SCHOOL')this.api.get<any>('/api/v1/schools/me').subscribe({next:s=>this.school=s,error:()=>{}});
  },error:()=>this.error='Impossible de charger votre profil.'});
 }
 title(){return this.teacher?'Mon profil enseignant':this.school?'Fiche de l’école':'Mon profil'}
 completion(){const t=this.teacher;if(!t)return 0;const checks=[t.headline,t.bio&&t.bio.length>=120,list(t.subjects).length,list(t.levels).length,t.hourlyRate,t.city,list(t.teachingModes).length,t.avatarUrl,t.availabilityJson];return Math.round(checks.filter(Boolean).length/checks.length*100)}
 nextStep(){const t=this.teacher;if(!t.avatarUrl)return 'Ajoutez une photo : les profils avec photo sont plus consultés.';if(!t.bio||t.bio.length<120)return 'Écrivez une présentation d’au moins quelques phrases.';if(!list(t.subjects).length)return 'Choisissez au moins une matière.';if(!t.hourlyRate)return 'Indiquez votre tarif horaire.';return 'Complétez les champs restants.'}
 ini(){return initials(this.profile?.firstName,this.profile?.lastName)}
 verified(){return this.teacher?this.teacher.verified:this.profile?.verified}
 get roleLabel(){return ({TEACHER:'Enseignant',SCHOOL:'École',PARENT:'Parent ou élève',ADMIN:'Administrateur'} as any)[this.profile?.role]||this.profile?.role||'Membre'}
 has(field:string,v:string){return list(this.teacher?.[field]).includes(v)}
 toggle(field:string,v:string){const l=list(this.teacher[field]);this.teacher[field]=(l.includes(v)?l.filter(x=>x!==v):[...l,v]).join(',')}
 private flash(key:string,msg:string){this.saving=false;this.error='';this.message={[key]:msg};setTimeout(()=>this.message={},4000)}
 private fail(e:any){this.saving=false;this.error=errorMessage(e,'La mise à jour a échoué. Réessayez.')}
 saveTeacher(key='t1'){this.saving=true;this.api.put<any>('/api/v1/teachers/me',this.teacher).subscribe({next:t=>{this.teacher=t;this.flash(key,'Enregistré.')},error:e=>this.fail(e)})}
 saveSchool(){this.saving=true;this.api.put<any>('/api/v1/schools/me',this.school).subscribe({next:s=>{this.school=s;this.flash('school','Enregistré.')},error:e=>this.fail(e)})}
}
