import {IconComponent} from '../core/icon.component';
import {DateFilterComponent,DateRange,inRange} from '../core/date-filter.component';
import {RingComponent} from '../core/ring.component';
import {CountUpDirective} from '../core/count-up.directive';
import {Component,HostListener,inject,OnInit,OnDestroy} from '@angular/core';
import {CommonModule} from '@angular/common';
import {DomSanitizer,SafeResourceUrl} from '@angular/platform-browser';
import {FormsModule} from '@angular/forms';
import {forkJoin,of} from 'rxjs';
import {catchError,map} from 'rxjs/operators';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {ApiService,errorMessage} from '../core/api.service';
import {AuthService} from '../core/auth/auth.service';
import {APP_STATUSES,DOC_TYPES,REQUIRED_DOCS,MODES,PAY_METHODS,STATUS,label,list,statusClass} from '../core/labels';

/** Counts per week over the last n weeks, oldest first (ahead: the last bucket is the coming week). */
function weekly(dates:(string|undefined)[],ahead=false,n=8){
 const out=new Array(n).fill(0),week=7*864e5,end=Date.now()+(ahead?week:1);
 for(const d of dates){if(!d)continue;const i=n-1-Math.floor((end-new Date(d).getTime())/week);if(i>=0&&i<n)out[i]++}
 return out;
}
/** Bar heights in % for the KPI sparkline (a floor keeps empty weeks visible). */
function bars(v:number[]){const m=Math.max(1,...v);return v.map(n=>Math.max(14,n/m*100))}

@Component({
 standalone:true,
 imports:[IconComponent,RingComponent,CountUpDirective,CommonModule,FormsModule,RouterLink,DateFilterComponent],
 template:`
 <section class="dash dashboard-modern">
   <div class="dash-top" [class.compact]="compact">
   <div class="hello-head">
     <div><span class="hello-chip"><i class="live"></i>Espace {{roleLabel().toLowerCase()}} · {{intro()}}</span>
       <h1 class="hello">Bon retour,<br><span class="serif">{{auth.user?.firstName}}</span></h1></div>
     <div class="dash-actions"><a class="pill" routerLink="/profil"><app-icon name="edit" [size]="16"/>Mon profil</a><a class="pill" routerLink="/messages"><app-icon name="message" [size]="16"/>Messages</a><button type="button" class="pill" (click)="auth.logout()"><app-icon name="logout" [size]="16"/>Déconnexion</button></div>
   </div>
   @if(secs().length>1){
   <nav class="sec-tabs" role="tablist" aria-label="Sections de mon espace">
     @for(s of secs();track s.id){<button type="button" role="tab" [attr.aria-selected]="show(s.id)" [class.active]="show(s.id)" (click)="pick(s.id)"><app-icon [name]="s.icon" [size]="16"/>{{s.label}}@if(s.badge){<b class="tab-badge">{{s.badge}}</b>}@if(s.alert){<i class="tab-alert" title="Action requise"></i>}</button>}
   </nav>
   }
   </div>
   @if(flash){<p class="success" role="status">{{flash}}</p>}
   @if(error){<p class="error" role="alert">{{error}}</p>}


   @if(role==='TEACHER'&&docsLoaded&&show('documents')){
   <article id="documents" class="card block mandatory" [class.done]="docsComplete()">
     <div class="section-row"><div><h3><span class="h-ic"><app-icon [name]="docsComplete()?'check':'shield'" [size]="18"/></span>{{docsComplete()?'Dossier enseignant complet':'Étape obligatoire : votre dossier enseignant'}}</h3>
       <small>{{docsComplete()?'Votre CV et votre diplôme sont enregistrés. Choisissez un document pour voir son contenu.':'Envoyez votre CV et votre diplôme au format PDF (5 Mo max chacun). Sans ces deux documents, votre profil n’apparaît pas dans la recherche et vous ne pouvez ni accepter de cours ni postuler.'}}</small></div></div>
     <div class="doc-browser">
       <div class="doc-list">
         <div role="listbox" aria-label="Documents du dossier">
         @for(it of docItems();track it.key){
           <button type="button" role="option" class="doc-pick" [class.active]="selItem()?.key===it.key" [attr.aria-selected]="selItem()?.key===it.key" (click)="pickDoc(it)">
             <span class="doc-ic"><app-icon name="file" [size]="18"/></span>
             <span class="doc-pick-txt"><b>{{it.label}}</b><small>{{it.required?'Obligatoire':'Complémentaire'}}@if(it.doc?.hasFile){ · {{kb(it.doc.sizeBytes)}}}</small></span>
             @if(it.doc){<span class="status" [class]="sc(it.doc.status)">{{L(STATUS,it.doc.status)}}</span>}@else{<span class="status ko">Manquant</span>}
           </button>
         }
         </div>
         <div class="doc-add">
           <small>Ajouter une pièce complémentaire</small>
           <div class="inline-form">
             <select name="type" [(ngModel)]="doc.type" aria-label="Type de document">@for(k of optionalDocKeys;track k){<option [value]="k">{{DOC_TYPES[k]}}</option>}</select>
             <label class="btn small file-btn">{{uploading[doc.type]?'Envoi…':'Choisir un PDF'}}<input type="file" accept="application/pdf,.pdf" (change)="uploadDoc(doc.type,$event)" hidden></label>
           </div>
         </div>
       </div>
       @if(selItem(); as it){
       <div class="doc-view">
         <div class="doc-view-head">
           <div><strong>{{it.label}}</strong><small>@if(it.doc?.hasFile){<span>{{it.doc.fileName}} · envoyé le {{it.doc.createdAt | date:'d MMM y'}}</span>}@else if(it.doc){<span>Ancien lien : à renvoyer en PDF</span>}@else{<span>Aucun fichier envoyé</span>}</small></div>
           <div class="row-actions">
             @if(it.doc?.hasFile){<button type="button" class="btn small ghost" (click)="viewDoc(it.doc)"><app-icon name="eye" [size]="16"/>{{wide?'Plein écran':'Ouvrir'}}</button>}
             @if(it.required){<label class="btn small file-btn" [class.ghost]="docOk(it.type)">{{uploading[it.type]?'Envoi en cours…':(it.doc?.hasFile?'Remplacer':'Envoyer le PDF')}}<input type="file" accept="application/pdf,.pdf" (change)="uploadDoc(it.type,$event)" hidden [disabled]="uploading[it.type]"></label>}
             @if(!it.required&&it.doc&&it.doc.status!=='APPROVED'){<button type="button" class="btn small ghost" (click)="deleteDoc(it.doc)" aria-label="Supprimer"><app-icon name="trash" [size]="16"/></button>}
           </div>
         </div>
         @if(it.doc?.rejectionReason){<p class="error small">Refusé : {{it.doc.rejectionReason}}</p>}
         @if(it.doc?.hasFile){
           @if(!wide){<button type="button" class="doc-open" (click)="viewDoc(it.doc)"><app-icon name="file" [size]="28"/><span><b>Voir le contenu</b><small>Le PDF s’ouvre dans la visionneuse du téléphone</small></span></button>}
           @else if(previewUrl){<iframe class="doc-frame" [src]="previewUrl" [title]="'Contenu : '+it.label"></iframe>}
           @else if(previewError){<p class="empty-inline">Impossible d’afficher ce document ici. Utilisez « Plein écran ».</p>}
           @else{<p class="empty-inline">Chargement du document…</p>}
         } @else {
           <div class="doc-open empty"><app-icon name="file" [size]="28"/><span><b>Pas encore de fichier</b><small>{{it.required?'Envoyez ce document en PDF (5 Mo max).':'Renvoyez ce document en PDF.'}}</small></span></div>
         }
       </div>
       }
     </div>
   </article>
   }


   @if(role==='TEACHER'&&cert&&show('certification')){
   <article id="certification" class="card block cert-card" [class.done]="cert.certified">
     <div class="section-row"><div><h3><span class="h-ic"><app-icon name="shield" [size]="18"/></span>{{cert.certified?'Vous êtes Certifié KalanLink':'Certification KalanLink'}}</h3>
       <small>@if(cert.suspended){<b class="ko-text">Profil suspendu : {{cert.suspendedReason}}</b>}@else{<span>{{certDone()}} / {{cert.steps.length}} étapes · les profils certifiés sont choisis en priorité par les parents</span>}</small></div>
       <a class="btn small" routerLink="/certification">{{cert.certified?'Voir':'Continuer'}}</a></div>
     <div class="cert-mini">@for(s of cert.steps;track s.key){<span [class.done]="s.done"><app-icon [name]="s.done?'check':'clock'" [size]="14"/>{{s.label}}</span>}</div>
   </article>
   }

   @if(role==='TEACHER'&&earnings&&show('revenus')){
   <article id="revenus" class="card block earnings">
     <div class="section-row"><div><h3><span class="h-ic"><app-icon name="wallet" [size]="18"/></span>Mes revenus</h3>
       <small>@if(earnings.monetizationEnabled){<span>Commission KalanLink : <b>{{earnings.commissionRate}} %</b> sur les cours payés en ligne · {{earnings.loyaltyRate}} % au-delà de {{earnings.loyaltyHours}} h de cours ({{earnings.completedHours|number:'1.0-1'}} h actuellement)</span>}@else{<span>Phase de lancement : <b>aucune commission</b> sur vos cours.</span>}</small></div>
       <a class="text-link" routerLink="/tarifs">Voir les tarifs</a></div>
     <div class="earn-kpis">
       <div><small>À recevoir</small><strong>{{earnings.pendingBalance|number}} FCFA</strong><span>versé par KalanLink (Mobile Money)</span></div>
       <div><small>Total gagné</small><strong>{{earnings.totalEarned|number}} FCFA</strong><span>cours payés via KalanLink</span></div>
       <div><small>Versements reçus</small><strong>{{earnings.payouts?.length||0}}</strong><span>@if(earnings.payouts?.[0]){dernier le {{earnings.payouts[0].createdAt|date:'d MMM y'}}}@else{aucun pour l’instant}</span></div>
     </div>
     <p class="muted small">Les cours réglés en espèces vous sont payés directement par le parent, sans commission.</p>
   </article>
   }

   @if(role==='SCHOOL'&&billing&&show('formule')){
   <article id="formule" class="card block plan-card" [class.paid]="billing.plan.paid">
     <div class="section-row"><div><h3><span class="h-ic"><app-icon name="star" [size]="18"/></span>Votre formule : {{planLabel(billing.plan.code)}}</h3>
       <small>@if(billing.plan.paid){<span>Active jusqu’au <b>{{billing.plan.endsAt|date:'d MMM y'}}</b>@if(billing.plan.featured){<span> · vos offres sont « À la une »</span>}</span>}
         @else if(billing.plan.code==='LAUNCH'){<span>Phase de lancement : toutes les fonctionnalités sont <b>gratuites</b>.</span>}
         @else{<span>{{billing.openOffers}} / {{billing.plan.offerLimit}} offre(s) ouverte(s) · accès aux CV non inclus</span>}</small></div>
       <a class="text-link" routerLink="/tarifs">Comparer les formules</a></div>
     @if(pendingSub(); as p){
       <div class="result-panel wait"><app-icon name="clock" [size]="22"/><div><strong>Demande {{planLabel(p.plan)}} en attente de paiement</strong>
         <p>Envoyez <b>{{p.amount|number}} FCFA</b> en indiquant la référence <b>{{p.reference}}</b>. L’abonnement est activé dès réception par l’équipe KalanLink.</p>
         <button class="text-link" (click)="cancelSub(p)">Annuler la demande</button></div></div>
     } @else if(billing.pricing.monetizationEnabled){
       <div class="plan-choices">
         <button class="btn" (click)="requestPlan('STANDARD')"><app-icon name="check" [size]="16"/>Standard · {{billing.pricing.standardPrice|number}} FCFA / mois</button>
         <button class="btn accent" (click)="requestPlan('PREMIUM')"><app-icon name="star" [size]="16"/>Premium · {{billing.pricing.premiumPrice|number}} FCFA / mois</button>
       </div>
     }
   </article>
   }


   <!-- PARENT & TEACHER : réservations -->
   @if(role==='PARENT'||role==='TEACHER'){
   @if(show('cours')){
   <article id="cours" class="card block">
     <div class="section-row"><div><h3><span class="h-ic"><app-icon name="calendar" [size]="18"/></span>Mes cours</h3><small>Réservations à venir et passées</small></div>@if(role==='PARENT'){<a class="btn small" routerLink="/enseignants">+ Réserver un cours</a>}</div>
     @if(bookings.length){<div class="list-tools"><div class="view-tabs" role="group" aria-label="Afficher">@for(o of VIEWS.cours;track o.v){<button type="button" [attr.aria-pressed]="viewOf('cours')===o.v" (click)="setView('cours',o.v)">{{o.l}}<b>{{countView('cours',o.v)}}</b></button>}</div><app-date-filter label="Date du cours" (rangeChange)="setRange('cours',$event)"/></div>}
     @for(b of shown('cours');track b.id){
       <div class="row-item">
         <div class="row-main"><strong>{{role==='PARENT'?b.teacherName:b.parentName}}</strong><small>{{b.startsAt | date:'EEE d MMM y, HH:mm'}} – {{b.endsAt | date:'HH:mm'}} · {{L(MODES,b.mode)}}@if(b.address){ · {{b.address}}}</small></div>
         <div class="row-tags"><span class="status" [class]="sc(b.status)">{{L(STATUS,b.status)}}</span><span class="status" [class]="sc(b.paymentStatus)">{{L(STATUS,b.paymentStatus)}}</span><b>{{b.amount||0 | number}} FCFA</b></div>
         <div class="row-actions">
           @if(role==='PARENT'){
             @if(b.paymentStatus!=='PAID'&&b.status!=='CANCELLED'){<button class="btn small" (click)="payFor=b.id;payMethod='ORANGE_MONEY'">Payer</button>}
             @if(b.status==='COMPLETED'&&!b.reviewed){<button class="btn small gold" (click)="reviewFor=b.id;review=newReview()"><app-icon name="star" [size]="16"/>Laisser un avis</button>}
           } @else {
             @if(b.status==='PENDING_PAYMENT'){<button class="btn small" (click)="bookingStatus(b,'CONFIRMED')">Confirmer</button>}
             @if(b.status==='CONFIRMED'){<button class="btn small" (click)="bookingStatus(b,'COMPLETED')">Cours terminé</button>}
           }
           @if(b.status!=='COMPLETED'&&b.status!=='CANCELLED'){<button class="btn small danger" (click)="bookingStatus(b,'CANCELLED')">Annuler</button>}
           <button class="btn small ghost" (click)="message(role==='PARENT'?b.teacherId:b.parentId)" aria-label="Envoyer un message"><app-icon name="message" [size]="16"/></button>
         </div>
         @if(payFor===b.id){
           <form class="inline-form" (ngSubmit)="pay(b)">
             <label>Moyen de paiement<select name="method" [(ngModel)]="payMethod">@for(m of payKeys;track m){<option [value]="m">{{PAY_METHODS[m]}}</option>}</select></label>
             <button class="btn small">Payer {{b.amount||0 | number}} FCFA</button><button type="button" class="text-link" (click)="payFor=null">Annuler</button>
           </form>
         }
         @if(reviewFor===b.id){
           <form class="review-form" (ngSubmit)="sendReview(b)">
             <fieldset class="who-row"><legend>Qui donne son avis ?</legend>
               <label><input type="radio" name="reviewer" value="PARENT" [(ngModel)]="review.reviewer">Le parent</label>
               <label><input type="radio" name="reviewer" value="ELEVE" [(ngModel)]="review.reviewer">L’élève</label>
             </fieldset>
             @for(c of criteria;track c.key){
               <div class="crit-input"><span>{{c.label}}<small>{{c.hint}}</small></span><div class="star-input" role="radiogroup" [attr.aria-label]="c.label">@for(n of [1,2,3,4,5];track n){<button type="button" role="radio" [attr.aria-checked]="review[c.key]===n" [class.on]="n<=review[c.key]" (click)="review[c.key]=n" [attr.aria-label]="n+' sur 5'">★</button>}</div></div>
             }
             <div class="crit-input"><span>Note globale</span><div class="star-input" role="radiogroup" aria-label="Note globale">@for(n of [1,2,3,4,5];track n){<button type="button" role="radio" [attr.aria-checked]="review.rating===n" [class.on]="n<=review.rating" (click)="review.rating=n" [attr.aria-label]="n+' sur 5'">★</button>}</div></div>
             <fieldset class="who-row"><legend>Recommanderiez-vous cet enseignant à une autre famille ?</legend>
               <label><input type="radio" name="rec" [value]="true" [(ngModel)]="review.wouldRecommend">Oui</label>
               <label><input type="radio" name="rec" [value]="false" [(ngModel)]="review.wouldRecommend">Non</label>
             </fieldset>
             <textarea name="comment" rows="3" [(ngModel)]="review.comment" placeholder="Ce qui s’est bien passé, ce qui pourrait être amélioré…"></textarea>
             <p class="hint">Votre avis est publié avec votre prénom et l’initiale de votre nom. L’enseignant peut y répondre.</p>
             <div class="save-row"><button type="button" class="text-link" (click)="reviewFor=null">Annuler</button><button class="btn small">Publier l’avis</button></div>
           </form>
         }
       </div>
     } @empty {@if(bookings.length){<p class="empty-inline">{{'Aucun cours'+(viewOf('cours')==='ALL'?'':' dans cette catégorie')+(hasRange('cours')?' sur cette période':'')+'.'}}</p>}@else{<p class="empty-inline">Aucun cours pour le moment.@if(role==='PARENT'){ <a class="text-link" routerLink="/enseignants">Trouver un enseignant <app-icon name="arrow" [size]="14"/></a>}</p>}}
   </article>
   }

   @if(show('demandes')){
   <article id="demandes" class="card block">
     <div class="section-row"><div><h3><span class="h-ic"><app-icon name="send" [size]="18"/></span>Demandes de cours</h3><small>{{role==='PARENT'?'Vos demandes envoyées':'Demandes reçues et demandes ouvertes'}}</small></div></div>
     @if(requests.length){<div class="list-tools"><div class="view-tabs" role="group" aria-label="Afficher">@for(o of VIEWS.demandes;track o.v){<button type="button" [attr.aria-pressed]="viewOf('demandes')===o.v" (click)="setView('demandes',o.v)">{{o.l}}<b>{{countView('demandes',o.v)}}</b></button>}</div><app-date-filter label="Date de la demande" (rangeChange)="setRange('demandes',$event)"/></div>}
     @for(r of shown('demandes');track r.id){
       <div class="row-item">
         <div class="row-main"><strong>{{r.subject}}@if(r.level){ · {{r.level}}}</strong><small>{{role==='PARENT'?(r.teacherName||'Demande ouverte'):r.parentName}} · {{r.createdAt | date:'d MMM'}}@if(r.budget){ · budget {{r.budget | number}} FCFA/h}</small>@if(r.notes){<small class="note">« {{r.notes}} »</small>}</div>
         <div class="row-tags"><span class="status" [class]="sc(r.status)">{{L(STATUS,r.status)}}</span></div>
         <div class="row-actions">
           @if(role==='TEACHER'&&r.status==='PENDING'){<button class="btn small" (click)="requestStatus(r,'ACCEPTED')">Accepter</button><button class="btn small danger" (click)="requestStatus(r,'DECLINED')">Refuser</button>}
           @if(role==='PARENT'&&r.status==='PENDING'){<button class="btn small danger" (click)="requestStatus(r,'CANCELLED')">Annuler</button>}
           @if(role==='PARENT'&&r.status==='ACCEPTED'&&r.teacherId){<a class="btn small" [routerLink]="['/enseignants',r.teacherId]">Réserver un créneau</a>}
           @if(role==='TEACHER'){<button class="btn small ghost" (click)="message(r.parentId)" aria-label="Envoyer un message"><app-icon name="message" [size]="16"/></button>}
         </div>
       </div>
     } @empty {<p class="empty-inline">{{requests.length?('Aucune demande '+(viewOf('demandes')==='PENDING'?'en attente':'dans cette catégorie')+(hasRange('demandes')?' sur cette période':'')+'.'):'Aucune demande.'}}</p>}
   </article>
   }
   }


   @if(role==='TEACHER'){
   @if(show('apercu')){
   <div class="coach-links">
     <a routerLink="/qualite"><span class="h-ic"><app-icon name="star" [size]="18"/></span><span><b>Qualité de mes cours</b><small>Notes détaillées des familles et des élèves, réponses aux avis</small></span><app-icon name="arrow" [size]="18"/></a>
     <a routerLink="/accompagnement"><span class="h-ic"><app-icon name="book" [size]="18"/></span><span><b>Formations et ressources</b><small>Leçons courtes et fiches à imprimer pour vos cours</small></span><app-icon name="arrow" [size]="18"/></a>
   </div>
   }
   @if(show('candidatures')){
     <article id="candidatures" class="card block">
       <div class="section-row"><div><h3><span class="h-ic"><app-icon name="briefcase" [size]="18"/></span>Mes candidatures</h3><small>Suivi de vos candidatures aux offres des écoles</small></div><a class="btn small ghost" routerLink="/emplois">Voir les offres</a></div>
       @if(applications.length){<div class="list-tools"><app-date-filter label="Date d’envoi" (rangeChange)="setRange('candidatures',$event)"/></div>}
       @for(a of activeApps();track a.id){
         <div class="row-item compact app-row">
           <div class="row-main"><strong>{{a.jobTitle}}</strong><small>@if(a.schoolName){<span>{{a.schoolName}} · </span>}Envoyée le {{a.createdAt | date:'d MMM y'}}</small>
             <small class="letter-line">@if(a.coverLetterName){<button type="button" class="text-link" (click)="viewLetter(a)"><app-icon name="file" [size]="14"/>Lettre jointe</button>}
               @if(a.status!=='HIRED'&&a.status!=='REJECTED'){<label class="text-link file-link">{{letterBusy===a.id?'Envoi…':(a.coverLetterName?'Remplacer la lettre PDF':'Joindre une lettre PDF')}}<input type="file" accept="application/pdf,.pdf" hidden (change)="attachLetter(a,$event)"></label>}</small></div>
           <span class="status" [class]="sc(a.status)">{{L(STATUS,a.status)}}</span>
           @if(a.status==='HIRED'){
             <div class="app-card hired">
               <strong class="card-title"><app-icon name="check" [size]="18"/>Félicitations ! {{a.schoolName||'L’école'}} vous a recruté(e) pour « {{a.jobTitle}} ».</strong>
               @if(a.startDate){<p>Prise de poste prévue le <b>{{a.startDate | date:'EEEE d MMMM y'}}</b>.</p>}
               <p class="muted small">Prochaine étape : préparez avec l’école vos documents, votre emploi du temps et vos conditions. Gardez ces échanges sur KalanLink : ils sont tracés et vous protègent en cas de désaccord.</p>
               <div class="row-actions">@if(a.schoolUserId){<button type="button" class="btn small" (click)="message(a.schoolUserId)"><app-icon name="message" [size]="16"/>Écrire à l’école</button>}<button type="button" class="btn small ghost" (click)="archiveApp(a)">Compris, ranger</button></div>
             </div>
           } @else if(a.status==='REJECTED'){
             <div class="app-card">
               <strong class="card-title">{{a.schoolName||'L’école'}} n’a pas retenu votre candidature pour « {{a.jobTitle}} ».</strong>
               <p class="muted small">Ne vous découragez pas : d’autres écoles publient des offres chaque semaine. Un profil complet et vérifié, avec une lettre de motivation, augmente vos chances.</p>
               <div class="row-actions"><a class="btn small" routerLink="/emplois">Voir d’autres offres</a><button type="button" class="btn small ghost" (click)="archiveApp(a)">Compris, ranger</button></div>
             </div>
           } @else if(a.status==='INTERVIEW'&&a.interviewAt){
             <div class="app-card">
               <strong class="card-title"><app-icon name="calendar" [size]="18"/>Entretien le {{a.interviewAt | date:"EEEE d MMMM y 'à' HH'h'mm"}}</strong>
               <p><app-icon name="pin" [size]="14"/> {{a.interviewPlace}}</p>
               @if(a.interviewNote){<p class="muted small">À savoir : {{a.interviewNote}}</p>}
               @if(a.interviewResponse==='ACCEPTED'){<p class="ok-text small">✓ Vous avez confirmé votre présence.</p>}
               @if(a.interviewResponse==='RESCHEDULE'){<p class="muted small">Vous avez proposé un autre créneau : « {{a.interviewResponseNote}} ». L’école va vous proposer un nouvel horaire.</p>}
               @if(answerFor===a.id){
                 <form class="inline-form" (ngSubmit)="answerInterview(a,'RESCHEDULE')">
                   <textarea name="avail" rows="2" [(ngModel)]="answerNote" placeholder="Vos disponibilités (ex. mardi après 15 h, jeudi matin)" required></textarea>
                   <div class="save-row"><button type="button" class="text-link" (click)="answerFor=null">Annuler</button><button class="btn small">Envoyer</button></div>
                 </form>
               } @else {
                 <div class="row-actions">
                   @if(a.interviewResponse!=='ACCEPTED'){<button type="button" class="btn small" (click)="answerInterview(a,'ACCEPTED')"><app-icon name="check" [size]="16"/>Je confirme</button>}
                   <button type="button" class="btn small ghost" (click)="answerFor=a.id;answerNote=''">Proposer un autre créneau</button>
                   @if(a.schoolUserId){<button type="button" class="btn small ghost" (click)="message(a.schoolUserId)" aria-label="Écrire à l’école"><app-icon name="message" [size]="16"/></button>}
                 </div>
               }
             </div>
           }
         </div>
       } @empty {<p class="empty-inline">{{!applications.length?'Aucune candidature.':hasRange('candidatures')?'Aucune candidature en cours sur cette période.':'Aucune candidature en cours.'}}</p>}
       @if(archivedApps().length){
         <div class="app-archive">
           <button type="button" class="text-link archive-toggle" (click)="showArchive=!showArchive" [attr.aria-expanded]="showArchive">{{showArchive?'Masquer':'Afficher'}} les candidatures terminées ({{archivedApps().length}})</button>
           @if(showArchive){
             @for(a of archivedApps();track a.id){
               <div class="row-item compact app-row archived">
                 <div class="row-main"><strong>{{a.jobTitle}}</strong><small>@if(a.schoolName){<span>{{a.schoolName}} · </span>}Envoyée le {{a.createdAt | date:'d MMM y'}}@if(a.status==='HIRED'&&a.startDate){<span> · prise de poste le {{a.startDate | date:'d MMM y'}}</span>}</small></div>
                 <span class="status" [class]="sc(a.status)">{{L(STATUS,a.status)}}</span>
                 @if(a.status==='HIRED'&&a.schoolUserId){<button type="button" class="btn small ghost" (click)="message(a.schoolUserId)" aria-label="Écrire à l’école"><app-icon name="message" [size]="16"/></button>}
               </div>
             }
           }
         </div>
       }
     </article>
   }
   }

   @if(role==='SCHOOL'&&show('recrutement')){
   <article id="recrutement" class="card block">
     <div class="section-row"><div><h3><span class="h-ic"><app-icon name="users" [size]="18"/></span>Recrutement</h3><small>Toutes vos candidatures, de la réception à l’embauche</small></div><a class="btn small" routerLink="/emplois">+ Publier une offre</a></div>
     <ol class="pipe-steps" aria-label="Étapes du recrutement">
       @for(s of PIPE_STEPS;track s;let i=$index){<li><button type="button" [class.on]="pipeView()===s" [class.alert]="s==='NEW'&&stepCount(s)>0" [class.won]="s==='HIRED'" [attr.aria-pressed]="pipeView()===s" (click)="pipeStage=pipeView()===s?'ACTIVE':s"><span class="ps-top"><span class="ps-n">{{i+1}}</span>{{STEP_LABELS[s]}}</span><strong>{{stepCount(s)}}</strong><small>{{STEP_HINTS[s]}}</small></button></li>}
     </ol>
     <div class="pipe-tools">
       <div class="view-tabs" role="group" aria-label="Afficher">
         <button type="button" [attr.aria-pressed]="pipeView()==='ACTIVE'" (click)="pipeStage='ACTIVE'">En cours<b>{{activeCount()}}</b></button>
         <button type="button" [attr.aria-pressed]="pipeView()==='REJECTED'" (click)="pipeStage='REJECTED'">Non retenus<b>{{stepCount('REJECTED')}}</b></button>
         <button type="button" [attr.aria-pressed]="pipeView()==='ALL'" (click)="pipeStage='ALL'">Toutes<b>{{pipeBase().length}}</b></button>
       </div>
       <div class="pipe-filters">
         <select [(ngModel)]="pipeJob" aria-label="Offre"><option value="">Toutes les offres</option>@for(j of jobs;track j.id){<option [value]="j.id">{{j.title}}{{j.status==='CLOSED'?' (fermée)':''}}</option>}</select>
         <input type="search" [(ngModel)]="pipeQ" placeholder="Rechercher un candidat" aria-label="Rechercher un candidat">
         <app-date-filter label="Date de candidature" (rangeChange)="setRange('recrutement',$event)"/>
       </div>
     </div>
     @if(!pipeLoaded){<p class="muted small">Chargement des candidatures…</p>}
     @else if(!pipe.length){<p class="empty-inline">Aucune candidature reçue pour l’instant. Les enseignants qui postulent à vos offres apparaîtront ici. <a class="text-link" routerLink="/emplois">Publier une offre <app-icon name="arrow" [size]="14"/></a></p>}
     @else{
       <div class="pipe-list">
       @for(a of pipeList();track a.id){
         <div class="row-item compact app-row">
           <div class="row-main"><strong>{{a.teacherName}} <span class="pipe-badge" [class]="'pipe-badge st-'+a.status">{{STEP_LABELS[a.status]}}</span></strong><small><b>{{a.jobTitle}}</b> · reçue le {{a.createdAt | date:'d MMM y'}}@if(a.status==='NEW'){ · <span class="wait" [class.late]="waitDays(a)>=7">{{waitLabel(a)}}</span>}</small>@if(a.coverLetter){<small class="note">« {{a.coverLetter}} »</small>}</div>
           <div class="pipe-next">@switch(a.status){@case('NEW'){<button type="button" class="btn small" (click)="applicationStatus(a,'REVIEWING')">Mettre à l’étude</button>}@case('REVIEWING'){<button type="button" class="btn small" (click)="applicationStatus(a,'SHORTLISTED')">Présélectionner</button>}@case('SHORTLISTED'){<button type="button" class="btn small" (click)="openPlan(a)"><app-icon name="calendar" [size]="16"/>Planifier l’entretien</button>}@case('INTERVIEW'){@if(!a.interviewAt&&hireFor!==a.id){<button type="button" class="btn small" (click)="openHire(a)"><app-icon name="check" [size]="16"/>Recruter</button>}}}@if(a.status!=='HIRED'&&a.status!=='REJECTED'){<button type="button" class="btn small ghost" (click)="reject(a)">Ne pas retenir</button>}</div>
           <select #sel class="pipe-select" [ngModel]="a.status" (ngModelChange)="applicationStatus(a,$event,sel)" aria-label="Changer l’étape de la candidature" title="Changer l’étape">@for(s of APP_STATUSES;track s){<option [value]="s">{{L(STATUS,s)}}</option>}</select>
           <div class="row-actions"><button class="btn small" (click)="viewCv(a.teacherId)"><app-icon name="file" [size]="16"/>CV</button>@if(a.coverLetterName){<button class="btn small ghost" (click)="viewLetter(a)" [attr.aria-label]="'Lettre de motivation de '+a.teacherName"><app-icon name="file" [size]="16"/>Lettre</button>}@if(a.teacherProfileId){<a class="btn small ghost" [routerLink]="['/enseignants',a.teacherProfileId]">Profil</a>}<button class="btn small ghost" (click)="message(a.teacherId)" aria-label="Envoyer un message"><app-icon name="message" [size]="16"/></button></div>
           @if(a.interviewAt&&a.status==='INTERVIEW'&&planFor!==a.id){
             <div class="app-card">
               <strong class="card-title"><app-icon name="calendar" [size]="18"/>Entretien le {{a.interviewAt | date:"EEEE d MMMM y 'à' HH'h'mm"}}</strong>
               <p><app-icon name="pin" [size]="14"/> {{a.interviewPlace}}</p>
               <p class="small">@if(a.interviewResponse==='ACCEPTED'){<span class="ok-text">✓ Présence confirmée par l’enseignant</span>}@else if(a.interviewResponse==='RESCHEDULE'){<span>Autre créneau demandé : « {{a.interviewResponseNote}} »</span>}@else{<span class="muted">En attente de confirmation de l’enseignant</span>}</p>
               <div class="row-actions"><button type="button" class="btn small ghost" (click)="openPlan(a)">Modifier l’entretien</button><button type="button" class="btn small" (click)="openHire(a)"><app-icon name="check" [size]="16"/>Recruter</button></div>
             </div>
           }
           @if(planFor===a.id){
             <form class="app-card plan-form" (ngSubmit)="sendPlan(a)">
               <strong>Planifier l’entretien avec {{a.teacherName}}</strong>
               <div class="plan-grid">
                 <label>Date<input type="date" name="pd" [(ngModel)]="plan.date" [min]="today" required></label>
                 <label>Heure<input type="time" name="pt" [(ngModel)]="plan.time" required></label>
               </div>
               <fieldset class="who-row"><legend>Lieu</legend>
                 <label><input type="radio" name="pm" value="SCHOOL" [(ngModel)]="plan.mode">Dans nos locaux</label>
                 <label><input type="radio" name="pm" value="OTHER" [(ngModel)]="plan.mode">Autre lieu</label>
                 <label><input type="radio" name="pm" value="ONLINE" [(ngModel)]="plan.mode">En ligne</label>
               </fieldset>
               @if(plan.mode==='SCHOOL'){<p class="hint">L’adresse de votre fiche école est indiquée à l’enseignant.</p>}
               @if(plan.mode==='OTHER'){<input name="pp" [(ngModel)]="plan.place" placeholder="Adresse ou lieu de l’entretien" maxlength="300" required>}
               @if(plan.mode==='ONLINE'){<p class="hint">Partagez le lien de l’appel vidéo dans la messagerie KalanLink le jour de l’entretien.</p>}
               <textarea name="pn" rows="2" [(ngModel)]="plan.note" placeholder="À apporter, personne à demander… (facultatif)"></textarea>
               <p class="hint">Les numéros et e-mails sont masqués : l’enseignant confirme ou propose un autre créneau depuis KalanLink.</p>
               <div class="save-row"><button type="button" class="text-link" (click)="planFor=null">Annuler</button><button class="btn small" [disabled]="busy">Envoyer l’invitation</button></div>
             </form>
           }
           @if(hireFor===a.id){
             <form class="app-card plan-form" (ngSubmit)="sendHire(a)">
               <strong>Recruter {{a.teacherName}}</strong>
               <label>Date de prise de poste (facultatif)<input type="date" name="sd" [(ngModel)]="startDate" [min]="today"></label>
               <p class="hint">L’enseignant reçoit un message de félicitations et vous poursuivez les échanges dans la messagerie KalanLink.</p>
               <div class="save-row"><button type="button" class="text-link" (click)="hireFor=null">Annuler</button><button class="btn small" [disabled]="busy">Confirmer le recrutement</button></div>
             </form>
           }
           @if(a.status==='HIRED'){<div class="app-card hired"><strong class="card-title"><app-icon name="check" [size]="18"/>Recruté(e)@if(a.startDate){ · prise de poste le {{a.startDate | date:'d MMM y'}}}</strong></div>}
         </div>
       } @empty {<p class="empty-inline">{{pipeEmpty()}}</p>}
       </div>
     }
   </article>
   }

   @if(role==='SCHOOL'&&show('offres')){
   <article id="offres" class="card block">
     <div class="section-row"><div><h3><span class="h-ic"><app-icon name="briefcase" [size]="18"/></span>Mes offres d’emploi</h3><small>Publiez, fermez et suivez vos recrutements</small></div><a class="btn small" routerLink="/emplois">+ Publier une offre</a></div>
     @if(totalStage('')){<div class="pipe-banner" [class.alert]="totalStage('NEW')>0"><app-icon name="users" [size]="18"/><span>@if(totalStage('NEW')){<strong>{{totalStage('NEW')}} candidature{{totalStage('NEW')>1?'s':''}} à traiter</strong> · }{{totalStage('')}} reçue{{totalStage('')>1?'s':''}} au total</span><button type="button" class="text-link" (click)="openPipeline()">Ouvrir le recrutement <app-icon name="arrow" [size]="14"/></button></div>}
     @if(jobs.length){<div class="list-tools"><div class="view-tabs" role="group" aria-label="Afficher">@for(o of VIEWS.offres;track o.v){<button type="button" [attr.aria-pressed]="viewOf('offres')===o.v" (click)="setView('offres',o.v)">{{o.l}}<b>{{countView('offres',o.v)}}</b></button>}</div><app-date-filter label="Date de publication" (rangeChange)="setRange('offres',$event)"/></div>}
     @for(j of shown('offres');track j.id){
       <div class="row-item">
         <div class="row-main"><strong>{{j.title}}</strong><small>{{j.subject||'—'}} · {{j.city||'Mali'}} · publiée le {{j.createdAt | date:'d MMM y'}}</small>
           <small class="stage-line">@if(j.applicationsCount){<span class="sl-total">{{j.applicationsCount}} candidature{{j.applicationsCount>1?'s':''}}</span>@for(s of APP_STATUSES;track s){@if(stageOf(j,s)){<span class="sl-item" [class]="'sl-item st-'+s">{{STAGE_LABELS[s]}} {{stageOf(j,s)}}</span>}}}@else{<span>Aucune candidature pour l’instant</span>}</small></div>
         <div class="row-tags"><span class="status" [class]="sc(j.status)">{{L(STATUS,j.status)}}</span></div>
         <div class="row-actions"><button class="btn small" (click)="openPipeline(j)">Candidatures@if(stageOf(j,'NEW')){<b class="btn-count">{{stageOf(j,'NEW')}}</b>}</button><button class="btn small ghost" (click)="jobStatus(j)">{{j.status==='OPEN'?'Fermer':'Rouvrir'}}</button></div>
       </div>
     } @empty {@if(jobs.length){<p class="empty-inline">Aucune offre {{viewOf('offres')==='OPEN'?'ouverte':viewOf('offres')==='CLOSED'?'fermée':'publiée'}}{{hasRange('offres')?' sur cette période':''}}.</p>}@else{<p class="empty-inline">Aucune offre publiée. <a class="text-link" routerLink="/emplois">Publier votre première offre <app-icon name="arrow" [size]="14"/></a></p>}}
   </article>
   }

   @if(show('apercu')){
   <div id="apercu" class="v35-grid">
     <div class="v35-main">
       <div class="kpi-row">
         @for(k of stats();track k.label){
           <div class="kpi"><div class="kpi-top"><span class="kpi-ic"><app-icon [name]="k.icon" [size]="18"/></span><small>{{k.label}}</small></div>
             <div class="kpi-num"><strong [countUp]="k.value"></strong>@if(k.spark){<span class="spark" aria-hidden="true">@for(h of k.spark;track $index){<i [style.height.%]="h"></i>}</span>}</div>
             <span class="kpi-hint">{{k.hint}}</span></div>
         }
       </div>
       <h2 class="glance">Votre progression <span class="serif">en un coup d’œil</span></h2>
       <div class="ring-row">
         @for(g of gauges();track g.label){
           <article class="ring-card">
             <div class="ring-card-head"><span class="kpi-ic"><app-icon [name]="g.icon" [size]="18"/></span><div><strong>{{g.label}}</strong><small>{{g.sub}}</small></div></div>
             <div class="ring-card-body"><app-ring [value]="g.value" [color]="g.color" [label]="g.label" [caption]="g.caption||''"/>
               <ul>@for(l of g.lines;track l[0]){<li><span>{{l[0]}}</span><b>{{l[1]}}</b></li>}</ul></div>
             @if(g.link){<a class="text-link" [routerLink]="g.link">{{g.cta}} <app-icon name="arrow" [size]="14"/></a>}
           </article>
         }
       </div>
     </div>

     <aside class="v35-side">
       <article class="monitor">
         <div class="monitor-head"><strong>{{role==='SCHOOL'?'Recrutement':'Activité'}}</strong><span class="monitor-chip">8 semaines</span></div>
         <svg class="monitor-chart" viewBox="0 0 240 80" preserveAspectRatio="none" role="img" [attr.aria-label]="'Activité des 8 dernières semaines : '+activity().join(', ')">
           <defs><linearGradient id="mon-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c8cff" stop-opacity=".45"/><stop offset="1" stop-color="#7c8cff" stop-opacity="0"/></linearGradient></defs>
           <path [attr.d]="chart().area" fill="url(#mon-area)"/><path [attr.d]="chart().line" class="monitor-line"/>
         </svg>
         <div class="monitor-next">
           @if(nextItem(); as n){<small>{{n.kicker}}</small><strong>{{n.title}}</strong><span>{{n.sub}}</span>}
           @else{<small>{{role==='SCHOOL'?'Aucune offre':'Aucun cours prévu'}}</small><span>{{role==='SCHOOL'?'Publiez une offre pour recevoir des candidatures.':'Vos prochains cours apparaîtront ici.'}}</span>}
         </div>
         <div class="monitor-kpis">@for(m of monitorKpis();track m.label){<div><small>{{m.label}}</small><strong><span [countUp]="m.value"></span>@if(m.unit){<em>{{m.unit}}</em>}</strong></div>}</div>
         <a class="monitor-cta" [routerLink]="monitorCta().link">{{monitorCta().label}}<app-icon name="arrow" [size]="15"/></a>
       </article>
       <article class="card people">
         <div class="section-row"><h3>{{peopleTitle()}}</h3><span class="live-chip"><i class="live"></i>{{people().length}}</span></div>
         @for(p of people();track p.id){
           <a class="person" [routerLink]="p.link"><span class="avatar">{{p.initials}}</span><span><b>{{p.name}}</b><small>{{p.sub}}</small></span>@if(p.tag){<em [class.ok]="p.ok">{{p.tag}}</em>}</a>
         } @empty {<p class="empty-inline">{{role==='PARENT'?'Ajoutez des enseignants en favoris avec le cœur depuis la recherche.':role==='SCHOOL'?'Aucune offre publiée.':'Vos élèves apparaîtront ici.'}}</p>}
       </article>
     </aside>
   </div>
   }
 </section>`
})
export class DashboardComponent implements OnInit,OnDestroy{
 auth=inject(AuthService);api=inject(ApiService);router=inject(Router);route=inject(ActivatedRoute);sanitizer=inject(DomSanitizer);
 STATUS=STATUS;MODES=MODES;PAY_METHODS=PAY_METHODS;DOC_TYPES=DOC_TYPES;APP_STATUSES=APP_STATUSES;L=label;sc=statusClass;
 payKeys=Object.keys(PAY_METHODS);optionalDocKeys=Object.keys(DOC_TYPES).filter(k=>!REQUIRED_DOCS.includes(k));REQUIRED_DOCS=REQUIRED_DOCS;
 role=this.auth.role();
 bookings:any[]=[];requests:any[]=[];favorites:any[]=[];documents:any[]=[];applications:any[]=[];jobs:any[]=[];
 profile:any=null;completion=0;unreadMessages=0;flash='';error='';
 payFor:string|null=null;payMethod='ORANGE_MONEY';reviewFor:string|null=null;review:any={};
 criteria=[
  {key:'pedagogy',label:'Clarté des explications',hint:'L’élève comprend ce qui est expliqué'},
  {key:'punctuality',label:'Ponctualité',hint:'À l’heure, prévient en cas d’empêchement'},
  {key:'communication',label:'Communication',hint:'Donne des nouvelles, répond aux questions'},
  {key:'progress',label:'Progrès de l’élève',hint:'Résultats, confiance, autonomie'}];
 newReview(){return {rating:0,pedagogy:0,punctuality:0,communication:0,progress:0,wouldRecommend:null,reviewer:'PARENT',comment:''}}
 doc:any={type:'ID_CARD'};uploading:{[k:string]:boolean}={};docsLoaded=false;
 STAGE_LABELS:{[k:string]:string}={NEW:'Nouvelles',REVIEWING:'À l’étude',SHORTLISTED:'Présélection',INTERVIEW:'Entretien',HIRED:'Recrutés',REJECTED:'Non retenus'};

 ngOnInit(){
  if(this.role==='ADMIN'){this.router.navigateByUrl('/admin');return}
  this.load();setTimeout(()=>this.pinUnderNav());setTimeout(()=>this.revealTab(),800);
  this.route.fragment.subscribe(f=>this.reveal(f));
 }
 /** The greeting and tabs stay pinned under the top bar; once the page scrolls they shrink to keep room for the content. */
 compact=false;
 @HostListener('window:scroll') onScroll(){const y=window.scrollY,room=document.documentElement.scrollHeight-window.innerHeight;const c=this.compact?y>4:(y>60&&room>220);if(c!==this.compact)this.compact=c}
 @HostListener('window:resize') pinUnderNav(){const h=document.querySelector('header.nav')?.getBoundingClientRect().height;if(h)document.documentElement.style.setProperty('--nav-h',Math.round(h)+'px')}
 ngOnDestroy(){clearInterval(this.revealTimer);this.clearPreview()}
 /** Opened from a notification (/dashboard#cours…): sections appear once their data has loaded, so wait for the anchor. */
 private revealTimer:any;
 private reveal(id:string|null){
  clearInterval(this.revealTimer);if(!id)return;
  this.sec=id;
  let tries=0;
  this.revealTimer=setInterval(()=>{
   const el=document.getElementById(id);
   if(el){clearInterval(this.revealTimer);el.scrollIntoView({behavior:'smooth',block:'start'});el.classList.add('notif-target');setTimeout(()=>el.classList.remove('notif-target'),2400)}
   else if(++tries>40)clearInterval(this.revealTimer);
  },100);
 }
 roleLabel(){return ({TEACHER:'ENSEIGNANT',SCHOOL:'ÉCOLE',PARENT:'PARENT / ÉLÈVE',ADMIN:'ADMIN'} as any)[this.role||'']||''}
 intro(){return this.role==='TEACHER'?'vos cours et votre vérification':this.role==='SCHOOL'?'vos offres et vos candidatures':'vos cours et vos paiements'}
 private ok(msg:string){this.flash=msg;this.error='';setTimeout(()=>this.flash='',4000)}
 private ko(e:any){this.error=errorMessage(e);this.flash=''}

 load(){
  this.api.get<any>('/api/v1/messaging/unread-count').subscribe({next:x=>this.unreadMessages=x.count,error:()=>{}});
  if(this.role==='PARENT'||this.role==='TEACHER'){
   this.api.get<any[]>('/api/v1/bookings').subscribe({next:x=>this.bookings=x,error:e=>this.ko(e)});
   this.api.get<any[]>('/api/v1/course-requests').subscribe({next:x=>this.requests=x,error:e=>this.ko(e)});
  }
  if(this.role==='PARENT'){
   this.api.get<string[]>('/api/v1/favorites').subscribe({next:ids=>{this.favorites=[];ids.forEach(id=>this.api.get<any>(`/api/v1/teachers/${id}`).subscribe({next:t=>this.favorites=[...this.favorites,t],error:()=>{}}))},error:()=>{}});
  }
  if(this.role==='TEACHER'){
   this.api.get<any>('/api/v1/certification/status').subscribe({next:x=>this.cert=x,error:()=>{}});
   this.api.get<any>('/api/v1/billing/teacher').subscribe({next:x=>this.earnings=x,error:()=>{}});
   this.api.get<any>('/api/v1/teachers/me').subscribe({next:p=>{this.profile=p;this.computeCompletion()},error:()=>{}});
   this.api.get<any[]>('/api/v1/documents/mine').subscribe({next:x=>{this.documents=x;this.docsLoaded=true;this.computeCompletion()},error:()=>{this.docsLoaded=true}});
   this.api.get<any[]>('/api/v1/jobs/applications/mine').subscribe({next:x=>{this.applications=x;this.noteClosedApps()},error:()=>{}});
  }
  if(this.role==='SCHOOL'){
   this.api.get<any>('/api/v1/schools/me').subscribe({next:p=>{this.profile=p;this.computeCompletion()},error:()=>{}});
   this.loadBilling();
   this.api.get<any[]>('/api/v1/jobs/mine').subscribe({next:x=>{this.jobs=x;this.loadPipeline()},error:e=>this.ko(e)});
  }
 }
 earnings:any=null;billing:any=null;cert:any=null;
 certDone(){return (this.cert?.steps||[]).filter((s:any)=>s.done).length}
 loadBilling(){this.api.get<any>('/api/v1/billing/school').subscribe({next:x=>this.billing=x,error:()=>{}})}
 planLabel(c:string){return ({LAUNCH:'Lancement (gratuit)',FREE:'Gratuite',STANDARD:'Standard',PREMIUM:'Premium'} as any)[c]||c}
 pendingSub(){return this.billing?.history?.find((h:any)=>h.status==='PENDING')}
 requestPlan(plan:string){
  if(!confirm(`Demander la formule ${this.planLabel(plan)} ? Vous recevrez une référence de paiement.`))return;
  this.api.post<any>('/api/v1/billing/school/subscriptions',{plan,method:'ORANGE_MONEY'}).subscribe({next:()=>{this.ok('Demande enregistrée : effectuez le paiement avec la référence indiquée.');this.loadBilling()},error:e=>this.ko(e)});
 }
 cancelSub(p:any){this.api.delete(`/api/v1/billing/school/subscriptions/${p.id}`).subscribe({next:()=>this.loadBilling(),error:e=>this.ko(e)})}
 computeCompletion(){
  const p=this.profile||{};
  const checks=this.role==='TEACHER'
   ?[p.headline,p.bio,list(p.subjects).length,list(p.levels).length,list(p.teachingModes).length,p.hourlyRate,p.city,p.availabilityJson,p.avatarUrl,this.docsComplete()]
   :[p.name,p.city,p.address,p.description,p.phone,p.logoUrl,p.website];
  this.completion=Math.round(checks.filter(Boolean).length/checks.length*100);
 }
 stats():{icon:string;label:string;value:number;hint:string;spark?:number[]}[]{
  const upcoming=this.bookings.filter(b=>['PENDING_PAYMENT','CONFIRMED'].includes(b.status)).length;
  const pendingReq=this.requests.filter(r=>r.status==='PENDING').length;
  const bookSpark=bars(weekly(this.bookings.map(b=>b.startsAt),true)),reqSpark=bars(weekly(this.requests.map(r=>r.createdAt)));
  if(this.role==='PARENT')return[
   {icon:'calendar',label:'Cours à venir',value:upcoming,hint:'Réservations actives',spark:bookSpark},
   {icon:'wallet',label:'À payer',value:this.bookings.filter(b=>b.paymentStatus!=='PAID'&&b.status!=='CANCELLED').length,hint:'Paiements en attente'},
   {icon:'message',label:'Messages',value:this.unreadMessages,hint:'Non lu(s)'}];
  if(this.role==='TEACHER')return[
   {icon:'send',label:'Demandes',value:pendingReq,hint:'En attente de réponse',spark:reqSpark},
   {icon:'calendar',label:'Cours à venir',value:upcoming,hint:'Réservations actives',spark:bookSpark},
   {icon:'message',label:'Messages',value:this.unreadMessages,hint:'Non lu(s)'}];
  return[
   {icon:'briefcase',label:'Offres ouvertes',value:this.jobs.filter(j=>j.status==='OPEN').length,hint:'Visibles des enseignants',spark:bars(weekly(this.jobs.map(j=>j.createdAt)))},
   {icon:'file',label:'Candidatures',value:this.jobs.reduce((s,j)=>s+(j.applicationsCount||0),0),hint:'Toutes offres'},
   {icon:'message',label:'Messages',value:this.unreadMessages,hint:'Non lu(s)'}];
 }
 /** "At a glance" gauges, per role. */
 gauges():{icon:string;label:string;sub:string;value:number;color:string;lines:[string,string][];caption?:string;link?:string;cta?:string}[]{
  const live=this.bookings.filter(b=>b.status!=='CANCELLED');
  const done=live.filter(b=>b.status==='COMPLETED').length,upcoming=live.length-done;
  const pct=(a:number,b:number)=>b?a/b*100:0;
  if(this.role==='TEACHER'){
   const steps=this.cert?.steps?.length||0;
   return[
    {icon:'user',label:'Profil',sub:'Fiche publique',value:this.completion,color:'#3b5bfd',lines:[['Dossier PDF',this.docsComplete()?'Complet':'Incomplet'],['Tarif',(this.profile?.hourlyRate||0).toLocaleString('fr-FR')+' F/h']],link:this.completion<100?'/profil':undefined,cta:'Compléter'},
    {icon:'shield',label:'Certification',sub:'Badge Certifié KalanLink',value:pct(this.certDone(),steps),color:'#F2A93B',lines:[['Étapes',this.certDone()+' / '+steps],['Statut',this.cert?.certified?'Certifié':this.cert?.suspended?'Suspendu':'En cours']],link:'/certification',cta:this.cert?.certified?'Voir':'Continuer'},
    {icon:'calendar',label:'Cours',sub:'Taux de cours terminés',value:pct(done,live.length),color:'#12b886',lines:[['Terminés',String(done)],['À venir',String(upcoming)]]}];
  }
  if(this.role==='PARENT'){
   const paid=live.filter(b=>b.paymentStatus==='PAID').length;
   const acc=this.requests.filter(r=>r.status==='ACCEPTED').length,wait=this.requests.filter(r=>r.status==='PENDING').length;
   return[
    {icon:'calendar',label:'Cours',sub:'Taux de cours terminés',value:pct(done,live.length),color:'#3b5bfd',lines:[['Terminés',String(done)],['À venir',String(upcoming)]],link:'/enseignants',cta:'Réserver un cours'},
    {icon:'wallet',label:'Paiements',sub:'Cours réglés',value:pct(paid,live.length),color:'#F2A93B',lines:[['Payés',String(paid)],['À payer',String(live.length-paid)]]},
    {icon:'send',label:'Demandes',sub:'Acceptées par un enseignant',value:pct(acc,this.requests.length),color:'#12b886',lines:[['Acceptées',String(acc)],['En attente',String(wait)]]}];
  }
  const open=this.jobs.filter(j=>j.status==='OPEN').length,limit=this.billing?.plan?.offerLimit;
  return[
   {icon:'school',label:'Profil école',sub:'Fiche publique',value:this.completion,color:'#3b5bfd',lines:[['Ville',this.profile?.city||'—'],['Site web',this.profile?.website?'Oui':'Non']],link:this.completion<100?'/profil':undefined,cta:'Compléter'},
   {icon:'briefcase',label:'Offres',sub:'Offres ouvertes',value:pct(open,this.jobs.length),color:'#F2A93B',lines:[['Ouvertes',String(open)],['Fermées',String(this.jobs.length-open)]],link:'/emplois',cta:'Publier une offre'},
   {icon:'star',label:'Formule',sub:this.billing?this.planLabel(this.billing.plan.code):'—',value:limit?pct(this.billing.openOffers,limit):100,caption:limit?'utilisé':'illimité',color:'#12b886',lines:[['Offres',(this.billing?.openOffers??open)+' / '+(limit||'∞')],['Accès CV',this.billing?.plan?.cvAccess?'Inclus':'Non']],link:'/tarifs',cta:'Comparer'}];
 }
 /** Weekly activity for the dark side card. */
 activity(){return this.role==='SCHOOL'?weekly(this.jobs.map(j=>j.createdAt)):weekly(this.bookings.map(b=>b.startsAt),true)}
 chart(){
  const v=this.activity(),max=Math.max(1,...v),pts=v.map((n,i)=>[i*240/(v.length-1),72-n/max*60]);
  const line=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  return {line,area:line+' L240 80 L0 80 Z'};
 }
 nextItem(){
  if(this.role==='SCHOOL'){
   const j=[...this.jobs].sort((a,b)=>(b.applicationsCount||0)-(a.applicationsCount||0))[0];
   return j?{kicker:'Offre la plus suivie',title:j.title,sub:(j.applicationsCount||0)+' candidature(s) · '+(j.city||'Mali')}:null;
  }
  const now=Date.now(),b=this.bookings.filter(x=>['PENDING_PAYMENT','CONFIRMED'].includes(x.status)&&new Date(x.startsAt).getTime()>now)
   .sort((a,c)=>new Date(a.startsAt).getTime()-new Date(c.startsAt).getTime())[0];
  return b?{kicker:'Prochain cours',title:this.role==='PARENT'?b.teacherName:b.parentName,
   sub:new Date(b.startsAt).toLocaleString('fr-FR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' · '+label(MODES,b.mode)}:null;
 }
 monitorKpis():{label:string;value:number;unit?:string}[]{
  if(this.role==='TEACHER')return[{label:'À recevoir',value:this.earnings?.pendingBalance||0,unit:'F'},{label:'Total gagné',value:this.earnings?.totalEarned||0,unit:'F'}];
  if(this.role==='PARENT')return[{label:'Payé',value:this.bookings.filter(b=>b.paymentStatus==='PAID').reduce((s,b)=>s+(b.amount||0),0),unit:'F'},{label:'Favoris',value:this.favorites.length}];
  return[{label:'Candidatures',value:this.jobs.reduce((s,j)=>s+(j.applicationsCount||0),0)},{label:'Offres',value:this.jobs.length}];
 }
 monitorCta(){return this.role==='PARENT'?{link:'/enseignants',label:'Réserver un cours'}:this.role==='SCHOOL'?{link:'/emplois',label:'Publier une offre'}:{link:'/messages',label:'Ouvrir la messagerie'}}
 peopleTitle(){return this.role==='PARENT'?'Mes enseignants':this.role==='SCHOOL'?'Offres récentes':'Mes élèves'}
 /** Side list: favourite teachers (parent), students (teacher) or latest offers (school). */
 people():{id:string;name:string;sub:string;initials:string;link:any;tag?:string;ok?:boolean}[]{
  const ini=(n:string)=>(n||'?').split(' ').filter(Boolean).map(w=>w[0]).join('').slice(0,2).toUpperCase();
  if(this.role==='PARENT')return this.favorites.slice(0,5).map(t=>({id:t.id,name:t.firstName+' '+t.lastName,sub:t.headline||'Enseignant',initials:ini(t.firstName+' '+t.lastName),link:['/enseignants',t.id],tag:t.certified?'Certifié':t.verified?'Vérifié':'',ok:true}));
  if(this.role==='SCHOOL')return this.jobs.slice(0,5).map(j=>({id:j.id,name:j.title,sub:(j.applicationsCount||0)+' candidature(s)',initials:ini(j.subject||j.title),link:'/emplois',tag:j.status==='OPEN'?'Ouverte':'Fermée',ok:j.status==='OPEN'}));
  const seen=new Map<string,any>();
  for(const b of this.bookings){if(!b.parentId)continue;const e=seen.get(b.parentId)||{id:b.parentId,name:b.parentName,n:0};e.n++;seen.set(b.parentId,e)}
  return [...seen.values()].slice(0,5).map(e=>({id:e.id,name:e.name,sub:e.n+' cours',initials:ini(e.name),link:'/messages',tag:'Élève',ok:true}));
 }
 bookingStatus(b:any,value:string){
  if(value==='CANCELLED'&&!confirm('Annuler cette réservation ?'))return;
  this.api.patch(`/api/v1/bookings/${b.id}/status`,{},{value}).subscribe({next:()=>{this.ok('Réservation mise à jour.');this.load()},error:e=>this.ko(e)});
 }
 requestStatus(r:any,value:string){this.api.patch(`/api/v1/course-requests/${r.id}/status`,{},{value}).subscribe({next:()=>{this.ok('Demande mise à jour.');this.load()},error:e=>this.ko(e)})}
 pay(b:any){
  this.api.post<any>('/api/v1/payments',{bookingId:b.id,method:this.payMethod}).subscribe({
   next:p=>{this.payFor=null;this.ok(this.payMethod==='CASH'?`Paiement en espèces enregistré (réf. ${p.externalReference}). Réglez l’enseignant au début du cours.`:`Paiement initié (réf. ${p.externalReference}). Il sera confirmé dès réception par ${PAY_METHODS[this.payMethod]}.`);this.load()},
   error:e=>this.ko(e)});
 }
 sendReview(b:any){
  const r=this.review;if(!r.rating){this.ko({error:{message:'Choisissez une note globale.'}});return}
  const body={...r,bookingId:b.id};for(const c of this.criteria)if(!body[c.key])body[c.key]=null;
  this.api.post('/api/v1/reviews',body).subscribe({next:()=>{this.reviewFor=null;this.ok('Merci pour votre avis !');this.load()},error:e=>this.ko(e)})}
 message(userId:string){this.api.post<any>('/api/v1/messaging/conversations',{userId}).subscribe({next:c=>this.router.navigate(['/messages',c.id]),error:e=>this.ko(e)})}
 docFor(t:string){return this.documents.find(d=>d.type===t)}
 docOk(t:string){const d=this.docFor(t);return !!d&&d.hasFile&&d.status!=='REJECTED'}
 docsComplete(){return REQUIRED_DOCS.every(t=>this.docOk(t))}
 // ---- Sections in tabs: one section at a time, easier to reach on a phone
 sec:string|null=sessionStorage.getItem('kl_dash_sec');
 secs(){
  const n=(x:number)=>x||0;
  const out:{id:string;label:string;icon:string;badge?:number;alert?:boolean}[]=[{id:'apercu',label:'Aperçu',icon:'grid'}];
  if(this.role==='TEACHER'&&this.docsLoaded)out.push({id:'documents',label:'Dossier',icon:'file',alert:!this.docsComplete()});
  if(this.role==='PARENT'||this.role==='TEACHER'){
   out.push({id:'cours',label:'Cours',icon:'calendar',badge:n(this.bookings.filter(b=>b.status==='PENDING_PAYMENT'||b.status==='CONFIRMED').length)});
   out.push({id:'demandes',label:'Demandes',icon:'send',badge:n(this.requests.filter(r=>r.status==='PENDING').length)});
  }
  if(this.role==='TEACHER'){
   if(this.earnings)out.push({id:'revenus',label:'Revenus',icon:'wallet'});
   if(this.cert)out.push({id:'certification',label:'Certification',icon:'shield',alert:!!this.cert.suspended});
   out.push({id:'candidatures',label:'Candidatures',icon:'briefcase',badge:this.applications.length});
  }
  if(this.role==='SCHOOL'){
   out.push({id:'offres',label:'Offres',icon:'briefcase',badge:this.jobs.filter(j=>j.status==='OPEN').length});
   out.push({id:'recrutement',label:'Recrutement',icon:'users',badge:this.totalStage('NEW'),alert:this.totalStage('NEW')>0});
   if(this.billing)out.push({id:'formule',label:'Formule',icon:'star'});
  }
  return out;
 }
 current(){
  const list=this.secs();
  if(this.sec&&list.some(s=>s.id===this.sec))return this.sec;
  if(this.role==='TEACHER'&&this.docsLoaded&&!this.docsComplete())return 'documents';
  return list[0]?.id;
 }
 show(id:string){return this.current()===id}
 /** Switching tab shows the new section from its beginning (not wherever the previous one was scrolled to). */
 pick(id:string){this.sec=id;sessionStorage.setItem('kl_dash_sec',id);this.revealTab();if(window.scrollY>0)window.scrollTo({top:0,behavior:'instant' as ScrollBehavior})}
 /** Keeps the selected tab visible when the bar scrolls sideways (phones). */
 /** Tabs no longer scroll sideways (they wrap), so nothing to bring into view. */
 /** Brings the selected tab into the visible part of the strip by moving only the strip (never the page). */
 revealTab(){setTimeout(()=>{const n=document.querySelector('.sec-tabs') as HTMLElement|null,b=n?.querySelector('button.active') as HTMLElement|null;if(!n||!b)return;const l=b.offsetLeft-n.offsetLeft,r=l+b.offsetWidth;if(l<n.scrollLeft)n.scrollLeft=l-8;else if(r>n.scrollLeft+n.clientWidth)n.scrollLeft=r-n.clientWidth+8})}

 // ---- Teacher file: pick a document, see its content next to the list
 wide=typeof window!=='undefined'&&window.matchMedia('(min-width: 900px)').matches;
 selKey:string|null=null;previewUrl:SafeResourceUrl|null=null;previewError=false;
 private rawPreview:string|null=null;private previewFor:string|null=null;
 docItems(){
  const req=REQUIRED_DOCS.map(t=>({key:t,type:t,label:DOC_TYPES[t],required:true,doc:this.docFor(t)}));
  const extra=this.documents.filter(d=>!REQUIRED_DOCS.includes(d.type)).map(d=>({key:d.id,type:d.type,label:label(DOC_TYPES,d.type),required:false,doc:d}));
  return [...req,...extra];
 }
 selItem(){
  const items=this.docItems();const it=items.find(i=>i.key===this.selKey)||items[0];
  if(it)this.loadPreview(it.doc);
  return it;
 }
 pickDoc(it:any){this.selKey=it.key;if(!this.wide)setTimeout(()=>document.querySelector('.doc-view')?.scrollIntoView({behavior:'smooth',block:'start'}),50)}
 /** Fetches the selected PDF once (the JWT cannot go in an iframe URL) and shows it inline on wide screens. */
 private loadPreview(d:any){
  const id=d?.hasFile?d.id:null;
  if(!this.wide||id===this.previewFor)return;
  this.previewFor=id;this.clearPreview();
  if(!id)return;
  this.api.getBlob(`/api/v1/documents/${id}/file`).subscribe({
   next:b=>{if(this.previewFor!==id)return;this.rawPreview=URL.createObjectURL(b);this.previewUrl=this.sanitizer.bypassSecurityTrustResourceUrl(this.rawPreview+'#toolbar=0&navpanes=0')},
   error:()=>{if(this.previewFor===id)this.previewError=true}
  });
 }
 private clearPreview(){if(this.rawPreview)URL.revokeObjectURL(this.rawPreview);this.rawPreview=null;this.previewUrl=null;this.previewError=false}
 kb(n:number){return n>=1048576?(n/1048576).toFixed(1)+' Mo':Math.max(1,Math.round((n||0)/1024))+' Ko'}
 viewDoc(d:any){if(d)this.api.openPdf(`/api/v1/documents/${d.id}/file`)}
 /** Client-side checks first (type, 5 MB), then multipart upload. */
 uploadDoc(type:string,ev:Event){
  const input=ev.target as HTMLInputElement;const file=input.files?.[0];input.value='';
  if(!file)return;
  if(!(file.type==='application/pdf'||file.name.toLowerCase().endsWith('.pdf'))){this.error='Seuls les fichiers PDF sont acceptés.';return}
  if(file.size>5*1024*1024){this.error='Le fichier dépasse 5 Mo. Compressez-le puis réessayez.';return}
  const form=new FormData();form.append('type',type);form.append('file',file,file.name);
  this.uploading={...this.uploading,[type]:true};this.error='';
  this.api.upload<any>('/api/v1/documents',form).subscribe({
   next:d=>{this.uploading={...this.uploading,[type]:false};this.previewFor=null;this.selKey=REQUIRED_DOCS.includes(type)?type:d.id;this.documents=[d,...this.documents.filter(x=>x.id!==d.id)];this.computeCompletion();this.ok(DOC_TYPES[type]+' envoyé. Il sera vérifié par l’équipe KalanLink.')},
   error:e=>{this.uploading={...this.uploading,[type]:false};this.ko(e)}});
 }
 viewCv(teacherId:string){
  this.api.get<any[]>(`/api/v1/documents/teacher/${teacherId}`).subscribe({
   next:list=>{const cv=list.find(d=>d.type==='CV'&&d.hasFile);if(cv)this.api.openPdf(`/api/v1/documents/${cv.id}/file`);else this.error='Ce candidat n’a pas encore de CV en PDF.'},
   error:e=>this.ko(e)});
 }
 deleteDoc(d:any){if(!confirm('Supprimer ce document ?'))return;this.api.delete(`/api/v1/documents/${d.id}`).subscribe({next:()=>this.load(),error:e=>this.ko(e)})}
 jobStatus(j:any){this.api.patch(`/api/v1/jobs/${j.id}/status`,{},{value:j.status==='OPEN'?'CLOSED':'OPEN'}).subscribe({next:()=>this.load(),error:e=>this.ko(e)})}
 /** Offer tracking: per-stage counts come from the server (stageCounts) and are recomputed locally once the list is open. */
 stageOf(j:any,s:string){return j?.stageCounts?.[s]||0}
 totalStage(s:string){return this.jobs.reduce((n,j)=>n+(s?this.stageOf(j,s):(j.applicationsCount||0)),0)}
 openJobsCount(){return this.jobs.filter(j=>j.status==='OPEN').length}
 // ---- Recrutement: every application of every offer, step by step
 pipe:any[]=[];pipeLoaded=false;pipeStage='ACTIVE';pipeJob='';pipeQ='';private pipeJobs=new Set<string>();
 PIPE_STEPS=['NEW','REVIEWING','SHORTLISTED','INTERVIEW','HIRED'];
 STEP_LABELS:{[k:string]:string}={NEW:'À traiter',REVIEWING:'À l’étude',SHORTLISTED:'Présélection',INTERVIEW:'Entretien',HIRED:'Recrutés',REJECTED:'Non retenu'};
 STEP_HINTS:{[k:string]:string}={NEW:'Nouvelles candidatures',REVIEWING:'Dossiers en lecture',SHORTLISTED:'Candidats retenus',INTERVIEW:'Entretiens prévus',HIRED:'Enseignants embauchés'};
 loadPipeline(){
  const js=this.jobs.filter(j=>j.applicationsCount!==0);
  if(!js.length){this.pipe=[];this.pipeLoaded=true;return}
  forkJoin(js.map(j=>this.api.get<any[]>(`/api/v1/jobs/${j.id}/applications`).pipe(map(list=>{this.pipeJobs.add(j.id);return list}),catchError(()=>of([] as any[])))))
   .subscribe(r=>{this.pipe=r.flat();this.pipeLoaded=true;this.recount()});
 }
 /** "Candidatures" on an offer opens the Recrutement tab on that offer. */
 openPipeline(j?:any){this.pipeJob=j?.id||'';this.pipeStage='ACTIVE';this.pick('recrutement')}
 private isActive(a:any){return a.status!=='HIRED'&&a.status!=='REJECTED'}
 pipeBase():any[]{
  const q=this.pipeQ.trim().toLowerCase();
  return this.byDate(this.pipe,'recrutement','createdAt').filter(a=>(!this.pipeJob||a.jobId===this.pipeJob)&&(!q||(a.teacherName||'').toLowerCase().includes(q)||(a.jobTitle||'').toLowerCase().includes(q)));
 }
 stepCount(s:string){return this.pipeBase().filter(a=>a.status===s).length}
 activeCount(){return this.pipeBase().filter(a=>this.isActive(a)).length}
 /** Opens on what is in progress; when nothing is, shows everything rather than an empty list. */
 pipeView(){return this.pipeStage==='ACTIVE'&&!this.activeCount()&&this.pipeBase().length?'ALL':this.pipeStage}
 pipeList():any[]{
  const v=this.pipeView(),order=(a:any)=>APP_STATUSES.indexOf(a.status),t=(a:any)=>new Date(a.createdAt).getTime();
  const l=this.pipeBase().filter(a=>v==='ALL'?true:v==='ACTIVE'?this.isActive(a):a.status===v);
  return v==='ACTIVE'?l.sort((a,b)=>order(a)-order(b)||t(a)-t(b)):l.sort((a,b)=>t(b)-t(a));
 }
 pipeEmpty(){const v=this.pipeView();return v==='ACTIVE'?'Aucune candidature en cours avec ces filtres.':v==='ALL'?'Aucune candidature avec ces filtres.':'Aucune candidature à l’étape « '+this.STEP_LABELS[v]+' ».'}
 waitDays(a:any){return Math.max(0,Math.floor((Date.now()-new Date(a.createdAt).getTime())/86400000))}
 waitLabel(a:any){const d=this.waitDays(a);return d===0?'reçue aujourd’hui':'en attente depuis '+d+' jour'+(d>1?'s':'')}
 reject(a:any){if(confirm('Ne pas retenir la candidature de '+a.teacherName+' ? L’enseignant sera prévenu.'))this.applicationStatus(a,'REJECTED')}
 /** Per-offer counts follow the changes made here. */
 recount(){
  for(const j of this.jobs){if(!this.pipeJobs.has(j.id))continue;
   const c:{[k:string]:number}={};let n=0;for(const a of this.pipe)if(a.jobId===j.id){c[a.status]=(c[a.status]||0)+1;n++}
   j.stageCounts=c;j.applicationsCount=n}
 }
 /** Period filters of the lists (Cours, Demandes, Candidatures, Offres), applied on the loaded items. */
 ranges:{[k:string]:DateRange}={};
 setRange(k:string,r:DateRange){this.ranges={...this.ranges,[k]:r}}
 hasRange(k:string){const r=this.ranges[k];return !!(r&&(r.from||r.to))}
 byDate<T>(list:T[],k:string,field:string):T[]{return this.hasRange(k)?list.filter((x:any)=>inRange(x[field],this.ranges[k])):list}
 /** Lists open on what is in progress; the other statuses are one click away. */
 VIEWS:{[k:string]:{v:string;l:string;st:string[]}[]}={
  cours:[{v:'ACTIVE',l:'En cours',st:['PENDING_PAYMENT','CONFIRMED']},{v:'COMPLETED',l:'Terminés',st:['COMPLETED']},{v:'CANCELLED',l:'Annulés',st:['CANCELLED']},{v:'ALL',l:'Tous',st:[]}],
  demandes:[{v:'PENDING',l:'En attente',st:['PENDING']},{v:'DONE',l:'Traitées',st:['ACCEPTED','DECLINED','CANCELLED']},{v:'ALL',l:'Toutes',st:[]}],
  offres:[{v:'OPEN',l:'Ouvertes',st:['OPEN']},{v:'CLOSED',l:'Fermées',st:['CLOSED']},{v:'ALL',l:'Toutes',st:[]}]};
 private VIEW_SRC:{[k:string]:[string,string]}={cours:['bookings','startsAt'],demandes:['requests','createdAt'],offres:['jobs','createdAt']};
 views:{[k:string]:string}={};
 private dated(k:string):any[]{const [src,field]=this.VIEW_SRC[k];return this.byDate((this as any)[src]||[],k,field)}
 private match(x:any,k:string,v:string){const o=this.VIEWS[k].find(y=>y.v===v);return !o||!o.st.length||o.st.includes(x.status)}
 /** Chosen view, else "en cours" — or "Tous" when nothing is in progress, so the list is never empty for nothing. */
 viewOf(k:string):string{const v=this.views[k];if(v)return v;const first=this.VIEWS[k][0].v;return this.countView(k,first)?first:'ALL'}
 setView(k:string,v:string){this.views={...this.views,[k]:v}}
 countView(k:string,v:string){return this.dated(k).filter(x=>this.match(x,k,v)).length}
 shown(k:string):any[]{const v=this.viewOf(k);return this.dated(k).filter(x=>this.match(x,k,v))}
 letterBusy:string|null=null;
 /** Hired / rejected results: the card shows until the teacher files it away or on the visit it was first seen; later visits list it under "terminées". */
 showArchive=false;private freshClosed=new Set<string>();
 private closedKey(){return 'kl_apps_done_'+(this.auth.user?.id||'')}
 private isClosed(a:any){return a.status==='HIRED'||a.status==='REJECTED'}
 private readDone():string[]{try{return JSON.parse(localStorage.getItem(this.closedKey())||'[]')}catch{return []}}
 private noteClosedApps(){
  const done=new Set(this.readDone());const closed=this.applications.filter(a=>this.isClosed(a));
  for(const a of closed)if(!done.has(a.id))this.freshClosed.add(a.id);
  try{localStorage.setItem(this.closedKey(),JSON.stringify(closed.map(a=>a.id)))}catch{}
 }
 activeApps(){return this.byDate(this.applications,'candidatures','createdAt').filter(a=>!this.isClosed(a)||this.freshClosed.has(a.id))}
 archivedApps(){return this.byDate(this.applications,'candidatures','createdAt').filter(a=>this.isClosed(a)&&!this.freshClosed.has(a.id))}
 archiveApp(a:any){this.freshClosed.delete(a.id)}
 /** Teacher attaches or replaces the PDF cover letter of an application. */
 attachLetter(a:any,ev:Event){
  const input=ev.target as HTMLInputElement;const file=input.files?.[0];input.value='';
  if(!file)return;
  if(!(file.type==='application/pdf'||file.name.toLowerCase().endsWith('.pdf'))){this.error='La lettre doit être un fichier PDF.';return}
  if(file.size>5*1024*1024){this.error='La lettre dépasse 5 Mo. Compressez-la puis réessayez.';return}
  const form=new FormData();form.append('file',file,file.name);this.letterBusy=a.id;this.error='';
  this.api.upload<any>(`/api/v1/jobs/applications/${a.id}/letter`,form).subscribe({
   next:x=>{this.letterBusy=null;a.coverLetterName=x?.coverLetterName||file.name;this.ok('Lettre de motivation jointe : l’école peut la consulter.')},
   error:e=>{this.letterBusy=null;this.ko(e)}});
 }
 viewLetter(a:any){if(a?.coverLetterName)this.api.openPdf(`/api/v1/jobs/applications/${a.id}/letter`)}
 /** Interview and hiring need details (date, time, place / start date), so they open a form instead of saving at once. */
 applicationStatus(a:any,status:string,sel?:HTMLSelectElement){
  if(status==='INTERVIEW'||status==='HIRED'){if(sel)sel.value=a.status;if(status==='INTERVIEW')this.openPlan(a);else this.openHire(a);return}
  this.api.patch(`/api/v1/jobs/applications/${a.id}`,{},{status}).subscribe({next:(x:any)=>{Object.assign(a,x);this.recount();this.ok('Candidature mise à jour, le candidat est notifié.')},error:e=>{if(sel)sel.value=a.status;this.ko(e)}});
 }
 today=new Date().toISOString().slice(0,10);
 planFor:string|null=null;plan:any={};hireFor:string|null=null;startDate='';
 answerFor:string|null=null;answerNote='';busy=false;
 openPlan(a:any){
  const d=a.interviewAt?new Date(a.interviewAt):null;const p=(n:number)=>String(n).padStart(2,'0');
  this.hireFor=null;this.planFor=a.id;
  this.plan={date:d?`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`:'',time:d?`${p(d.getHours())}:${p(d.getMinutes())}`:'10:00',mode:a.interviewMode||'SCHOOL',place:a.interviewMode==='OTHER'?a.interviewPlace:'',note:a.interviewNote||''};
 }
 openHire(a:any){this.planFor=null;this.hireFor=a.id;this.startDate=a.startDate||''}
 sendPlan(a:any){
  if(!this.plan.date||!this.plan.time){this.error='Choisissez la date et l’heure de l’entretien.';return}
  const at=new Date(`${this.plan.date}T${this.plan.time}`);
  this.busy=true;
  this.api.put<any>(`/api/v1/jobs/applications/${a.id}/interview`,{at:at.toISOString(),mode:this.plan.mode,place:this.plan.place,note:this.plan.note}).subscribe({
   next:x=>{this.busy=false;Object.assign(a,x);this.recount();this.planFor=null;this.ok('Invitation envoyée : l’enseignant est prévenu et peut confirmer depuis KalanLink.')},
   error:e=>{this.busy=false;this.ko(e)}});
 }
 sendHire(a:any){
  this.busy=true;
  this.api.patch<any>(`/api/v1/jobs/applications/${a.id}`,{},{status:'HIRED',startDate:this.startDate||undefined}).subscribe({
   next:x=>{this.busy=false;Object.assign(a,x);this.recount();this.hireFor=null;this.ok('Recrutement enregistré : un message de félicitations a été envoyé à l’enseignant.')},
   error:e=>{this.busy=false;this.ko(e)}});
 }
 answerInterview(a:any,response:string){
  if(response==='RESCHEDULE'&&!this.answerNote.trim())return;
  this.api.post<any>(`/api/v1/jobs/applications/${a.id}/interview/answer`,{response,note:response==='RESCHEDULE'?this.answerNote:null}).subscribe({
   next:x=>{Object.assign(a,x);this.answerFor=null;this.ok(response==='ACCEPTED'?'Présence confirmée : l’école est prévenue.':'Vos disponibilités ont été envoyées à l’école.')},
   error:e=>this.ko(e)});
 }
}
