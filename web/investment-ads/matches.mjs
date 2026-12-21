// Treat every destination as text. Never resolve, fetch, or link a supplied host.
export const defang = s => s.replaceAll('.', '[.]');
const normal = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim();
export function inspect(text) {
  const input=text.slice(0,10000).normalize('NFKC').replace(/\[\.\]|\(\.\)/g,'.').replace(/hxxps?:/gi,'https:');
  const hosts=new Set(), issues=new Set();
  // Consume a complete URL, including possible deceptive userinfo, before considering bare hosts.
  const prose=input.replace(/(?:https?:\/\/|[\p{L}\p{M}\p{N}_-]+\.)[^\s<>"'’“”,]+/giu,raw=>{
    const value=raw.replace(/[\]\}),.!?]+$/,'');
    try {
      const u=new URL(/^https?:/i.test(value)?value:'https://'+value);
      const host=u.hostname.toLowerCase().replace(/\.$/,'');
      if (!host.includes('.') || !/\.(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(host) ||
          host.split('.').some(label=>!label||label.length>63||label.startsWith('-')||label.endsWith('-'))) {
        if(/^https?:/i.test(value))issues.add('Check the address. I could not read a complete website name.');
        return ' ';
      }
      if(u.username||u.password)issues.add('An address has text before an @ sign. Check the actual host after it.');
      if(host.includes('xn--'))issues.add('An internationalized domain is shown in its ASCII form. Check every character.');
      hosts.add(host);
      return ' ';
    } catch {issues.add('One address could not be read. Check the spacing and punctuation.');return ' '}
  });
  const claims=['BCSC','NSSC','OSC','CIRO','CSA','FCNB','AMF','ASC'].filter(id=>new RegExp('\\b'+id+'\\b','i').test(prose));
  return {hosts:[...hosts],prose:normal(prose),issues:[...issues],claims};
}
export function compare(input,records) {
  const matches=[];
  for(const row of records){
    const exact=row.hosts.filter(h=>input.hosts.includes(h));
    const related=input.hosts.filter(h=>row.hosts.some(site=>site!==h && (
      h.replace(/^www\./,'')===site.replace(/^www\./,'') || h.endsWith('.'+site) || site.endsWith('.'+h))));
    const name=[row.title,...row.also].find(n=>normal(n).length>=4 && (' '+input.prose+' ').includes(' '+normal(n)+' '));
    if (exact.length || related.length || name)
      matches.push({row,exact,related,name,rank:exact.length?0:related.length?1:2});
  }
  return matches.sort((a,b)=>a.rank-b.rank||b.row.date.localeCompare(a.row.date));
}
