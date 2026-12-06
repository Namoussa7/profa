import {AfterViewInit,Component,ElementRef,Input,OnDestroy,ViewChild} from '@angular/core';

/**
 * KalanLink brand mark: two people (teal and amber) over an open book whose pages
 * lean towards each other, "le savoir nous rapproche".
 */
@Component({
 selector:'app-logo',
 standalone:true,
 template:`
 <svg class="logo-mark" [attr.height]="size" [attr.width]="size*1.2" viewBox="8 8 104 86" role="img" aria-label="KalanLink">
   <circle cx="40" cy="22" r="10" [attr.fill]="light?'#fff':'#0E4D4A'"/>
   <circle cx="80" cy="22" r="10" fill="#F2A93B"/>
   <path d="M56 46 C46 38 30 35 12 39 L12 81 C30 77 46 80 56 88 Z" [attr.fill]="light?'#fff':'#0E4D4A'" [attr.stroke]="light?'#fff':'#0E4D4A'" stroke-width="4" stroke-linejoin="round"/>
   <path d="M64 46 C74 38 90 35 108 39 L108 81 C90 77 74 80 64 88 Z" fill="#F2A93B" stroke="#F2A93B" stroke-width="4" stroke-linejoin="round"/>
 </svg>
 @if(word){<span class="logo-text"><span #wordEl class="logo-word" [class.light]="light">Kalan<b>Link</b></span>@if(tagline){<small #tagEl [class.light]="light">Le savoir nous rapproche</small>}</span>}`,
 styles:[`:host{display:inline-flex;align-items:center;gap:10px;line-height:1}
 .logo-mark{flex:none}
 .logo-text{display:grid;gap:5px;justify-items:start}
 .logo-word{font-family:'Plus Jakarta Sans',var(--font);font-weight:800;font-size:22px;letter-spacing:-.03em;color:#14201F}
 .logo-word b{font-weight:800;color:#0E4D4A}
 .logo-word.light,.logo-word.light b{color:#fff}
 small{font-size:7.5px;font-weight:600;letter-spacing:0;text-transform:uppercase;color:#4A5856;white-space:nowrap}
 small.light{color:rgba(255,255,255,.75)}`]
})
export class LogoComponent implements AfterViewInit,OnDestroy{
 @ViewChild('wordEl') wordEl?:ElementRef<HTMLElement>;
 @ViewChild('tagEl') tagEl?:ElementRef<HTMLElement>;
 private ro?:ResizeObserver;
 @Input() size=38;
 @Input() word=true;
 @Input() light=false;
 /** Shows "Le savoir nous rapproche" under the name. */
 @Input() tagline=false;
 ngAfterViewInit(){
  if(!this.tagEl||!this.wordEl)return;
  this.fit();
  (document as any).fonts?.ready?.then(()=>this.fit());
  this.ro=new ResizeObserver(()=>this.fit());this.ro.observe(this.wordEl.nativeElement);
 }
 ngOnDestroy(){this.ro?.disconnect()}
 /** Sizes the slogan so it is exactly as wide as the name, keeping the space between letters readable. */
 private fit(){
  const tag=this.tagEl?.nativeElement,word=this.wordEl?.nativeElement;if(!tag||!word)return;
  const base=10,ls=0.08;
  tag.style.fontSize=base+'px';tag.style.letterSpacing=ls+'em';tag.style.marginRight=(-ls)+'em';
  const target=word.getBoundingClientRect().width,natural=tag.getBoundingClientRect().width;
  if(!target||!natural)return;
  tag.style.fontSize=(base*target/natural)+'px';
 }
}
