"""Copy everything that belongs in the public GitHub repository into upload/ – e.g. to move it to another computer.

Usage: python export_upload.py
The selection follows .gitignore (the organiser's files, Python caches and upload/ itself stay out) and is computed by
git, so it is exactly what `git add .` in the project folder would commit. Files in upload/ are overwritten; files there
that no longer belong to the selection are only listed, never deleted, and a git repository inside upload/ is left alone.
"""
import os
import shutil
import subprocess
import tempfile

from common import BASE

TARGET = os.path.join(BASE, "upload")


def publish_files():
    """Paths (relative, with /) of all files git would commit in BASE; global git excludes of this machine are ignored."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        no_excludes = os.path.join(tmp, "no-global-excludes")
        open(no_excludes, "w").close()
        git_dir = os.path.join(tmp, "repo", ".git")
        subprocess.run(["git", "init", "-q", os.path.dirname(git_dir)], check=True)
        out = subprocess.run(["git", "-c", f"core.excludesFile={no_excludes}", "--git-dir", git_dir, "--work-tree", BASE,
                              "ls-files", "--others", "--exclude-standard", "-z"],
                             cwd=BASE, check=True, capture_output=True).stdout
    return sorted(p for p in out.decode("utf8").split("\0") if p)


def main():
    files = publish_files()
    for rel in files:
        dst = os.path.join(TARGET, *rel.split("/"))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(os.path.join(BASE, *rel.split("/")), dst)
    wanted, stale = set(files), []
    for root, dirs, names in os.walk(TARGET):
        dirs[:] = [d for d in dirs if d != ".git"]
        stale += [rel for rel in (os.path.relpath(os.path.join(root, n), TARGET).replace(os.sep, "/") for n in names)
                  if rel not in wanted]
    size = sum(os.path.getsize(os.path.join(TARGET, *f.split("/"))) for f in files)
    print(f"copied {len(files)} files ({size / 1e6:.1f} MB) to {TARGET}")
    for rel in sorted(stale):
        print("  no longer part of the upload (delete it if not needed):", rel)


if __name__ == "__main__":
    main()
