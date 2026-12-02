"""Standard-library bridge; ML dependencies stay in the separate environment."""
import atexit
import json
import os
from pathlib import Path
import queue
import subprocess
import threading
import uuid


ROOT = Path(__file__).resolve().parents[2]


class ModelUnavailable(RuntimeError):
    pass


class ModelInputError(ValueError):
    pass


class ModelBridge:
    def __init__(self, command=None, *, cwd=ROOT, startup_timeout=90, request_timeout=60):
        python = ROOT / '.venv-ml' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
        self.command = list(command) if command is not None else [str(python), '-u', '-m', 'backend.ml.worker']
        self.cwd = cwd
        self.startup_timeout = startup_timeout
        self.request_timeout = request_timeout
        self.lock = threading.RLock()
        self.process = None
        self.messages = None

    def _stop(self):
        p, self.process = self.process, None
        self.messages = None
        if p is not None:
            if p.poll() is None:
                p.terminate()
                try:
                    p.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    p.kill()
                    p.wait()
            for stream in (p.stdin, p.stdout):
                if stream is not None:
                    stream.close()

    def close(self):
        with self.lock:
            self._stop()

    def _receive(self, timeout):
        try:
            line = self.messages.get(timeout=timeout)
            if line is None:
                raise ValueError('Worker exited')
            result = json.loads(line)
            if not isinstance(result, dict):
                raise ValueError('Invalid response')
            return result
        except (queue.Empty, ValueError, TypeError) as exc:
            self._stop()
            raise ModelUnavailable('ML worker did not return a valid response.') from exc

    def start(self):
        with self.lock:
            if self.process is not None and self.process.poll() is None:
                return
            self._stop()
            try:
                p = subprocess.Popen(self.command, cwd=self.cwd, stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE, stderr=None, text=True, encoding='utf-8', bufsize=1,
                    env={**os.environ, 'PYTHONIOENCODING': 'utf-8'})
            except OSError as exc:
                raise ModelUnavailable('ML environment could not be started.') from exc
            self.process = p
            messages = self.messages = queue.Queue()
            def read():
                try:
                    for line in p.stdout:
                        messages.put(line)
                except (OSError, ValueError):
                    pass
                finally:
                    messages.put(None)
            threading.Thread(target=read, daemon=True).start()
            if self._receive(self.startup_timeout).get('ready') is not True:
                self._stop()
                raise ModelUnavailable('ML worker could not load the models.')

    def predict(self, headline, body, *, already_clean=False, models=('tfidf-lr','ehcan-text','ehcan-full'), include_attention=True):
        with self.lock:
            self.start()
            request_id = uuid.uuid4().hex
            request = dict(id=request_id, headline=headline, body=body, already_clean=already_clean,
                           models=list(models), include_attention=include_attention)
            try:
                self.process.stdin.write(json.dumps(request, ensure_ascii=True, allow_nan=False) + '\n')
                self.process.stdin.flush()
            except (OSError, ValueError) as exc:
                self._stop()
                raise ModelUnavailable('ML worker connection failed.') from exc
            response = self._receive(self.request_timeout)
            if response.get('id') != request_id:
                self._stop()
                raise ModelUnavailable('ML worker response ID mismatch.')
            if response.get('kind') == 'input':
                raise ModelInputError(response.get('error', 'Invalid model input.'))
            if not isinstance(response.get('result'), dict):
                raise ModelUnavailable('Model inference failed.')
            return response['result']

    def is_loaded(self):
        with self.lock:
            return self.process is not None and self.process.poll() is None


bridge = ModelBridge()
atexit.register(bridge.close)
