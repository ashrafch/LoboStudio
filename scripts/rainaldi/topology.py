import hashlib
from collections import Counter
import zlib
import numpy as np
from fbx_records import SOURCE, OUT, sections, mmap, struct
import json


def array(rec):
    count, encoding, length = struct.unpack_from("<III", rec.buf, rec.props+1)
    payload = rec.buf[rec.props+13:rec.props+13+length]
    return zlib.decompress(payload) if encoding else payload


total = duplicate_indices = zero_area = repeated_faces = 0
fingerprints = Counter()
with SOURCE.open("rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as buf:
    for rec in next(s for s in sections(buf) if s.name == "Objects").children():
        if rec.name != "Geometry":
            continue
        fields = {r.name: r for r in rec.children()}
        coords = array(fields["Vertices"])
        indices = array(fields["PolygonVertexIndex"])
        fingerprints[hashlib.sha256(coords+indices).digest()] += 1
        pos = np.frombuffer(coords, dtype="<f8").reshape(-1, 3)
        idx = np.frombuffer(indices, dtype="<i4").reshape(-1, 3).copy()
        assert (idx[:, 2] < 0).all()
        idx[:, 2] = ~idx[:, 2]
        total += len(idx)
        duplicate_indices += int(np.count_nonzero((idx[:, 0] == idx[:, 1])
                                 | (idx[:, 1] == idx[:, 2]) | (idx[:, 2] == idx[:, 0])))
        valid = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 2] != idx[:, 0])]
        repeated_faces += len(valid)-len(np.unique(np.sort(valid, axis=1), axis=0))
        p = pos[idx]
        zero_area += int(np.count_nonzero(
            np.all(np.cross(p[:, 1]-p[:, 0], p[:, 2]-p[:, 0]) == 0, axis=1)))
summary = dict(faces=total, repeated_vertex_index=duplicate_indices, zero_area=zero_area, duplicate_faces_after_invalid_indices=repeated_faces,
               unique_local_geometry=len(fingerprints), duplicate_geometry=sum(v-1 for v in fingerprints.values()))
print(summary)
(OUT/"fbx-topology.json").write_text(json.dumps(summary))
