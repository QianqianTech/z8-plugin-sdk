"""Build the source ZIP expected by the Z8 community submission API."""
import argparse
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

LIMIT = 3 * 1024 * 1024
ENTRY_LIMIT = 4 * 1024 * 1024
NAME = re.compile(r"[a-z0-9][a-z0-9-]{0,63}")
RESOURCE = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?")
WINDOWS_DEVICE = re.compile(r"(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)", re.I)
EXTENSIONS = {".html", ".css", ".js", ".mjs", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".ico", ".woff", ".woff2", ".ttf"}
MANIFEST = ".aiagent-plugin/plugin.json"


def package(source, destination, author):
    manifest_path = source / MANIFEST
    if manifest_path.is_symlink() or (source / ".aiagent-plugin").is_symlink():
        raise ValueError("The plugin manifest must be a regular file in the source folder.")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    name, version = manifest["name"], manifest["version"]
    if not NAME.fullmatch(name) or name.startswith("z8-") or name in {"aicad", "stock-analysis", "threejs"}:
        raise ValueError("Choose an independent plugin name using lowercase letters, digits and hyphens.")
    market = {"name": "z8-community", "owner": {"name": author},
              "plugins": [{"name": name, "version": version, "source": f"./{name}"}]}
    files = {f"{name}/{MANIFEST}": manifest_path}
    web = source / "web"
    if not web.is_dir() or web.is_symlink():
        raise ValueError("The plugin needs a regular web directory.")
    for path in sorted(web.rglob("*")):
        if path.is_symlink():
            raise ValueError(f"Symlinks are not supported: {path.relative_to(source)}")
        relative = path.relative_to(source)
        if any(not RESOURCE.fullmatch(part) or WINDOWS_DEVICE.match(part) for part in relative.parts):
            raise ValueError(f"Path is incompatible with Windows: {relative}")
        if path.is_dir():
            continue
        archive_path = f"{name}/{relative.as_posix()}"
        if not path.is_file() or path.suffix.lower() not in EXTENSIONS or len(archive_path) > 180:
            raise ValueError(f"Unsupported page asset: {relative}")
        files[archive_path] = path
    for optional in ("README.md", "LICENSE"):
        path = source / optional
        if path.is_file() and not path.is_symlink():
            files[f"{name}/{optional}"] = path
    sizes = [path.stat().st_size for path in files.values()]
    if len(files) >= 1024 or max(sizes) > ENTRY_LIMIT or sum(sizes) > 31 * 1024 * 1024:
        raise ValueError("Plugin files exceed the expanded ZIP limits.")
    if len({path.lower() for path in files}) != len(files):
        raise ValueError("ZIP paths must be unique on case-insensitive filesystems.")
    for page in manifest["desktopPages"]:
        if f"{name}/{page['entry']}" not in files:
            raise ValueError(f"Page entry is missing: {page['entry']}")
    if not author.strip() or len(author.encode("utf-8")) > 120:
        raise ValueError("The author name must be 1–120 UTF-8 bytes.")
    with destination.open("xb") as output:
        try:
            with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
                archive.writestr(".aiagent-plugin/marketplace.json", json.dumps(market, ensure_ascii=False))
                for filename, file in files.items():
                    entry = ZipInfo(filename)
                    entry.compress_type = ZIP_DEFLATED
                    archive.writestr(entry, file.read_bytes())
            if output.tell() > LIMIT:
                raise ValueError("The compressed ZIP exceeds 3 MiB.")
        except BaseException:
            output.close()
            destination.unlink()
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--author", required=True)
    args = parser.parse_args()
    try:
        package(args.source, args.output, args.author)
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"Packaging failed: {error}\n")
    print(args.output)
