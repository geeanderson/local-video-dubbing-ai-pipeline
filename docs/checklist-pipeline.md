# Checklist de Execução — Pipeline de Dublagem EN -> PT-BR

Use este runbook para preparar e validar ambiente antes de rodar o pipeline.

---

## 1) Sistema e projeto

- [ ] Estou em um sistema com terminal (macOS/Linux).
- [ ] Tenho espaço em disco suficiente (vídeo + temporários + modelos).
- [ ] Estou no diretório do projeto `openai-realtime-transcribe`.
- [ ] Dependências Node instaladas com `npm install`.

---

## 2) Binários obrigatórios (sempre)

- [ ] `ffmpeg` instalado e acessível no `PATH`.
- [ ] `ffprobe` instalado e acessível no `PATH`.
- [ ] `node` (18+) instalado.
- [ ] `npm` instalado.

Comandos de verificação:

```bash
ffmpeg -version
ffprobe -version
node -v
npm -v
```

---

## 3) Escolha do provider de STT (transcrição)

### Opção A — OpenAI

- [ ] Vou usar `--stt-provider openai`.
- [ ] `OPENAI_API_KEY` está definida no ambiente.

Verificação:

```bash
echo "$OPENAI_API_KEY" | sed 's/./*/g' | head -c 10; echo
```

### Opção B — Local (Whisper)

- [ ] Vou usar `--stt-provider local`.
- [ ] `whisper-cli` está instalado.
- [ ] Tenho um modelo Whisper local (`ggml-*.bin`).
- [ ] Conheço o caminho para `--whisper-model-path`.

Verificação:

```bash
whisper-cli --help
ls -la ~/.cache/whisper/ggml-*.bin
```

---

## 4) Escolha do provider de tradução

### Opção A — OpenAI

- [ ] Vou usar `--translate-provider openai`.
- [ ] `OPENAI_API_KEY` está definida no ambiente.

### Opção B — Local (Ollama)

- [ ] Vou usar `--translate-provider ollama`.
- [ ] `ollama` está instalado.
- [ ] Serviço Ollama está rodando (`127.0.0.1:11434`).
- [ ] Modelo escolhido está instalado (recomendado: `qwen2.5:14b`).
- [ ] (Opcional/recomendado) Tenho um glossário técnico em `--glossary-file`.

Verificação:

```bash
curl http://127.0.0.1:11434/api/tags
ollama list
```

---

## 5) Escolha do provider de TTS (síntese)

### Opção A — OpenAI

- [ ] Vou usar `--tts-provider openai`.
- [ ] `OPENAI_API_KEY` está definida no ambiente.

### Opção B — Local (Piper)

- [ ] Vou usar `--tts-provider local --local-tts-engine piper`.
- [ ] `piper` está instalado.
- [ ] Tenho modelo de voz `.onnx`.
- [ ] Tenho arquivo de config `.onnx.json` correspondente.
- [ ] Conheço o caminho para `--piper-model-path`.
- [ ] (Opcional) Tenho o caminho de `--piper-espeak-data` quando necessário no ambiente.

Verificação:

```bash
piper --version
ls -la ~/.local/share/piper/voices/*.onnx*
```

### Opção C — Local (Coqui)

- [ ] Vou usar `--tts-provider local --local-tts-engine coqui`.
- [ ] `tts` (Coqui CLI) está instalado.
- [ ] Tenho um modelo válido para `--coqui-model-name`.
- [ ] (Opcional) Tenho `--coqui-speaker`/`--coqui-language` definidos.

Verificação:

```bash
tts --help
```

---

## 6) Regras de chave OpenAI

- [ ] Entendo que `OPENAI_API_KEY` só é necessária se alguma etapa usar provider `openai`.
- [ ] Se STT+Tradução+TTS forem locais, não preciso de chave OpenAI.

---

## 7) Validação pré-execução do projeto

- [ ] `npm run check` passou sem erros.

Comando:

```bash
npm run check
```

---

## 8) Comandos prontos para execução

### A) OpenAI completo

```bash
npm run dub -- \
  --input "/Users/seu-usuario/Documents/courses/curso-exemplo/modulo-01/01-introducao.ts" \
  --output "./output/01-introducao.ptbr.ts" \
  --stt-provider openai \
  --translate-provider openai \
  --tts-provider openai
```

### B) Híbrido (OpenAI + Ollama)

```bash
npm run dub -- \
  --input "/Users/seu-usuario/Documents/courses/curso-exemplo/modulo-01/01-introducao.ts" \
  --output "./output/01-introducao.ptbr.ts" \
  --stt-provider openai \
  --translate-provider ollama \
  --ollama-model qwen2.5:14b \
  --glossary-file "./docs/examples/glossary-openshift.txt" \
  --tts-provider openai
```

### C) 100% local (Whisper + Ollama + Piper)

```bash
npm run dub -- \
  --input "/Users/seu-usuario/Documents/courses/curso-exemplo/modulo-01/01-introducao.ts" \
  --output "./output/01-introducao.ptbr.ts" \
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

### D) 100% local (Whisper + Ollama + Coqui)

```bash
npm run dub -- \
  --input "/Users/seu-usuario/Documents/courses/curso-exemplo/modulo-01/01-introducao.ts" \
  --output "./output/01-introducao.ptbr.ts" \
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

## 9) Saídas esperadas

- [ ] Vídeo de saída gerado em `--output`.
- [ ] Relatório gerado em `--output.report.md`.

---

## 10) Troubleshooting rápido

- [ ] Se `ollama` não responder, subi com `ollama serve` e revalidei `/api/tags`.
- [ ] Se `whisper-cli` falhar, confirmei `--whisper-model-path`.
- [ ] Se `piper` falhar, confirmei `--piper-model-path` e existência do `.onnx.json`.
- [ ] Se `coqui` falhar, validei `tts --help` e `--coqui-model-name`.
- [ ] Se usar OpenAI e receber `429`, validei billing/quota no painel.
