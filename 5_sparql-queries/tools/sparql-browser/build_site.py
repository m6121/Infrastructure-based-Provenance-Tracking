#!/usr/bin/env python3
"""Build the static SPARQL browser site (e.g. for GitHub Pages).

The script collects
  * all SPARQL queries below ``5_sparql-queries/`` and
  * all RDF data files (JSON-LD RO-Crate metadata and Turtle) below the
    ``data/`` folders of the numbered pipeline components
and copies them, together with the web app in this folder, into an output
directory (default: ``_site``). A ``manifest.json`` lists what was found so
that the page knows which queries to show and which files to load.

Usage (from the repository root):

    python3 5_sparql-queries/tools/sparql-browser/build_site.py   # writes ./_site
    python3 -m http.server --directory _site 8000                 # open http://localhost:8000
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]  # <repo>/5_sparql-queries/tools/sparql-browser

QUERY_DIR = "5_sparql-queries"
QUERY_SUFFIXES = {".sparql", ".rq"}

# Folders of the pipeline components (e.g. "1_lab-notebook-export_wp").
COMPONENT_RE = re.compile(r"^\d+_")
# RDF files that are picked up inside a component's data/ folder.
JSONLD_NAMES = {"ro-crate-metadata.json", "ro-crate-metadata.jsonld"}
JSONLD_SUFFIXES = {".jsonld"}
TURTLE_SUFFIXES = {".ttl"}

# Base IRIs for files whose relative IRIs would otherwise be resolved against
# the URL the file is served from. JSON-LD files that define "@base" in their
# context do not need an entry here.
BASE_IRIS = {
    # output.ttl uses relative IRIs such as
    # <semantic_eln_export/transformed/ro-crate_1021/Data/...csv>. In the
    # Jupyter RO-Crate the same files are resolved against the notebook IRI,
    # so resolving them the same way lets queries join both graphs.
    "3_data-analysis-export_dp/data/output.ttl":
        "https://eln-provenance.elaine.uni-rostock.de/jupyter/CA-Imaging-Stimulation-Analysis.ipynb/",
}

APP_FILES = ["index.html", "app.js", "style.css", "vendor/rdf-bundle.min.js"]


def find_queries(repo: Path) -> list[dict]:
    root = repo / QUERY_DIR
    queries = []
    # Sort by folder first so that each folder forms one group in the list.
    paths = sorted(root.rglob("*"), key=lambda p: (p.parent.relative_to(root).as_posix(), p.name))
    for path in paths:
        if (root / "tools") in path.parents:
            continue
        if path.is_file() and path.suffix in QUERY_SUFFIXES:
            rel = path.relative_to(repo).as_posix()
            group = path.parent.relative_to(root).as_posix()
            queries.append({
                "path": rel,
                "name": path.stem,
                "group": group,
            })
    return queries


def find_data(repo: Path) -> list[dict]:
    data = []
    for comp in sorted(p for p in repo.iterdir() if p.is_dir()):
        if not COMPONENT_RE.match(comp.name) or comp.name == QUERY_DIR:
            continue
        data_dir = comp / "data"
        if not data_dir.is_dir():
            continue
        for path in sorted(data_dir.rglob("*")):
            if not path.is_file():
                continue
            if path.name in JSONLD_NAMES or path.suffix in JSONLD_SUFFIXES:
                fmt = "jsonld"
            elif path.suffix in TURTLE_SUFFIXES:
                # A Turtle file next to an RO-Crate metadata file is already
                # contained in the crate's JSON-LD (e.g. the notebook graph of
                # the Jupyter crate), so loading it again adds nothing.
                if any((path.parent / n).exists() for n in JSONLD_NAMES):
                    continue
                fmt = "turtle"
            else:
                continue
            rel = path.relative_to(repo).as_posix()
            entry = {
                "path": rel,
                "format": fmt,
                "component": comp.name,
                "label": path.relative_to(data_dir).as_posix(),
                "bytes": path.stat().st_size,
            }
            if rel in BASE_IRIS:
                entry["base"] = BASE_IRIS[rel]
            data.append(entry)
    return data


def build(repo: Path, out: Path) -> dict:
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    for name in APP_FILES:
        target = out / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(HERE / name, target)
    # GitHub Pages: serve files as they are (no Jekyll processing).
    (out / ".nojekyll").write_text("")

    queries = find_queries(repo)
    data = find_data(repo)
    for item in queries + data:
        target = out / item["path"]
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(repo / item["path"], target)

    manifest = {
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "queries": queries,
        "data": data,
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False))
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo", type=Path, default=REPO, help="repository root")
    parser.add_argument("--out", type=Path, default=REPO / "_site", help="output directory")
    args = parser.parse_args()

    manifest = build(args.repo.resolve(), args.out.resolve())
    print(f"{len(manifest['queries'])} queries, {len(manifest['data'])} data files -> {args.out}")
    for d in manifest["data"]:
        print(f"  [{d['format']:6}] {d['path']}")


if __name__ == "__main__":
    main()
