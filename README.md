# ScamTrace

[Open the explorer](https://coolcode.ca/scamtrace/) to search a reviewed Canadian case register by organization, domain, sector and recorded outcome. The register distinguishes warnings, referrals, browser flags, action against a site and aggregate results. Dated entries link to public sources or explicitly labelled summaries of private correspondence.

<!-- coolcode:guide -->
Open Capilano to see why a browser warning can appear even when a server responds. Select Compare cases in Toronto Green P to see Vancouver’s parking warning alongside it. Check whether each city documents a referral or just explains where reports go. Select 2001 under Event year for an early Nova Scotia email warning. Export your own observations before leaving the tab.
Try the investment ad check with Ositrustees. Compare the exact host names reported by BC and Nova Scotia. An unlisted host may still be unsafe.
<!-- /coolcode:guide -->

## Coverage and dates

Each case carries its own review date. The edition date marks the latest register update. Search includes the public event text and dates. Topics include ticket sales, parking payments, utility bills, health services, job offers, investments and enforcement. The chart counts each case once across the entire collection. A file with several dated entries still counts once. These counts cannot estimate fraud rates. The primary-source URLs, summaries, event date labels and the date this edition was reviewed are in [cases.json](web/data/cases.json). A date labelled “Notice reviewed” dates our observation of an undated public page. A publication date dates the statement, even where the actual action occurred earlier. Public outcomes reflect the cited sources at the time. This register is manually reviewed and does not test websites from the app, attribute common operators or estimate national incidence. The Capilano case includes a dated first-party monitoring summary from a separate low-impact collector; it explicitly distinguishes sampled reachability from a confirmed takedown or current fraud. The complete underlying database is not published. See [the monitoring summary](web/evidence/capilano-2026-12-08.md).

## Use a case file

Search for a place, a domain (plain or defanged), or a subject. Choose a chart segment or legend row to start a fresh search for that outcome. The centre of the chart restores all cases. Use the form to combine a topic, outcome, year and search terms. Event year finds cases with at least one dated entry in that year, including review dates. The full chronology stays visible. Select a date on a multi-date timeline to jump to its first entry.

Use **Compare cases** to read two files side by side, including each source and the limits of the record. The [Toronto and Vancouver comparison](https://coolcode.ca/scamtrace/#case=green-p&compare=vancouver-parking) gives an example. Copy comparison link includes only the two public IDs. Both case and comparison printouts omit local notes.

Open a case to see sources and missing records. Use “Link to case” for its public permalink. Local observations take a date, stage, subject and short note. They remain in this tab’s memory as you switch cases, and disappear on reload. Exporting downloads a JSON file with separate public evidence and researcher observations. Only information you choose to enter appears in that file. Case links include only the public case ID. A blank chronology cannot establish response times. An existing-access listing describes a release; its pages must be obtained separately.

The web app makes no external case-data requests. The common CoolCode counter counts visits and the links to source material open the publisher’s site. Reported domains appear as inert text.

## Build and verify

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v`, then `python3 scripts/build.py`. To check the interface, install the test dependency in `tests/browser-requirements.txt` and Playwright Chromium, then run `python3 tests/browser_smoke.py`. GitHub Actions publishes the built site from main. To extend the register, add a sourced case with its own reviewed date to the JSON file, review the date labels, update the edition date and run the same checks.

The [directory image](web/scamtrace-preview.webp) is a 1600 × 900 WebP capture of the default view. Refresh it after substantial layout or register changes.

## Ready-to-use examples

- [Capilano Suspension Bridge Ticket Warnings](https://coolcode.ca/scamtrace/capilano-ticket-warnings.html). The park’s warning covers two domains. For capilanobridge[.]com, the timeline separates the December 8 monitoring results, [Netcraft’s December 10 block confirmation](web/evidence/capilano-netcraft-2026-12-10.md) and the December 20 Google Safe Browsing check. Google showed December 11 as the last update. Neither protection establishes a takedown.
- [Toronto Green P Parking Payment Warnings](https://coolcode.ca/scamtrace/green-p-payment-warnings.html). Follow the reviewed public records about imitation parking payment pages. Each entry identifies its publisher and the reported action. The register preserves the limits of the evidence about individual sites.

## [Check an investment ad](https://coolcode.ca/scamtrace/investment-ads/)

This local comparison uses a dated selection of alerts. The 21 December 2026 review covers nine items in the BCSC rolling feed and the 24 most recent entries displayed on the CSA archive page. The same platform can appear in more than one provincial notice. Dates are the original issue dates. Where a notice carries more than one date, read the source for revisions.

Only complete host labels, with case folded and the terminal DNS dot removed, count as exact. Prefix differences appear as related hosts. Names and aliases are matched as whole phrases. Regulator initials come from the pasted words and do not establish registration. No entered address is contacted, sent to a reporting service or put in a link. The page reads files from this site. Cropping and English-language recognition use a local Tesseract.js worker loaded on request. See [credits and reproduction](web/cc-lens/NOTICE.txt). Review output before use.

### Expand or customize

Run `python3 scripts/check_cautions.py --date YYYY-MM-DD > /tmp/cautions.json` with the actual review date. Compare with `web/investment-ads/bcsc.json`. Verify the title, jurisdiction, date, full host list and exclusions on each [BC notice](https://www.bcsc.bc.ca/enforcement/early-intervention/investment-caution-list). The script stops on an unfamiliar record layout. Keep the previous file on errors. Move the reviewed file into place only after checking corrections and removals. Older records are retained when the 30-day feed rolls over.

For [CSA notices](https://www.securities-administrators.ca/investor-alerts/), update `web/investment-ads/csa.json` manually with the title, alternate names, issuer code, first date, explicitly listed hosts, official source URL and any necessary clarification. Leave missing hosts empty. Preserve warnings about unrelated firms. Set the review date only after checking all entries. Add new province codes to `ads.mjs`. Run the verification commands above, check examples and publish through the existing Pages workflow. This adds no scheduled collector.
