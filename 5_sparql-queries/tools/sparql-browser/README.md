# SPARQL browser

A static web page that lists the SPARQL queries in `5_sparql-queries/`, shows
each query and runs it in the browser with [Comunica](https://comunica.dev/).
The queries run against one merged graph built from the RDF files in the
`data/` folders of the pipeline components:

* `ro-crate-metadata.json` (JSON-LD) of every RO-Crate
* `*.ttl` (Turtle) files

No server-side SPARQL endpoint is needed, so the page can be hosted on
GitHub Pages.

> **Note:** This tool (web page, build script and workflow) was built by
> [Claude](https://claude.com/claude-code) (Anthropic), an AI assistant, on
> behalf of the repository maintainers.

## Run locally

```bash
# from the repository root
python3 5_sparql-queries/tools/sparql-browser/build_site.py   # collects queries + data into ./_site
python3 -m http.server --directory _site -b 127.0.0.1 8000    # then open http://localhost:8000
```

Re-run `build_site.py` after adding or changing queries or data files.

## Publish on GitHub Pages

The workflow `.github/workflows/sparql-pages.yml` builds `_site` and deploys
it. In the repository settings, set **Pages → Build and deployment → Source**
to **GitHub Actions**. The workflow runs on pushes to `main` that touch the
queries (including this folder) or the data, and can be started manually.

## How it works

* `build_site.py` scans for queries (`*.sparql`, `*.rq`) and data files,
  copies them next to the web app and writes `manifest.json`.
* `app.js` loads every data file listed in the manifest, parses it into an
  in-memory [N3](https://github.com/rdfjs/N3.js) store and runs the query with
  Comunica against that store.
* Relative IRIs: JSON-LD files use the `@base` in their context. For Turtle
  files without `@base`, `BASE_IRIS` in `build_site.py` sets the base IRI
  (e.g. `output.ttl` is resolved against the Jupyter notebook IRI so it joins
  with the Jupyter RO-Crate).
* `vendor/rdf-bundle.min.js` is a browser bundle of Comunica, N3 and
  `jsonld-streaming-parser`. To rebuild it:
  `cd 5_sparql-queries/tools/sparql-browser/vendor/build && npm install && npm run build`.
