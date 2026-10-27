import logging
import os
import sys

from jupyter2crate import Jupyter2Crate, NBNotFound

script_path = os.path.dirname(os.path.realpath(__file__))
log_path = os.path.join(script_path, 'jupyter2crate.log')
if os.path.isfile(log_path):
    os.remove(log_path)

logging.basicConfig(filename=log_path, format='%(asctime)s,%(msecs)d %(name)s %(levelname)s %(message)s')
logger = logging.getLogger('jupyter2crate')
logger.setLevel(logging.DEBUG)

# URL of the CRC 1270 ELAINE ELN Provenance namespace
NAMESPACE_URL = "https://eln-provenance.elaine.uni-rostock.de/jupyter"

NOTEBOOK_PATHS = [
    "CA-Imaging-Stimulation-Analysis.ipynb",
]

for NB_PATH in NOTEBOOK_PATHS:
    model = Jupyter2Crate(logger, NAMESPACE_URL, NB_PATH)

    try:
        model.write_files()
        model.create_model()
        model.write_crate('../data/ro-crate_%s' % (NB_PATH.replace('.ipynb', '')))
    except NBNotFound as e:
        print('Notebook was not found: ' + str(e), file=sys.stderr)
