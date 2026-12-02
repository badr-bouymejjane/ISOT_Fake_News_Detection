"""Copy only the known model and test artifacts from the supplied archives."""
import argparse
from pathlib import Path
from zipfile import ZipFile
import shutil

ROOT = Path(__file__).resolve().parents[2]
FILES = {
    'models': ['checkpoints/ehcan_full.pth', 'checkpoints/ehcan_text_only.pth', 'tfidf_logistic_baseline.joblib'],
    'preprocessing': ['vocab.json', 'scaler.joblib', 'feature_names.json', 'training_config.json'],
    'evaluation': ['metrics.json', 'test_predictions_ehcan_full.csv', 'attention_test_all.npz', 'model_comparison.csv'],
}

def copy_member(z, member, destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with z.open(member) as source, destination.open('wb') as target:
        shutil.copyfileobj(source, target)
    print(destination.relative_to(ROOT))

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('results_zip', type=Path)
    parser.add_argument('data_zip', type=Path)
    args = parser.parse_args()
    with ZipFile(args.results_zip) as results, ZipFile(args.data_zip) as data:
        for names in FILES.values():
            for name in names:
                results.getinfo('ehcan_results/' + name)
        for name in ('test.csv', 'tensors/test.npz'):
            data.getinfo('data/' + name)
        for folder, names in FILES.items():
            for name in names:
                copy_member(results, 'ehcan_results/' + name, ROOT/'artifacts'/folder/Path(name).name)
        for name in ('test.csv', 'tensors/test.npz'):
            copy_member(data, 'data/' + name, ROOT/'artifacts'/'evaluation'/Path(name).name)

if __name__ == '__main__':
    main()
