import { buildExport, defang, filterCases, formatDate, outcomes, outcomeFor, sourceCount, groupedTimeline, firstPartner, pairIds, datedYears } from "./model.mjs";

const byId = id => document.getElementById(id);
const register = byId("case-list");
const dossier = byId("dossier");
const search = byId("search");
const outcome = byId("outcome");
const sector = byId("sector");
const year = byId("year");
const heading = document.querySelector("h1");
const originalHeading = heading.textContent;
const observations = new Map();
let edition;
let selected;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function link(label, href) {
  const node = element("a", label);
  node.href = href;
  return node;
}

function caseUrl(id) {
  const url = new URL(location.href);
  url.hash = new URLSearchParams({ case: id }).toString();
  return url.href;
}

function publicUrl(id, compare) {
  const url = new URL("./", location.href);
  url.hash = new URLSearchParams(compare ? {case:id,compare} : {case:id}).toString();
  return url.href;
}

function readCase() {
  return new URLSearchParams(location.hash.slice(1)).get("case") || document.body.dataset.case;
}

function caseSelection(item) {
  selected = item.id;
  render();
  const caseHeading = byId("case-title");
  caseHeading?.focus({ preventScroll: true });
  if (matchMedia("(max-width: 760px)").matches) caseHeading?.scrollIntoView({ block: "start" });
}

function renderList(visible) {
  const nodes = visible.map(item => {
    const button = element("button");
    button.type = "button";
    button.setAttribute("aria-current", item.id === selected ? "true" : "false");
    button.append(element("span", "", "bullet "+outcomeFor(item)[3]), element("span", item.title, "name"), element("span", item.place, "place"));
    button.title = item.outcome;
    button.append(element("span", item.outcome, "sr"));
    button.addEventListener("click", () => {
      if (readCase() !== item.id) history.pushState(null, "", caseUrl(item.id));
      caseSelection(item);
    });
    return button;
  });
  register.replaceChildren(...nodes);
  const active=register.querySelector('[aria-current=true]');
  if(active && (active.offsetTop < register.scrollTop || active.offsetTop + active.offsetHeight > register.scrollTop + register.clientHeight)){
    register.scrollTop=active.offsetTop;
  }
  if(!nodes.length)register.append(element("p","No results. Try clearing a filter.","empty-list"));
}

function recordEvent(event,index) {
  const item = element("li");
  item.id="event-"+index; item.tabIndex=-1;
  const time = element("time", formatDate(event.date));
  time.dateTime = event.date;
  const meta = element("div", undefined, "event-meta");
  meta.append(time, element("span", event.dateKind));
  item.append(meta, element("h4", event.title), element("p", event.detail),
    link(event.publisher, event.source));
  if (event.coverage) {
    item.append(document.createTextNode(" · "),
      link("News coverage in " + event.coverage.publisher, event.coverage.url));
  }
  return item;
}

function exportCase(item) {
  const data = buildExport(item, edition.reviewed, observations.get(item.id) || []);
  const file = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const target = URL.createObjectURL(file);
  const download = link("", target);
  download.download = "scamtrace-" + item.id + ".json";
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(target), 1000);
}

function field(form, labelText, control) {
  const label = element("label", labelText);
  label.append(control);
  form.append(label);
  control.required = true;
  return control;
}

function notebook(item) {
  const details = element("details", undefined, "notebook");
  const notes = observations.get(item.id) || [];
  details.append(element("summary", "Research notes" + (notes.length ? " (" + notes.length + ")" : "")),
    element("p", "Add a dated observation to this case. Notes stay in this tab until reload. Export the case to keep a copy."));
  const list = element("ol", undefined, "notes");
  const form = element("form");
  const date = field(form, "Observation date", element("input"));
  date.type = "date";
  const subject = field(form, "Domain or subject", element("input"));
  subject.maxLength = 160;
  const note = field(form, "Observation and source", element("textarea"));
  note.rows = 3;
  note.maxLength = 1200;
  const submit = element("button", "Add observation");
  submit.type = "submit";
  const status = element("p");
  status.setAttribute("role", "status");
  form.append(submit, status);
  function drawNotes() {
    list.replaceChildren();
    for (const observation of [...notes].sort((a, b) => a.date.localeCompare(b.date))) {
      const row = element("li");
      const remove = element("button", "Remove");
      remove.type = "button";
      remove.addEventListener("click", () => {
        notes.splice(notes.indexOf(observation), 1);
        drawNotes();
        status.textContent = "Observation removed.";
      });
      row.append(element("strong", formatDate(observation.date) + " · " + observation.subject),
        element("p", observation.note), remove);
      list.append(row);
    }
    details.querySelector("summary").textContent = "Research notes" + (notes.length ? " (" + notes.length + ")" : "");
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!subject.value.trim() || !note.value.trim()) {
      status.textContent = "Enter a subject and an observation.";
      return;
    }
    notes.push({ date: date.value, subject: subject.value.trim(), note: note.value.trim() });
    observations.set(item.id, notes);
    form.reset();
    drawNotes();
    status.textContent = "Observation added to this tab.";
  });
  details.append(list, form);
  drawNotes();
  return details;
}

function renderCase(item) {
  const title = element("h2", item.title);
  title.id = "case-title";
  title.tabIndex = -1;
  const topic = element("div", undefined, "topic");
  topic.append(element("span",item.sector,"topic-name"),element("span",item.place,"loc"),element("span","Reviewed "+formatDate(item.reviewed || edition.reviewed),"review-date"));
  const label = badge(item);
  const intro = element("p", item.summary, "summary");
  const domains = element("div", undefined, "domains");
  if (item.domains.length) {
    domains.append(element("span", "Named in the source"));
    item.domains.forEach(domain => domains.append(element("code", defang(domain))));
  }
  const timeline = element("ol", undefined, "timeline");
  timeline.append(...item.events.map(recordEvent));
  const gap = element("section", undefined, "gap");
  gap.append(element("h3", "What the record leaves open"), element("p", item.gap));
  if (item.record) gap.append(link("Open the completed ATIP record", item.record));
  const download = element("button", "Export case JSON");
  download.type = "button";
  download.addEventListener("click", () => exportCase(item));
  const actions = element("div", undefined, "actions");
  actions.append(download, link("Link to case", publicUrl(item.id)));
  const print = element("button","Print case");
  print.type="button"; print.onclick=()=>window.print();
  actions.append(print);
  const related = edition.cases.filter(other => other.id !== item.id && other.sector === item.sector);
  const more = element("nav", undefined, "task-entries");
  more.setAttribute("aria-label", "More cases");
  for (const other of related) more.append(link(other.title, caseUrl(other.id)));
  const back = link("Back to search", "#search");
  back.addEventListener("click", event => {
    event.preventDefault();
    search.focus();
    search.scrollIntoView({ block: "center" });
  });
  more.append(back);
  dossier.removeAttribute("aria-label");
  dossier.setAttribute("aria-labelledby", "case-title");
  const headingRow=element("div",undefined,"case-head");
  headingRow.append(title,label);
  const line=element("div",undefined,"line-head");
  line.append(element("h3","Evidence timeline"),element("span",counted(item.events.length,"entry","entries")+"  ·  "+counted(sourceCount(item),"source")));
  const source=item.events.find(e=>!e.publisher.startsWith("CoolCode")) || item.events[0];
  const status=item.events.find(e=>e.source.startsWith("https://transparencyreport.google.com/safe-browsing/"));
  const sourceLink=link(status && source!==status ? "Original notice" : "View source",source.source);
  sourceLink.className="view-source";
  sourceLink.title=source.publisher;
  const links=element("div",undefined,"source-links");
  links.append(sourceLink);
  if(status && source!==status){
    const report=link("Google status",status.source);
    report.className="view-source";
    report.title=status.publisher;
    links.append(report);
  }
  const sourceRow=element("div",undefined,"sources-row");
  sourceRow.append(domains,links);
  dossier.replaceChildren(topic, headingRow, intro, sourceRow, line, dateStrip(item),
    timeline, gap, more, notebook(item), actions);
}

const counted=(n,s,p=s+"s")=>n+" "+(n===1?s:p);
const comparison=byId("comparison"),left=byId("left"),right=byId("right");

function badge(item) {
  const row=outcomeFor(item);
  const node=element("span",item.outcome,"status-label "+row[3]);
  node.title=row[2];
  return node;
}

function dateStrip(item) {
  const dates=groupedTimeline(item);
  const strip=element("div",undefined,"strip");
  if(dates.length===1){strip.hidden=true;return strip;}
  strip.setAttribute("role","group");
  strip.setAttribute("aria-label","Jump to a date in this case");
  for(const [date,events] of dates){
    const button=element("button");
    button.type="button";
    const eventsText=counted(events.length,"entry","entries");
    const time=element("time",formatDate(date));time.dateTime=date;
    button.append(time,element("span",eventsText));
    button.onclick=()=>{
      const target=byId("event-"+events[0]);
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"center"});
    };
    strip.append(button);
  }
  return strip;
}

function overview() {
  const items=edition.cases;
  byId("entries").textContent=counted(items.reduce((n,c)=>n+c.events.length,0),"dated entry","dated entries");
  byId("topics").textContent=counted(new Set(items.map(c=>c.sector)).size,"topic");
  byId("total").textContent=items.length;
  let cursor=0;
  for(const [value,label,description,tone] of outcomes){
    const count=items.filter(c=>c.outcome===value).length;
    const btn=element("button",undefined,"key "+tone);
    btn.type="button";
    btn.dataset.value=value;
    btn.title=description+" Select to show all cases in this category and clear other filters.";
    btn.append(element("span","","bullet"),element("span",label),element("b",count));
    btn.setAttribute("aria-pressed","false");
    const choose=()=>{
      const active=outcome.value===value;
      search.value="";sector.value="";year.value="";
      outcome.value=active?"":value;
      filter();
      if(matchMedia("(max-width: 760px)").matches)byId("register").scrollIntoView();
    };
    btn.onclick=choose;
    byId("legend").append(btn);
    const note=element("div",undefined,tone);
    const title=element("h3");title.append(element("span","","bullet"),element("span",value));
    note.append(title,element("p",description));
    byId("definitions").append(note);
    if(!count)continue;
    const size=100*count/items.length;
    const gap=Math.min(0.95,size*.13);
    const arc=document.createElementNS("http://www.w3.org/2000/svg","circle");
    for(const [k,v] of Object.entries({cx:70,cy:70,r:60,fill:"none","stroke-width":16,pathLength:100,
      "stroke-dasharray":(size-gap)+" "+(100-size+gap),"stroke-dashoffset":-cursor,transform:"rotate(-90 70 70)",class:tone})){
      arc.setAttribute(k,String(v));
    }
    const help=document.createElementNS(arc.namespaceURI,"title");
    help.textContent=label+" · "+count;
    arc.append(help);arc.dataset.value=value;
    arc.onclick=choose;
    arc.onmouseenter=()=>btn.classList.add("hover");
    arc.onmouseleave=()=>btn.classList.remove("hover");
    byId("arcs").append(arc);
    cursor+=size;
  }
}

function render() {
  const visible=filterCases(edition.cases,search.value,outcome.value,sector.value,year.value);
  if (!visible.some(item => item.id === selected)) selected=visible[0]?.id;
  const current=visible.find(item=>item.id===selected);
  byId("count").textContent=visible.length+" of "+edition.cases.length;
  byId("reset").hidden=!(search.value||outcome.value||sector.value||year.value);
  byId("compare").disabled=!current||edition.cases.length<2;
  for(const el of byId("legend").children)el.setAttribute("aria-pressed",String(el.dataset.value===outcome.value));
  for(const arc of byId("arcs").children)arc.style.opacity=outcome.value&&arc.dataset.value!==outcome.value?".35":"1";
  if(document.body.dataset.case){
    const onPreset=selected===document.body.dataset.case;
    heading.textContent=onPreset?originalHeading:"ScamTrace";
    document.body.classList.toggle("preset",onPreset);
    byId("context").hidden=!onPreset;
    document.querySelector(".case-context").hidden=!onPreset;
  }
  renderList(visible);
  if(current)renderCase(current);
  else{
    dossier.removeAttribute("aria-labelledby");
    dossier.setAttribute("aria-label","Search result");
    dossier.replaceChildren(element("h2","No matching case files"),element("p","Try another spelling or clear the filters. This collection covers selected notices only."));
  }
}
function updateUrl() {
  history.replaceState(null,"",selected ? caseUrl(selected) : location.pathname+location.search);
}
function filter(){render();updateUrl()}
function clearFilters(){search.value="";outcome.value="";sector.value="";year.value=""}
function restoreCase(){clearFilters();selected=readCase();render()}
function reset(){
  clearFilters();
  selected=document.body.dataset.case||edition.cases[0].id;
  render();
  history.replaceState(null,"",location.pathname+location.search);
}
function row(label,items,show){
  const r=element("section",undefined,"pair-row");
  r.append(element("h3",label));
  for(const item of items){
    const cell=element("div");
    const output=show(item);
    if(Array.isArray(output))cell.append(...output);
    else cell.append(output);
    r.append(cell);
  }
  return r;
}
function renderPair() {
  const a=edition.cases.find(c=>c.id===left.value);
  const b=edition.cases.find(c=>c.id===right.value);
  if(!a||!b||a===b)return;
  for(const option of left.options)option.disabled=option.value===b.id;
  for(const option of right.options)option.disabled=option.value===a.id;
  const items=[a,b];
  byId("copy-status").textContent="";
  byId("manual-copy").hidden=true;
  byId("compared").replaceChildren(
    row("Case and location",items,c=>[element("strong",c.title),element("p",c.sector+" · "+c.place)]),
    row("Recorded outcome",items,badge),
    row("What happened",items,c=>c.summary),
    row("Evidence by date",items,c=>c.events.map(e=>{
      const n=element("div",undefined,"pair-source");
      n.append(element("strong",formatDate(e.date)+" · "+e.dateKind),link(e.title,e.source),element("small",e.publisher));
      return n;
    })),
    row("What remains unknown",items,c=>c.gap),
    row("Case file",items,c=>{
      const target=link("Open case",publicUrl(c.id));target.target="_blank";target.rel="noopener noreferrer";return target;
    })
  );
}
function openPair(a,b){
  left.value=a.id;right.value=b.id;
  renderPair();
  if(!comparison.open)comparison.showModal();
  comparison.scrollTop=0;
}
function pairControls(){
  for(const c of [...edition.cases].sort((a,b)=>a.title.localeCompare(b.title))){
    for(const select of [left,right])select.add(new Option(c.title,c.id));
  }
  left.onchange=right.onchange=renderPair;
  byId("compare").onclick=()=>{
    const a=edition.cases.find(c=>c.id===selected);
    if(a)openPair(a,firstPartner(edition.cases,a));
  };
  byId("close").onclick=()=>comparison.close();
  byId("print").onclick=()=>window.print();
  comparison.onclose=()=>{
    if(new URLSearchParams(location.hash.slice(1)).has("compare"))updateUrl();
  };
  byId("copy-pair").onclick=async()=>{
    const url=publicUrl(left.value,right.value);
    try{
      await navigator.clipboard.writeText(url);
      byId("copy-status").textContent="Comparison link copied.";
    }catch{
      const input=byId("manual-copy");
      input.hidden=false;input.value=url;input.select();
      byId("copy-status").textContent="Copy the selected link.";
    }
  };
}

async function start() {
  const response=await fetch("./data/cases.json");
  if(!response.ok)throw new Error("Register unavailable");
  edition=await response.json();
  for(const value of [...new Set(edition.cases.map(item=>item.sector))].sort())sector.add(new Option(value,value));
  for(const [value] of outcomes)outcome.add(new Option(value,value));
  for(const value of datedYears(edition.cases))year.add(new Option(value,value));
  byId("reviewed").textContent=formatDate(edition.reviewed);
  byId("reviewed").dateTime=edition.reviewed;
  overview();
  pairControls();
  for(const control of [search,outcome,sector,year])control.addEventListener(control===search?"input":"change",filter);
  byId("reset").onclick=()=>{reset();search.focus()};
  byId("all").onclick=reset;
  function followCase(event){
    if(event && ["#about","#register"].includes(location.hash))return;
    restoreCase();
    const pair=pairIds(edition.cases,location.hash);
    if(pair){openPair(...pair);return}
    if(comparison.open)comparison.close();
    if(location.hash.startsWith("#case=")&&selected){
      byId("case-title").focus({preventScroll:true});
      dossier.scrollIntoView({block:"start"});
    }
  }
  window.addEventListener("hashchange",followCase);
  followCase();
  document.addEventListener("click",event=>{
    const anchor=event.target.closest("a[href]");
    if(anchor?.hash.startsWith("#case=")&&anchor.href===location.href&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
      event.preventDefault();followCase();
    }
  });
}

start().catch(()=>{
  dossier.replaceChildren(element("h2","Case register unavailable"),element("p","Reload to retry, or read the case files in the source repository."));
}).finally(()=>dossier.setAttribute("aria-busy","false"));
