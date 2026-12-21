"""Review recent BC Securities Commission notices without visiting the cited firms."""
from datetime import date
from email.utils import parsedate_to_datetime
from pathlib import Path
import argparse, html, json, re
from urllib.parse import urlsplit
from urllib.request import urlopen
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / 'web/investment-ads/bcsc.json'
FEED = 'https://www.bcsc.bc.ca/rss/investment-caution-list'
PREFIX = 'https://www.bcsc.bc.ca/enforcement/early-intervention/investment-caution-list/'

def download(url):
    if url != FEED and not url.startswith(PREFIX):
        raise ValueError('Unexpected notice link')
    with urlopen(url, timeout=35) as data:
        return data.read(2_000_000).decode('utf-8-sig')

def parse(item, page):
    raw = page.split('investment-caution-web-control"',1)[1]
    title = html.unescape(re.search(r'<h2[^>]*>([^<]+)</h2>',raw)[1].strip())
    published = date.fromisoformat(re.search(r'<span>([0-9-]+)</span>',raw)[1])
    if published != parsedate_to_datetime(item.findtext('pubDate')).date():
        raise ValueError('Check publication date manually')
    body = raw.split('Website:</h4>',1)[1].split('</div>',1)[0]
    urls = re.findall(r'https?://[^\s<"]+',body)
    if not urls or any(urlsplit(u).path not in ('', '/') for u in urls):
        raise ValueError('Check website field manually')
    hosts = sorted(set(urlsplit(url).hostname for url in urls))
    return dict(title=title,also=[title.split(' (')[0]] if ' (' in title else [],
                issuer='BCSC',date=published.isoformat(),hosts=hosts,source=item.findtext('link'))

def update(fetch):
    # The response is UTF-8 even when its XML declaration says UTF-16.
    feed = ElementTree.fromstring(fetch(FEED).split('?>')[-1])
    records = [parse(item, fetch(item.findtext('link'))) for item in feed.findall('./channel/item')]
    if not records:
        raise ValueError('No notices returned. Keep the existing snapshot.')
    return records

if __name__=='__main__':
    out=argparse.ArgumentParser(description=__doc__)
    out.add_argument('--date',type=date.fromisoformat,required=True)
    stamp=out.parse_args().date
    prior = {r['source']:r for r in json.loads(FILE.read_text())['records']} if FILE.exists() else {}
    for row in update(download):
        prior[row['source']]=row
    print(json.dumps(dict(reviewed=stamp.isoformat(),records=sorted(prior.values(),
                           key=lambda r:r['date'],reverse=True)),indent=2,ensure_ascii=False))
