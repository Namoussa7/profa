import {Routes} from '@angular/router';
import {HomeComponent} from './pages/home.component';
import {authGuard,guestGuard,notParentGuard,notTeacherGuard,roleGuard} from './core/auth/guards';

// Home is eager (first paint); every other page is a separate chunk, preloaded in the background after start-up.
export const routes:Routes=[
 {path:'',component:HomeComponent,canActivate:[notTeacherGuard],title:'KalanLink — Cours particuliers et recrutement d’enseignants au Mali'},
 {path:'connexion',loadComponent:()=>import('./features/auth/login.component').then(m=>m.LoginComponent),canActivate:[guestGuard],title:'Connexion — KalanLink'},
 {path:'inscription',loadComponent:()=>import('./features/auth/register.component').then(m=>m.RegisterComponent),canActivate:[guestGuard],title:'Créer un compte — KalanLink'},
 {path:'mot-de-passe-oublie',loadComponent:()=>import('./features/auth/forgot-password.component').then(m=>m.ForgotPasswordComponent),title:'Mot de passe oublié — KalanLink'},
 {path:'reinitialiser-mot-de-passe',loadComponent:()=>import('./features/auth/reset-password.component').then(m=>m.ResetPasswordComponent),title:'Nouveau mot de passe — KalanLink'},
 {path:'enseignants',loadComponent:()=>import('./pages/teachers.component').then(m=>m.TeachersComponent),canActivate:[notTeacherGuard],title:'Trouver un enseignant — KalanLink'},
 {path:'enseignants/:id',loadComponent:()=>import('./pages/teacher-detail.component').then(m=>m.TeacherDetailComponent),title:'Profil enseignant — KalanLink'},
 {path:'emplois',loadComponent:()=>import('./pages/jobs.component').then(m=>m.JobsComponent),canActivate:[notParentGuard],title:'Offres d’emploi enseignants — KalanLink'},
 {path:'accompagnement',loadComponent:()=>import('./pages/coaching.component').then(m=>m.CoachingComponent),canActivate:[roleGuard('TEACHER')],title:'Formations et ressources — KalanLink'},
 {path:'qualite',loadComponent:()=>import('./pages/quality.component').then(m=>m.QualityComponent),canActivate:[roleGuard('TEACHER')],title:'Qualité de mes cours — KalanLink'},
 {path:'certification',loadComponent:()=>import('./pages/certification.component').then(m=>m.CertificationComponent),canActivate:[roleGuard('TEACHER')],title:'Certification — KalanLink'},
 {path:'tarifs',loadComponent:()=>import('./pages/pricing.component').then(m=>m.PricingComponent),title:'Tarifs — KalanLink'},
 {path:'comment-ca-marche',loadComponent:()=>import('./pages/how-it-works.component').then(m=>m.HowItWorksComponent),title:'Comment ça marche — KalanLink'},
 {path:'dashboard',loadComponent:()=>import('./pages/dashboard.component').then(m=>m.DashboardComponent),canActivate:[authGuard],title:'Mon espace — KalanLink'},
 {path:'parametres',loadComponent:()=>import('./pages/settings.component').then(m=>m.SettingsComponent),canActivate:[authGuard],title:'Paramètres — KalanLink'},
 {path:'profil',loadComponent:()=>import('./pages/profile.component').then(m=>m.ProfileComponent),canActivate:[authGuard],title:'Mon profil — KalanLink'},
 {path:'messages',loadComponent:()=>import('./pages/messages.component').then(m=>m.MessagesComponent),canActivate:[authGuard],title:'Messages — KalanLink'},
 {path:'messages/:id',loadComponent:()=>import('./pages/messages.component').then(m=>m.MessagesComponent),canActivate:[authGuard],title:'Messages — KalanLink'},
 {path:'notifications',loadComponent:()=>import('./pages/notifications.component').then(m=>m.NotificationsComponent),canActivate:[authGuard],title:'Notifications — KalanLink'},
 {path:'admin',loadComponent:()=>import('./features/admin/admin-dashboard.component').then(m=>m.AdminDashboardComponent),canActivate:[roleGuard('ADMIN')],title:'Administration — KalanLink'},
 {path:'**',redirectTo:''}
];
