"""
train.py
Training and evaluation pipeline for the three ISOT Fake News Detection experiments:
    1. Baseline: TF-IDF + Logistic Regression
    2. eHCAN Text Only (Word + Sentence BiGRU + CNN + Skip + Attention)
    3. eHCAN + Stylistic + VADER (Full eHCAN with Feature Encoder & Fusion)
"""

from __future__ import annotations

import argparse
import json
import random
import time
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from tqdm.auto import tqdm

from dataset import prepare_isot_datasets, verify_no_leakage
from evaluate import (
    compute_metrics,
    extract_attention_examples,
    plot_confusion_matrices,
    plot_training_curves,
    predict_ehcan,
    save_metrics_report,
)
from model import eHCAN


def set_seed(seed: int = 42) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def get_device() -> torch.device:
    if torch.cuda.is_available():
        return torch.device("cuda")
    if torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def run_tfidf_baseline(
    data_dir: Path, seed: int = 42
) -> Tuple[Dict[str, float], np.ndarray, np.ndarray]:
    """Experiment 1: TF-IDF + Logistic Regression baseline."""
    print("\n" + "=" * 60)
    print("Experiment 1: TF-IDF + Logistic Regression (Baseline)")
    print("=" * 60)

    train_df = pd.read_csv(data_dir / "train_processed.csv", usecols=["id", "label", "article"])
    val_df = pd.read_csv(data_dir / "val_processed.csv", usecols=["id", "label", "article"])
    test_df = pd.read_csv(data_dir / "test_processed.csv", usecols=["id", "label", "article"])
    split_ids_df = pd.read_csv(data_dir / "split_ids.csv")

    verify_no_leakage(
        set(train_df["id"].astype(int)),
        set(val_df["id"].astype(int)),
        set(test_df["id"].astype(int)),
        split_ids_df=split_ids_df,
    )

    vectorizer = TfidfVectorizer(
        max_features=20000,
        ngram_range=(1, 2),
        stop_words="english",
        sublinear_tf=True,
    )
    X_train = vectorizer.fit_transform(train_df["article"].fillna(""))
    X_val = vectorizer.transform(val_df["article"].fillna(""))
    X_test = vectorizer.transform(test_df["article"].fillna(""))

    y_train = train_df["label"].to_numpy(dtype=int)
    y_val = val_df["label"].to_numpy(dtype=int)
    y_test = test_df["label"].to_numpy(dtype=int)

    clf = LogisticRegression(max_iter=1000, random_state=seed)
    clf.fit(X_train, y_train)

    val_probs = clf.predict_proba(X_val)[:, 1]
    val_metrics = compute_metrics(y_val, val_probs)
    print(
        f"Val  -> Acc: {val_metrics['accuracy']:.4f} | "
        f"Prec: {val_metrics['precision']:.4f} | "
        f"Rec: {val_metrics['recall']:.4f} | "
        f"F1: {val_metrics['f1']:.4f}"
    )

    test_probs = clf.predict_proba(X_test)[:, 1]
    test_metrics = compute_metrics(y_test, test_probs)
    print(
        f"Test -> Acc: {test_metrics['accuracy']:.4f} | "
        f"Prec: {test_metrics['precision']:.4f} | "
        f"Rec: {test_metrics['recall']:.4f} | "
        f"F1: {test_metrics['f1']:.4f}"
    )
    return test_metrics, y_test, test_probs


def train_one_epoch(
    model: nn.Module,
    loader: torch.utils.data.DataLoader,
    optimizer: torch.optim.Optimizer,
    criterion: nn.Module,
    device: torch.device,
) -> Tuple[float, Dict[str, float]]:
    model.train()
    total_loss = 0.0
    total_samples = 0
    all_probs: List[np.ndarray] = []
    all_labels: List[np.ndarray] = []

    pbar = tqdm(loader, desc="  Train", leave=False)
    for text, features, labels in pbar:
        text = text.to(device)
        features = features.to(device)
        labels = labels.to(device)

        optimizer.zero_grad()
        logits = model(text, features if model.use_features else None)
        loss = criterion(logits, labels)
        loss.backward()
        nn.utils.clip_grad_norm_(model.parameters(), max_norm=5.0)
        optimizer.step()

        bs = text.size(0)
        total_loss += loss.item() * bs
        total_samples += bs

        probs = torch.sigmoid(logits).detach().squeeze(-1).cpu().numpy()
        all_probs.append(probs)
        all_labels.append(labels.detach().squeeze(-1).cpu().numpy())

    avg_loss = total_loss / max(total_samples, 1)
    metrics = compute_metrics(
        np.concatenate(all_labels).astype(int),
        np.concatenate(all_probs),
    )
    return avg_loss, metrics


@torch.no_grad()
def evaluate_epoch(
    model: nn.Module,
    loader: torch.utils.data.DataLoader,
    criterion: nn.Module,
    device: torch.device,
) -> Tuple[float, Dict[str, float]]:
    model.eval()
    total_loss = 0.0
    total_samples = 0
    all_probs: List[np.ndarray] = []
    all_labels: List[np.ndarray] = []

    for text, features, labels in loader:
        text = text.to(device)
        features = features.to(device)
        labels = labels.to(device)

        logits = model(text, features if model.use_features else None)
        loss = criterion(logits, labels)

        bs = text.size(0)
        total_loss += loss.item() * bs
        total_samples += bs

        probs = torch.sigmoid(logits).squeeze(-1).cpu().numpy()
        all_probs.append(probs)
        all_labels.append(labels.squeeze(-1).cpu().numpy())

    avg_loss = total_loss / max(total_samples, 1)
    metrics = compute_metrics(
        np.concatenate(all_labels).astype(int),
        np.concatenate(all_probs),
    )
    return avg_loss, metrics


def run_ehcan_experiment(
    name: str,
    use_features: bool,
    bundle: dict,
    args: argparse.Namespace,
    device: torch.device,
    checkpoint_path: Path,
) -> Tuple[Dict[str, float], np.ndarray, np.ndarray, Dict[str, List[float]], nn.Module]:
    print("\n" + "=" * 60)
    print(f"{name} (use_features={use_features})")
    print("=" * 60)

    set_seed(args.seed)
    model = eHCAN(
        vocab_size=len(bundle["vocab"]),
        embedding_dim=args.embedding_dim,
        pretrained_embeddings=bundle["embedding_matrix"],
        freeze_embeddings=args.freeze_embeddings,
        gru_hidden=args.gru_hidden,
        cnn_filters=args.cnn_filters,
        cnn_kernel_size=args.cnn_kernel_size,
        attention_dim=args.attention_dim,
        num_features=bundle["num_features"],
        use_features=use_features,
        dropout=args.dropout,
    ).to(device)

    optimizer = torch.optim.Adam(model.parameters(), lr=args.lr)
    criterion = nn.BCEWithLogitsLoss()

    history: Dict[str, List[float]] = {
        "train_loss": [],
        "val_loss": [],
        "train_acc": [],
        "val_acc": [],
        "train_f1": [],
        "val_f1": [],
    }

    best_val_loss = float("inf")
    patience_counter = 0
    checkpoint_path.parent.mkdir(parents=True, exist_ok=True)

    for epoch in range(1, args.max_epochs + 1):
        t0 = time.time()
        train_loss, train_m = train_one_epoch(
            model, bundle["train_loader"], optimizer, criterion, device
        )
        val_loss, val_m = evaluate_epoch(
            model, bundle["val_loader"], criterion, device
        )
        elapsed = time.time() - t0

        history["train_loss"].append(train_loss)
        history["val_loss"].append(val_loss)
        history["train_acc"].append(train_m["accuracy"])
        history["val_acc"].append(val_m["accuracy"])
        history["train_f1"].append(train_m["f1"])
        history["val_f1"].append(val_m["f1"])

        print(
            f"Epoch {epoch:02d}/{args.max_epochs} ({elapsed:.1f}s) | "
            f"Train Loss: {train_loss:.4f} F1: {train_m['f1']:.4f} | "
            f"Val Loss: {val_loss:.4f} Acc: {val_m['accuracy']:.4f} F1: {val_m['f1']:.4f}"
        )

        if val_loss < best_val_loss - args.min_delta:
            best_val_loss = val_loss
            patience_counter = 0
            torch.save(model.state_dict(), checkpoint_path)
        else:
            patience_counter += 1
            if patience_counter >= args.patience:
                print(
                    f"Early stopping triggered at epoch {epoch} "
                    f"(best val_loss={best_val_loss:.4f})."
                )
                break

    # Load best validation checkpoint before final test evaluation
    model.load_state_dict(torch.load(checkpoint_path, map_location=device, weights_only=True))
    y_test, test_probs = predict_ehcan(model, bundle["test_loader"], device)
    test_metrics = compute_metrics(y_test, test_probs)
    print(
        f"[{name}] Test -> Acc: {test_metrics['accuracy']:.4f} | "
        f"Prec: {test_metrics['precision']:.4f} | "
        f"Rec: {test_metrics['recall']:.4f} | "
        f"F1: {test_metrics['f1']:.4f} | "
        f"AUC: {test_metrics['roc_auc']:.4f}"
    )

    return test_metrics, y_test, test_probs, history, model


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train and evaluate eHCAN on ISOT")
    parser.add_argument("--data-dir", type=Path, default=Path("data_isot"))
    parser.add_argument("--glove-path", type=Path, default=Path("embeddings/glove.6B.100d.txt"))
    parser.add_argument("--results-dir", type=Path, default=Path("results"))
    parser.add_argument("--checkpoints-dir", type=Path, default=Path("checkpoints"))

    # Paper initial hyperparameters
    parser.add_argument("--embedding-dim", type=int, default=100)
    parser.add_argument("--gru-hidden", type=int, default=128)
    parser.add_argument("--cnn-filters", type=int, default=128)
    parser.add_argument("--cnn-kernel-size", type=int, default=5)
    parser.add_argument("--attention-dim", type=int, default=128)
    parser.add_argument("--dropout", type=float, default=0.3)
    parser.add_argument("--lr", type=float, default=1e-3)
    parser.add_argument("--batch-size", type=int, default=4)
    parser.add_argument("--max-epochs", type=int, default=50)
    parser.add_argument("--patience", type=int, default=5)
    parser.add_argument("--min-delta", type=float, default=1e-4)
    parser.add_argument("--min-freq", type=int, default=2)
    parser.add_argument("--freeze-embeddings", action="store_true")
    parser.add_argument("--seed", type=int, default=42)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    set_seed(args.seed)
    device = get_device()
    print(f"Using device: {device}")

    # Experiment 1: TF-IDF + LR
    tfidf_metrics, y_test_tfidf, probs_tfidf = run_tfidf_baseline(
        data_dir=args.data_dir, seed=args.seed
    )

    # Prepare PyTorch datasets & GloVe embeddings
    print("\nPreparing ISOT hierarchical datasets and GloVe embeddings...")
    bundle = prepare_isot_datasets(
        data_dir=args.data_dir,
        glove_path=args.glove_path,
        min_freq=args.min_freq,
        embedding_dim=args.embedding_dim,
        batch_size=args.batch_size,
        seed=args.seed,
    )
    print(
        f"Vocab size: {len(bundle['vocab'])} | "
        f"GloVe coverage: {bundle['glove_coverage']:.2%} | "
        f"Train={len(bundle['train_dataset'])}, "
        f"Val={len(bundle['val_dataset'])}, "
        f"Test={len(bundle['test_dataset'])}"
    )

    # Experiment 2: eHCAN Text Only
    text_metrics, y_test_text, probs_text, hist_text, _ = run_ehcan_experiment(
        name="eHCAN Text Only",
        use_features=False,
        bundle=bundle,
        args=args,
        device=device,
        checkpoint_path=args.checkpoints_dir / "ehcan_text_only.pt",
    )

    # Experiment 3: eHCAN + Stylistic + VADER
    full_metrics, y_test_full, probs_full, hist_full, full_model = run_ehcan_experiment(
        name="eHCAN + Stylistic + VADER",
        use_features=True,
        bundle=bundle,
        args=args,
        device=device,
        checkpoint_path=args.checkpoints_dir / "ehcan_full.pt",
    )

    # Aggregate results and save artifacts
    metrics_by_model = {
        "TF-IDF + LR": tfidf_metrics,
        "eHCAN Text Only": text_metrics,
        "eHCAN + Stylistic + VADER": full_metrics,
    }
    predictions_by_model = {
        "TF-IDF + LR": (y_test_tfidf, probs_tfidf),
        "eHCAN Text Only": (y_test_text, probs_text),
        "eHCAN + Stylistic + VADER": (y_test_full, probs_full),
    }
    histories = {
        "eHCAN Text Only": hist_text,
        "eHCAN + Stylistic + VADER": hist_full,
    }

    config_info = {
        "device": str(device),
        "vocab_size": len(bundle["vocab"]),
        "glove_coverage": round(bundle["glove_coverage"], 4),
        "max_sentences": bundle["max_sentences"],
        "max_words": bundle["max_words"],
        "embedding_dim": args.embedding_dim,
        "gru_hidden": args.gru_hidden,
        "cnn_filters": args.cnn_filters,
        "cnn_kernel_size": args.cnn_kernel_size,
        "lr": args.lr,
        "batch_size": args.batch_size,
        "max_epochs": args.max_epochs,
        "patience": args.patience,
        "dropout": args.dropout,
        "seed": args.seed,
    }

    report = save_metrics_report(
        metrics_by_model=metrics_by_model,
        predictions_by_model=predictions_by_model,
        config_info=config_info,
        output_path=args.results_dir / "metrics.txt",
    )
    print("\n" + report)

    plot_confusion_matrices(
        predictions_by_model,
        output_path=args.results_dir / "confusion_matrix.png",
    )
    plot_training_curves(
        histories,
        output_path=args.results_dir / "training_curves.png",
    )

    # Save training histories JSON
    args.results_dir.mkdir(parents=True, exist_ok=True)
    with open(args.results_dir / "histories.json", "w", encoding="utf-8") as f:
        json.dump(histories, f, indent=2)

    # Extract sample attention weights for interpretability (first few Fake & Real test samples)
    test_labels = bundle["test_dataset"].labels.squeeze(-1)
    fake_idx = int(np.where(test_labels == 0)[0][0])
    real_idx = int(np.where(test_labels == 1)[0][0])
    extract_attention_examples(
        model=full_model,
        dataset=bundle["test_dataset"],
        vocab=bundle["vocab"],
        device=device,
        indices=[fake_idx, real_idx],
        output_path=args.results_dir / "attention_examples.txt",
    )
    print(f"\nAll results saved to {args.results_dir.resolve()}")


if __name__ == "__main__":
    main()
