import {IconComponent} from '../core/icon.component';
import {Component,inject,OnInit} from '@angular/core';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {AuthService} from '../core/auth/auth.service';

type Who='famille'|'enseignant'|'ecole';
interface Step{title:string;text:string}
interface Path{id:Who;tab:string;icon:string;intro:string;steps:Step[];good:string[];cta:{label:string;link:string;params?:any}}

/** "Comment ça marche": one audience at a time, short steps, then a grouped FAQ. */
@Component({
 standalone:true,
 imports:[IconComponent,RouterLink],
 template:`
 <section class="page how">
  <header class="how-head">
   <h1>Comment ça marche</h1>
   <p>Choisissez votre situation : on vous explique les étapes, rien de plus.</p>
  </header>

  <div class="how-tabs" role="tablist" aria-label="Votre situation">
   @for(p of paths;track p.id){
    <button type="button" role="tab" [attr.aria-selected]="who===p.id" [class.active]="who===p.id" (click)="pick(p.id)"><app-icon [name]="p.icon" [size]="20"/>{{p.tab}}</button>
   }
  </div>

  @if(path();as p){
   <p class="how-intro">{{p.intro}}</p>
   <ol class="how-steps">
    @for(s of p.steps;track s.title;let i=$index){
     <li><span class="n">{{i+1}}</span><div><h2>{{s.title}}</h2><p>{{s.text}}</p></div></li>
    }
   </ol>
   <aside class="how-good">
    <h2>Bon à savoir</h2>
    <ul>@for(g of p.good;track g){<li>{{g}}</li>}</ul>
   </aside>
   <div class="how-cta">
    <a class="btn big" [routerLink]="p.cta.link" [queryParams]="p.cta.params||null">{{p.cta.label}}<app-icon name="arrow" [size]="18"/></a>
   </div>
  }

  <section class="how-faq">
   <h2>Questions fréquentes</h2>
   @for(g of faq;track g.title){
    <h3>{{g.title}}</h3>
    <div class="faq2">
     @for(q of g.items;track q[0]){<details><summary>{{q[0]}}</summary><p>{{q[1]}}</p></details>}
    </div>
   }
   <p class="how-more">Vous ne trouvez pas votre réponse ? @if(auth.isLogged()){<a class="text-link" routerLink="/messages">Écrivez-nous depuis la messagerie</a>}@else{<a class="text-link" routerLink="/inscription">Créez un compte gratuit</a> puis écrivez-nous depuis la messagerie}.</p>
  </section>
 </section>`
})
export class HowItWorksComponent implements OnInit{
 route=inject(ActivatedRoute);router=inject(Router);auth=inject(AuthService);
 who:Who='famille';

 paths:Path[]=[
  {id:'famille',tab:'Parents et élèves',icon:'users',
   intro:'Trouver un enseignant, réserver un cours et payer, en quatre étapes.',
   steps:[
    {title:'Cherchez un enseignant',text:'Choisissez la matière et votre quartier. Comparez les tarifs, les badges et les avis des autres familles.'},
    {title:'Posez vos questions',text:'Écrivez à l’enseignant par la messagerie avant de vous décider. Votre numéro reste masqué.'},
    {title:'Réservez et payez',text:'Choisissez un créneau. Le prix s’affiche avant de confirmer. Payez en Orange Money, Moov Money, Wave ou en espèces.'},
    {title:'Donnez votre avis',text:'Après le cours, notez les explications, la ponctualité, la communication et les progrès. Votre enfant peut aussi répondre.'}],
   good:['L’inscription est gratuite, sans abonnement.','Beaucoup d’enseignants offrent le premier cours.','Vous pouvez annuler gratuitement tant que le cours n’a pas commencé.','Pour les cours à domicile, choisissez un enseignant dont le casier judiciaire a été vérifié.'],
   cta:{label:'Trouver un enseignant',link:'/enseignants'}},
  {id:'enseignant',tab:'Enseignants',icon:'cap',
   intro:'Être visible auprès des familles et des écoles, en cinq étapes.',
   steps:[
    {title:'Créez votre profil',text:'Indiquez vos matières, les niveaux, votre tarif horaire, vos quartiers et vos horaires.'},
    {title:'Envoyez vos documents',text:'Votre diplôme et votre CV en PDF. Ajoutez le casier judiciaire si vous donnez des cours à domicile. Vous recevez alors le badge « Vérifié ».'},
    {title:'Passez le test de votre matière',text:'30 minutes chronométrées, 70 % pour réussir. Avec votre vidéo de présentation validée, vous devenez « Certifié KalanLink ».'},
    {title:'Recevez des élèves',text:'Acceptez les demandes, confirmez les réservations et marquez chaque cours comme terminé.'},
    {title:'Progressez',text:'Consultez les notes des familles, répondez aux avis et suivez les formations conseillées pour vous.'}],
   good:['Vous fixez librement votre tarif.','Vous recevez vos paiements en Mobile Money.','Les offres d’emploi des écoles vous sont réservées.','Les formations et fiches pratiques sont gratuites.'],
   cta:{label:'Créer mon profil enseignant',link:'/inscription',params:{role:'TEACHER'}}},
  {id:'ecole',tab:'Écoles',icon:'school',
   intro:'Recruter des enseignants dont les diplômes ont déjà été contrôlés.',
   steps:[
    {title:'Créez la fiche de l’école',text:'Nom, ville, quartier et une courte présentation.'},
    {title:'Publiez une offre',text:'Matière, niveau, type de contrat et salaire proposé.'},
    {title:'Triez les candidatures',text:'Faites avancer chaque candidat : à l’étude, présélectionné, entretien, recruté.'},
    {title:'Contactez les candidats',text:'Échangez directement avec eux par la messagerie.'}],
   good:['Les profils affichent les diplômes vérifiés et les résultats aux tests.','Toutes vos candidatures sont au même endroit.','Gratuit pendant la phase de lancement.'],
   cta:{label:'Créer un compte école',link:'/inscription',params:{role:'SCHOOL'}}}];

 faq:{title:string;items:[string,string][]}[]=[
  {title:'Confiance et sécurité',items:[
   ['Comment les enseignants sont-ils vérifiés ?','L’équipe KalanLink lit les diplômes et pièces d’identité envoyés. Le badge « Vérifié » n’apparaît qu’après ce contrôle.'],
   ['Les avis sont-ils fiables ?','Seule la famille qui a réservé peut noter, une fois par cours, et seulement après le cours.'],
   ['Mon numéro de téléphone est-il visible ?','Non. Ni les enseignants, ni les familles, ni les écoles ne voient vos coordonnées. Tout se passe par la messagerie KalanLink : un numéro ou un e-mail écrit dans un message est masqué automatiquement.']]},
  {title:'Paiement et annulation',items:[
   ['Combien coûte KalanLink ?','L’inscription est gratuite. Chaque enseignant fixe son tarif horaire, affiché sur son profil.'],
   ['Quels moyens de paiement ?','Orange Money, Moov Money, Wave, ou espèces remises à l’enseignant.'],
   ['Puis-je annuler un cours ?','Oui, depuis votre espace, tant que le cours n’a pas commencé. L’enseignant est prévenu tout de suite.']]},
  {title:'Utiliser KalanLink avec peu de réseau',items:[
   ['KalanLink fonctionne-t-il avec une connexion faible ?','Oui. Les profils déjà consultés restent lisibles sans réseau.'],
   ['Comment consommer moins de données ?','Dans Paramètres, rubrique « Connexion et données », activez le mode économie de données.'],
   ['Faut-il télécharger une application ?','Non. KalanLink s’installe depuis le navigateur et pèse moins de 2 Mo.']]}];

 ngOnInit(){
  this.route.queryParamMap.subscribe(q=>{const w=q.get('profil') as Who;if(this.paths.some(p=>p.id===w))this.who=w;
   else if(!q.has('profil')){const r=this.auth.role();if(r==='TEACHER')this.who='enseignant';else if(r==='SCHOOL')this.who='ecole'}});
 }
 path(){return this.paths.find(p=>p.id===this.who)!}
 pick(w:Who){this.who=w;this.router.navigate([],{queryParams:{profil:w},replaceUrl:true})}
}
