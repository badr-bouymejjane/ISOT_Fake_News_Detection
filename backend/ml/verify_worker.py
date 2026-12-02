"""Run from project root with either environment activated."""
import json
from backend.services.ml_bridge import bridge


def main():
    try:
        bridge.start()
        assert bridge.is_loaded()
        pid = bridge.process.pid
        for _ in range(2):
            result = bridge.predict('Synthetic integration test', 'This is fictional text used to test software integration. The committee announced a proposal for discussion.', include_attention=True)
            assert len(result['predictions']) == 3
            assert result['attention']['sentences']
            assert bridge.process.pid == pid
        print(json.dumps({**result, 'attention': {'modelId': result['attention']['modelId'], 'sentenceCount': len(result['attention']['sentences'])}}, indent=2))
        print('PERSISTENT ML WORKER VERIFICATION PASSED')
    finally:
        bridge.close()


if __name__ == '__main__':
    main()
