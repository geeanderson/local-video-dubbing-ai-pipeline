# Modelos de Tradução Local (EN -> PT-BR)

Este documento descreve opções de modelo para a etapa de **tradução** no pipeline local de dublagem.

Objetivo: permitir que você teste alternativas e escolha o melhor equilíbrio entre **qualidade**, **velocidade** e **uso de hardware**.

---

## 1) Resumo rápido (quando usar cada um)

- `qwen2.5:14b` (Ollama): melhor ponto de partida para uso geral e facilidade de setup.
- `qwen2.5:32b` (Ollama): tende a melhorar qualidade/consistência, com custo maior de RAM/VRAM e latência.
- `NLLB-200` (Hugging Face): opção focada em tradução multilíngue; boa escolha para testes de fidelidade.
- `M2M100` (Hugging Face): outra alternativa clássica de tradução many-to-many.

---

## 2) Características por modelo

## A) `qwen2.5:14b` (Ollama)

- Tipo: LLM geral instruído (não exclusivamente tradutor).
- Ponto forte: fácil de usar com `ollama`; ótimo para começar rápido.
- Trade-off: pode “interpretar” mais o texto (menos literal) se o prompt não for controlado.
- Recomendado para: MVP e uso diário com boa qualidade/custo.

## B) `qwen2.5:32b` (Ollama)

- Tipo: LLM geral instruído, versão maior da família.
- Ponto forte: tende a melhorar consistência em trechos longos e técnicos.
- Trade-off: exige mais hardware e é mais lento.
- Recomendado para: quando você tem máquina forte e quer subir qualidade.

## C) `NLLB-200` (ex.: `facebook/nllb-200-distilled-600M`)

- Tipo: modelo especializado em tradução multilíngue.
- Ponto forte: foco em MT (machine translation), geralmente mais fiel na tradução pura.
- Trade-off: integração costuma ser via Python/Transformers (não tão plug-and-play quanto Ollama).
- Recomendado para: benchmark de fidelidade EN -> PT-BR.

## D) `M2M100` (ex.: `facebook/m2m100_1.2B`)

- Tipo: modelo many-to-many de tradução.
- Ponto forte: pipeline conhecido e estável para tradução.
- Trade-off: também requer setup Python e pode ser mais pesado.
- Recomendado para: comparação com NLLB em cenários específicos.

---

## 3) Como implementar cada opção no pipeline

No pipeline local, apenas a etapa de tradução muda:

1. STT gera `transcript_en.txt`.
2. Tradutor converte para `translation_pt.txt`.
3. TTS lê `translation_pt.txt`.

## Interface recomendada no seu script

Adicionar flags no orquestrador:

- `--translate-provider ollama|nllb|m2m100`
- `--ollama-model qwen2.5:14b`
- `--ollama-url http://127.0.0.1:11434`
- `--translation-chunk-size 1200`

---

## 4) Steps de instalação e uso por opção

## Opção 1 — `Ollama + qwen2.5:14b` (recomendada para começar)

### Instalação

```bash
brew install ollama
ollama serve
```

Em outro terminal:

```bash
ollama pull qwen2.5:14b
ollama list
```

### Teste rápido

```bash
curl -s http://127.0.0.1:11434/api/generate \
  -d '{
    "model":"qwen2.5:14b",
    "prompt":"Translate to pt-BR, preserving meaning and tone: The meeting starts at 9 AM.",
    "stream":false
  }'
```

### Uso no pipeline

```bash
npm run dub:local -- \
  --input "/caminho/video.mkv" \
  --output "./output/video.ptbr.mkv" \
  --translate-provider ollama \
  --ollama-model qwen2.5:14b
```

## Opção 2 — `Ollama + qwen2.5:32b` (qualidade maior)

### Instalação

```bash
ollama pull qwen2.5:32b
ollama list
```

### Uso no pipeline

```bash
npm run dub:local -- \
  --input "/caminho/video.mkv" \
  --output "./output/video.ptbr.mkv" \
  --translate-provider ollama \
  --ollama-model qwen2.5:32b
```

## Opção 3 — `NLLB-200` (foco em tradução)

### Instalação base (Python)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install transformers sentencepiece torch
```

### Teste rápido (script inline)

```bash
python - <<'PY'
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

model_name = "facebook/nllb-200-distilled-600M"
tokenizer = AutoTokenizer.from_pretrained(model_name)
model = AutoModelForSeq2SeqLM.from_pretrained(model_name)

text = "The meeting starts at 9 AM."
inputs = tokenizer(text, return_tensors="pt")
forced_bos_token_id = tokenizer.convert_tokens_to_ids("por_Latn")
output = model.generate(**inputs, forced_bos_token_id=forced_bos_token_id, max_new_tokens=128)
print(tokenizer.decode(output[0], skip_special_tokens=True))
PY
```

### Uso no pipeline

```bash
npm run dub:local -- \
  --input "/caminho/video.mkv" \
  --output "./output/video.ptbr.mkv" \
  --translate-provider nllb
```

## Opção 4 — `M2M100` (alternativa de tradução)

### Instalação base (Python)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install transformers sentencepiece torch
```

### Teste rápido (script inline)

```bash
python - <<'PY'
from transformers import M2M100ForConditionalGeneration, M2M100Tokenizer

model_name = "facebook/m2m100_1.2B"
tokenizer = M2M100Tokenizer.from_pretrained(model_name)
model = M2M100ForConditionalGeneration.from_pretrained(model_name)

text = "The meeting starts at 9 AM."
tokenizer.src_lang = "en"
encoded = tokenizer(text, return_tensors="pt")
generated_tokens = model.generate(**encoded, forced_bos_token_id=tokenizer.get_lang_id("pt"))
print(tokenizer.batch_decode(generated_tokens, skip_special_tokens=True)[0])
PY
```

### Uso no pipeline

```bash
npm run dub:local -- \
  --input "/caminho/video.mkv" \
  --output "./output/video.ptbr.mkv" \
  --translate-provider m2m100
```

---

## 5) Prompt recomendado para modelos LLM (Ollama)

Use este padrão para reduzir alucinação e manter fidelidade:

```text
You are a professional EN->pt-BR translator.
Rules:
1) Preserve meaning and tone.
2) Keep names, numbers and technical terms accurate.
3) Do not summarize.
4) Return only translated text.
```

---

## 6) Estratégia de avaliação (A/B)

Teste os modelos com o mesmo trecho (2–5 minutos) e compare:

- Fidelidade semântica (mudou significado?)
- Fluidez em PT-BR (soa natural?)
- Consistência de termos técnicos
- Tempo de processamento
- Uso de CPU/RAM/VRAM

Sugestão prática: começar com `qwen2.5:14b`, depois comparar com `NLLB-200` no mesmo arquivo e escolher um padrão.

---

## 7) Recomendação final (ordem de adoção)

1. `qwen2.5:14b` para colocar de pé rapidamente.
2. Teste `NLLB-200` para medir ganho em tradução pura.
3. Se necessário e se hardware permitir, testar `qwen2.5:32b` para qualidade extra.

