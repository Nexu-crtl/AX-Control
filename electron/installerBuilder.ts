import { app, shell } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export interface DistributionArtifact {
  name: string;
  relativePath: string;
  sizeBytes: number;
  updatedAt: number;
  requiredForRelease: boolean;
}

export interface DistributionStatus {
  isDevBuildCapable: boolean;
  isPackaged: boolean;
  projectRoot: string | null;
  releaseDir: string | null;
  appVersion: string;
  repoOwner: string;
  repoName: string;
  repoUrl: string;
  validationReason: string | null;
  artifacts: DistributionArtifact[];
  hasSetupExe: boolean;
  hasBlockmap: boolean;
  hasLatestYml: boolean;
}

export interface BuildProgressEvent {
  stepIndex: number;
  totalSteps: number;
  stepId: string;
  stepLabel: string;
  percent: number;
  status: 'running' | 'success' | 'error';
  logLine?: string;
  errorMessage?: string;
  errorHint?: string;
}

export interface BuildResultSummary {
  success: boolean;
  outputDir: string | null;
  version: string;
  durationMs: number;
  artifacts: DistributionArtifact[];
  missingExpectedFiles: string[];
  logs: string[];
  errorMessage?: string;
  errorHint?: string;
}

const REPO_OWNER = 'Nexu-crtl';
const REPO_NAME = 'AX-Control';
const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;

const REQUIRED_ROOT_FILES = [
  'package.json',
  'electron-builder.yml',
  'vite.config.ts',
  'electron/main.ts',
  'scripts/build-electron.mjs',
];

const REQUIRED_NODE_PACKAGES = [
  'vite',
  'electron',
  'electron-builder',
  'electron-updater',
  'esbuild',
  'typescript',
];

const EXPECTED_ARTIFACTS: { relativePath: string; name: string; requiredForRelease: boolean }[] = [
  { relativePath: 'AX-Control-Setup.exe', name: 'AX-Control-Setup.exe', requiredForRelease: true },
  {
    relativePath: 'AX-Control-Setup.exe.blockmap',
    name: 'AX-Control-Setup.exe.blockmap',
    requiredForRelease: true,
  },
  { relativePath: 'latest.yml', name: 'latest.yml', requiredForRelease: true },
  {
    relativePath: path.join('win-unpacked', 'AX-Control.exe'),
    name: 'win-unpacked/AX-Control.exe',
    requiredForRelease: false,
  },
];

let buildInProgress = false;

function isPathInside(baseDir: string, candidatePath: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedCandidate = path.resolve(candidatePath);
  return (
    resolvedCandidate === resolvedBase ||
    resolvedCandidate.startsWith(resolvedBase + path.sep)
  );
}

function readPackageJson(rootDir: string): { name?: string; version?: string } | null {
  try {
    const pkgPath = path.join(rootDir, 'package.json');
    const raw = fs.readFileSync(pkgPath, 'utf8');
    return JSON.parse(raw) as { name?: string; version?: string };
  } catch {
    return null;
  }
}

export function resolveValidatedProjectRoot(): {
  valid: boolean;
  projectRoot: string | null;
  appVersion: string;
  reason: string | null;
} {
  if (app.isPackaged) {
    return {
      valid: false,
      projectRoot: null,
      appVersion: app.getVersion(),
      reason:
        'A geração de instaladores é bloqueada em versões instaladas do AX Control. Utilize o ambiente de desenvolvimento com código-fonte completo.',
    };
  }

  const candidates = Array.from(
    new Set([
      process.cwd(),
      app.getAppPath(),
      path.resolve(__dirname, '..'),
    ])
  );

  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    const hasAllFiles = REQUIRED_ROOT_FILES.every((rel) =>
      fs.existsSync(path.join(resolved, rel))
    );
    if (!hasAllFiles) continue;

    const pkg = readPackageJson(resolved);
    if (pkg?.name === 'ax-control') {
      return {
        valid: true,
        projectRoot: resolved,
        appVersion: pkg.version || app.getVersion(),
        reason: null,
      };
    }
  }

  return {
    valid: false,
    projectRoot: null,
    appVersion: app.getVersion(),
    reason:
      'Pasta raiz do projeto AX Control não encontrada ou incompleta (verifique package.json, electron-builder.yml e scripts/).',
  };
}

export function scanDistributionArtifacts(projectRoot: string): DistributionArtifact[] {
  const releaseDir = path.resolve(projectRoot, 'release');
  if (!isPathInside(projectRoot, releaseDir) || !fs.existsSync(releaseDir)) {
    return [];
  }

  const found: DistributionArtifact[] = [];

  for (const item of EXPECTED_ARTIFACTS) {
    const target = path.resolve(releaseDir, item.relativePath);
    if (!isPathInside(releaseDir, target)) continue;
    if (fs.existsSync(target)) {
      const stat = fs.statSync(target);
      if (stat.isFile()) {
        found.push({
          name: item.name,
          relativePath: item.relativePath,
          sizeBytes: stat.size,
          updatedAt: stat.mtimeMs,
          requiredForRelease: item.requiredForRelease,
        });
      }
    }
  }

  return found;
}

export function getDistributionStatus(): DistributionStatus {
  const validation = resolveValidatedProjectRoot();
  const releaseDir = validation.projectRoot
    ? path.join(validation.projectRoot, 'release')
    : null;
  const artifacts = validation.projectRoot
    ? scanDistributionArtifacts(validation.projectRoot)
    : [];

  return {
    isDevBuildCapable: validation.valid,
    isPackaged: app.isPackaged,
    projectRoot: validation.projectRoot,
    releaseDir,
    appVersion: validation.appVersion,
    repoOwner: REPO_OWNER,
    repoName: REPO_NAME,
    repoUrl: REPO_URL,
    validationReason: validation.reason,
    artifacts,
    hasSetupExe: artifacts.some((a) => a.name === 'AX-Control-Setup.exe'),
    hasBlockmap: artifacts.some((a) => a.name === 'AX-Control-Setup.exe.blockmap'),
    hasLatestYml: artifacts.some((a) => a.name === 'latest.yml'),
  };
}

function diagnoseBuildFailure(combinedLog: string): {
  errorMessage: string;
  errorHint: string;
} {
  if (/spawn wine ENOENT|wine.*ENOENT/i.test(combinedLog)) {
    return {
      errorMessage:
        'Não foi possível gerar o instalador NSIS porque o utilitário Wine não está instalado neste sistema Linux.',
      errorHint:
        'Execute a geração do instalador diretamente em um computador Windows (via npm run electron:dev -> Desenvolvedor -> GERAR INSTALADOR) ou instale o Wine no Linux.',
    };
  }
  if (/error TS\d+|tsc.*exited with code/i.test(combinedLog)) {
    return {
      errorMessage: 'Falha na verificação de tipos TypeScript durante a compilação.',
      errorHint:
        'Verifique os erros de TypeScript exibidos no registro abaixo antes de gerar o instalador.',
    };
  }
  if (/EACCES|EPERM|EBUSY|cannot access the file/i.test(combinedLog)) {
    return {
      errorMessage:
        'Permissão negada ou arquivo em uso na pasta release/.',
      errorHint:
        'Feche qualquer instância aberta do AX-Control.exe ou do instalador e tente gerar novamente.',
    };
  }
  if (/ENOTFOUND|ETIMEDOUT|network|EAI_AGAIN/i.test(combinedLog)) {
    return {
      errorMessage:
        'Falha de rede ao verificar dependências ou baixar binários do Electron Builder.',
      errorHint:
        'Conecte o computador à internet na primeira geração para baixar os binários do Electron/NSIS e tente novamente.',
    };
  }

  return {
    errorMessage: 'Ocorreu uma falha durante o processo de compilação e empacotamento.',
    errorHint:
      'Consulte as últimas linhas do registro técnico para identificar o motivo exato.',
  };
}

function runFixedCommand(
  executable: 'npm' | 'npx',
  args: readonly string[],
  cwd: string,
  onLog: (line: string) => void
): Promise<{ code: number; output: string }> {
  return new Promise((resolve) => {
    const isWin = process.platform === 'win32';
    const cmd = isWin ? `${executable}.cmd` : executable;

    const child = spawn(cmd, [...args], {
      cwd,
      shell: isWin,
      windowsHide: true,
      env: {
        ...process.env,
        FORCE_COLOR: '0',
        CI: 'false',
      },
    });

    let collected = '';

    const handleData = (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      collected += text;
      const lines = text.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          onLog(trimmed);
        }
      }
    };

    child.stdout?.on('data', handleData);
    child.stderr?.on('data', handleData);

    child.on('error', (err) => {
      const msg = `Erro ao iniciar ${cmd}: ${err.message}`;
      onLog(msg);
      resolve({ code: 1, output: `${collected}\n${msg}` });
    });

    child.on('close', (code) => {
      resolve({ code: code ?? 1, output: collected });
    });
  });
}

function checkDependenciesInstalled(projectRoot: string): {
  ok: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  for (const pkgName of REQUIRED_NODE_PACKAGES) {
    const pkgJsonPath = path.join(projectRoot, 'node_modules', pkgName, 'package.json');
    if (!fs.existsSync(pkgJsonPath)) {
      missing.push(pkgName);
    }
  }
  return { ok: missing.length === 0, missing };
}

export async function runAutomatedInstallerBuild(
  emitProgress: (event: BuildProgressEvent) => void
): Promise<BuildResultSummary> {
  if (buildInProgress) {
    return {
      success: false,
      outputDir: null,
      version: app.getVersion(),
      durationMs: 0,
      artifacts: [],
      missingExpectedFiles: [],
      logs: [],
      errorMessage: 'Já existe uma geração de instalador em andamento.',
      errorHint: 'Aguarde a conclusão do processo atual antes de iniciar outro.',
    };
  }

  const startedAt = Date.now();
  const logs: string[] = [];
  const pushLog = (line: string, step: Omit<BuildProgressEvent, 'status' | 'logLine'>) => {
    logs.push(line);
    if (logs.length > 250) logs.shift();
    emitProgress({
      ...step,
      status: 'running',
      logLine: line,
    });
  };

  buildInProgress = true;
  const totalSteps = 6;

  try {
    // Etapa 1: Validar raiz do projeto
    const step1 = {
      stepIndex: 1,
      totalSteps,
      stepId: 'validate-root',
      stepLabel: 'Identificando e validando raiz do projeto',
      percent: 10,
    };
    emitProgress({ ...step1, status: 'running', logLine: 'Verificando estrutura do AX Control...' });

    const validation = resolveValidatedProjectRoot();
    if (!validation.valid || !validation.projectRoot) {
      const errorMessage =
        validation.reason || 'Não foi possível validar o diretório do projeto.';
      const errorHint =
        'Abra o AX Control a partir da pasta raiz do projeto em modo de desenvolvimento.';
      emitProgress({
        ...step1,
        status: 'error',
        errorMessage,
        errorHint,
      });
      return {
        success: false,
        outputDir: null,
        version: validation.appVersion,
        durationMs: Date.now() - startedAt,
        artifacts: [],
        missingExpectedFiles: [],
        logs,
        errorMessage,
        errorHint,
      };
    }

    const projectRoot = validation.projectRoot;
    const version = validation.appVersion;
    pushLog(`Raiz validada: ${projectRoot} (v${version})`, step1);

    // Etapa 2: Verificar e instalar dependências
    const step2 = {
      stepIndex: 2,
      totalSteps,
      stepId: 'check-deps',
      stepLabel: 'Verificando dependências do projeto',
      percent: 25,
    };
    emitProgress({
      ...step2,
      status: 'running',
      logLine: 'Verificando pacotes em node_modules...',
    });

    const depCheck = checkDependenciesInstalled(projectRoot);
    if (!depCheck.ok) {
      pushLog(
        `Dependências ausentes (${depCheck.missing.join(', ')}). Executando npm install...`,
        step2
      );
      const installRes = await runFixedCommand('npm', ['install'], projectRoot, (line) =>
        pushLog(line, step2)
      );
      if (installRes.code !== 0) {
        const diag = diagnoseBuildFailure(installRes.output);
        emitProgress({
          ...step2,
          status: 'error',
          errorMessage: diag.errorMessage,
          errorHint: diag.errorHint,
        });
        return {
          success: false,
          outputDir: path.join(projectRoot, 'release'),
          version,
          durationMs: Date.now() - startedAt,
          artifacts: [],
          missingExpectedFiles: [],
          logs,
          ...diag,
        };
      }
    } else {
      pushLog('Todas as dependências obrigatórias estão instaladas.', step2);
    }

    // Etapa 3: Verificar TypeScript e ícone
    const step3 = {
      stepIndex: 3,
      totalSteps,
      stepId: 'typecheck-icon',
      stepLabel: 'Validando TypeScript e recursos visuais',
      percent: 42,
    };
    emitProgress({
      ...step3,
      status: 'running',
      logLine: 'Executando verificação de tipos (npm run lint)...',
    });

    const lintRes = await runFixedCommand('npm', ['run', 'lint'], projectRoot, (line) =>
      pushLog(line, step3)
    );
    if (lintRes.code !== 0) {
      const diag = diagnoseBuildFailure(lintRes.output);
      emitProgress({
        ...step3,
        status: 'error',
        errorMessage: diag.errorMessage,
        errorHint: diag.errorHint,
      });
      return {
        success: false,
        outputDir: path.join(projectRoot, 'release'),
        version,
        durationMs: Date.now() - startedAt,
        artifacts: [],
        missingExpectedFiles: [],
        logs,
        ...diag,
      };
    }

    // Etapa 4: Compilar React + Vite e Electron
    const step4 = {
      stepIndex: 4,
      totalSteps,
      stepId: 'compile-app',
      stepLabel: 'Compilando interface React/Vite e processo Electron',
      percent: 62,
    };
    emitProgress({
      ...step4,
      status: 'running',
      logLine: 'Executando npm run build:electron...',
    });

    const buildRes = await runFixedCommand(
      'npm',
      ['run', 'build:electron'],
      projectRoot,
      (line) => pushLog(line, step4)
    );
    if (buildRes.code !== 0) {
      const diag = diagnoseBuildFailure(buildRes.output);
      emitProgress({
        ...step4,
        status: 'error',
        errorMessage: diag.errorMessage,
        errorHint: diag.errorHint,
      });
      return {
        success: false,
        outputDir: path.join(projectRoot, 'release'),
        version,
        durationMs: Date.now() - startedAt,
        artifacts: [],
        missingExpectedFiles: [],
        logs,
        ...diag,
      };
    }

    // Etapa 5: Empacotar via Electron Builder (Windows x64 NSIS + blockmap + latest.yml)
    const step5 = {
      stepIndex: 5,
      totalSteps,
      stepId: 'package-installer',
      stepLabel: 'Gerando instalador Windows x64 via Electron Builder',
      percent: 82,
    };
    emitProgress({
      ...step5,
      status: 'running',
      logLine: 'Executando electron-builder --win --x64 --publish never...',
    });

    const builderRes = await runFixedCommand(
      'npx',
      ['electron-builder', '--win', '--x64', '--publish', 'never'],
      projectRoot,
      (line) => pushLog(line, step5)
    );
    if (builderRes.code !== 0) {
      const diag = diagnoseBuildFailure(builderRes.output);
      emitProgress({
        ...step5,
        status: 'error',
        errorMessage: diag.errorMessage,
        errorHint: diag.errorHint,
      });
      return {
        success: false,
        outputDir: path.join(projectRoot, 'release'),
        version,
        durationMs: Date.now() - startedAt,
        artifacts: scanDistributionArtifacts(projectRoot),
        missingExpectedFiles: [],
        logs,
        ...diag,
      };
    }

    // Etapa 6: Validar arquivos de distribuição gerados
    const step6 = {
      stepIndex: 6,
      totalSteps,
      stepId: 'verify-artifacts',
      stepLabel: 'Validando arquivos de distribuição e atualização',
      percent: 100,
    };
    emitProgress({
      ...step6,
      status: 'running',
      logLine: 'Conferindo AX-Control-Setup.exe, blockmap e latest.yml...',
    });

    const releaseDir = path.join(projectRoot, 'release');
    const artifacts = scanDistributionArtifacts(projectRoot);
    const missingExpectedFiles = EXPECTED_ARTIFACTS.filter(
      (exp) => exp.requiredForRelease && !artifacts.some((a) => a.name === exp.name)
    ).map((e) => e.name);

    if (missingExpectedFiles.length > 0) {
      const errorMessage = `Compilação finalizada, porém os seguintes arquivos esperados não foram encontrados: ${missingExpectedFiles.join(', ')}.`;
      const errorHint =
        'Verifique a seção publish e nsis no arquivo electron-builder.yml.';
      emitProgress({
        ...step6,
        status: 'error',
        errorMessage,
        errorHint,
      });
      return {
        success: false,
        outputDir: releaseDir,
        version,
        durationMs: Date.now() - startedAt,
        artifacts,
        missingExpectedFiles,
        logs,
        errorMessage,
        errorHint,
      };
    }

    emitProgress({
      ...step6,
      status: 'success',
      logLine: 'Instalador e arquivos de atualização gerados com sucesso.',
    });

    return {
      success: true,
      outputDir: releaseDir,
      version,
      durationMs: Date.now() - startedAt,
      artifacts,
      missingExpectedFiles: [],
      logs,
    };
  } finally {
    buildInProgress = false;
  }
}

export async function openReleaseDirectory(): Promise<{
  ok: boolean;
  path?: string;
  error?: string;
}> {
  const validation = resolveValidatedProjectRoot();
  if (!validation.valid || !validation.projectRoot) {
    return {
      ok: false,
      error: validation.reason || 'Acesso permitido apenas em ambiente de desenvolvimento.',
    };
  }

  const releaseDir = path.resolve(validation.projectRoot, 'release');
  if (!isPathInside(validation.projectRoot, releaseDir)) {
    return { ok: false, error: 'Diretório de distribuição inválido.' };
  }

  if (!fs.existsSync(releaseDir)) {
    return {
      ok: false,
      error: 'A pasta release/ ainda não existe. Gere o instalador primeiro.',
    };
  }

  const openError = await shell.openPath(releaseDir);
  if (openError) {
    return { ok: false, error: openError };
  }
  return { ok: true, path: releaseDir };
}

export function revealDistributionFile(relativeFileName?: string): {
  ok: boolean;
  path?: string;
  error?: string;
} {
  const validation = resolveValidatedProjectRoot();
  if (!validation.valid || !validation.projectRoot) {
    return {
      ok: false,
      error: validation.reason || 'Acesso permitido apenas em ambiente de desenvolvimento.',
    };
  }

  const releaseDir = path.resolve(validation.projectRoot, 'release');
  const requested = relativeFileName?.trim() || 'AX-Control-Setup.exe';
  const allowedEntry = EXPECTED_ARTIFACTS.find((a) => a.name === requested || a.relativePath === requested);

  if (!allowedEntry) {
    return { ok: false, error: 'Arquivo solicitado fora da lista permitida de distribuição.' };
  }

  const targetPath = path.resolve(releaseDir, allowedEntry.relativePath);
  if (!isPathInside(releaseDir, targetPath)) {
    return { ok: false, error: 'Caminho de arquivo inválido.' };
  }

  if (!fs.existsSync(targetPath)) {
    return {
      ok: false,
      error: `O arquivo ${allowedEntry.name} ainda não foi gerado na pasta release/.`,
    };
  }

  shell.showItemInFolder(targetPath);
  return { ok: true, path: targetPath };
}
