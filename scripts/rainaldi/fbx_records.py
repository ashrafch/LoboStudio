"""Read FBX 7700 records without inflating vertex buffers."""
import mmap
import struct
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "assets/3d-building/original/261119_Rainaldi_3D.fbx"
OUT = ROOT / "assets/3d-building/processed"
HEADER = struct.Struct("<QQQB")


class Record:
    def __init__(self, buf, start):
        self.buf = buf
        self.start = start
        self.end, self.count, size, length = HEADER.unpack_from(buf, start)
        self.name = buf[start + 25:start + 25 + length].decode()
        self.props = start + 25 + length
        self.body = self.props + size

    def children(self):
        pos = self.body
        while pos + 25 <= self.end:
            child = Record(self.buf, pos)
            if not child.end:
                break
            yield child
            pos = child.end

    def values(self, limit=3):
        pos = self.props
        result = []
        for _ in range(min(limit, self.count)):
            tag = chr(self.buf[pos])
            pos += 1
            if tag in "SR":
                size, = struct.unpack_from("<I", self.buf, pos)
                pos += 4
                value = self.buf[pos:pos + size].split(b"\x00")[0].decode(errors="replace")
            else:
                fmt = {"L": "q", "I": "i", "D": "d", "F": "f", "C": "?", "Y": "h"}[tag]
                value, = struct.unpack_from("<" + fmt, self.buf, pos)
                size = struct.calcsize(fmt)
            result.append(value)
            pos += size
        return result


def sections(buf):
    assert struct.unpack_from("<I", buf, 23)[0] == 7700
    pos = 27
    while True:
        rec = Record(buf, pos)
        if not rec.end:
            break
        yield rec
        pos = rec.end


if __name__ == "__main__":
    with SOURCE.open("rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as buf:
        top = {r.name: r for r in sections(buf)}
        objects = {r.values(1)[0]: r for r in top["Objects"].children() if r.count}
        models = {i: r.values()[1:] for i, r in objects.items() if r.name == "Model"}
        parents = {}
        for r in top["Connections"].children():
            kind, child, parent = r.values()
            if kind == "OO" and child in models:
                parents[child] = parent
        names = Counter()
        lineage = Counter()
        for i, (name, kind) in models.items():
            if kind != "Mesh":
                continue
            path = [name]
            while parents.get(i) in models:
                i = parents[i]
                path.append(models[i][0])
            names[path[-1]] += 1
            lineage[tuple(reversed(path[-3:]))] += 1
        print(names.most_common(22), lineage.most_common(55))
