
from PIL import Image
import numpy as np, cv2
Image.MAX_IMAGE_PIXELS=None
D='/workspace/gran-sasso-isometrico/data/derived/'
sat=np.asarray(Image.open(D+'gs-sat-hd.png').convert('RGB')).copy()
mask=np.asarray(Image.open(D+'gs-mask-hd.png').convert('L'))
cm=np.load('/workspace/gs-lavoro/cloudmask.npy')
H,W=mask.shape
cloud=cm>0
valid=(~cloud)&(mask==255)
src_img=np.zeros_like(sat); got=np.zeros((H,W),bool)
offs=[(0,-1000),(250,-1000),(-250,-1000),(0,-1300),(450,-850),(-450,-850),(700,-700),(0,-700),(900,-500),(-700,-500),(0,-1700),(600,-1400)]
for (dx,dy) in offs:
    s=np.roll(np.roll(sat, -dy, axis=0), -dx, axis=1)
    v=np.roll(np.roll(valid, -dy, axis=0), -dx, axis=1)
    take=cloud&(~got)&v
    src_img[take]=s[take]; got|=take
out=sat.copy(); out[cloud]=src_img[cloud]
# residui: veli chiari rimasti
mx=out.max(2).astype(int); mn=out.min(2).astype(int)
res=np.zeros((H,W),bool)
res[5600:, :4200]=((mask[5600:,:4200]==255)&(mn[5600:,:4200]>104)&((mx-mn)[5600:,:4200]<60))
res=cv2.dilate(res.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)))>0
res &= (mask==255)
print('residui', res.sum())
valid2=(~cloud)&(~res)&(mask==255)
got2=np.zeros((H,W),bool)
for (dx,dy) in offs+[(0,-500),(300,-500),(-300,-400),(0,600)]:
    s=np.roll(np.roll(out, -dy, axis=0), -dx, axis=1)
    v=np.roll(np.roll(valid2, -dy, axis=0), -dx, axis=1)
    take=res&(~got2)&v
    out[take]=s[take]; got2|=take
print('residui coperti', got2.sum())
cloudall=cloud|res
a=cv2.GaussianBlur(cloudall.astype(np.float32),(0,0),4)[...,None]
a=np.where(cloudall[...,None], 1.0, a)
r=sat.astype(np.float32)*(1-a)+out.astype(np.float32)*a
r=np.clip(r,0,255).astype(np.uint8)
Image.fromarray(r).save(D+'gs-sat-hd-ritocco.png')
Image.fromarray(r[5700:8400, 0:3400]).resize((1360,1080)).save('/workspace/gs-lavoro/nv-tex4.jpg',quality=88)
