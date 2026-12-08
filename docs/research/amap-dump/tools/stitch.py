import sys,os,glob
from PIL import Image
T,z,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]
xs=[int(os.path.basename(os.path.dirname(p))) for p in glob.glob(f"{T}/{z}/*/*.png")]
ys=[int(os.path.basename(p)[:-4]) for p in glob.glob(f"{T}/{z}/*/*.png")]
x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys)
im=Image.new("RGB",((x1-x0+1)*256,(y1-y0+1)*256),(235,235,235))
for p in glob.glob(f"{T}/{z}/*/*.png"):
    x=int(os.path.basename(os.path.dirname(p)));y=int(os.path.basename(p)[:-4])
    im.paste(Image.open(p).convert("RGB"),((x-x0)*256,(y-y0)*256))
print(z,im.size)
im.save(out)
