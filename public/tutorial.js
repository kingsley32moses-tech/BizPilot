(()=>{
const KEY='bp_tutorial_seen';
const steps=[
['Welcome to BizPilot','This short guide shows you how to run your shop here. You can open it again from “How to use” in the menu.'],
['Activate your account','New accounts get 1 free hour. To keep access, open Subscription and pay by Airtel Money or TNM Mpamba.','subscription'],
['Add what you sell','In Products & Inventory, add each item with its price and quantity.','products'],
['Add your customers','Save names and phone numbers so you can track their orders.','customers'],
['Record an order','Open Orders, then tap “New order”. Record payments when customers pay.','orders'],
['Track your money','In Finance, record expenses and see your income and profit.','finance'],
['Check your day','Home shows money received, money owed to you and what needs attention.','Overview']];
const d=document.createElement('dialog');
d.className='tour';d.setAttribute('aria-labelledby','tourTitle');
document.body.append(d);
let i=0;
const seen=()=>{try{return localStorage.getItem(KEY)}catch{return null}};
const done=()=>{try{localStorage.setItem(KEY,'1')}catch{}};
const visible=el=>{const r=el.getBoundingClientRect();return r.width&&r.right>0&&r.left<innerWidth&&getComputedStyle(el).visibility!=='hidden'};
function find(page){
  if(!page)return;
  const all=[...document.querySelectorAll(`#appView [data-page="${page}"]`)];
  all.sort((a,b)=>!!b.closest('nav')-!!a.closest('nav'));
  return all.find(visible)||[...document.querySelectorAll('#dockMore')].find(visible);
}
function place(){
  const ring=d.querySelector('.tour-ring'),arrow=d.querySelector('.tour-arrow'),card=d.querySelector('.tour-card');
  const el=find(steps[i][2]);
  ring.hidden=false;arrow.hidden=!el;card.style.top=card.style.bottom='';
  if(!el){ring.style.cssText='left:50%;top:50%;width:0;height:0';card.style.top='25%';return}
  el.scrollIntoView({block:'nearest'});
  const r=el.getBoundingClientRect(),low=r.top>innerHeight/2;
  ring.style.cssText=`left:${r.left-4}px;top:${r.top-4}px;width:${r.width+8}px;height:${r.height+8}px`;
  arrow.textContent=low?'▼':'▲';
  arrow.style.cssText=`left:${r.left+Math.min(r.width/2,60)-12}px;top:${low?r.top-36:r.bottom+8}px`;
  card.style[low?'bottom':'top']=`${(low?innerHeight-r.top:r.bottom)+44}px`;
}
function show(){
  const [title,text,page]=steps[i],last=i===steps.length-1;
  if(!d.open)d.showModal();
  const more=page&&!find(page)?.matches(`[data-page="${page}"]`)?' Tap “More” to find it.':'';
  d.innerHTML=`<div class="tour-ring"></div><span class="tour-arrow" aria-hidden="true"></span><section class="tour-card"><small>Step ${i+1} of ${steps.length}</small><h2 id="tourTitle">${title}</h2><p>${text}${more}</p><div><button class="app-btn secondary" data-t="skip">Close</button>${i?'<button class="app-btn secondary" data-t="back">Back</button>':''}<button class="app-btn" data-t="next">${last?'Finish':'Next'}</button></div></section>`;
  place();
}
addEventListener('resize',()=>{if(d.open)place()});
d.addEventListener('close',done);
d.addEventListener('click',e=>{
  const t=e.target.dataset.t;if(!t)return;
  if(t==='next'&&i<steps.length-1){i++;show()}
  else if(t==='back'){i--;show()}
  else d.close()
});
const view=document.getElementById('appView');
new MutationObserver(()=>{
  const bottom=view.querySelector('.side-bottom');
  if(view.hidden||!bottom||!view.querySelector('[data-page="orders"]')){if(view.hidden&&d.open)d.close();return}
  if(!bottom.querySelector('.tour-open')){
    const b=document.createElement('button');b.className='tour-open';b.title='How to use';
    b.innerHTML='<span aria-hidden="true">?</span><span class="nav-text">How to use</span>';
    b.onclick=()=>{i=0;show()};bottom.prepend(b);
    if(!seen()){done();i=0;show()}
  }
}).observe(view,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
})();
