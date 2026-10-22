import logging
import os
import sys

import elabapi_python
from eln2crate import ELN2Crate, ProtocolElementUnknown

# local file configures
# 1. elabftw api url (string),
# 2. list of persons (string) that will be anonymized, and
# 3. api key (string)
from local_config import ELABFTW_URL, ANONYMIZE_PERSONS, API_KEY

script_path = os.path.dirname(os.path.realpath(__file__))
log_path = os.path.join(script_path, 'eln2crate.log')
if os.path.isfile(log_path):
    os.remove(log_path)

logging.basicConfig(filename=log_path, format='%(asctime)s,%(msecs)d %(name)s %(levelname)s %(message)s')
logger = logging.getLogger('eln2crate')
logger.setLevel(logging.DEBUG)

# URL of the CRC 1270 ELAINE ELN Provenance namespace
NAMESPACE_URL = "https://eln-provenance.elaine.uni-rostock.de/protocols"

configuration = elabapi_python.Configuration()
configuration.host = ELABFTW_URL
configuration.verify_ssl = True
configuration.debug = False

# Create an API client object with our configuration
api_client = elabapi_python.ApiClient(configuration)
api_client.set_default_header(header_name='Authorization', header_value=API_KEY)

EXP_IDS = [
    1124,
    1071,
    1042,
    1023,
    1022,
    1021,
    942
]

for EXP_ID in EXP_IDS:
    model = ELN2Crate(logger, NAMESPACE_URL, ELABFTW_URL, api_client, EXP_ID, ANONYMIZE_PERSONS)

    try:
        model.write_files()
        model.create_model()
        model.write_crate('./data/ro-crate_%i' % (EXP_ID))
    except ProtocolElementUnknown as e:
        print('Protocol element is unknown: ' + str(e), file=sys.stderr)
