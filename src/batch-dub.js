import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import OpenAI from 'openai';

function parseArgs(argv) {
  const args = {
    input: null,
    output: null,
    voice: 'alloy',
    model: 'gpt-4o-mini-transcribe',
    ttsModel: 'gpt-4o-mini-tts',
    lang: 'pt-BR',
    sttProvider: 'openai',
    translateProvider: 'openai',
    ttsProvider: 'openai',
    localTtsEngine: 'piper',
    ollamaModel: 'qwen2.5:14b',
    whisperCommand: 'whisper-cli',
    whisperModelPath: null,
    piperCommand: 'piper',
    piperModelPath: null,
    piperEspeakData: null,
    coquiCommand: 'tts',
    coquiModelName: null,
    coquiSpeaker: null,
    coquiLanguage: 'pt',
    glossaryFile: null
  };

  for (let index = 2; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--input') args.input = argv[index + 1], (index += 1);
    else if (token === '--output') args.output = argv[index + 1], (index += 1);
    else if (token === '--voice') args.voice = argv[index + 1], (index += 1);
    else if (token === '--stt-provider') args.sttProvider = argv[index + 1], (index += 1);
    else if (token === '--stt-model') args.model = argv[index + 1], (index += 1);
    else if (token === '--tts-provider') args.ttsProvider = argv[index + 1], (index += 1);
    else if (token === '--tts-model') args.ttsModel = argv[index + 1], (index += 1);
    else if (token === '--lang') args.lang = argv[index + 1], (index += 1);
    else if (token === '--translate-provider') args.translateProvider = argv[index + 1], (index += 1);
    else if (token === '--ollama-model') args.ollamaModel = argv[index + 1], (index += 1);
    else if (token === '--local-tts-engine') args.localTtsEngine = argv[index + 1], (index += 1);
    else if (token === '--whisper-command') args.whisperCommand = argv[index + 1], (index += 1);
    else if (token === '--whisper-model-path') args.whisperModelPath = argv[index + 1], (index += 1);
    else if (token === '--piper-command') args.piperCommand = argv[index + 1], (index += 1);
    else if (token === '--piper-model-path') args.piperModelPath = argv[index + 1], (index += 1);
    else if (token === '--piper-espeak-data') args.piperEspeakData = argv[index + 1], (index += 1);
    else if (token === '--coqui-command') args.coquiCommand = argv[index + 1], (index += 1);
    else if (token === '--coqui-model-name') args.coquiModelName = argv[index + 1], (index += 1);
    else if (token === '--coqui-speaker') args.coquiSpeaker = argv[index + 1], (index += 1);
    else if (token === '--coqui-language') args.coquiLanguage = argv[index + 1], (index += 1);
    else if (token === '--glossary-file') args.glossaryFile = argv[index + 1], (index += 1);
  }

  if (!['openai', 'local'].includes(args.sttProvider)) {
    throw new Error('`--stt-provider` deve ser `openai` ou `local`.');
  }

  if (!['openai', 'local'].includes(args.ttsProvider)) {
    throw new Error('`--tts-provider` deve ser `openai` ou `local`.');
  }

  if (!['piper', 'coqui'].includes(args.localTtsEngine)) {
    throw new Error('`--local-tts-engine` deve ser `piper` ou `coqui`.');
  }

  if (!['openai', 'ollama'].includes(args.translateProvider)) {
    throw new Error('`--translate-provider` deve ser `openai` ou `ollama`.');
  }

  if (args.sttProvider === 'local' && !args.whisperModelPath) {
    throw new Error('Para `--stt-provider local`, informe `--whisper-model-path`.');
  }

  if (args.ttsProvider === 'local' && args.localTtsEngine === 'piper' && !args.piperModelPath) {
    throw new Error('Para `--tts-provider local --local-tts-engine piper`, informe `--piper-model-path`.');
  }

  if (args.ttsProvider === 'local' && args.localTtsEngine === 'coqui' && !args.coquiModelName) {
    throw new Error('Para `--tts-provider local --local-tts-engine coqui`, informe `--coqui-model-name`.');
  }

  if (!args.input) {
    throw new Error('Uso: npm run dub -- --input video.mp4 [--output video-pt.mp4]');
  }

  if (!args.output) {
    const parsed = path.parse(args.input);
    args.output = path.join(parsed.dir, `${parsed.name}.ptbr${parsed.ext || '.mp4'}`);
  }

  return args;
}

async function loadGlossaryEntries(glossaryFile) {
  if (!glossaryFile) return [];

  const text = await fsp.readFile(glossaryFile, 'utf8');
  const entries = [];

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const splitIndex = line.indexOf('=');
    if (splitIndex === -1) {
      entries.push({ source: line, target: line });
      continue;
    }

    const source = line.slice(0, splitIndex).trim();
    const target = line.slice(splitIndex + 1).trim();
    if (!source) continue;
    entries.push({ source, target: target || source });
  }

  return entries;
}

function formatGlossaryInstructions(glossaryEntries) {
  if (!glossaryEntries.length) return '';

  const lines = glossaryEntries.map((entry, index) => `${index + 1}. ${entry.source} => ${entry.target}`);
  return [
    'Glossário obrigatório (prioridade máxima):',
    ...lines,
    'Regras de glossário:',
    '- Preserve exatamente os termos técnicos e siglas.',
    '- Se houver conflito, priorize o glossário.',
    '- Mantenha capitalização de nomes de produto.',
    ''
  ].join('\n');
}

function runCommand(command, commandArgs, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, {
      stdio: 'inherit',
      ...options
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Falha ao executar ${command} ${commandArgs.join(' ')} (code ${code})`));
    });
  });
}

async function runCommandCapture(command, commandArgs, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, {
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`Falha ao executar ${command}: ${stderr || stdout}`));
    });
  });
}

async function getDurationSeconds(inputFile) {
  const { stdout } = await runCommandCapture('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    inputFile
  ]);
  const value = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(value)) throw new Error('Não foi possível determinar duração do vídeo.');
  return value;
}

async function extractAudio(inputFile, wavOut) {
  await runCommand('ffmpeg', [
    '-y',
    '-i',
    inputFile,
    '-vn',
    '-ac',
    '1',
    '-ar',
    '16000',
    '-c:a',
    'pcm_s16le',
    wavOut
  ]);
}

async function transcribe(client, wavPath, model) {
  const result = await client.audio.transcriptions.create({
    file: fs.createReadStream(wavPath),
    model,
    response_format: 'text'
  });

  if (typeof result !== 'string') {
    return `${result?.text || ''}`.trim();
  }

  return result.trim();
}

async function transcribeLocalWithWhisper(wavPath, whisperCommand, whisperModelPath, outputPrefix) {
  await runCommand(whisperCommand, ['-m', whisperModelPath, '-f', wavPath, '-otxt', '-of', outputPrefix]);
  const transcriptPath = `${outputPrefix}.txt`;
  const transcript = (await fsp.readFile(transcriptPath, 'utf8')).trim();
  if (!transcript) throw new Error('Transcrição local via whisper retornou vazia.');
  return transcript;
}

async function translateToPt(client, englishText, lang, glossaryEntries) {
  const glossaryText = formatGlossaryInstructions(glossaryEntries);
  const response = await client.responses.create({
    model: 'gpt-4.1-mini',
    input: [
      {
        role: 'system',
        content:
          'Você é um tradutor técnico e natural. Traduza para o português do Brasil, mantendo sentido, tom e clareza. Preserve termos técnicos conforme glossário quando fornecido.'
      },
      {
        role: 'user',
        content: `Traduza para ${lang} o texto abaixo, sem comentários adicionais.\n\n${glossaryText}Texto:\n\n${englishText}`
      }
    ]
  });

  const translated = response.output_text?.trim();
  if (!translated) throw new Error('A tradução retornou vazia.');
  return translated;
}

async function translateToPtWithOllama(englishText, lang, model, glossaryEntries) {
  const glossaryText = formatGlossaryInstructions(glossaryEntries);
  const prompt = [
    `Translate to ${lang}.`,
    'Rules:',
    '1) Preserve meaning and tone.',
    '2) Keep names, numbers, and technical terms accurate.',
    '3) Do not summarize or add comments.',
    '4) Return only translated text.',
    '5) If glossary is provided, it has highest priority.',
    '',
    glossaryText,
    '',
    englishText
  ].join('\n');

  const response = await fetch('http://127.0.0.1:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Falha ao traduzir com Ollama (${response.status}): ${body}`);
  }

  const data = await response.json();
  const translated = `${data?.response || ''}`.trim();
  if (!translated) throw new Error('A tradução via Ollama retornou vazia.');
  return translated;
}

async function translateWithProvider(client, englishText, args) {
  if (args.translateProvider === 'ollama') {
    return translateToPtWithOllama(englishText, args.lang, args.ollamaModel, args.glossaryEntries);
  }
  if (!client) {
    throw new Error('OPENAI_API_KEY ausente para tradução com `--translate-provider openai`.');
  }
  return translateToPt(client, englishText, args.lang, args.glossaryEntries);
}

async function synthesizePtTts(client, text, outputWav, ttsModel, voice) {
  const tts = await client.audio.speech.create({
    model: ttsModel,
    voice,
    input: text,
    format: 'wav'
  });

  const buffer = Buffer.from(await tts.arrayBuffer());
  await fsp.writeFile(outputWav, buffer);
}

async function synthesizePtTtsLocalWithPiper(text, outputWav, piperCommand, piperModelPath, piperEspeakData) {
  const piperArgs = ['--model', piperModelPath, '--output_file', outputWav];
  if (piperEspeakData) {
    piperArgs.push('--espeak-data', piperEspeakData);
  }

  await new Promise((resolve, reject) => {
    const child = spawn(piperCommand, piperArgs, {
      stdio: ['pipe', 'inherit', 'inherit']
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Falha ao executar ${piperCommand} (code ${code})`));
    });

    child.stdin.write(text);
    child.stdin.end();
  });
}

async function synthesizePtTtsLocalWithCoqui(text, outputWav, coquiCommand, coquiModelName, coquiSpeaker, coquiLanguage) {
  const commandArgs = ['--text', text, '--out_path', outputWav, '--model_name', coquiModelName];
  if (coquiSpeaker) commandArgs.push('--speaker_idx', coquiSpeaker);
  if (coquiLanguage) commandArgs.push('--language_idx', coquiLanguage);

  await runCommand(coquiCommand, commandArgs);
}

async function stretchAudioToDuration(inputWav, outputWav, targetSeconds) {
  const sourceSeconds = await getDurationSeconds(inputWav);
  if (sourceSeconds <= 0 || targetSeconds <= 0) {
    throw new Error('Duração inválida para ajuste de tempo do áudio.');
  }

  const speed = sourceSeconds / targetSeconds;
  const clamped = Math.max(0.5, Math.min(2.0, speed));

  await runCommand('ffmpeg', [
    '-y',
    '-i',
    inputWav,
    '-filter:a',
    `atempo=${clamped.toFixed(4)}`,
    outputWav
  ]);
}

async function muxVideoWithAudio(inputVideo, dubbedAudio, outputVideo) {
  await runCommand('ffmpeg', [
    '-y',
    '-i',
    inputVideo,
    '-i',
    dubbedAudio,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-shortest',
    outputVideo
  ]);
}

async function writeReport(reportPath, data) {
  const lines = [
    '# Relatório de dublagem (MVP)',
    '',
    `Input: ${data.input}`,
    `Output: ${data.output}`,
    `STT provider: ${data.sttProvider}`,
    `STT model: ${data.sttModel}`,
    `TTS provider: ${data.ttsProvider}`,
    `TTS model: ${data.ttsModel}`,
    `Voice: ${data.voice}`,
    `Lang: ${data.lang}`,
    `Translate provider: ${data.translateProvider}`,
    `Ollama model: ${data.ollamaModel}`,
    `Local TTS engine: ${data.localTtsEngine}`,
    `Whisper command: ${data.whisperCommand}`,
    `Whisper model path: ${data.whisperModelPath || '-'}`,
    `Piper command: ${data.piperCommand}`,
    `Piper model path: ${data.piperModelPath || '-'}`,
    `Piper espeak data: ${data.piperEspeakData || '-'}`,
    `Coqui command: ${data.coquiCommand}`,
    `Coqui model name: ${data.coquiModelName || '-'}`,
    `Coqui speaker: ${data.coquiSpeaker || '-'}`,
    `Coqui language: ${data.coquiLanguage || '-'}`,
    `Glossary file: ${data.glossaryFile || '-'}`,
    `Glossary entries: ${data.glossaryEntriesCount || 0}`,
    '',
    '## Transcript (EN)',
    '',
    data.transcript,
    '',
    '## Tradução (PT-BR)',
    '',
    data.translation,
    ''
  ];
  await fsp.writeFile(reportPath, lines.join('\n'), 'utf8');
}

async function main() {
  const args = parseArgs(process.argv);
  args.glossaryEntries = await loadGlossaryEntries(args.glossaryFile);

  const apiKey = process.env.OPENAI_API_KEY;
  const client = apiKey ? new OpenAI({ apiKey }) : null;

  const needsOpenAI =
    args.sttProvider === 'openai' || args.translateProvider === 'openai' || args.ttsProvider === 'openai';

  if (needsOpenAI && !client) {
    throw new Error(
      'Defina OPENAI_API_KEY: pelo menos uma etapa está em modo OpenAI (`stt`, `translate` ou `tts`).'
    );
  }

  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'batch-dub-'));
  const extractedWav = path.join(tmpDir, 'source.wav');
  const whisperOutputPrefix = path.join(tmpDir, 'whisper-transcript');
  const ttsRawWav = path.join(tmpDir, 'tts.raw.wav');
  const ttsStretchedWav = path.join(tmpDir, 'tts.stretched.wav');
  const reportPath = `${args.output}.report.md`;

  try {
    console.log('1/6 Extraindo áudio do vídeo...');
    await extractAudio(args.input, extractedWav);

    console.log('2/6 Transcrevendo áudio em inglês...');
    const transcript =
      args.sttProvider === 'local'
        ? await transcribeLocalWithWhisper(
            extractedWav,
            args.whisperCommand,
            args.whisperModelPath,
            whisperOutputPrefix
          )
        : await transcribe(client, extractedWav, args.model);

    console.log('3/6 Traduzindo para português...');
    const translation = await translateWithProvider(client, transcript, args);

    console.log('4/6 Gerando TTS em português...');
    if (args.ttsProvider === 'local') {
      if (args.localTtsEngine === 'coqui') {
        await synthesizePtTtsLocalWithCoqui(
          translation,
          ttsRawWav,
          args.coquiCommand,
          args.coquiModelName,
          args.coquiSpeaker,
          args.coquiLanguage
        );
      } else {
        await synthesizePtTtsLocalWithPiper(
          translation,
          ttsRawWav,
          args.piperCommand,
          args.piperModelPath,
          args.piperEspeakData
        );
      }
    } else {
      await synthesizePtTts(client, translation, ttsRawWav, args.ttsModel, args.voice);
    }

    console.log('5/6 Ajustando duração da trilha dublada...');
    const targetDuration = await getDurationSeconds(args.input);
    await stretchAudioToDuration(ttsRawWav, ttsStretchedWav, targetDuration);

    console.log('6/6 Mesclando trilha dublada no vídeo final...');
    await muxVideoWithAudio(args.input, ttsStretchedWav, args.output);

    await writeReport(reportPath, {
      input: args.input,
      output: args.output,
      sttProvider: args.sttProvider,
      sttModel: args.model,
      ttsProvider: args.ttsProvider,
      ttsModel: args.ttsModel,
      voice: args.voice,
      lang: args.lang,
      translateProvider: args.translateProvider,
      ollamaModel: args.ollamaModel,
      localTtsEngine: args.localTtsEngine,
      whisperCommand: args.whisperCommand,
      whisperModelPath: args.whisperModelPath,
      piperCommand: args.piperCommand,
      piperModelPath: args.piperModelPath,
      piperEspeakData: args.piperEspeakData,
      coquiCommand: args.coquiCommand,
      coquiModelName: args.coquiModelName,
      coquiSpeaker: args.coquiSpeaker,
      coquiLanguage: args.coquiLanguage,
      glossaryFile: args.glossaryFile,
      glossaryEntriesCount: args.glossaryEntries.length,
      transcript,
      translation
    });

    console.log('\nConcluído com sucesso!');
    console.log(`Vídeo dublado: ${args.output}`);
    console.log(`Relatório: ${reportPath}`);
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error('\nErro no pipeline:', error.message);
  process.exit(1);
});
