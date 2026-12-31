#!/usr/bin/env python3
"""Public RSS/API snapshots; standard library; preserve dates when a source fails."""
import concurrent.futures as cf
import datetime as dt
import email.utils
import hashlib
import html
import ipaddress
import json
import re
import socket
import sys
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]/'frontend'
ALLOW={'openai.com','blog.modelcontextprotocol.io','blog.n8n.io','blog.google','simonwillison.net','huggingface.co','github.blog','research.google','www.microsoft.com','export.arxiv.org','blog.cloudflare.com','dev.to','api.github.com','hacker-news.firebaseio.com'}
def safe_url(v):
 try:
  u=urllib.parse.urlsplit(v);return v if u.scheme in ('http','https') and u.hostname and not u.username and not u.password else ''
 except ValueError:return ''
def public_url(v):
 if not safe_url(v):raise ValueError('Only public HTTP(S)')
 u=urllib.parse.urlsplit(v)
 if u.port not in (None,80,443):raise ValueError('Nonstandard port')
 if u.hostname not in ALLOW:
  for x in socket.getaddrinfo(u.hostname,None):
   if not ipaddress.ip_address(x[4][0]).is_global:raise ValueError('Private network blocked')
 return v
class Redirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,req,fp,code,msg,headers,newurl):
  public_url(newurl);return super().redirect_request(req,fp,code,msg,headers,newurl)
def get(url):
 public_url(url)
 with urllib.request.build_opener(Redirect()).open(urllib.request.Request(url,headers={'User-Agent':'PersonalAILab/3.0 public feed reader'}),timeout=10) as r:
  data=r.read(2000001)
  if len(data)>2000000:raise ValueError('Feed exceeds2MB')
  return data
def strip_text(v):return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]*>',' ',v or ''))).strip()[:220]
def iso_date(v):
 if not v:return ''
 try:d=email.utils.parsedate_to_datetime(v)
 except (TypeError,ValueError):
  try:d=dt.datetime.fromisoformat(v.replace('Z','+00:00'))
  except (TypeError,ValueError):return ''
 if not d.tzinfo:d=d.replace(tzinfo=dt.timezone.utc)
 return d.astimezone(dt.timezone.utc).isoformat()
def canonical(v):
 u=urllib.parse.urlsplit(v);q=urllib.parse.urlencode(sorted((k,x) for k,x in urllib.parse.parse_qsl(u.query) if not re.match(r'utm_|fbclid|gclid',k)));return urllib.parse.urlunsplit((u.scheme,u.netloc,u.path.rstrip('/'),q,''))
def read_feed(raw,source):
 root=ET.fromstring(raw);out=[]
 for n in root.iter():
  if n.tag.split('}')[-1] not in ('item','entry'):continue
  def text(k):return next((''.join(x.itertext()) for x in n if x.tag.split('}')[-1]==k),'')
  link=next((x for x in n if x.tag.split('}')[-1]=='link' and x.get('rel','alternate')=='alternate'),None)
  url=safe_url(link.get('href') if link is not None and link.get('href') else text('link'));title=strip_text(text('title'))
  if title and url:out.append({'title':title,'url':url,'date':iso_date(text('pubDate') or text('published') or text('updated')),'summary':strip_text(text('description') or text('summary') or text('content'))})
 return out[:30]
def collect(s):
 kind=s.get('type','rss')
 if kind=='manual':return [],{'id':s['id'],'status':'manual'}
 if kind=='rss':a=read_feed(get(s['url']),s)
 elif kind=='devto':
  tag=urllib.parse.parse_qs(urllib.parse.urlsplit(s['url']).query).get('tag',['ai'])[0];rows=json.loads(get('https://dev.to/api/articles?tag='+urllib.parse.quote(tag)+'&per_page=25'));a=[{'title':x['title'],'url':x['url'],'date':x['published_at'],'summary':strip_text(x.get('description',''))} for x in rows]
 elif kind=='github':
  u=urllib.parse.urlsplit(s['url']);p=u.path.strip('/').split('/')
  if u.hostname!='github.com' or len(p)<2:raise ValueError('Repository URL required')
  rows=json.loads(get(f'https://api.github.com/repos/{p[0]}/{p[1]}/releases?per_page=12'));a=[{'title':p[1]+': '+(x['name'] or x['tag_name']),'url':x['html_url'],'date':x['published_at'],'summary':strip_text(x.get('body',''))} for x in rows if not x.get('draft')]
 else:
  ids=json.loads(get('https://hacker-news.firebaseio.com/v0/topstories.json'))[:25]
  with cf.ThreadPoolExecutor(max_workers=5) as pool:rows=list(pool.map(lambda i:json.loads(get(f'https://hacker-news.firebaseio.com/v0/item/{i}.json')),ids))
  a=[{'title':x['title'],'url':x.get('url') or f'https://news.ycombinator.com/item?id={x["id"]}','date':dt.datetime.fromtimestamp(x['time'],dt.timezone.utc).isoformat(),'summary':'HN community discussion; not independent verification.'} for x in rows if x and x.get('title') and not x.get('dead')]
 at=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
 for x in a:x.update(source=s['title'],sourceId=s['id'],category=s.get('category','Software'),primary=bool(s.get('primary')),fetchedAt=at)
 return a,{'id':s['id'],'status':'ok','count':len(a),'at':at}
def main(target=None):
 path=Path(target) if target else ROOT/'data/news.json';previous=json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'items':[]};rows=[];states=[];ok=set()
 with cf.ThreadPoolExecutor(max_workers=6) as pool:
  jobs={pool.submit(collect,s):s for s in json.loads((ROOT/'data/feeds.json').read_text(encoding='utf-8')) if s.get('enabled',True)}
  for f in cf.as_completed(jobs):
   s=jobs[f]
   try:
    a,status=f.result();rows+=a;states.append(status)
    if status['status']=='ok':ok.add(s['id'])
    print(s['title'],status['status'],len(a))
   except Exception as e:states.append({'id':s['id'],'status':'error','message':str(e)[:200]});print(s['title'],'ERROR',str(e)[:80])
 rows += [x for x in previous.get('items',[]) if x.get('sourceId') not in ok];items=[];seen=set();now=dt.datetime.now(dt.timezone.utc)
 for x in sorted(rows,key=lambda a:a.get('date',''),reverse=True):
  url=safe_url(x.get('url',''));key=canonical(url)
  if not url or key in seen or not x.get('title'):continue
  d=iso_date(x.get('date',''))
  if d and dt.datetime.fromisoformat(d)>now+dt.timedelta(days=1):continue
  seen.add(key);x['id']=hashlib.sha256(key.encode()).hexdigest()[:16];items.append(x)
 result={'generatedAt':now.isoformat(timespec='seconds') if ok else previous.get('generatedAt'),'items':items[:180],'sources':states,'note':'Source excerpts; no generated translation. Errors preserve original dates.'};path.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print('Snapshot',len(result['items']),'items;',len(ok),'successful sources')
if __name__=='__main__':
 sys.stdout.reconfigure(encoding='utf-8');main(sys.argv[1] if len(sys.argv)>1 else None)
