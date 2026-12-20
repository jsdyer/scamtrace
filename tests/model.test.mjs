import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filterCases, formatDate, buildExport, datedYears, sourceCount, groupedTimeline, outcomes, outcomeFor, firstPartner, pairIds } from "../web/model.mjs";
const data = JSON.parse(readFileSync(new URL("../web/data/cases.json", import.meta.url), "utf8"));
test("searches terms, defanged domains and accents, with a scope filter", () => {
  assert.equal(filterCases(data.cases, "north capilanobridge[.]com")[0].id, "capilano");
  assert.equal(filterCases(data.cases, "quebec", "Site action confirmed")[0].id, "canadianhq");
  assert.equal(filterCases(data.cases, "rotor", "Warning issued").length, 0);
});
test("all case timelines have unique ids and chronological, attributed evidence", () => {
  assert.equal(new Set(data.cases.map(c => c.id)).size, data.cases.length);
  for (const c of data.cases) {
    assert.ok(c.events.length && c.gap && c.summary);
    const dates = c.events.map(e => e.date);
    assert.deepEqual(dates, [...dates].sort());
    for (const e of c.events) {
      assert.ok(e.dateKind && e.publisher && e.detail);
      assert.equal(new URL(e.source).protocol, "https:");
      assert.ok(!data.cases.some(item => item.domains.includes(new URL(e.source).hostname)));
    }
  }
});
test("date formatting preserves month precision and export keeps private notes separate", () => {
  assert.ok(!formatDate("2019-01").includes("01,"));
  assert.ok(formatDate("2019-01-17").includes("17"));
  const notes = [{ date:"2026-11-21", note:"b" }, { date:"2026-11-20", note:"a" }];
  const saved = buildExport(data.cases[0], data.reviewed, notes);
  assert.deepEqual(saved.researcherObservations.map(x=>x.note), ["a","b"]);
  assert.equal(notes[0].note, "b");
  assert.equal(saved.publicRecord, data.cases[0]);
});
test("filters by topic, event year and details, with individual review dates", () => {
  assert.equal(filterCases(data.cases, "2001 overseas")[0].id, "ns-email");
  assert.equal(filterCases(data.cases, "Van311", "", "Parking payments")[0].id, "vancouver-parking");
  assert.equal(filterCases(data.cases, "Van311", "", "Utility bills").length, 0);
  for (const item of data.cases) {
    assert.ok(item.reviewed <= data.reviewed && item.events.at(-1).date <= item.reviewed);
  }
});

test("Capilano warning and monitoring remain separate and links are safe", () => {
  const item = data.cases.find(c => c.id === "capilano");
  assert.equal(item.outcome, "Safe Browsing flag confirmed");
  assert.equal(item.reviewed, "2026-12-20");
  assert.equal(item.events.filter(e => e.publisher === "Capilano Suspension Bridge Park").length, 2);
  const monitor = item.events.filter(e => e.publisher.startsWith("CoolCode"));
  assert.equal(monitor.length, 3);
  assert.ok(monitor.every(e => e.source.includes("/web/evidence/")));
  assert.match(item.summary, /3,746 consecutive unsuccessful checks/);
  assert.match(item.gap, /No confirmed takedown/);
  assert.ok(filterCases(data.cases, "3,746")[0].id === "capilano");
});

test("Capilano separates provider action, Safe Browsing review and site disruption", () => {
  const item = data.cases.find(c => c.id === "capilano");
  const confirmation = item.events.find(e => e.publisher.startsWith("Netcraft"));
  const status = item.events.find(e => e.publisher.startsWith("Google"));
  assert.equal(confirmation.date, "2026-12-10");
  assert.match(confirmation.publisher, /summary of private correspondence/);
  assert.ok(confirmation.source.endsWith("/web/evidence/capilano-netcraft-2026-12-10.md"));
  assert.equal(status.date, "2026-12-20");
  assert.match(status.detail, /December 11, 2026/);
  const report = new URL(status.source);
  assert.equal(report.origin + report.pathname, "https://transparencyreport.google.com/safe-browsing/search");
  assert.equal(report.searchParams.get("url"), "capilanobridge.com");
  assert.deepEqual(filterCases(data.cases, "Netcraft", "Safe Browsing flag confirmed"), [item]);
  assert.deepEqual(filterCases(data.cases, "capilanobridge.com", "Site action confirmed"), []);
});

test("the outcome chart counts each file once, independent of timeline length", () => {
  assert.equal(new Set(outcomes.map(row=>row[0])).size, outcomes.length);
  const counts = outcomes.map(([value]) => filterCases(data.cases, "", value).length);
  assert.equal(counts.reduce((n,count)=>n+count, 0), data.cases.length);
  for (const item of data.cases) assert.equal(outcomeFor(item)[0],item.outcome);
});

test("year filters match source dates, retain full files and combine with other criteria", () => {
  const years = datedYears(data.cases);
  assert.deepEqual(years, [...new Set(years)].sort().reverse());
  const [item] = filterCases(data.cases, "MCP", "Referral process documented", "Health services", "2020");
  assert.equal(item.id, "nl-mcp");
  assert.deepEqual(item.events.map(e=>e.date), ["2020-03-03","2022-03-21"]);
  assert.deepEqual(filterCases(data.cases, "MCP", "", "", "2021"), []);
  assert.equal(filterCases(data.cases, "MCP", "", "", "2022")[0], item);
});

test("date markers group repeated dates without inflating source counts", () => {
  const example = {events: [
    {date:"2026-02",source:"a"},{date:"2026-02-15",source:"b"},{date:"2026-02-15",source:"a"}
  ]};
  assert.deepEqual(groupedTimeline(example), [["2026-02",[0]],["2026-02-15",[1,2]]]);
  assert.equal(sourceCount(example), 2);
});

test("case comparisons suggest another case on the topic and require two known IDs", () => {
  const pair = pairIds(data.cases,"#case=green-p&compare=vancouver-parking");
  assert.equal(pair[0].id,"green-p");
  assert.equal(pair[1].id,"vancouver-parking");
  assert.equal(firstPartner(pair,pair[0]), pair[1]);
  assert.equal(firstPartner([pair[0]],pair[0]), undefined);
  for(const hash of ["#case=green-p", "#case=green-p&compare=green-p", "#case=green-p&compare=missing", "#compare=green-p"]) {
    assert.equal(pairIds(data.cases,hash), null);
  }
});
