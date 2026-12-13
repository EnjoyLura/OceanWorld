# Optional game type subsetting, upstream repositories and OFL in CREDITS.txt.
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont
from pathlib import Path
from re import findall
characters='鲸途鲸歌回响白云之海珊瑚长廊深蓝潮汐之门潜游继续探索沉浸巡游自由全景摄影视角鸣海图航线图鉴设置返回收藏片段明信记录生物风浪重温开始序章寻声种群镜头声音游戏'
for p in Path('src').glob('*'):
    if p.suffix in ('.js','.html','.css'):
        characters+=''.join(findall('[，。！？·「」一-鿿]',p.read_text('utf-8')))
for k in ['letter','serif']:
    f=TTFont('work/incoming/'+k+'.ttf')
    if k=='serif':
        opt=subset.Options()
        opt.layout_features=[]
        sub=subset.Subsetter(options=opt)
        sub.populate(text=''.join(set(characters)))
        sub.subset(f)
        f=instantiateVariableFont(f,{'wght':600},inplace=True)
    # Use independent family names for the web-font builds.
    family='Pelagia Serif SC' if k=='serif' else 'Pelagia Roman'
    for label in f['name'].names:
        if label.nameID in (1,2,3,4,6,16,17):
            value={1:family,2:'Regular',3:'1.0 '+family,4:family,6:family.replace(' ',''),16:family,17:'Regular'}[label.nameID]
            label.string=value.encode(label.getEncoding())
    f.flavor='woff2'
    f.save('assets/'+k+'.woff2')
