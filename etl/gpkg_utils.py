"""Pure-Python GeoPackage (WKB) to GeoJSON parser with coordinate rounding."""

import struct
from typing import Any


def _round_coords(coords: Any, precision: int = 5) -> Any:
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], precision), round(coords[1], precision)]
    return [_round_coords(c, precision) for c in coords]


def _parse_wkb_geom(buf: bytes, offset: int) -> tuple[dict[str, Any], int]:
    byte_order = buf[offset]
    endian = "<" if byte_order == 1 else ">"
    wkb_type = struct.unpack_from(f"{endian}I", buf, offset + 1)[0]
    offset += 5

    # Strip Z/M/SRID flags if present (ISO/EWKB)
    has_srid = bool(wkb_type & 0x20000000)
    base_type = wkb_type & 0xFF
    if has_srid:
        offset += 4

    has_z = bool(wkb_type & 0x80000000) or (1000 <= wkb_type < 2000) or (3000 <= wkb_type < 4000)
    has_m = bool(wkb_type & 0x40000000) or (2000 <= wkb_type < 3000) or (3000 <= wkb_type < 4000)
    dims = 2 + (1 if has_z else 0) + (1 if has_m else 0)
    pt_fmt = f"{endian}{'d' * dims}"
    pt_size = 8 * dims

    if base_type == 1:  # Point
        vals = struct.unpack_from(pt_fmt, buf, offset)
        return {"type": "Point", "coordinates": [vals[0], vals[1]]}, offset + pt_size

    if base_type == 2:  # LineString
        n_pts = struct.unpack_from(f"{endian}I", buf, offset)[0]
        offset += 4
        pts = []
        for _ in range(n_pts):
            vals = struct.unpack_from(pt_fmt, buf, offset)
            pts.append([vals[0], vals[1]])
            offset += pt_size
        return {"type": "LineString", "coordinates": pts}, offset

    if base_type == 3:  # Polygon
        n_rings = struct.unpack_from(f"{endian}I", buf, offset)[0]
        offset += 4
        rings = []
        for _ in range(n_rings):
            n_pts = struct.unpack_from(f"{endian}I", buf, offset)[0]
            offset += 4
            ring = []
            for _ in range(n_pts):
                vals = struct.unpack_from(pt_fmt, buf, offset)
                ring.append([vals[0], vals[1]])
                offset += pt_size
            rings.append(ring)
        return {"type": "Polygon", "coordinates": rings}, offset

    if base_type in (4, 5, 6):  # MultiPoint, MultiLineString, MultiPolygon
        n_geoms = struct.unpack_from(f"{endian}I", buf, offset)[0]
        offset += 4
        geoms = []
        for _ in range(n_geoms):
            g, offset = _parse_wkb_geom(buf, offset)
            geoms.append(g["coordinates"])
        type_map = {4: "MultiPoint", 5: "MultiLineString", 6: "MultiPolygon"}
        return {"type": type_map[base_type], "coordinates": geoms}, offset

    raise ValueError(f"Unsupported WKB geometry type: {wkb_type} (base {base_type})")


def gpkg_blob_to_geojson(blob: bytes, precision: int = 5) -> dict[str, Any]:
    """Decode a GeoPackage Geometry Binary blob into a GeoJSON geometry dict."""
    if blob[:2] != b"GP":
        raise ValueError("Invalid GeoPackage geometry header")
    flags = blob[3]
    envelope_indicator = (flags >> 1) & 0x07
    envelope_sizes = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}
    wkb_offset = 8 + envelope_sizes[envelope_indicator]
    geom, _ = _parse_wkb_geom(blob, wkb_offset)
    geom["coordinates"] = _round_coords(geom["coordinates"], precision)
    return geom
