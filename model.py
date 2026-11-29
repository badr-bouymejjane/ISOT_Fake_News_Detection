"""
model.py
eHCAN (enhanced Hierarchical Convolutional Attention Network) adapted for
ISOT Fake News Detection.

Architecture:
    Word level:     Embedding (GloVe 100d) -> BiGRU (128) -> Conv1D (128, k=5)
                    -> Skip Connection (concat) -> Masked Word Attention
    Sentence level: BiGRU (128) -> Conv1D (128, k=5)
                    -> Skip Connection (concat) -> Masked Sentence Attention
    Feature level:  FeedForward encoder on 12 stylistic + 1 VADER features (optional)
    Fusion & Head:  Concatenation -> FeedForward -> Binary classification logit
"""

from __future__ import annotations

from typing import Optional, Tuple

import numpy as np
import torch
import torch.nn as nn


class MaskedAttention(nn.Module):
    """Additive attention layer supporting binary padding masks."""

    def __init__(self, input_dim: int, attention_dim: int = 128) -> None:
        super().__init__()
        self.proj = nn.Linear(input_dim, attention_dim)
        self.context = nn.Linear(attention_dim, 1, bias=False)

    def forward(
        self, inputs: torch.Tensor, mask: Optional[torch.Tensor] = None
    ) -> Tuple[torch.Tensor, torch.Tensor]:
        """
        Args:
            inputs: [N, L, D]
            mask:   [N, L] boolean or 0/1 tensor where 1 = valid token, 0 = padding
        Returns:
            weighted_sum: [N, D]
            attn_weights: [N, L]
        """
        u = torch.tanh(self.proj(inputs))          # [N, L, A]
        scores = self.context(u).squeeze(-1)       # [N, L]

        if mask is not None:
            valid = mask > 0
            # Guard against completely padded sequences (all False) to prevent NaN
            has_valid = valid.any(dim=1, keepdim=True)
            safe_mask = torch.where(has_valid, valid, torch.ones_like(valid))
            scores = scores.masked_fill(~safe_mask, -1e9)
            attn_weights = torch.softmax(scores, dim=1)
            attn_weights = attn_weights * valid.float()
        else:
            attn_weights = torch.softmax(scores, dim=1)

        weighted_sum = torch.bmm(attn_weights.unsqueeze(1), inputs).squeeze(1)
        return weighted_sum, attn_weights


class HierarchicalConvAttentionEncoder(nn.Module):
    """Reusable BiGRU + Conv1D + Skip Connection + Masked Attention block."""

    def __init__(
        self,
        input_dim: int,
        gru_hidden: int = 128,
        cnn_filters: int = 128,
        cnn_kernel_size: int = 5,
        attention_dim: int = 128,
        dropout: float = 0.3,
    ) -> None:
        super().__init__()
        self.gru = nn.GRU(
            input_size=input_dim,
            hidden_size=gru_hidden,
            bidirectional=True,
            batch_first=True,
        )
        gru_out_dim = gru_hidden * 2

        padding = cnn_kernel_size // 2
        self.conv = nn.Conv1d(
            in_channels=gru_out_dim,
            out_channels=cnn_filters,
            kernel_size=cnn_kernel_size,
            padding=padding,
        )
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(dropout)

        self.output_dim = gru_out_dim + cnn_filters
        self.attention = MaskedAttention(self.output_dim, attention_dim=attention_dim)

    def forward(
        self, x: torch.Tensor, mask: Optional[torch.Tensor] = None
    ) -> Tuple[torch.Tensor, torch.Tensor]:
        """
        Args:
            x:    [N, L, input_dim]
            mask: [N, L]
        Returns:
            repr_vec:     [N, output_dim]
            attn_weights: [N, L]
        """
        gru_out, _ = self.gru(x)  # [N, L, 2*gru_hidden]

        # Conv1d expects [N, C, L]
        conv_in = gru_out.transpose(1, 2)
        conv_out = self.relu(self.conv(conv_in)).transpose(1, 2)  # [N, L, cnn_filters]

        # Skip connection: combine BiGRU representation with local CNN features
        combined = torch.cat([gru_out, conv_out], dim=-1)  # [N, L, output_dim]
        combined = self.dropout(combined)

        repr_vec, attn_weights = self.attention(combined, mask=mask)
        return repr_vec, attn_weights


class FeatureEncoder(nn.Module):
    """FeedForward encoder for stylistic (12) + VADER sentiment (1) features."""

    def __init__(
        self,
        num_features: int = 13,
        hidden_dim: int = 64,
        output_dim: int = 64,
        dropout: float = 0.3,
    ) -> None:
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(num_features, hidden_dim),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim, output_dim),
            nn.ReLU(),
        )
        self.output_dim = output_dim

    def forward(self, features: torch.Tensor) -> torch.Tensor:
        return self.net(features)


class eHCAN(nn.Module):
    """
    enhanced Hierarchical Convolutional Attention Network (eHCAN)
    with optional stylistic + VADER feature fusion.
    """

    def __init__(
        self,
        vocab_size: int,
        embedding_dim: int = 100,
        pretrained_embeddings: Optional[np.ndarray] = None,
        freeze_embeddings: bool = False,
        gru_hidden: int = 128,
        cnn_filters: int = 128,
        cnn_kernel_size: int = 5,
        attention_dim: int = 128,
        num_features: int = 13,
        feature_hidden_dim: int = 64,
        feature_output_dim: int = 64,
        use_features: bool = True,
        dropout: float = 0.3,
        pad_idx: int = 0,
    ) -> None:
        super().__init__()
        self.use_features = use_features
        self.pad_idx = pad_idx

        self.embedding = nn.Embedding(
            num_embeddings=vocab_size,
            embedding_dim=embedding_dim,
            padding_idx=pad_idx,
        )
        if pretrained_embeddings is not None:
            weight = torch.tensor(pretrained_embeddings, dtype=torch.float32)
            self.embedding.weight = nn.Parameter(weight, requires_grad=not freeze_embeddings)

        self.emb_dropout = nn.Dropout(dropout)

        self.word_encoder = HierarchicalConvAttentionEncoder(
            input_dim=embedding_dim,
            gru_hidden=gru_hidden,
            cnn_filters=cnn_filters,
            cnn_kernel_size=cnn_kernel_size,
            attention_dim=attention_dim,
            dropout=dropout,
        )

        self.sentence_encoder = HierarchicalConvAttentionEncoder(
            input_dim=self.word_encoder.output_dim,
            gru_hidden=gru_hidden,
            cnn_filters=cnn_filters,
            cnn_kernel_size=cnn_kernel_size,
            attention_dim=attention_dim,
            dropout=dropout,
        )

        fusion_dim = self.sentence_encoder.output_dim
        if self.use_features:
            self.feature_encoder = FeatureEncoder(
                num_features=num_features,
                hidden_dim=feature_hidden_dim,
                output_dim=feature_output_dim,
                dropout=dropout,
            )
            fusion_dim += self.feature_encoder.output_dim
        else:
            self.feature_encoder = None

        self.classifier = nn.Sequential(
            nn.Dropout(dropout),
            nn.Linear(fusion_dim, 128),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(128, 1),
        )

    def forward(
        self,
        text: torch.Tensor,
        features: Optional[torch.Tensor] = None,
        return_attention: bool = False,
    ):
        """
        Args:
            text:     [B, S, W] token IDs
            features: [B, 13] stylistic + VADER features (required if use_features=True)
            return_attention: if True, returns (logits, word_attn [B, S, W], sent_attn [B, S])
        Returns:
            logits: [B, 1] (use BCEWithLogitsLoss; sigmoid >= 0.5 -> Real, < 0.5 -> Fake)
        """
        batch_size, max_sents, max_words = text.shape

        word_mask = text != self.pad_idx                # [B, S, W]
        sent_mask = word_mask.any(dim=-1)               # [B, S]

        embedded = self.emb_dropout(self.embedding(text))  # [B, S, W, E]
        flat_embedded = embedded.view(batch_size * max_sents, max_words, -1)
        flat_word_mask = word_mask.view(batch_size * max_sents, max_words)

        sent_vecs, word_attn = self.word_encoder(flat_embedded, mask=flat_word_mask)
        sent_vecs = sent_vecs.view(batch_size, max_sents, -1)           # [B, S, D]
        word_attn = word_attn.view(batch_size, max_sents, max_words)    # [B, S, W]

        article_vec, sent_attn = self.sentence_encoder(sent_vecs, mask=sent_mask)  # [B, D]

        if self.use_features:
            if features is None:
                raise ValueError("features tensor must be provided when use_features=True")
            feat_vec = self.feature_encoder(features)
            fused = torch.cat([article_vec, feat_vec], dim=-1)
        else:
            fused = article_vec

        logits = self.classifier(fused)

        if return_attention:
            return logits, word_attn, sent_attn
        return logits
