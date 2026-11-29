"""
evaluate.py
Evaluation, visualization, and attention interpretability utilities for the
ISOT Fake News Detection experiments (TF-IDF+LR, eHCAN Text Only, eHCAN Full).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import seaborn as sns
import torch
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)


def compute_metrics(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    threshold: float = 0.5,
) -> Dict[str, float]:
    """Compute Accuracy, Precision, Recall, F1, and ROC-AUC."""
    y_pred = (y_prob >= threshold).astype(int)
    return {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "precision": float(precision_score(y_true, y_pred, zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, zero_division=0)),
        "f1": float(f1_score(y_true, y_pred, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_true, y_prob)),
    }


@torch.no_grad()
def predict_ehcan(
    model: torch.nn.Module,
    loader: torch.utils.data.DataLoader,
    device: torch.device,
) -> Tuple[np.ndarray, np.ndarray]:
    """Run inference on a DataLoader and return (y_true, y_prob)."""
    model.eval()
    all_probs = []
    all_labels = []

    for text, features, labels in loader:
        text = text.to(device)
        features = features.to(device)
        logits = model(text, features if model.use_features else None)
        probs = torch.sigmoid(logits).squeeze(-1).cpu().numpy()
        all_probs.append(probs)
        all_labels.append(labels.squeeze(-1).numpy())

    return np.concatenate(all_labels).astype(int), np.concatenate(all_probs)


def plot_confusion_matrices(
    results: Dict[str, Tuple[np.ndarray, np.ndarray]],
    output_path: str | Path = "results/confusion_matrix.png",
) -> None:
    """Plot confusion matrices side-by-side for all evaluated models."""
    n = len(results)
    fig, axes = plt.subplots(1, n, figsize=(5 * n, 4.2))
    if n == 1:
        axes = [axes]

    for ax, (name, (y_true, y_prob)) in zip(axes, results.items()):
        y_pred = (y_prob >= 0.5).astype(int)
        cm = confusion_matrix(y_true, y_pred)
        sns.heatmap(
            cm,
            annot=True,
            fmt="d",
            cmap="Blues",
            cbar=False,
            xticklabels=["Fake (0)", "Real (1)"],
            yticklabels=["Fake (0)", "Real (1)"],
            ax=ax,
        )
        ax.set_title(name)
        ax.set_xlabel("Predicted")
        ax.set_ylabel("True")

    plt.tight_layout()
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(output_path, dpi=150)
    plt.close(fig)


def plot_training_curves(
    histories: Dict[str, Dict[str, List[float]]],
    output_path: str | Path = "results/training_curves.png",
) -> None:
    """Plot train/val loss and F1 curves for eHCAN models."""
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))

    for name, hist in histories.items():
        epochs = range(1, len(hist["train_loss"]) + 1)
        axes[0].plot(epochs, hist["train_loss"], linestyle="--", label=f"{name} (Train)")
        axes[0].plot(epochs, hist["val_loss"], linewidth=2, label=f"{name} (Val)")
        axes[1].plot(epochs, hist["train_f1"], linestyle="--", label=f"{name} (Train)")
        axes[1].plot(epochs, hist["val_f1"], linewidth=2, label=f"{name} (Val)")

    axes[0].set_title("Loss Curves (BCE)")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("Loss")
    axes[0].legend()
    axes[0].grid(alpha=0.3)

    axes[1].set_title("F1-Score Curves")
    axes[1].set_xlabel("Epoch")
    axes[1].set_ylabel("F1-Score")
    axes[1].legend()
    axes[1].grid(alpha=0.3)

    plt.tight_layout()
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(output_path, dpi=150)
    plt.close(fig)


def save_metrics_report(
    metrics_by_model: Dict[str, Dict[str, float]],
    predictions_by_model: Dict[str, Tuple[np.ndarray, np.ndarray]],
    config_info: Optional[Dict[str, object]] = None,
    output_path: str | Path = "results/metrics.txt",
) -> str:
    """Format and write the comparison table and classification reports."""
    lines = []
    lines.append("=" * 72)
    lines.append("ISOT Fake News Detection - Final Test Set Evaluation")
    lines.append("=" * 72)
    lines.append("")
    lines.append(
        f"{'Model':<30} {'Accuracy':>10} {'Precision':>10} {'Recall':>10} {'F1':>10} {'ROC-AUC':>10}"
    )
    lines.append("-" * 84)
    for name, m in metrics_by_model.items():
        lines.append(
            f"{name:<30} {m['accuracy']:>10.4f} {m['precision']:>10.4f} "
            f"{m['recall']:>10.4f} {m['f1']:>10.4f} {m['roc_auc']:>10.4f}"
        )
    lines.append("")

    for name, (y_true, y_prob) in predictions_by_model.items():
        y_pred = (y_prob >= 0.5).astype(int)
        lines.append("-" * 72)
        lines.append(f"Detailed Classification Report: {name}")
        lines.append("-" * 72)
        lines.append(
            classification_report(
                y_true,
                y_pred,
                target_names=["Fake (0)", "Real (1)"],
                digits=4,
            )
        )

    if config_info:
        lines.append("-" * 72)
        lines.append("Configuration / Hyperparameters")
        lines.append("-" * 72)
        lines.append(json.dumps(config_info, indent=2))

    report = "\n".join(lines)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(report)
    return report


@torch.no_grad()
def extract_attention_examples(
    model: torch.nn.Module,
    dataset: torch.utils.data.Dataset,
    vocab: Dict[str, int],
    device: torch.device,
    indices: List[int] = (0, 1),
    top_k_sents: int = 3,
    top_k_words: int = 5,
    output_path: str | Path = "results/attention_examples.txt",
) -> None:
    """Save interpretable word & sentence attention weights for sample test articles."""
    model.eval()
    inv_vocab = {idx: word for word, idx in vocab.items()}
    lines = ["eHCAN Attention Interpretability Examples", "=" * 60, ""]

    for idx in indices:
        text, feat, label = dataset[idx]
        text_b = text.unsqueeze(0).to(device)
        feat_b = feat.unsqueeze(0).to(device)
        logits, word_attn, sent_attn = model(
            text_b,
            feat_b if model.use_features else None,
            return_attention=True,
        )
        prob = float(torch.sigmoid(logits).item())
        pred_lbl = "Real" if prob >= 0.5 else "Fake"
        true_lbl = "Real" if int(label.item()) == 1 else "Fake"

        s_weights = sent_attn.squeeze(0).cpu().numpy()
        w_weights = word_attn.squeeze(0).cpu().numpy()
        token_ids = text.numpy()

        lines.append(
            f"Test Sample #{idx} (id={dataset.ids[idx]}) | "
            f"True: {true_lbl} | Pred: {pred_lbl} (P(Real)={prob:.4f})"
        )
        top_sents = np.argsort(-s_weights)[:top_k_sents]
        for s_idx in top_sents:
            tokens = [inv_vocab.get(int(t), "<UNK>") for t in token_ids[s_idx] if t != 0]
            if not tokens:
                continue
            w_scores = w_weights[s_idx, : len(tokens)]
            top_w_idx = np.argsort(-w_scores)[:top_k_words]
            top_words_str = ", ".join(
                f"{tokens[w]} ({w_scores[w]:.3f})" for w in top_w_idx
            )
            sent_preview = " ".join(tokens[:20]) + ("..." if len(tokens) > 20 else "")
            lines.append(
                f"  - Sent {s_idx:02d} (attn={s_weights[s_idx]:.3f}): {sent_preview}"
            )
            lines.append(f"    Top words: {top_words_str}")
        lines.append("")

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
