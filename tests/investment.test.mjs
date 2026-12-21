import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspect,compare} from '../web/investment-ads/matches.mjs';
const rows=['bcsc','csa'].flatMap(k=>JSON.parse(readFileSync(new URL('../web/investment-ads/'+k+'.json',import.meta.url))).records);
const check=s=>compare(inspect(s),rows);
test('ordinary, defanged, subdomains and punctuation',()=>{
  assert.equal(check('OSITRUSTEES[.]COM.')[0].rank,0);
  assert.equal(check('https://www.ositrustees.com/account')[0].row.issuer,'NSSC');
  assert.equal(check('other.ositrustees.com')[0].rank,1);
  assert.equal(check('ositrustees.com.example.org').length,0);
  assert.equal(check('https://example.org/?q=ositrustees.com').length,0);
  assert.equal(check('https://ositrustees.com@example.org').length,0);
  assert.equal(check('https://example.org/path/ositrustees.com').length,0);
  assert.equal(check('example.org').length,0);
});
test('names are evidence separately, not a verdict',()=>{
  assert.equal(check('Ositrustees example.org').length,2);
  assert.ok(check('Ositrustees example.org').every(x=>x.rank===2));
  assert.ok(check('bitbanki ltd').some(x=>!x.row.hosts.length));
  assert.equal(check('Super Coin Bot')[0].row.title,'Open Finance Tech');
  assert.equal(check('easy financial').length,0);
  assert.equal(check('velario.io').filter(m=>m.rank===0).length,3);
  assert.ok(rows.every(r=>r.source.startsWith('https://www.')&&r.hosts.every(h=>/^[-a-z0-9.]+$/.test(h))));
});
