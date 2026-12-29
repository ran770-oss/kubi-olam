import { PHOTO_BASE, registerPhotoBlock } from "./blocks.js";

export async function loadPhotoManifest() {
  try {
    const res = await fetch("./photos/photos.json", { cache: "no-cache" });
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : Array.isArray(data?.photos) ? data.photos : [];
    return list.filter((item) => item && item.id && item.file);
  } catch {
    return [];
  }
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function loadPhotoBlocks() {
  const manifest = await loadPhotoManifest();
  const photos = [];
  for (let i = 0; i < manifest.length; i++) {
    const entry = manifest[i];
    const file = String(entry.file).replace(/^\/+/, "");
    const img = await loadImage(`./photos/${file}`);
    if (!img) continue;
    const id = PHOTO_BASE + photos.length;
    const name = entry.name || entry.id;
    registerPhotoBlock(id, name);
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, 64, 64);
    photos.push({
      id,
      key: String(entry.id),
      name,
      file,
      canvas,
      icon: canvas.toDataURL(),
    });
  }
  return photos;
}
