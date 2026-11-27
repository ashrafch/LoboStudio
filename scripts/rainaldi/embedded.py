"""Verify every embedded bitmap and trace its FBX channel to the owning material."""
from fbx_records import SOURCE, OUT, sections
import mmap
import hashlib
import json
import struct
from pathlib import PureWindowsPath

with SOURCE.open("rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as buf:
    tables = {r.name: r for r in sections(buf)}
    objects = {r.values(1)[0]: r for r in tables["Objects"].children() if r.count}
    links = {}
    for r in tables["Connections"].children():
        kind, child, parent, *channel = r.values(4)
        links.setdefault(child, []).append((parent, channel))
    report = []
    for ident, r in objects.items():
        if r.name != "Video":
            continue
        nodes = {n.name: n for n in r.children()}
        n = nodes["Content"]
        size, = struct.unpack_from("<I", buf, n.props+1)
        blob = buf[n.props+5:n.props+5+size]
        name = PureWindowsPath(nodes["Filename"].values()[0]).name
        dest = OUT.parent/"textures"/(hashlib.sha256(blob).hexdigest() +
                                      PureWindowsPath(name).suffix.lower())
        if dest.exists() and dest.read_bytes() != blob:
            raise ValueError("Embedded media name collision")
        dest.write_bytes(blob)
        assignments = []
        for tex, _ in links.get(ident, []):
            for mat, channel in links.get(tex, []):
                assignments.append((objects[mat].values()[1], channel))
        report.append(dict(file=name, sha256=hashlib.sha256(
            blob).hexdigest(), bytes=size, assignments=assignments))
    (OUT/"embedded.json").write_text(json.dumps(report, indent=2))
    for r in report:
        print(r["file"], r["assignments"])
