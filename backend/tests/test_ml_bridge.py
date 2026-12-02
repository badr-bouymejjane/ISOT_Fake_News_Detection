import sys
import pytest
from backend.services.ml_bridge import ModelBridge, ModelUnavailable, ModelInputError

FAKE = '''import json, sys
print(json.dumps({'ready': True}), flush=True)
for line in sys.stdin:
    req=json.loads(line)
    if req['headline']=='invalid':
        out={'id':req['id'],'kind':'input','error':'Invalid text'}
    elif req['headline']=='broken':
        out={'id':'wrong','result':{}}
    else:
        out={'id':req['id'],'result':{'headline':req['headline']}}
    print(json.dumps(out),flush=True)
'''

@pytest.fixture
def worker():
    b = ModelBridge([sys.executable,'-u','-c',FAKE], startup_timeout=5, request_timeout=5)
    try:
        yield b
    finally:
        b.close()


def test_persistent_worker(worker):
    assert not worker.is_loaded()
    assert worker.predict('first','body')['headline']=='first'
    pid=worker.process.pid
    assert worker.predict('second','body')['headline']=='second'
    assert worker.process.pid==pid
    worker.close()
    assert not worker.is_loaded()


def test_input_error(worker):
    with pytest.raises(ModelInputError):
        worker.predict('invalid','body')
    assert worker.is_loaded()


def test_invalid_response(worker):
    with pytest.raises(ModelUnavailable):
        worker.predict('broken','body')
    assert not worker.is_loaded()
    assert worker.predict('again','body')['headline']=='again'


def test_failed_start():
    b=ModelBridge([sys.executable,'-u','-c','print(\'{"ready": false}\')'],startup_timeout=5)
    try:
        with pytest.raises(ModelUnavailable):
            b.start()
        assert not b.is_loaded()
    finally:
        b.close()


def test_timeout():
    b=ModelBridge([sys.executable,'-u','-c','import time; print(\'{"ready": true}\',flush=True); time.sleep(30)'],startup_timeout=5,request_timeout=.2)
    try:
        with pytest.raises(ModelUnavailable):
            b.predict('test','body')
        assert not b.is_loaded()
    finally:
        b.close()
