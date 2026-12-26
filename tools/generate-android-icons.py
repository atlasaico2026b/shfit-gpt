#!/usr/bin/env python3
"""Generate Android launcher icon densities from the exact in-app ATLAS logo."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "design" / "icons" / "atlas-shift-logo.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

if not SOURCE.is_file():
    raise SystemExit(f"Launcher source logo not found: {SOURCE}")

logo = Image.open(SOURCE).convert("RGBA")
# Remove only fully transparent margins; retain all visible artwork and colors.
alpha = logo.getchannel("A")
bbox = alpha.getbbox()
if bbox:
    logo = logo.crop(bbox)

def render(size: int, foreground: bool = False) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0) if foreground else (255, 255, 255, 255))
    # Keep the adaptive foreground inside Android's central safe zone.
    ratio = 0.66 if foreground else 0.76
    artwork = logo.copy()
    artwork.thumbnail((int(size * ratio), int(size * ratio)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(artwork, ((size - artwork.width) // 2, (size - artwork.height) // 2))
    return canvas

densities = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}
for density, size in densities.items():
    folder = RES / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    icon = render(size)
    icon.save(folder / "ic_launcher.png", optimize=True)
    icon.save(folder / "ic_launcher_round.png", optimize=True)

drawable = RES / "drawable-nodpi"
drawable.mkdir(parents=True, exist_ok=True)
render(432, foreground=True).save(drawable / "ic_launcher.png", optimize=True)

print(f"Generated launcher icons from {SOURCE.relative_to(ROOT)}")
for density, size in densities.items():
    print(f"  {density}: {size}x{size}")
print("  adaptive foreground: 432x432")
