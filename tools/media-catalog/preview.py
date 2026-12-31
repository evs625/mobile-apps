"""Produce one compact contact sheet from decoded frames for Media Catalog v1."""
import json, subprocess, sys, pathlib, base64, io
from PIL import Image, ImageOps
import numpy as np

def run(*args):
    return subprocess.check_output(args,timeout=200)

def generate(path):
    info=json.loads(run('ffprobe','-v','error','-show_format','-show_streams','-of','json',path))
    v=next(s for s in info['streams'] if s['codec_type']=='video')
    duration=float(v.get('duration',info['format'].get('duration',0)))
    if not duration:
        pic=ImageOps.exif_transpose(Image.open(path)).convert('RGB')
        pic.thumbnail((540,420))
        frames=[pic]
        stamps=[]
    else:
        rotate=next((s['rotation'] for s in v.get('side_data_list',[]) if 'rotation' in s),0)
        w,h=v['width'],v['height']
        if rotate%180:w,h=h,w
        tall=h>w*1.15
        width=180 if tall else 340
        height=round(width*h/w)
        buf=[]
        def decode(start,filters,limit):
            data=run('ffmpeg','-nostdin','-loglevel','error','-threads','2','-ss',str(start),'-i',path,'-map','0:v:0','-an','-filter_threads','1','-vf',filters+f'scale={width}:{height}:flags=area','-frames:v',str(limit),'-pix_fmt','rgb24','-f','rawvideo','pipe:1')
            return [Image.fromarray(x) for x in np.frombuffer(data,dtype=np.uint8).reshape(-1,height,width,3)]
        if duration>180:
            for i in range(16):buf+=decode(duration*(i+0.5)/16,'',1)
        else:
            buf=decode(0,f'fps={28/duration},',28)
        if len(buf)<4:raise ValueError('Insufficient frames')
        pixels=np.array([np.asarray(im.resize((26,26)),dtype=float) for im in buf])
        picked=[]
        for group in np.array_split(np.arange(len(buf)),4):
            def quality(i):
                diff=min([np.abs(pixels[i]-pixels[j]).mean() for j in picked] or [0])
                return min(55,pixels[i].std())*.45+min(65,diff)-abs(group.mean()-i)*1.7-(80 if pixels[i].mean()<12 or pixels[i].mean()>244 else 0)
            picked.append(int(max(group,key=quality)))
        stamps=[round((i+.5)*duration/len(buf),3) for i in picked]
        frames=[buf[i] for i in picked]
        cols=4 if tall else 2
        pic=Image.new('RGB',((width+3)*cols-3,(height+3)*(4//cols)-3),'#16191e')
        for i,im in enumerate(frames):pic.paste(im,((i%cols)*(width+3),(i//cols)*(height+3)))
    out=io.BytesIO()
    pic.save(out,format='WEBP',quality=70,method=4)
    return dict(seconds=round(duration,2),frames=len(frames),sampleSeconds=stamps,preview=base64.b64encode(out.getvalue()).decode())

if __name__=='__main__':
    print(json.dumps(generate(sys.argv[1])))
