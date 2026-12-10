# Infrastructure-based Provenance Tracking

This repository contains the dataset and tools of an infrastructure-based approach to track and populate provenance information from research processes.
In particular we use the biomedical use case of:

*Staehlke S, Bielfeldt M, Zimmermann J, Gruening M, Barke I, Freitag T, et al.*<br>
Pulsed Electrical Stimulation Affects Osteoblast Adhesion and Calcium Ion<br>
Signaling. Cells. 2022 Aug;11(17):2650.<br>
https://doi.org/10.3390/cells11172650.

The approach is described in full detail in this article:
TBD

## License

This work is licensed under the [MIT License](LICENSE).

In order to reference this bundle, please consider the information in the [CITATION.cff](CITATION.cff) file.

## Project structure

The project consist of several infrastructure components respectively use case components and the `DWprov` ontology.
The folder structure for each component is named using the following schema:
`N_desc_[wp|dp]`
with:
* `N` being the order of the component in the pipeline
* `desc` being the main purpose of the component
* `[wp|dp]` encoding whether this component mainly tracks and populates workflow or data provenance.

The directories within every component are structured as follows:
```
data/ - a directory containing the output data, e.g. semantic models and RO crates
input/ - if existing, a directory that contains input files such as a Jupyter Notebook
tools/ - a directory that integrated the used software as submodules
```

The tools that are used for the analysis are integrated with their particular version using submodules.
Thus, first initialize the submodules:

```bash
git submodule update --init --recursive
```

Afterwards, create a virtual environment from python and install the tools.

```bash
# create new virtual environment
python3 -m venv .venv
# activate virtual environment
. .venv/bin/activate
# Option 1: install from the integrated source code, e.g. for ELN2Crate
pip install -e ./1_lab-notebook-export_wp/tools/eln2crate
# Option 2: install directly from git, e.g. for ELN2Crate
pip install git+https://github.com/m6121/Structure-based-ELN2LOD.git@v2.0.0
```
Note that this install has to be done for each component and with the particular version.

### Electronic Laboratory Notebook (ELN)

The folder `1_lab-notebook-export_wp` contains the script, software and data to extract semantic knowledge from ELN documentation.
The main script is called `export.py` which invokes the software component [ELN2Crate](https://github.com/m6121/Structure-based-ELN2LOD/).
*Note that during this setup ELN2Crate has been used in version 2.0.0.*

### Data Analysis

The folder `2_data-analysis-jupyter-export_wp` contains the script, software and data to extract semantic knowledge from the Jupyter Notebook that itself performs the data analysis within the biomedical use case.
The main script is called `re-crate-export.py` which invokes the software component [Jupyter2Crate](https://github.com/m6121/Jupyter2Crate/).

*Note that during this setup Jupyter2Crate has been used in version 1.0.0.*

The Jupyter Notebook has been adapted from *Max Schröder, Susanne Staehlke, J. Barbara Nebe, and Frank Krüger. “Biomedical Jupyter Examples,” https://github.com/SFB-ELAINE/Biomedical-Jupyter-Examples v1.0, CC-BY 4.0, doi:10.5281/ZENODO.3548652.*

*Note that input data has been manually converted from Excel XML files from ELN experiments (component 1) into CSV files.
The main purpose is easier reading of input data in the R data analysis.*

### Integration into Manuscript

The integration of the extracted semantic knowledge into the manuscript is illustrated in folder `4_publication-integration`.
The `manuscript.tex` contains the source code of the manuscript.
Compilation of the manuscript creates `manuscript.xmp_metadata.xml` as a sidecar to the corresponding PDF file.

### SPARQL Queries

The folder `5_sparql-queries` contains SPARQL queries over the semantic models created by the components above.
The [SPARQL browser](5_sparql-queries/tools/sparql-browser/README.md) in `5_sparql-queries/tools/sparql-browser` is a static web page (published via GitHub Pages) that lists these queries and runs them in the browser with [Comunica](https://comunica.dev/) against the JSON-LD and Turtle files in the `data/` folders.

> **Note:** The SPARQL browser (web page, build script and GitHub Pages workflow) was built by [Claude](https://claude.com/claude-code) (Anthropic), an AI assistant, on behalf of the repository maintainers.
