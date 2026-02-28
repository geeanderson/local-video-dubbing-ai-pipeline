# Arquitetura Local — Pipeline de Dublagem (EN -> PT-BR)

Este documento explica, de forma simples, como funciona uma arquitetura **100% local** para traduzir e dublar vídeos.

---

## 1) Visão geral (alto nível)

Pense como uma linha de produção:

1. Extrai o áudio do vídeo.
2. Transcreve o áudio inglês para texto.
3. Traduz o texto para português.
4. Gera nova voz em português.
5. Junta áudio novo no vídeo original.

> Para comparar modelos de tradução (Qwen/NLLB/M2M100), veja: `docs/modelos-traducao-local.md`.

### Diagrama (alto nível)

```text
┌──────────────┐
│   Usuário    │
│ (Terminal)   │
└──────┬───────┘
       │ npm run dub:local
       ▼
┌──────────────────────────┐
│ Orquestrador (Node.js)   │
│ script batch-dub-local   │
└───┬─────────┬─────────┬──┘
    │         │         │
    │         │         └───────────────────────────────┐
    │         │                                         │
    ▼         ▼                                         ▼
┌─────────┐ ┌───────────────┐                     ┌──────────────┐
│ FFmpeg  │ │ Whisper/STT    │                    │ Ollama       │
│ extrai  │ │ áudio -> texto │                    │ qwen2.5:14b  │
│ áudio   │ └───────┬────────┘                    │ tradução     │
└────┬────┘         │                             └──────┬───────┘
     │              │ texto EN                           │ texto PT-BR
     │ WAV          ▼                                    ▼
     │        ┌───────────────┐                    ┌──────────────┐
     └──────▶ │ TTS (Piper/   │ ◀──────────────────│texto traduz. │
              │ Coqui)        │                    └──────────────┘
              │ texto -> áudio│
              └──────┬────────┘
                     │ áudio PT-BR
                     ▼
               ┌──────────────┐
               │ FFmpeg       │
               │ mux vídeo+áud│
               └──────┬───────┘
                      ▼
               ┌──────────────┐
               │ vídeo final  │
               │  .ptbr.mkv   │
               └──────────────┘
```

### Diagrama (quem chama quem)

```text
[Node.js Orquestrador]
   ├─spawn─> ffmpeg            (extrai WAV do vídeo)
   ├─spawn─> whisper/faster    (gera transcrição EN)
   ├─HTTP ─> ollama:11434      (tradução EN -> PT-BR)
   ├─spawn─> piper/coqui       (gera WAV PT-BR)
   ├─spawn─> ffmpeg            (ajusta duração/tempo)
   └─spawn─> ffmpeg            (mux final no vídeo)
```

---

## 2) O que é cada recurso (programa, serviço ou dependência)

- `FFmpeg`: **programa/binário** de linha de comando para manipulação de áudio/vídeo.
- `Whisper` / `Faster-Whisper`:
  - `whisper.cpp`: **programa/binário** local.
  - `faster-whisper`: **biblioteca Python** (+ modelos).
- `Ollama`: **serviço local** que expõe uma API HTTP para o modelo (`qwen2.5:14b`).
- `TTS` (`Piper` / `Coqui`):
  - `piper`: **binário** + arquivo de voz/modelo.
  - `coqui-tts`: **biblioteca Python** + modelos.
- `Script Node.js`: **aplicação orquestradora** que conecta tudo e executa o pipeline.

Resumo: a solução mistura **binários**, **serviços locais**, **bibliotecas** e **modelos de IA** baixados localmente.

---

## 3) Como os dados circulam (workflow simples)

1. Você executa um comando no terminal com o vídeo de entrada.
2. O orquestrador chama `ffmpeg` e extrai `audio_en.wav`.
3. O STT transforma áudio em `transcript_en.txt`.
4. O orquestrador envia texto EN para `ollama` e recebe `translation_pt.txt`.
5. O TTS converte o texto PT-BR para `tts_pt.wav`.
6. O orquestrador ajusta duração/sincronia da fala PT-BR.
7. `ffmpeg` junta vídeo original + nova trilha e gera `video.ptbr.mkv`.

---

## 4) Mapa de arquivos do pipeline

- Entrada:
  - `video.mkv` (ou `.mp4`)
- Temporários (exemplo):
  - `audio_en.wav`
  - `transcript_en.txt`
  - `translation_pt.txt`
  - `tts_pt.wav`
  - `tts_pt_stretched.wav`
- Saída:
  - `video.ptbr.mkv`
  - `video.ptbr.report.md` (opcional)

---

## 5) Checklist de instalação (macOS)

Use esta lista para preparar ambiente local.

### 5.1 FFmpeg

- Instalar:
  - `brew install ffmpeg`
- Verificar:
  - `ffmpeg -version`
  - `ffprobe -version`

### 5.2 Ollama + modelo

- Instalar Ollama:
  - `brew install ollama` (ou instalador oficial)
- Iniciar serviço:
  - `ollama serve`
- Baixar modelo:
  - `ollama pull qwen2.5:14b`
- Verificar:
  - `ollama list`
  - `curl http://127.0.0.1:11434/api/tags`

### 5.3 STT local (escolher uma opção)

- Opção A — `whisper.cpp` (binário):
  - Instalar/binário conforme distribuição
  - Baixar modelo Whisper (ex.: `base`, `small`, `medium`)
  - Verificar comando disponível (ex.: `whisper-cli --help`)

- Opção B — `faster-whisper` (Python):
  - `python3 -m venv .venv`
  - `source .venv/bin/activate`
  - `pip install faster-whisper`
  - Verificar import em Python

### 5.4 TTS local (escolher uma opção)

- Opção A — `piper`:
  - Instalar binário `piper`
  - Baixar um modelo de voz PT-BR compatível
  - Testar geração de áudio curta

- Opção B — `coqui-tts`:
  - `pip install TTS`
  - Baixar/selecionar voz PT-BR
  - Testar comando `tts`

### 5.5 Node.js (orquestrador)

- Instalar Node.js 18+
- No projeto:
  - `npm install`
- Verificar:
  - `node -v`
  - `npm -v`

---

## 6) Conectividade e responsabilidade de cada peça

- `Node.js` é o controlador central.
- `FFmpeg` só faz mídia (extrair, converter, muxar).
- `STT` só entende fala e vira texto.
- `Ollama` só traduz/reescreve texto (LLM local).
- `TTS` só transforma texto traduzido em voz.

Se uma etapa falhar, o pipeline para e reporta erro; as outras etapas permanecem independentes.

---

## 7) Analogia para quem está começando

Imagine um estúdio com 5 salas:

1. Sala de captura separa o áudio do vídeo (`ffmpeg`).
2. Sala de transcrição escreve tudo que foi falado (`whisper`).
3. Sala de tradução converte inglês para português (`ollama`).
4. Sala de locução grava a nova fala (`tts`).
5. Sala de edição cola a nova voz no filme (`ffmpeg`).

No final, você sai com o mesmo vídeo, mas com voz em português.
