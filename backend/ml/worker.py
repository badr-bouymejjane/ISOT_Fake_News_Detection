"""Persistent local JSON-lines worker; launch only with trusted local artifacts."""
import contextlib
import json
import sys
import traceback


def send(message):
    print(json.dumps(message, ensure_ascii=True, allow_nan=False), flush=True)


def main():
    try:
        with contextlib.redirect_stdout(sys.stderr):
            from .predictor import Predictor
            predictor = Predictor()
    except Exception:
        traceback.print_exc(file=sys.stderr)
        send({'ready': False})
        return 1
    send({'ready': True})
    for line in sys.stdin:
        request_id = None
        try:
            request = json.loads(line)
            request_id = request['id']
            with contextlib.redirect_stdout(sys.stderr):
                result = predictor.predict(request['headline'], request['body'],
                    already_clean=request['already_clean'], models=request['models'],
                    include_attention=request['include_attention'])
            send({'id': request_id, 'result': result})
        except ValueError as exc:
            send({'id': request_id, 'error': str(exc), 'kind': 'input'})
        except Exception:
            traceback.print_exc(file=sys.stderr)
            send({'id': request_id, 'error': 'Model inference failed.', 'kind': 'internal'})
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
