"""Reject EXIF in repository images without printing the metadata itself."""

import argparse
import os
from pathlib import Path
import subprocess
import sys

from PIL import Image

EXTENSIONS = {
    ".avif", ".bmp", ".gif", ".heic", ".heif", ".ico", ".jfif", ".jpe",
    ".jpeg", ".jpg", ".jxl", ".png", ".apng", ".tif", ".tiff", ".webp",
}


def image_paths(directory):
    if directory:
        if not directory.is_dir():
            raise SystemExit(f"Missing image directory: {directory}")
        paths = (p for p in directory.rglob("*") if p.is_file())
    else:
        names = subprocess.check_output(
            ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"]
        )
        paths = (Path(os.fsdecode(name)) for name in names.split(b"\0") if name)
    return [p for p in paths if p.suffix.lower() in EXTENSIONS]


def check(path):
    if path.is_symlink():
        return "image symlink cannot be checked safely"
    try:
        with Image.open(path) as image:
            # PNG metadata can follow the pixel data. Read through the end.
            if image.format == "PNG":
                image.load()
            if "exif" in image.info or image.getexif():
                return "EXIF found"
            xmp = image.info.get("xmp", b"")
            if b"ns.adobe.com/exif/" in xmp:
                return "EXIF in XMP found"
    except Exception:
        # Unsupported and malformed files must not silently pass the gate.
        return "cannot inspect image (invalid or unsupported format)"
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", nargs="?", type=Path,
                        help="Scan this directory instead of Git files")
    paths = image_paths(parser.parse_args().directory)
    if not paths:
        raise SystemExit("No images found. Check the working directory.")
    failed = 0
    for path in paths:
        problem = check(path)
        if problem:
            print(f"{problem}: {str(path)!r}", file=sys.stderr)
            failed += 1
    print(f"Checked {len(paths)} images, {failed} failed.")
    return int(failed > 0)


if __name__ == "__main__":
    sys.exit(main())
