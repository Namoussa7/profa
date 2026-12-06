import {Component,inject,OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {ApiService,errorMessage} from '../core/api.service';
import {AuthService} from '../core/auth/auth.service';
import {IconComponent} from '../core/icon.component';
import {passwordIssues} from '../core/labels';
import {NetworkService} from '../core/network.service';

type Section='compte'|'securite'|'paiements'|'donnees'|'confidentialite';

/** Account settings: identity, password, payment methods and account deletion. */
@Component({
 standalone:true,
 imports:[CommonModule,FormsModule,RouterLink,IconComponent],
 template:`
 <section class="page">
  <h1>Paramètres</h1>
  <p class="muted" style="margin:0 0 24px">Gérez votre compte, votre mot de passe et vos données.</p>
  <div class="side-layout">
   <nav class="side-nav" aria-label="Rubriques des paramètres">
    @for(s of sections;track s.id){<button type="button" [class.active]="section===s.id" (click)="go(s.id)"><app-icon [name]="s.icon" [size]="18"/>{{s.label}}</button>}
    <a routerLink="/profil"><app-icon name="user" [size]="18"/>{{profileLabel()}}</a>
   </nav>

   <div>
    @if(error){<p class="error" role="alert">{{error}}</p>}

    @if(section==='compte'&&profile){
    <div class="panel">
     <h2>Informations du compte</h2>
     <p class="hint">Votre nom apparaît dans vos messages et sur vos réservations.</p>
     <form (ngSubmit)="save()">
      <div class="form-grid">
       <label>Prénom<input name="firstName" [(ngModel)]="form.firstName" required autocomplete="given-name"></label>
       <label>Nom<input name="lastName" [(ngModel)]="form.lastName" required autocomplete="family-name"></label>
       <label>Téléphone ou WhatsApp<input name="phone" type="tel" [(ngModel)]="form.phone" placeholder="+223 70 00 00 00" autocomplete="tel"></label>
       <label>Adresse e-mail<input [value]="profile.email" disabled><small class="muted">Pour changer d’adresse, écrivez au support.</small></label>
      </div>
      <div class="save-row">@if(done.compte){<span class="success">{{done.compte}}</span>}<button class="btn" [disabled]="busy">Enregistrer</button></div>
     </form>
    </div>
    <div class="panel">
     <h2>Type de compte</h2>
     <dl class="kv"><dt>Compte</dt><dd>{{roleLabel()}}</dd><dt>Statut</dt><dd>{{profile.verified?'Vérifié':'En attente de vérification'}}</dd></dl>
    </div>
    }

    @if(section==='securite'){
    <div class="panel">
     <h2>Mot de passe</h2>
     <p class="hint">Après le changement, vos autres appareils seront déconnectés.</p>
     <form (ngSubmit)="changePassword()">
      <div class="form-grid">
       <label class="full">Mot de passe actuel<input type="password" name="current" autocomplete="current-password" [(ngModel)]="pwd.current" required></label>
       <label>Nouveau mot de passe<input type="password" name="next" autocomplete="new-password" [(ngModel)]="pwd.next" required></label>
       <label>Confirmer le nouveau mot de passe<input type="password" name="confirm" autocomplete="new-password" [(ngModel)]="pwd.confirm" required></label>
      </div>
      @if(pwd.next){<ul class="pwd-rules">@for(r of pwdRules();track r.label){<li [class.ok]="r.ok"><app-icon [name]="r.ok?'check':'x'" [size]="14"/>{{r.label}}</li>}</ul>}
      @if(pwd.confirm&&pwd.confirm!==pwd.next){<p class="error">Les deux mots de passe ne sont pas identiques.</p>}
      <div class="save-row">@if(done.securite){<span class="success">{{done.securite}}</span>}<button class="btn" [disabled]="busy||!pwdValid()">Changer le mot de passe</button></div>
     </form>
    </div>
    <div class="panel">
     <h2>Session</h2>
     <p class="hint">Vous êtes connecté sur cet appareil.</p>
     <button type="button" class="btn ghost" (click)="auth.logout()"><app-icon name="logout" [size]="18"/>Se déconnecter</button>
    </div>
    }

    @if(section==='paiements'){
    <div class="panel">
     <h2>Moyens de paiement</h2>
     <p class="hint">Le moyen de paiement se choisit au moment de régler chaque cours.</p>
     <dl class="kv"><dt>Mobile Money</dt><dd>Orange Money, Moov Money, Wave</dd><dt>Espèces</dt><dd>Remises directement à l’enseignant</dd></dl>
    </div>
    @if(auth.role()==='TEACHER'){
    <div class="panel"><h2>Vos revenus</h2><p class="hint">Le détail de vos cours payés, de la commission et de vos versements se trouve dans votre espace.</p><a class="btn ghost" routerLink="/dashboard">Voir mes revenus</a></div>
    }
    @if(auth.role()==='SCHOOL'){
    <div class="panel"><h2>Abonnement de l’école</h2><p class="hint">Consultez votre formule et vos factures depuis votre espace.</p><a class="btn ghost" routerLink="/dashboard">Gérer l’abonnement</a> <a class="text-link" routerLink="/tarifs" style="margin-left:12px">Voir les formules</a></div>
    }
    }

    @if(section==='donnees'){
    <div class="panel">
     <h2>Économie de données</h2>
     <p class="hint">Pour les forfaits mobiles limités ou les zones où le réseau est faible.</p>
     <label class="switch-row"><input type="checkbox" [checked]="net.lite()" (change)="net.setLite($any($event.target).checked)"><span><b>Activer le mode économie de données</b>Pas de photos de profil, police du téléphone, pas d’animations, pages chargées seulement à l’ouverture, notifications vérifiées toutes les 5 minutes.</span></label>
     @if(net.slow()&&!net.lite()){<p class="note-warn">Votre connexion semble lente@if(net.kind()){ ({{net.kind()}})}. Le mode économie de données rendra KalanLink plus rapide.</p>}
    </div>
    <div class="panel">
     <h2>Utilisation hors connexion</h2>
     <p class="hint">Les profils et listes d’enseignants que vous consultez sont gardés sur ce téléphone. Sans réseau, vous pouvez encore les relire.</p>
     <dl class="kv"><dt>Connexion</dt><dd>{{net.online()?'En ligne':'Hors ligne'}}@if(net.kind()&&net.online()){ · {{net.kind()}}}</dd><dt>Pages enregistrées</dt><dd>{{saved}}</dd></dl>
     <div class="save-row">@if(done.donnees){<span class="success">{{done.donnees}}</span>}<button type="button" class="btn ghost" (click)="clearSaved()" [disabled]="!saved">Effacer les pages enregistrées</button></div>
    </div>
    <div class="panel">
     <h2>Installer KalanLink sur le téléphone</h2>
     <p class="hint">L’application s’installe depuis le navigateur, sans passer par un magasin d’applications, et pèse moins de 2 Mo.</p>
     <ol class="steps-plain"><li>Android (Chrome) : menu ⋮ puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</li><li>iPhone (Safari) : bouton Partager puis « Sur l’écran d’accueil ».</li></ol>
    </div>
    }

    @if(section==='confidentialite'){
    <div class="panel">
     <h2>Vos données</h2>
     <p class="hint">Votre adresse exacte n’est communiquée qu’aux personnes avec qui vous avez une réservation. Votre téléphone n’apparaît jamais sur votre profil public.</p>
    </div>
    <div class="panel danger">
     <h2>Supprimer le compte</h2>
     <p class="hint">Votre profil, vos messages et vos documents seront effacés. Cette action ne peut pas être annulée.</p>
     @if(!deleting){<button type="button" class="btn danger" (click)="deleting=true">Supprimer mon compte</button>}
     @else{
      <form class="inline-form" (ngSubmit)="deleteAccount()">
       <label>Mot de passe<input type="password" name="delpwd" [(ngModel)]="deletePwd" autocomplete="current-password" required></label>
       <button class="btn danger" [disabled]="!deletePwd||busy">Supprimer définitivement</button>
       <button type="button" class="text-link" (click)="deleting=false;deletePwd=''">Annuler</button>
      </form>
     }
    </div>
    }
   </div>
  </div>
 </section>`
})
export class SettingsComponent implements OnInit{
 api=inject(ApiService);auth=inject(AuthService);net=inject(NetworkService);saved=this.net.savedCount();route=inject(ActivatedRoute);router=inject(Router);
 sections:{id:Section;label:string;icon:string}[]=[
  {id:'compte',label:'Compte',icon:'settings'},
  {id:'securite',label:'Mot de passe',icon:'lock'},
  {id:'paiements',label:'Paiements',icon:'wallet'},
  {id:'donnees',label:'Connexion et données',icon:'wifi-off'},
  {id:'confidentialite',label:'Confidentialité',icon:'shield'}];
 section:Section='compte';
 profile:any=null;form:any={};busy=false;error='';done:any={};
 pwd:any={current:'',next:'',confirm:''};deleting=false;deletePwd='';

 ngOnInit(){
  this.route.queryParamMap.subscribe(q=>{const s=q.get('rubrique') as Section;if(s&&this.sections.some(x=>x.id===s))this.section=s});
  this.api.get<any>('/api/v1/profile').subscribe({next:p=>{this.profile=p;this.form={firstName:p.firstName,lastName:p.lastName,phone:p.phone||''}},error:()=>this.error='Impossible de charger votre compte.'});
 }
 clearSaved(){this.net.clearSaved();this.saved=0;this.ok('donnees','Pages enregistrées effacées.')}
 go(s:Section){this.section=s;this.error='';this.router.navigate([],{queryParams:{rubrique:s},replaceUrl:true})}
 roleLabel(){return ({TEACHER:'Enseignant',SCHOOL:'École',PARENT:'Parent ou élève',ADMIN:'Administrateur'} as any)[this.profile?.role]||'Membre'}
 profileLabel(){return this.auth.role()==='TEACHER'?'Profil enseignant':this.auth.role()==='SCHOOL'?'Fiche de l’école':'Mon profil'}
 private ok(k:string,m:string){this.busy=false;this.error='';this.done={[k]:m};setTimeout(()=>this.done={},4000)}
 private fail(e:any){this.busy=false;this.error=errorMessage(e,'L’enregistrement a échoué. Réessayez.')}
 save(){this.busy=true;this.api.patch<any>('/api/v1/profile',this.form).subscribe({next:p=>{this.profile=p;this.auth.updateNames(p.firstName,p.lastName);this.ok('compte','Modifications enregistrées.')},error:e=>this.fail(e)})}
 pwdRules(){return passwordIssues(this.pwd.next)}
 pwdValid(){return !!this.pwd.current&&this.pwdRules().every(r=>r.ok)&&this.pwd.next===this.pwd.confirm}
 changePassword(){
  this.busy=true;
  this.api.patch<any>('/api/v1/profile/password',{currentPassword:this.pwd.current,newPassword:this.pwd.next}).subscribe({
   next:r=>{localStorage.setItem('profa_token',r.token);this.pwd={current:'',next:'',confirm:''};this.ok('securite','Mot de passe modifié.')},
   error:e=>this.fail(e)});
 }
 deleteAccount(){
  if(!confirm('Supprimer définitivement votre compte KalanLink ?'))return;
  this.busy=true;
  this.api.delete('/api/v1/profile',{password:this.deletePwd}).subscribe({next:()=>this.auth.logout('/'),error:e=>this.fail(e)});
 }
}
