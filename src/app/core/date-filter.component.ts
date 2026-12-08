import {Component, EventEmitter, Input, Output} from '@angular/core';
import {FormsModule} from '@angular/forms';

/** A date range picked in a list filter: ISO days (AAAA-MM-JJ), both included; empty string = no bound. */
export interface DateRange{from:string;to:string}

const iso=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

/** True when the date (ISO string, Date or timestamp) falls in the range. An empty range keeps everything. */
export function inRange(value:any,r:DateRange|null|undefined):boolean{
 if(!r||(!r.from&&!r.to))return true;
 if(!value)return false;
 const d=iso(new Date(value));
 return (!r.from||d>=r.from)&&(!r.to||d<=r.to);
}

/**
 * Compact period filter for lists: quick choices (today, 7 days, this month…) or a custom "du / au" range.
 * Emits the range on every change; the parent filters locally or passes from/to to the API.
 */
@Component({
 selector:'app-date-filter',
 standalone:true,
 imports:[FormsModule],
 template:`
 <div class="date-filter" [class.custom]="preset==='custom'">
  <label class="df-select"><span class="sr-only">{{label}}</span>
   <select [ngModel]="preset" (ngModelChange)="choose($event)" [attr.aria-label]="label">
    <option value="">{{allLabel}}</option>
    <option value="today">Aujourd’hui</option>
    <option value="7">7 derniers jours</option>
    <option value="30">30 derniers jours</option>
    <option value="month">Ce mois-ci</option>
    <option value="lastMonth">Mois dernier</option>
    <option value="year">Cette année</option>
    <option value="custom">Choisir les dates…</option>
   </select>
  </label>
  @if(preset==='custom'){
   <label class="df-day">Du<input type="date" [ngModel]="from" (ngModelChange)="from=$event;emit()" [max]="to||null" aria-label="Date de début"></label>
   <label class="df-day">Au<input type="date" [ngModel]="to" (ngModelChange)="to=$event;emit()" [min]="from||null" aria-label="Date de fin"></label>
   @if(from||to){<button type="button" class="text-link df-clear" (click)="choose('')">Effacer</button>}
  }
 </div>`
})
export class DateFilterComponent{
 /** What the dates refer to, read by screen readers (e.g. "Date du cours"). */
 @Input() label='Période';
 @Input() allLabel='Toutes les dates';
 @Output() rangeChange=new EventEmitter<DateRange>();
 preset='';from='';to='';

 choose(p:string){
  this.preset=p;const now=new Date(),day=(n:number)=>new Date(now.getFullYear(),now.getMonth(),now.getDate()-n);
  if(p==='today'){this.from=this.to=iso(now)}
  else if(p==='7'){this.from=iso(day(6));this.to=iso(now)}
  else if(p==='30'){this.from=iso(day(29));this.to=iso(now)}
  else if(p==='month'){this.from=iso(new Date(now.getFullYear(),now.getMonth(),1));this.to=iso(now)}
  else if(p==='lastMonth'){this.from=iso(new Date(now.getFullYear(),now.getMonth()-1,1));this.to=iso(new Date(now.getFullYear(),now.getMonth(),0))}
  else if(p==='year'){this.from=iso(new Date(now.getFullYear(),0,1));this.to=iso(now)}
  else if(p==='custom'){if(!this.from&&!this.to)return}
  else{this.from=this.to=''}
  this.emit();
 }
 emit(){
  if(this.from&&this.to&&this.from>this.to)return;
  this.rangeChange.emit({from:this.from,to:this.to});
 }
}
