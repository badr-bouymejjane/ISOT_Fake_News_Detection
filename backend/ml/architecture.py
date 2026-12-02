"""Architecture extracted from supplied training notebook, cell 12."""
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.nn.utils.rnn import pack_padded_sequence, pad_packed_sequence

EMBED_DIM, GRU_UNITS = 100, 128
CNN_FILTERS, CNN_KERNEL, ATTN_DIM = 128, 5, 128
META_HIDDEN, DROPOUT = 64, 0.30

def masked_softmax(scores,mask,dim=-1):
    mask=mask.bool()
    scores=scores.masked_fill(~mask,torch.finfo(scores.dtype).min)
    w=torch.softmax(scores,dim=dim)*mask.to(scores.dtype)
    return w/w.sum(dim=dim,keepdim=True).clamp_min(1e-12)

def packed_gru(gru,x,lengths):
    safe=lengths.clamp(min=1).detach().cpu()
    packed=pack_padded_sequence(x,safe,batch_first=True,enforce_sorted=False)
    out,_=gru(packed)
    out,_=pad_packed_sequence(out,batch_first=True,total_length=x.size(1))
    return out

class eHCAN(nn.Module):
    def __init__(self,vocab_size,meta_dim=13,use_meta=True,pretrained=None):
        super().__init__()
        self.use_meta=use_meta
        self.embedding=nn.Embedding(vocab_size,EMBED_DIM,padding_idx=0)
        if pretrained is not None: self.embedding.weight.data.copy_(torch.from_numpy(pretrained))
        self.emb_drop=nn.Dropout(DROPOUT)

        self.word_gru=nn.GRU(EMBED_DIM,GRU_UNITS,bidirectional=True,batch_first=True)
        self.word_cnn=nn.Conv1d(2*GRU_UNITS,CNN_FILTERS,CNN_KERNEL,padding=CNN_KERNEL//2)
        self.word_dim=CNN_FILTERS+EMBED_DIM
        self.word_attn_fc=nn.Linear(self.word_dim,ATTN_DIM)
        self.word_attn_score=nn.Linear(ATTN_DIM,1,bias=False)

        self.sent_gru=nn.GRU(self.word_dim,GRU_UNITS,bidirectional=True,batch_first=True)
        self.sent_cnn=nn.Conv1d(2*GRU_UNITS,CNN_FILTERS,CNN_KERNEL,padding=CNN_KERNEL//2)
        self.doc_dim=CNN_FILTERS+self.word_dim
        self.sent_attn_fc=nn.Linear(self.doc_dim,ATTN_DIM)
        self.sent_attn_score=nn.Linear(ATTN_DIM,1,bias=False)

        self.drop=nn.Dropout(DROPOUT)
        if use_meta:
            self.meta_fc=nn.Linear(meta_dim,META_HIDDEN)
            fusion_dim=self.doc_dim+META_HIDDEN
        else: fusion_dim=self.doc_dim
        self.classifier=nn.Linear(fusion_dim,1)

    def forward(self,x,feats=None,return_attention=False):
        B,S,W=x.shape
        word_mask=x.ne(0)
        sent_mask=word_mask.any(-1)

        emb=self.emb_drop(self.embedding(x))
        emb_flat=emb.reshape(B*S,W,-1)
        wm=word_mask.reshape(B*S,W)
        word_lengths=wm.sum(-1)
        wg=packed_gru(self.word_gru,emb_flat,word_lengths)
        wc=F.relu(self.word_cnn(wg.transpose(1,2))).transpose(1,2)
        wskip=self.drop(torch.cat([wc,emb_flat],dim=-1))
        ws=torch.tanh(self.word_attn_fc(wskip))
        alpha_w=masked_softmax(self.word_attn_score(ws).squeeze(-1),wm)
        sent_vec=torch.bmm(alpha_w.unsqueeze(1),wskip).squeeze(1).reshape(B,S,self.word_dim)

        sg=packed_gru(self.sent_gru,sent_vec,sent_mask.sum(-1))
        sc=F.relu(self.sent_cnn(sg.transpose(1,2))).transpose(1,2)
        sskip=self.drop(torch.cat([sc,sent_vec],dim=-1))
        ss=torch.tanh(self.sent_attn_fc(sskip))
        alpha_s=masked_softmax(self.sent_attn_score(ss).squeeze(-1),sent_mask)
        doc=torch.bmm(alpha_s.unsqueeze(1),sskip).squeeze(1)

        if self.use_meta:
            if feats is None: raise ValueError("feats requis pour eHCAN complet")
            meta=self.drop(F.relu(self.meta_fc(feats)))
            fused=torch.cat([doc,meta],dim=-1)
        else: fused=doc
        logits=self.classifier(self.drop(fused)).squeeze(-1)
        if return_attention: return logits,alpha_s,alpha_w.reshape(B,S,W)
        return logits

