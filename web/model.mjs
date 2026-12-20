export function defang(domain) {
  return domain.replaceAll(".", "[.]");
}

function normalize(text) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("[.]", ".");
}

export function filterCases(cases, query = "", outcome = "", sector = "", year = "") {
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  return cases.filter(item => {
    if (year && !item.events.some(event => event.date.slice(0,4) === year)) return false;
    if (sector && item.sector !== sector) return false;
    if (outcome && item.outcome !== outcome) return false;
    const haystack = normalize([item.title, item.place, item.sector, item.outcome,
      item.summary, ...item.domains, ...item.events.flatMap(event => [event.publisher, event.date, event.title, event.detail, event.coverage?.publisher])].join(" "));
    return words.every(word => haystack.includes(word));
  });
}

export function formatDate(value) {
  const dayKnown = value.length === 10;
  const date = new Date((dayKnown ? value : value + "-01") + "T12:00:00Z");
  return date.toLocaleDateString("en-CA", {
    timeZone: "UTC", year: "numeric", month: "short", ...(dayKnown && { day: "numeric" })
  });
}

export function buildExport(item, reviewed, observations) {
  return { schema: 1, reviewed, publicRecord: item,
    researcherObservations: [...observations].sort((a, b) => a.date.localeCompare(b.date)) };
}

export const outcomes = [
  ["Warning issued", "Warning issued", "A publisher warned the public. The cited evidence does not establish a site suspension or removal.", "warning"],
  ["Referral process documented", "Referral process", "A source describes where reports go. Check the dated entries to see whether the source confirms an individual referral.", "referral"],
  ["Safe Browsing flag confirmed", "Safe Browsing flag", "Google listed a site as unsafe on the date checked. A browser can warn visitors while the website remains online.", "protection"],
  ["Site action confirmed", "Site action confirmed", "A source reports a suspension, shutdown or other disruption to the site itself. Its current status may have changed.", "action"],
  ["Aggregate removals reported", "Aggregate removals", "A program reported totals. The figures do not establish the outcome of any individual report.", "aggregate"]
];

export const outcomeFor = item => outcomes.find(row => row[0] === item.outcome);
export const datedYears = items => [...new Set(items.flatMap(c => c.events.map(e => e.date.slice(0,4))))].sort().reverse();
export const sourceCount = item => new Set(item.events.map(e=>e.source)).size;

// Preserve the printed month or day from each source. Never interpolate dates.
export function groupedTimeline(item) {
  const dates = new Map();
  item.events.forEach((event, index) => {
    if (!dates.has(event.date)) dates.set(event.date, []);
    dates.get(event.date).push(index);
  });
  return [...dates.entries()];
}

export function firstPartner(cases, current) {
  return cases.find(c => c.id !== current.id && c.sector === current.sector) ||
    cases.find(c => c.id !== current.id && c.outcome === current.outcome) ||
    cases.find(c => c.id !== current.id);
}

export function pairIds(items,hash) {
  const params=new URLSearchParams(hash.replace(/^#/,''));
  const left=items.find(c=>c.id===params.get("case"));
  const right=items.find(c=>c.id===params.get("compare"));
  return left && right && left !== right ? [left,right] : null;
}
