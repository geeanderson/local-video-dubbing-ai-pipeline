# Setup Local (Do Zero) — Copy/Paste

> Objetivo: preparar ambiente **100% local** para dublagem EN -> PT-BR com `ffmpeg` + `whisper` + `ollama` + `tts`.
>
> Este guia assume macOS com Homebrew.
>
> Para escolher e testar modelos de tradução (Qwen/NLLB/M2M100), consulte: `docs/modelos-traducao-local.md`.

## 0) Pré-requisitos base

```bash
xcode-select --install || true
```

```bash
brew update
brew install ffmpeg ollama node python@3.11
```

```bash
ffmpeg -version
ffprobe -version
node -v
npm -v
python3 --version
ollama --version
```

---

## 1) Entrar no projeto

```bash
cd /Users/geanderson/projects/tools/openai-realtime-transcribe
```

```bash
npm install
```

---

## 2) Subir Ollama e baixar modelo

> Abra um terminal separado para manter o serviço ativo.

```bash
ollama serve
```

Em outro terminal:

```bash
ollama pull qwen2.5:14b
```

```bash
ollama list
curl -s http://127.0.0.1:11434/api/tags | head
```

Teste rápido de tradução local:

```bash
curl -s http://127.0.0.1:11434/api/generate \
  -d '{
    "model":"qwen2.5:14b",
    "prompt":"Translate to pt-BR: Good morning!",
    "stream":false
  }'
```

---

## 3) Instalar STT local (escolha uma opção)

## Opção A (Recomendada): `faster-whisper` (Python)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install faster-whisper
```

Teste rápido:

```bash
python - <<'PY'
from faster_whisper import WhisperModel
print('faster-whisper OK')
PY
```

## Opção B: `whisper.cpp` (binário)

```bash
brew install whisper-cpp
```

```bash
whisper-cli --help || true
```

> Se o comando variar na sua instalação, ajuste para o binário equivalente (`main`, `whisper`, etc.).

---

## 4) Instalar TTS local (escolha uma opção)

## Opção A (Mais simples): `piper`

```bash
brew install piper
```

```bash
piper --help
```

> Depois baixe um modelo de voz PT-BR compatível com `piper` e teste com:

```bash
echo "Olá, este é um teste de voz local" | piper \
  --model /CAMINHO/VOZ-PTBR.onnx \
  --output_file /tmp/piper-test.wav
```

```bash
ffprobe -v error -show_entries stream=codec_name,sample_rate -of default=nw=1 /tmp/piper-test.wav
```

## Opção B: `coqui-tts`

```bash
source .venv/bin/activate
pip install TTS
```

```bash
tts --help
```

> Se você já tiver um modelo PT-BR instalado, faça um teste curto de síntese com o comando `tts`.

---

## 5) Criar pasta de saída e validar ferramentas

```bash
mkdir -p output
```

```bash
command -v ffmpeg
command -v ffprobe
command -v ollama
command -v node
command -v npm
```

Se estiver usando venv:

```bash
source .venv/bin/activate
python -c "import faster_whisper; print('stt ok')"
```

---

## 6) Executar pipeline atual (híbrido com OpenAI)

> O script atual do projeto (`src/batch-dub.js`) ainda usa API da OpenAI para STT/TTS/tradução.

```bash
cp .env.example .env
```

```bash
# edite .env e adicione OPENAI_API_KEY=...
```

```bash
set -a
source .env
set +a
npm run dub -- --input "/Users/seu-usuario/Documents/courses/curso-exemplo/modulo-01/01-introducao.ts" --output "./output/01-introducao.ptbr.ts"
```

---

## 7) Próximo passo para 100% local

Pipeline 100% local já suportado no script atual usando providers locais:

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

Alternativa com Coqui TTS:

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

## 8) Troubleshooting rápido

Se `ollama` não responder:

```bash
pkill -f "ollama serve" || true
ollama serve
```

Se `ffmpeg` não for encontrado:

```bash
brew install ffmpeg
hash -r
```

Se `pip` falhar em ambiente Python:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
```
