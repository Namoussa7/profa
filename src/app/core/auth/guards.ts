import {inject} from '@angular/core';
import {CanActivateFn,Router} from '@angular/router';
import {AuthService} from './auth.service';

export const authGuard:CanActivateFn=(_route,state)=>{
 const auth=inject(AuthService);
 return auth.isLogged()?true:inject(Router).createUrlTree(['/connexion'],{queryParams:{next:state.url}});
};

export const roleGuard=(...roles:string[]):CanActivateFn=>(_route,state)=>{
 const auth=inject(AuthService);const router=inject(Router);
 if(!auth.isLogged())return router.createUrlTree(['/connexion'],{queryParams:{next:state.url}});
 return roles.includes(auth.role()||'')?true:router.createUrlTree([auth.home()]);
};

/** Login/register pages: already-logged users go to their space. */
export const guestGuard:CanActivateFn=()=>{
 const auth=inject(AuthService);
 return auth.isLogged()?inject(Router).createUrlTree([auth.home()]):true;
};

/** Teachers never browse other teachers: the family home page and the search send them to their space. */
export const notTeacherGuard:CanActivateFn=()=>{
 const auth=inject(AuthService);
 return auth.isLogged()&&auth.role()==='TEACHER'?inject(Router).createUrlTree(['/dashboard']):true;
};

/** Job offers are B2B: parents are sent back to their space. Visitors see an invitation to sign in. */
export const notParentGuard:CanActivateFn=()=>{
 const auth=inject(AuthService);
 return auth.isLogged()&&auth.role()==='PARENT'?inject(Router).createUrlTree(['/dashboard']):true;
};
