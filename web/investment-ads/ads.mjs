import {attachLens} from '../cc-lens/lens.mjs';
import {inspect,compare,defang} from './matches.mjs';
const byId=id=>document.getElementById(id);
const ad=byId('ad'), results=byId('results'), check=byId('check');
const samples=['Ositrustees\nositrustees[.]com\nwww[.]ositrustees[.]com','Ositrustees\nexample.org','Bitbanki Ltd.'];
const intro=results.cloneNode(true);
const labels={BCSC:'British Columbia',NSSC:'Nova Scotia',ASC:'Alberta',FCNB:'New Brunswick',AMF:'Québec',OSC:'Ontario'};
let rows=[];
function write(parent,tag,text,cls=''){
  const node=document.createElement(tag);node.textContent=text;node.className=cls;
  parent.append(node);return node;
}
function clearResult(){
  byId('review').hidden=true;
  byId('tokens').replaceChildren();
  results.replaceChildren(...intro.cloneNode(true).childNodes);
  check.disabled=!rows.length||!ad.value.trim();
}
function render(){
  if(!rows.length||!ad.value.trim())return;
  const found=inspect(ad.value), matches=compare(found,rows);
  const tokens=byId('tokens');
  tokens.replaceChildren();
  byId('review').hidden=false;
  for(const host of found.hosts) write(tokens,'code',defang(host));
  if(!found.hosts.length)write(tokens,'p','No complete host found. This compares names only.');
  if(found.claims.length)write(tokens,'p','Initials in ad · '+found.claims.join(', ')+'. A mention does not verify registration.');
  for(const issue of found.issues)write(tokens,'p',issue);
  results.replaceChildren();
  const direct=matches.filter(m=>!m.rank).length;
  write(results,'h3',direct?direct+' notice'+(direct===1?'':'s')+' with the exact host':matches.length?'Only related details found':'No match in this selection','headline');
  if(!matches.length)write(results,'p','Try the full company name, check the transcription and search the official registers below.');
  if(found.hosts.length>1){
    const unmatched=found.hosts.filter(h=>!matches.some(m=>m.exact.includes(h)));
    if(unmatched.length)write(results,'p','Without an exact match · '+unmatched.map(defang).join(', '));
  }
  for(const {row,exact,rank,related,name} of matches){
    const card=write(results,'article','',rank===0?'hit':'near');
    write(card,'p',['Exact website','Different host · check prefix','Name only · identity unconfirmed'][rank],'stamp');
    write(card,'h3',row.title);
    write(card,'p',row.issuer+' · '+labels[row.issuer]+' · '+row.date,'quiet');
    if(name)write(card,'p','Shared wording · '+name);
    if(related.length)write(card,'p','Other spelling in ad · '+related.map(defang).join(', '));
    if(!row.hosts.length) write(card,'p','No website recorded in this entry.');
    else {
      write(card,'p','Website names in this notice');
      for(const h of row.hosts) write(card,'code',defang(h),exact.includes(h)?'same':'');
    }
    if(row.clarification)write(card,'p',row.clarification);
    const a=write(card,'a','Read the original '+row.issuer+' notice ↗');
    a.href=row.source;a.referrerPolicy='no-referrer';a.rel='noreferrer';a.target='_blank';
  }
  if(matchMedia('(max-width: 770px)').matches)byId('matches').focus();
}
const lens=attachLens(byId('photo'),{label:'Read a screenshot',onText:text=>{
  ad.value=text;clearResult();ad.focus();byId('privacy').textContent='The reader filled in the text above. Confirm every character before comparing. Your image stays on this device.';
}});
ad.addEventListener('input',clearResult);
check.onclick=render;
byId('clear').onclick=()=>{lens.reset();ad.value='';clearResult();ad.focus()};
document.addEventListener('click',e=>{
  const id=e.target.closest('[data-example]')?.dataset.example;
  if(id===undefined)return;
  ad.value=samples[Number(id)];clearResult();render();
});
Promise.all(['bcsc','csa'].map(async name=>{
  const r=await fetch('./'+name+'.json');
  if(!r.ok)throw Error('No snapshot');
  return r.json();
})).then(parts=>{
  const all=parts.flatMap(p=>p.records);
  if(!all.length||!all.every(x=>/^https:\/\/www\.(bcsc\.bc\.ca\/enforcement\/|securities-administrators\.ca\/investor-alerts\/)/.test(x.source)))throw Error('Invalid source');
  rows=all;
  const sites=new Set(rows.flatMap(r=>r.hosts));
  byId('edition').textContent=rows.length+' notices · '+sites.size+' distinct hosts · reviewed '+parts.map(p=>p.reviewed).sort()[0];
  byId('scope').textContent='The BC feed contributed '+parts[0].records.length+' notices, reviewed '+parts[0].reviewed+'. The CSA selection includes '+parts[1].records.length+' provincial notices, reviewed '+parts[1].reviewed+'. Records from different authorities can concern the same name. These snapshots are updated manually.';
  clearResult();
}).catch(()=>{byId('edition').textContent='Notices unavailable. Use the official links below.';check.disabled=true});
