"""HTTP integration checks with a simulated worker; no real model loading."""
import copy
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend.services.ml_bridge import ModelUnavailable

@pytest.fixture
def setup(tmp_path, monkeypatch):
    monkeypatch.setattr('backend.database.DATABASE_PATH', tmp_path / 'test.db')
    result = dict(primaryModel='ehcan-full', predictions=[dict(modelId='ehcan-full', label=1, rawScore=.8, scoreType='Test score')], attention=None,
                  sentiment=dict(positive=0,neutral=1,negative=0,compound=0), truncation=dict(applied=False,originalWords=2,processedWords=2,originalSentences=1,processedSentences=1))
    worker = Mock(return_value=result)
    monkeypatch.setattr('backend.services.inference.bridge.predict', worker)
    request = dict(article=dict(headline='Test headline',body='Example article body.',provenance='manual'),models=['ehcan-full'],includeAttention=False,englishConfirmed=True)
    return TestClient(app), worker, request

def test_live_saved(setup):
    client, worker, request = setup
    r = client.post('/api/v1/articles/analyze',json=request)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data['isDemo'] is False and data['predictions'][0]['rawScore'] == .8
    assert client.get('/api/v1/analyses/'+data['id']).json() == data
    assert len(client.get('/api/v1/analyses').json()) == 1
    assert worker.call_args.kwargs['already_clean'] is False

def test_worker_failure(setup):
    client, worker, request = setup
    worker.side_effect = ModelUnavailable('Worker unavailable')
    assert client.post('/api/v1/articles/analyze',json=request).status_code == 503
    assert client.get('/api/v1/analyses').json() == []

@pytest.mark.parametrize('change', [dict(englishConfirmed=False),dict(models=[]),dict(models=['ehcan-full','ehcan-full'])])
def test_invalid_request(setup, change):
    client, worker, request = setup
    request.update(change)
    assert client.post('/api/v1/articles/analyze',json=request).status_code == 422
    worker.assert_not_called()

def test_invalid_worker_result(setup):
    client, worker, request = setup
    worker.return_value['predictions'][0]['rawScore'] = 2
    assert client.post('/api/v1/articles/analyze',json=request).status_code == 503
    assert client.get('/api/v1/analyses').json() == []

def test_benchmark(setup, monkeypatch):
    client, worker, request = setup
    record = dict(id='test-benchmark',headline='Test headline',body='Example article body.',provenance='benchmark',datasetId='ISOT-test',datasetLabel=0)
    monkeypatch.setattr('backend.services.inference.get_benchmark_article',lambda _:copy.deepcopy(record))
    request['article'] = record.copy()
    r = client.post('/api/v1/articles/analyze',json=request)
    assert r.status_code == 200, r.text
    assert worker.call_args.kwargs['already_clean'] is True
    assert r.json()['article']['datasetLabel'] == 0
    request['article']['body'] += ' Edited.'
    assert client.post('/api/v1/articles/analyze',json=request).status_code == 422
    assert worker.call_count == 1

def test_forged_dataset_label(setup):
    client, worker, request = setup
    request['article']['datasetLabel'] = 1
    assert client.post('/api/v1/articles/analyze',json=request).status_code == 422
    worker.assert_not_called()

def test_health_dynamic(setup, monkeypatch):
    client, _, _ = setup
    monkeypatch.setattr('backend.main.bridge.is_loaded',lambda: True)
    assert client.get('/api/health').json()['model_loaded'] is True
