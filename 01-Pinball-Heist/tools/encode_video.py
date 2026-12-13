import sys
import os
import glob
import shutil
import tempfile
import cv2
import numpy as np
from PIL import Image

def encode(frames_dir, out_path, width, height, fps=30):
    files = sorted(glob.glob(os.path.join(frames_dir, "frame_*.png")))
    if not files:
        raise RuntimeError(f"No frames found in {frames_dir}")

    # Use ASCII temp path for OpenCV VideoWriter on Windows
    tmp_mp4 = os.path.join(tempfile.gettempdir(), f"pbh_{width}x{height}.mp4")
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(tmp_mp4, fourcc, fps, (width, height))
    if not writer.isOpened():
        raise RuntimeError(f"Failed to open VideoWriter for {tmp_mp4}")

    written = 0
    for f in files:
        pil_img = Image.open(f).convert("RGB")
        if pil_img.size != (width, height):
            pil_img = pil_img.resize((width, height), Image.Resampling.LANCZOS)
        bgr = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
        writer.write(bgr)
        written += 1

    writer.release()
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    shutil.move(tmp_mp4, out_path)
    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    if size_mb < 0.05:
        raise RuntimeError(f"Encoded video suspiciously small: {size_mb:.3f} MB")
    print(f"[encode_video] {out_path}: {written} frames, {width}x{height} @ {fps}fps, {size_mb:.2f} MB")

if __name__ == "__main__":
    encode(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), 30)
