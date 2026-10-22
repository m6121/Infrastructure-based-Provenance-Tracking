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

The directories within every component are structured as follows:
```
data/ - a directory containing the output data, e.g. semantic models and RO crates
input/ - if existing, a directory that contains input files such as a Jupyter Notebook
tools/ - a directory that integrated the used software as submodules
```

### Electronic Laboratory Notebook (ELN)

The folder `lab-notebook-export` contains the script, software and data to extract semantic knowledge from ELN documentation.
The main script is called `export.py` which invokes the software component [ELN2Crate](https://github.com/m6121/Structure-based-ELN2LOD/).
*Note that during this setup ELN2Crate has been used in version 2.0.0.*

### Data Analysis