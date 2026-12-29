"""Assemble two existing, clean package stages. Never traverse the development checkout."""
import argparse, hashlib, json, stat, zipfile
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument("base",type=Path)
parser.add_argument("native",type=Path)
args=parser.parse_args()
artifacts=Path(__file__).resolve().parents[1]/"artifacts"
base=args.base.resolve()
native=args.native.resolve()
assert base.parent==native.parent==artifacts and base.name.startswith("build-") and native.name.startswith("native-")
pkg=json.loads((base/"moo"/"package.json").read_text(encoding="utf-8"))
meta=json.loads((native/"packages.json").read_text(encoding="utf-8"))
assert meta['version']==pkg['version'] and set(meta['plugins'])=={"codex","claude","gemini","copilot"}
name="MOO-"+pkg["version"]
out=artifacts/"MOO.zip"
home=Path.home()
private_paths={str(home).encode(),home.as_posix().encode(),str(home).replace("\\","\\\\").encode()}
def add_entry(archive,rel,payload,executable=False):
    # Normalize timestamps and permissions independently of the build machine.
    item=zipfile.ZipInfo(name+"/"+rel)
    item.create_system=3
    item.external_attr=(stat.S_IFREG | (0o755 if executable else 0o644))<<16
    archive.writestr(item,payload,compress_type=zipfile.ZIP_DEFLATED)
def files(folder):
    for file in sorted(folder.rglob("*")):
        if file.is_symlink(): raise ValueError("unexpected symlink")
        if not file.is_file(): continue
        rel=file.relative_to(folder)
        assert not set(rel.parts).intersection({".git",".env",".tmp",".cache","jobs.json","settings.json",".DS_Store","Thumbs.db","credentials.json"})
        yield rel.as_posix(),file
with zipfile.ZipFile(out,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
    for folder in [base,native]:
        for rel,file in files(folder):
            payload=file.read_bytes()
            if "node_modules" not in file.parts and any(part in payload for part in private_paths):
                raise ValueError(f"local path in {rel}")
            add_entry(archive,rel,payload,file.suffix==".command")
    add_entry(archive,"START-HERE.md",(base/"moo"/"WORKERS.md").read_text(encoding="utf-8").replace("](CONNECT.md)","](moo/CONNECT.md)").replace("](README.md","](moo/README.md"))
with zipfile.ZipFile(out) as z:
    names=set(z.namelist())
    assert len(z.namelist())==len(names) and z.testzip() is None
    for file in ["codex/.agents/plugins/marketplace.json","claude/.claude-plugin/marketplace.json",
                 "gemini/moo/gemini-extension.json","copilot/.github/plugin/marketplace.json",
                 "moo/Start MOO.cmd","moo/Start MOO.command","moo/src/gemini-policy.toml","skills/moo/SKILL.md",
                 "moo/src/dsh-install.mjs","moo/src/dsh-policy.yml","moo/src/dsh-legacy.yml","moo/src/dsh-readonly.yml",
                 "moo/docs/media/MOO-zh.srt","moo/docs/media/MOO-en.srt","START-HERE.md"]:
        assert name+"/"+file in names, file
    assert z.getinfo(name+"/moo/Start MOO.command").external_attr >> 16 & 0o111
    print(out.name,len(names),"files",out.stat().st_size,"bytes")
digest=hashlib.sha256(out.read_bytes()).hexdigest()
out.with_suffix(".zip.sha256").write_bytes((digest+"  "+out.name+"\n").encode("ascii"))
print(digest)
