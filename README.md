# Local Video Dubbing AI Pipeline

Pipeline em lote para dublagem de vídeos de **inglês para português (pt-BR)**, com execução **híbrida** ou **100% local**.

O fluxo permite combinar providers por etapa:

- STT (transcrição): OpenAI ou Whisper local (`whisper-cli`)
- Tradução: OpenAI ou Ollama local (ex.: `qwen2.5:14b`)
- TTS (voz): OpenAI, Piper local ou Coqui local

---

## Funcionalidades

- Processa arquivo de vídeo (`.mp4`, `.mkv`, `.ts`, etc.) em lote por execução.
- Extrai áudio, transcreve EN, traduz para PT-BR, sintetiza voz e remuxa no vídeo final.
- Gera relatório `*.report.md` com resumo da execução e texto EN/PT.
- Suporta configuração por flags para alternar providers sem mudar código.

---

## Arquitetura (alto nível)

```text
┌──────────────┐
│   Usuário    │
│ (Terminal)   │
└──────┬───────┘
       │ npm run dub
       ▼
┌──────────────────────────┐
│ Orquestrador (Node.js)   │
│ src/batch-dub.js         │
└───┬─────────┬─────────┬──┘
    │         │         │
    ▼         ▼         ▼
 FFmpeg      STT      Tradução
 extração   OpenAI/    OpenAI/
            Whisper    Ollama
              │           │
              └────┬──────┘
                   ▼
              TTS OpenAI/
              Piper/Coqui
                   │
                   ▼
              FFmpeg (mux)
                   │
                   ▼
            vídeo final PT-BR
```

---

## Fluxo de execução

1. Extrai áudio mono 16k com `ffmpeg`.
2. Transcreve áudio EN (OpenAI ou Whisper local).
3. Traduz EN -> PT-BR (OpenAI ou Ollama).
4. Sintetiza voz PT-BR (OpenAI, Piper ou Coqui).
5. Ajusta duração da trilha de voz.
6. Remuxa vídeo + nova trilha de áudio.
7. Gera relatório `output.report.md`.

---

## Instalação

### Requisitos base

- Node.js 18+
- `ffmpeg` e `ffprobe` no `PATH`

```bash
npm install
```

### Requisitos por provider

- OpenAI: `OPENAI_API_KEY` (somente se alguma etapa usar provider `openai`)
- Ollama: serviço local ativo (`http://127.0.0.1:11434`) + modelo instalado
- Whisper local: `whisper-cli` + arquivo de modelo `ggml-*.bin`
- Piper local: `piper` + modelo `.onnx` (+ `.onnx.json`)
- Coqui local: comando `tts` + `--coqui-model-name`

---

## Uso

### 1) OpenAI completo

```bash
npm run dub -- \
  --input "/Users/seu/arquivo/de/video.avi" \
  --output "./output/arquivodesaida.ptbr.avi" \
  --stt-provider openai \
  --translate-provider openai \
  --tts-provider openai
```

### 2) Híbrido (OpenAI + Ollama)

```bash
npm run dub -- \
  --input "/Users/seu/arquivo/de/video.avi" \
  --output "./output/arquivodesaida.ptbr.avi" \
  --stt-provider openai \
  --translate-provider ollama \
  --ollama-model qwen2.5:14b \
  --tts-provider openai
```

### 3) 100% local (Whisper + Ollama + Piper)

```bash
npm run dub -- \
  --input "/Users/seu/arquivo/de/video.avi" \
  --output "./output/arquivodesaida.ptbr.avi" \
  --stt-provider local \
  --whisper-command whisper-cli \
  --whisper-model-path "/Users/seu-usuario/.cache/whisper/ggml-large-v3-turbo.bin" \
  --translate-provider ollama \
  --ollama-model qwen2.5:14b \
  --glossary-file "./docs/examples/glossary-openshift.txt" \
  --tts-provider local \
  --local-tts-engine piper \
  --piper-command piper \
  --piper-espeak-data "/opt/homebrew/share/espeak-ng-data" \
  --piper-model-path "/Users/seu-usuario/.local/share/piper/voices/pt_BR-faber-medium.onnx"
```

### 4) 100% local (Whisper + Ollama + Coqui)

```bash
npm run dub -- \
  --input "/Users/seu/arquivo/de/video.avi" \
  --output "./output/arquivodesaida.ptbr.avi" \
  --stt-provider local \
  --whisper-command whisper-cli \
  --whisper-model-path "/Users/seu-usuario/.cache/whisper/ggml-large-v3-turbo.bin" \
  --translate-provider ollama \
  --ollama-model qwen2.5:14b \
  --glossary-file "./docs/examples/glossary-openshift.txt" \
  --tts-provider local \
  --local-tts-engine coqui \
  --coqui-command tts \
  --coqui-model-name tts_models/multilingual/multi-dataset/xtts_v2 \
  --coqui-language pt
```

---

## Principais flags

- `--input` caminho do vídeo de entrada
- `--output` caminho do vídeo de saída
- `--stt-provider openai|local`
- `--translate-provider openai|ollama`
- `--tts-provider openai|local`
- `--local-tts-engine piper|coqui`
- `--whisper-model-path` obrigatório para STT local
- `--ollama-model` modelo de tradução local
- `--glossary-file` arquivo de glossário técnico para preservar termos
- `--piper-model-path` obrigatório para Piper
- `--piper-espeak-data` opcional/recomendado em alguns ambientes
- `--coqui-model-name` obrigatório para Coqui

### Formato do glossário

Suporta linhas no formato:

- `termo_origem=termo_destino`
- `termo` (equivale a `termo=termo`, útil para "não traduzir")

Linhas iniciadas por `#` são comentários.

Exemplo:

```text
# OpenShift / Kubernetes
OpenShift=OpenShift
Kubernetes=Kubernetes
Operator=Operator
Cluster=Cluster
namespace=namespace
Route=Route
Deployment=Deployment
```

---

## Saídas

- Vídeo final no caminho definido em `--output`
- Relatório em `--output.report.md`

---

## Troubleshooting rápido

- Arquivo não encontrado: remova espaços extras e valide com `ls -la "..."`.
- Ollama indisponível: suba com `ollama serve` e teste `curl http://127.0.0.1:11434/api/tags`.
- Whisper falhou: confirme `whisper-cli --help` e caminho de `--whisper-model-path`.
- Piper falhou: valide `--piper-model-path`, arquivo `.onnx.json` e `--piper-espeak-data` quando necessário.
- Coqui falhou: valide `tts --help` e `--coqui-model-name`.
- OpenAI 429: verificar billing/quota no painel da OpenAI.

---

## Documentação adicional

- Arquitetura detalhada: `docs/arquitetura-local.md`
- Setup completo: `docs/setup-local.md`
- Modelos de tradução: `docs/modelos-traducao-local.md`
- Runbook/checklist: `docs/checklist-pipeline.md`
