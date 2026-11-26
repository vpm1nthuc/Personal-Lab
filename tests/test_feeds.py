import importlib.util
from pathlib import Path
import unittest
spec=importlib.util.spec_from_file_location('feed',Path(__file__).resolve().parents[1]/'scripts/update_news.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class FeedTests(unittest.TestCase):
 def test_rss(self):
  a=m.read_feed(b'<rss><channel><item><title>Python</title><link>https://x.com/p</link><pubDate>Wed, 18 Nov 2026 12:00:00 GMT</pubDate><description>&lt;b&gt;Hello&lt;/b&gt;</description></item></channel></rss>',{});self.assertEqual(a[0]['summary'],'Hello');self.assertTrue(a[0]['date'].startswith('2026-11-18'))
 def test_atom(self):
  a=m.read_feed(b'<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>A</title><link rel="self" href="https://x.com/feed"/><link rel="alternate" href="https://x.com/a"/></entry></feed>',{});self.assertEqual(a[0]['url'],'https://x.com/a')
 def test_safe_links_and_dates(self):
  self.assertEqual(m.safe_url('javascript:1'),'');self.assertEqual(m.safe_url('https://u:p@x.com'),'');self.assertEqual(m.iso_date('unknown'),'')
 def test_private_blocked(self):
  with self.assertRaises(ValueError):m.public_url('http://127.0.0.1/secret')
 def test_canonical_and_empty(self):
  self.assertEqual(m.canonical('https://x.com/a/?utm_campaign=x#z'),'https://x.com/a');self.assertEqual(m.read_feed(b'<rss><channel/></rss>',{}),[])
if __name__=='__main__':unittest.main()
