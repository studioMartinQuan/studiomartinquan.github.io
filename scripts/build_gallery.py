#!/usr/bin/env python3
"""
Studio Martin Quan - Automated Gallery Optimizer & Manifest Builder

Scans album folders in the project root, optimizes both images (WebP thumb + full)
and video clips (H.264 MP4 faststart + WebP poster) using FFmpeg, and generates
js/gallery-data.js. Also supports animated hero slides and optional hero background video.

Usage:
    python scripts/build_gallery.py
    python scripts/build_gallery.py --force
"""

from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import unicodedata
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT_DIR / "albums-config.json"
OUTPUT_GALLERY_DIR = ROOT_DIR / "assets" / "gallery"
OUTPUT_HERO_DIR = ROOT_DIR / "assets" / "hero"
OUTPUT_DATA_JS = ROOT_DIR / "js" / "gallery-data.js"
CACHE_PATH = ROOT_DIR / "assets" / "gallery" / ".build-cache.json"

IGNORED_DIRS = {
    ".git",
    ".github",
    ".vscode",
    "assets",
    "css",
    "js",
    "scripts",
    "node_modules",
    "dist",
    "build",
}

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"}
VIDEO_EXTS = {".mp4", ".mov", ".m4v", ".webm", ".mkv"}

THUMB_MAX_EDGE = 900
THUMB_QUALITY = 80
FULL_MAX_EDGE = 1800
FULL_QUALITY = 84
VIDEO_MAX_EDGE = 1280
VIDEO_CRF = 24


def slugify(text: str) -> str:
    text = text.replace("đ", "d").replace("Đ", "d")
    normalized = unicodedata.normalize("NFKD", text)
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", ascii_text).strip("-").lower()
    return slug or "album"


def get_exif_orientation(path: Path) -> int:
    """Read JPEG EXIF orientation tag (1-8) without external Python packages."""
    try:
        with path.open("rb") as f:
            data = f.read(65536)
        if data[:2] != b"\xff\xd8":
            return 1
        idx = 2
        while idx < len(data) - 4:
            if data[idx] != 0xFF:
                break
            marker = data[idx + 1]
            length = struct.unpack(">H", data[idx + 2 : idx + 4])[0]
            if marker == 0xE1 and data[idx + 4 : idx + 10] == b"Exif\x00\x00":
                tiff = data[idx + 10 : idx + 2 + length]
                endian = "<" if tiff[:2] == b"II" else ">"
                ifd_off = struct.unpack(endian + "I", tiff[4:8])[0]
                count = struct.unpack(endian + "H", tiff[ifd_off : ifd_off + 2])[0]
                for i in range(count):
                    ent = tiff[ifd_off + 2 + i * 12 : ifd_off + 14 + i * 12]
                    tag = struct.unpack(endian + "H", ent[:2])[0]
                    if tag == 0x0112:
                        return struct.unpack(endian + "H", ent[8:10])[0]
            idx += 2 + length
    except Exception:
        pass
    return 1


def orientation_filter(orientation: int) -> str | None:
    mapping = {
        2: "hflip",
        3: "hflip,vflip",
        4: "vflip",
        5: "transpose=0",
        6: "transpose=1",
        7: "transpose=3",
        8: "transpose=2",
    }
    return mapping.get(orientation)


def probe_media(path: Path) -> tuple[int, int, float]:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height:format=duration",
            "-of",
            "json",
            str(path),
        ],
        text=True,
    )
    parsed = json.loads(out)
    stream = parsed.get("streams", [{}])[0]
    w = int(stream.get("width", 1200))
    h = int(stream.get("height", 1800))
    dur_raw = parsed.get("format", {}).get("duration")
    duration = float(dur_raw) if dur_raw not in (None, "N/A") else 0.0
    return w, h, duration


def format_duration(seconds: float) -> str:
    sec = max(1, int(round(seconds)))
    m, s = divmod(sec, 60)
    return f"{m}:{s:02d}"


def encode_webp(src: Path, dst: Path, max_edge: int, quality: int, orientation: int) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    filters = []
    orient_vf = orientation_filter(orientation)
    if orient_vf:
        filters.append(orient_vf)
    filters.append(
        f"scale='if(gte(iw,ih),min({max_edge},iw),-2)':'if(gte(iw,ih),-2,min({max_edge},ih))':flags=lanczos"
    )
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-i",
        str(src),
        "-vf",
        ",".join(filters),
        "-c:v",
        "libwebp",
        "-quality",
        str(quality),
        "-compression_level",
        "5",
        "-preset",
        "photo",
        "-frames:v",
        "1",
        str(dst),
    ]
    subprocess.run(cmd, check=True)


def encode_video(src: Path, video_dst: Path, poster_dst: Path, max_edge: int, muted: bool = False) -> None:
    video_dst.parent.mkdir(parents=True, exist_ok=True)
    poster_dst.parent.mkdir(parents=True, exist_ok=True)
    scale_vf = (
        f"scale='if(gte(iw,ih),min({max_edge},iw),-2)':'if(gte(iw,ih),-2,min({max_edge},ih))':flags=lanczos,"
        "pad=ceil(iw/2)*2:ceil(ih/2)*2"
    )
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-i",
        str(src),
        "-vf",
        scale_vf,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        str(VIDEO_CRF),
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
    ]
    if muted:
        cmd.append("-an")
    else:
        cmd.extend(["-c:a", "aac", "-b:a", "128k"])
    cmd.append(str(video_dst))
    subprocess.run(cmd, check=True)

    # Extract crisp WebP poster frame from 0.5s (fallback to first frame)
    poster_vf = (
        f"scale='if(gte(iw,ih),min({THUMB_MAX_EDGE},iw),-2)':'if(gte(iw,ih),-2,min({THUMB_MAX_EDGE},ih))':flags=lanczos"
    )
    poster_cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-ss",
        "0.5",
        "-i",
        str(video_dst),
        "-vf",
        poster_vf,
        "-c:v",
        "libwebp",
        "-quality",
        str(THUMB_QUALITY),
        "-frames:v",
        "1",
        str(poster_dst),
    ]
    res = subprocess.run(poster_cmd)
    if res.returncode != 0 or not poster_dst.exists() or poster_dst.stat().st_size == 0:
        poster_cmd[4:6] = ["-ss", "0"]
        subprocess.run(poster_cmd, check=True)


def source_signature(src: Path, media_type: str) -> str:
    st = src.stat()
    raw = (
        f"{media_type}|{src.name}|{st.st_size}|{int(st.st_mtime)}|"
        f"{THUMB_MAX_EDGE}|{FULL_MAX_EDGE}|{THUMB_QUALITY}|{FULL_QUALITY}|{VIDEO_MAX_EDGE}|{VIDEO_CRF}"
    )
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]


def process_one(task: dict) -> dict:
    src: Path = task["src"]
    media_type: str = task["type"]
    thumb_dst: Path = task["thumb_dst"]
    full_dst: Path = task["full_dst"]
    sig: str = task["sig"]
    cached: dict | None = task["cached"]
    force: bool = task["force"]

    if (
        not force
        and cached
        and cached.get("sig") == sig
        and thumb_dst.exists()
        and full_dst.exists()
    ):
        return {
            **task,
            "width": cached["width"],
            "height": cached["height"],
            "duration": cached.get("duration", ""),
            "thumb_bytes": thumb_dst.stat().st_size,
            "full_bytes": full_dst.stat().st_size,
            "rebuilt": False,
        }

    if media_type == "video":
        encode_video(src, full_dst, thumb_dst, VIDEO_MAX_EDGE, muted=False)
        width, height, dur_sec = probe_media(full_dst)
        duration = format_duration(dur_sec)
    else:
        orientation = get_exif_orientation(src)
        encode_webp(src, thumb_dst, THUMB_MAX_EDGE, THUMB_QUALITY, orientation)
        encode_webp(src, full_dst, FULL_MAX_EDGE, FULL_QUALITY, orientation)
        width, height, _ = probe_media(full_dst)
        duration = ""

    return {
        **task,
        "width": width,
        "height": height,
        "duration": duration,
        "thumb_bytes": thumb_dst.stat().st_size,
        "full_bytes": full_dst.stat().st_size,
        "rebuilt": True,
    }


def load_config() -> dict:
    if CONFIG_PATH.exists():
        with CONFIG_PATH.open("r", encoding="utf-8") as f:
            return json.load(f)
    return {"site": {}, "hero": {}, "albums": {}}


def load_cache() -> dict:
    if CACHE_PATH.exists():
        try:
            with CACHE_PATH.open("r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}


def build_hero_video(hero_cfg: dict, cache: dict, new_cache: dict, force: bool) -> dict | None:
    video_rel = (hero_cfg.get("videoFile") or "").strip()
    if not video_rel:
        # Also auto-detect root hero.mp4 / hero.mov if present
        for cand in ("hero.mp4", "hero.mov", "banner.mp4", "banner.mov"):
            if (ROOT_DIR / cand).is_file():
                video_rel = cand
                break
    if not video_rel:
        return None

    src = (ROOT_DIR / video_rel).resolve()
    if not src.is_file():
        return None

    video_dst = OUTPUT_HERO_DIR / "hero.mp4"
    poster_dst = OUTPUT_HERO_DIR / "hero-poster.webp"
    sig = source_signature(src, "hero-video")
    cached = cache.get("__hero_video__")

    if force or not cached or cached.get("sig") != sig or not video_dst.exists() or not poster_dst.exists():
        print(f"Encoding hero background video from {video_rel}...")
        encode_video(src, video_dst, poster_dst, max_edge=1600, muted=True)

    new_cache["__hero_video__"] = {"sig": sig}
    return {
        "src": "assets/hero/hero.mp4",
        "poster": "assets/hero/hero-poster.webp",
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Optimize portfolio images/videos and build gallery-data.js")
    parser.add_argument("--force", action="store_true", help="Re-encode all media regardless of cache")
    args = parser.parse_args()

    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        print("ERROR: ffmpeg / ffprobe not found in PATH.", file=sys.stderr)
        return 1

    config = load_config()
    albums_cfg: dict = config.get("albums", {})
    cache = load_cache()
    OUTPUT_GALLERY_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DATA_JS.parent.mkdir(parents=True, exist_ok=True)

    # Discover album folders in root
    discovered_folders = []
    for entry in sorted(ROOT_DIR.iterdir(), key=lambda p: p.name.lower()):
        if not entry.is_dir():
            continue
        if entry.name.startswith(".") or entry.name in IGNORED_DIRS:
            continue
        meta = albums_cfg.get(entry.name, {})
        if meta.get("hidden"):
            continue
        media_files = sorted(
            [
                p
                for p in entry.iterdir()
                if p.is_file() and p.suffix.lower() in (IMAGE_EXTS | VIDEO_EXTS)
            ],
            key=lambda p: p.name.lower(),
        )
        if not media_files:
            continue
        discovered_folders.append((entry, media_files, meta))

    discovered_folders.sort(key=lambda item: (item[2].get("order", 999), item[0].name.lower()))

    tasks = []
    active_slugs = set()
    used_slugs = set()
    album_stubs = []

    for folder, media_files, meta in discovered_folders:
        base_slug = slugify(folder.name)
        slug = base_slug
        counter = 2
        while slug in used_slugs:
            slug = f"{base_slug}-{counter}"
            counter += 1
        used_slugs.add(slug)
        active_slugs.add(slug)

        album_stub = {
            "id": slug,
            "folder": folder.name,
            "title": meta.get("title") or folder.name,
            "category": meta.get("category") or "Studio",
            "tag": meta.get("tag") or meta.get("category") or "Studio",
            "coverIndex": meta.get("coverIndex", 0),
        }
        album_stubs.append(album_stub)

        for idx, media_path in enumerate(media_files, start=1):
            is_video = media_path.suffix.lower() in VIDEO_EXTS
            media_type = "video" if is_video else "image"
            thumb_name = f"{idx:02d}.webp"
            full_name = f"{idx:02d}.mp4" if is_video else f"{idx:02d}.webp"
            thumb_dst = OUTPUT_GALLERY_DIR / slug / "thumb" / thumb_name
            full_dst = OUTPUT_GALLERY_DIR / slug / ("video" if is_video else "full") / full_name
            full_rel = f"assets/gallery/{slug}/{'video' if is_video else 'full'}/{full_name}"
            cache_key = f"{slug}/{media_type}/{full_name}"

            tasks.append(
                {
                    "album_id": slug,
                    "album_folder": folder.name,
                    "index": idx - 1,
                    "type": media_type,
                    "src": media_path,
                    "thumb_dst": thumb_dst,
                    "full_dst": full_dst,
                    "thumb_rel": f"assets/gallery/{slug}/thumb/{thumb_name}",
                    "full_rel": full_rel,
                    "cache_key": cache_key,
                    "sig": source_signature(media_path, media_type),
                    "cached": cache.get(cache_key),
                    "force": args.force,
                }
            )

    print(f"Found {len(album_stubs)} albums and {len(tasks)} media items. Processing...")

    results = []
    max_workers = min(6, max(2, (os.cpu_count() or 4)))
    with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as pool:
        futures = [pool.submit(process_one, t) for t in tasks]
        for done_count, fut in enumerate(concurrent.futures.as_completed(futures), start=1):
            res = fut.result()
            results.append(res)
            status = "built" if res["rebuilt"] else "cached"
            kind = f"video {res['duration']}" if res["type"] == "video" else "img"
            print(
                f"  [{done_count:02d}/{len(tasks):02d}] {res['album_id']}/{res['full_dst'].name} "
                f"({kind}, {res['width']}x{res['height']}, thumb={res['thumb_bytes']//1024}KB, full={res['full_bytes']//1024}KB) [{status}]"
            )

    # Remove stale gallery subdirectories & files
    expected_files = set()
    for r in results:
        expected_files.add(r["thumb_dst"].resolve())
        expected_files.add(r["full_dst"].resolve())

    for sub in list(OUTPUT_GALLERY_DIR.iterdir()):
        if sub.is_dir() and sub.name not in active_slugs:
            shutil.rmtree(sub)
        elif sub.is_dir():
            for f in list(sub.rglob("*.webp")) + list(sub.rglob("*.mp4")):
                if f.resolve() not in expected_files:
                    f.unlink()

    # Assemble album data & new cache
    results_by_album: dict[str, list[dict]] = {}
    new_cache = {}
    total_src_bytes = 0
    total_out_bytes = 0

    for r in results:
        results_by_album.setdefault(r["album_id"], []).append(r)
        new_cache[r["cache_key"]] = {
            "sig": r["sig"],
            "width": r["width"],
            "height": r["height"],
            "duration": r["duration"],
        }
        total_src_bytes += r["src"].stat().st_size
        total_out_bytes += r["thumb_bytes"] + r["full_bytes"]

    albums_output = []
    albums_by_folder: dict[str, dict] = {}

    for stub in album_stubs:
        items = sorted(results_by_album.get(stub["id"], []), key=lambda x: x["index"])
        photos = [
            {
                "id": f"{stub['id']}-{i + 1:02d}",
                "type": item["type"],
                "thumb": item["thumb_rel"],
                "full": item["full_rel"],
                "duration": item["duration"],
                "w": item["width"],
                "h": item["height"],
                "albumId": stub["id"],
                "albumTitle": stub["title"],
                "category": stub["category"],
                "tag": stub["tag"],
            }
            for i, item in enumerate(items)
        ]
        cover_idx = min(max(0, int(stub["coverIndex"])), len(photos) - 1) if photos else 0
        video_count = sum(1 for p in photos if p["type"] == "video")
        album_entry = {
            "id": stub["id"],
            "folder": stub["folder"],
            "title": stub["title"],
            "category": stub["category"],
            "tag": stub["tag"],
            "count": len(photos),
            "videoCount": video_count,
            "cover": photos[cover_idx]["thumb"] if photos else "",
            "coverFull": photos[cover_idx]["full"] if photos else "",
            "photos": photos,
        }
        albums_output.append(album_entry)
        albums_by_folder[stub["folder"]] = album_entry

    # Build animated hero slides list (and optional hero background video)
    hero_cfg = config.get("hero", {})
    hero_video = build_hero_video(hero_cfg, cache, new_cache, args.force)
    hero_slides = []

    for s in hero_cfg.get("slides", []):
        alb = albums_by_folder.get(s.get("albumFolder", ""))
        if not alb:
            continue
        image_photos = [p for p in alb["photos"] if p["type"] == "image"]
        if not image_photos:
            continue
        idx = min(max(0, int(s.get("imageIndex", 0))), len(image_photos) - 1)
        chosen = image_photos[idx]
        hero_slides.append(
            {
                "src": chosen["full"],
                "title": alb["title"],
                "tag": alb["tag"],
                "category": alb["category"],
                "position": s.get("position", "center 18%"),
            }
        )

    if not hero_slides:
        for alb in albums_output[:5]:
            img = next((p for p in alb["photos"] if p["type"] == "image"), None)
            if img:
                hero_slides.append(
                    {
                        "src": img["full"],
                        "title": alb["title"],
                        "tag": alb["tag"],
                        "category": alb["category"],
                        "position": "center 18%",
                    }
                )

    manifest = {
        "site": config.get("site", {}),
        "hero": {
            "intervalMs": int(hero_cfg.get("intervalMs", 5500)),
            "video": hero_video,
            "slides": hero_slides,
        },
        "heroImage": hero_slides[0]["src"] if hero_slides else "",
        "totalPhotos": len(results),
        "totalVideos": sum(1 for r in results if r["type"] == "video"),
        "totalAlbums": len(albums_output),
        "albums": albums_output,
    }

    with CACHE_PATH.open("w", encoding="utf-8") as f:
        json.dump(new_cache, f, indent=2, ensure_ascii=False)

    js_content = (
        "// Auto-generated by scripts/build_gallery.py — do not edit manually.\n"
        "// Add/update album folders (photos or videos) and run update-gallery.bat to refresh.\n"
        f"window.STUDIO_GALLERY = {json.dumps(manifest, indent=2, ensure_ascii=False)};\n"
    )
    with OUTPUT_DATA_JS.open("w", encoding="utf-8") as f:
        f.write(js_content)

    src_mb = total_src_bytes / (1024 * 1024)
    out_mb = total_out_bytes / (1024 * 1024)
    savings = (1 - (total_out_bytes / total_src_bytes)) * 100 if total_src_bytes else 0
    print(
        f"\nDone! {len(albums_output)} albums, {len(results)} items optimized.\n"
        f"Original size: {src_mb:.1f} MB -> Web optimized: {out_mb:.1f} MB ({savings:.1f}% smaller)\n"
        f"Hero slides: {len(hero_slides)} | Manifest written to: {OUTPUT_DATA_JS.relative_to(ROOT_DIR)}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
