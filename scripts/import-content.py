#!/usr/bin/env python3
"""Initial import. User-supplied PDF transcription and openly licensed SuttaCentral Dhammapada."""
import argparse, concurrent.futures, json, re, subprocess, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
CHAPTERS=[('buddha-vandana','Buddha Vandanā','Homage to the Buddha',8,19),('twenty-eight-buddhas','Aṭṭhavīsati Sugata Vandanā','Homage to the Twenty-Eight Buddhas',20,23),('ti-sarana','Ti-saraṇa','The Three Refuges',24,25),('panca-sila','Pañca Sīla','The Five Precepts',26,27),('puja','Pūjā','Offerings',28,35),('qualities-of-buddha','Buddha Vandanā','Homage to the Buddha',36,37),('dhamma-vandana','Dhamma Vandanā','Homage to the Dhamma',38,39),('sangha-vandana','Saṅgha Vandanā','Homage to the Saṅgha',40,43),('cetiya-bodhi-vandana','Cetiya Bodhi Vandanā','Salutation to the Cetiyas and Bodhi Tree',44,45),('sharing-merit','Puññānumodanā','Sharing of Merits / Blessings to the World',46,47),('khamapana','Khamāpanā','Forgiveness of Fault',48,49),('triple-gem-vandana','Buddha, Dhamma and Saṅgha Vandanā','Homage to the Buddha, Dhamma and Saṅgha',52,55),('jaya-mangala-gatha','Jaya-maṅgala-gāthā','Stanzas of Victory',56,61),('mangala-sutta','Maṅgala Suttanta','Discourse on Blessings',62,69),('ratana-sutta','Ratana Suttanta','Discourse on Jewels',70,79),('metta-sutta','Mettā Suttanta','Discourse on Loving-Kindness',80,85),('deva-merit','Puññānumodanā','Invitation to Devas to Share the Merits',86,87),('pattanumodana','Pattānumodanā','Sharing of Merits with All Beings',88,91),('khamapana-paritta','Khamāpanā','Forgiveness of Fault',92,93),('chatta-vimana-gatha','Chatta Vimāna Gāthā','The Triple Gem',94,95)]
RANGES=[(1,20),(21,32),(33,43),(44,59),(60,75),(76,89),(90,99),(100,115),(116,128),(129,145),(146,156),(157,166),(167,178),(179,196),(197,208),(209,220),(221,234),(235,255),(256,272),(273,289),(290,305),(306,319),(320,333),(334,359),(360,382),(383,423)]
BASE='https://raw.githubusercontent.com/suttacentral/bilara-data/published/'
def write(path,data):
 path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def import_chants(pdf):
 pages=subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True).split('\f'); all_ids=[]
 for order,(slug,pali_title,title,start,end) in enumerate(CHAPTERS,1):
  languages={'pali':{},'english':{}}
  for pg in range(start,end+1):
   lang='pali' if (pg-start)%2==0 else 'english'; current=None; heading='';
   for ln in [x.strip() for x in pages[pg-1].splitlines() if x.strip()][1:]:
    m=re.match(r'^(\d{1,3})\s+(.+)$',ln)
    if m and m[2].upper()==m[2] and any(c.isalpha() for c in m[2]): continue
    if m:
     n=int(m[1]); assert n not in languages[lang],(slug,lang,n); current={'lines':[m[2]],'heading':heading,'page':pg-(7 if order<=11 else 9)}; heading=''; languages[lang][n]=current
    elif ln.upper()==ln and any(c.isalpha() for c in ln): heading=ln; current=None
    elif current is not None: current['lines'].append(ln)
  assert languages['pali'].keys()==languages['english'].keys(),(slug,languages['pali'].keys(),languages['english'].keys())
  sections=[]
  for n,p in languages['pali'].items():
   e=languages['english'][n]; all_ids.append(n)
   sections.append({'id':f'pe-{n:03}','number':n,'pali':'\n'.join(p['lines']),'english':'\n'.join(e['lines']),'paliHeading':p['heading'],'englishHeading':e['heading'],'sourcePages':f"{p['page']}–{e['page']}"})
  write(ROOT/'content/chanting'/f'{slug}.json',{'id':slug,'title':title,'paliTitle':pali_title,'order':order,'group':'Buddha Pūjā' if order<=11 else 'Parittas','source':'The Path of Emancipation · Mangala Vihara Buddhist Temple','sections':sections})
 assert all_ids==list(range(1,150)),all_ids
 print('20 chanting chapters; 149 aligned numbered sections.')
def fetch(url):
 for attempt in range(3):
  try:
   with urllib.request.urlopen(url,timeout=35) as f: return json.load(f)
  except Exception:
   if attempt==2: raise
def import_dhp():
 def chapter(entry):
  i,(start,end)=entry; slug=f'dhp{start}-{end}'; root=fetch(f'{BASE}root/pli/ms/sutta/kn/dhp/{slug}_root-pli-ms.json'); en=fetch(f'{BASE}translation/en/sujato/sutta/kn/dhp/{slug}_translation-en-sujato.json')
  sections=[]
  for n in range(start,end+1):
   keys=[k for k in root if re.fullmatch(fr'dhp{n}:\d+',k) and k.rsplit(':',1)[1]!='0'];
   assert keys,(slug,n)
   # Preserve published segment order, including verse continuation numbering.
   p='\n'.join(root[k].strip() for k in keys if root[k].strip()); e='\n'.join(en.get(k,'').strip() for k in keys if en.get(k,'').strip())
   assert p and e,(slug,n)
   sections.append({'id':f'dhp-{n:03}','number':n,'pali':p,'english':e,'paliHeading':root.get(f'dhp{n}:0','').strip(),'englishHeading':'','sourcePages':f'Dhp {n}'})
  title=en[f'dhp{start}:0.3'].strip(); pali_title=root[f'dhp{start}:0.3'].strip()
  data={'id':slug,'title':re.sub(r'^\d+\.\s*','',title),'paliTitle':pali_title,'order':i,'group':'Dhammapada','source':'SuttaCentral · Mahāsaṅgīti Pāli · Bhikkhu Sujato, CC0','sourceUrl':f'https://suttacentral.net/{slug}/en/sujato','sections':sections}
  last=sections[-1]; lines=last['pali'].splitlines(); ix=next((j for j,x in enumerate(lines) if re.match(r'^\S+vaggo\s+\S+\.$',x)),None)
  if ix is not None: data['paliAppendix']='\n'.join(lines[ix:]); last['pali']='\n'.join(lines[:ix])
  if end==423:
   lines=last['english'].splitlines(); data['englishAppendix']=lines.pop(); last['english']='\n'.join(lines)
  write(ROOT/'content/dhammapada'/f'{slug}.json',data); return len(sections)
 with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool: total=sum(pool.map(chapter,enumerate(RANGES,1)))
 assert total==423,total
 print('26 Dhammapada chapters; 423 complete verses.')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--pdf',type=Path);p.add_argument('--dhp',action='store_true');a=p.parse_args()
 if a.pdf:import_chants(a.pdf)
 if a.dhp:import_dhp()
