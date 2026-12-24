<?php
declare(strict_types=1);

require __DIR__ . '/vendor/autoload.php';

use NFePHP\Common\Certificate;
use NFePHP\NFe\Common\Standardize;
use NFePHP\NFe\Complements;
use NFePHP\NFe\Tools;

header('Content-Type: application/json; charset=utf-8');

function respond(int $status, array $payload): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function checkAuth(): void {
    $expected = getenv('NFE_SERVICE_TOKEN') ?: '';
    if ($expected === '') {
        return;
    }
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!hash_equals('Bearer ' . $expected, $auth)) {
        respond(401, ['ok' => false, 'error' => 'Token inválido ou ausente.']);
    }
}

function buildTools(array $input): Tools {
    $pfxBase64 = getenv('NFE_PFX_BASE64') ?: '';
    $pfxPass = getenv('NFE_PFX_PASSWORD') ?: '';
    if ($pfxBase64 === '' || $pfxPass === '') {
        throw new RuntimeException('Defina NFE_PFX_BASE64 e NFE_PFX_PASSWORD no ambiente do microserviço.');
    }

    $pfxBytes = base64_decode($pfxBase64, true);
    if ($pfxBytes === false) {
        throw new RuntimeException('NFE_PFX_BASE64 inválido.');
    }

    $config = [
        'atualizacao' => date('Y-m-d H:i:s'),
        'tpAmb' => ($input['ambiente'] ?? 'homologacao') === 'producao' ? 1 : 2,
        'razaosocial' => $input['razaoSocial'] ?? 'EMITENTE',
        'cnpj' => preg_replace('/\D/', '', (string) ($input['cnpj'] ?? '')),
        'siglaUF' => strtoupper((string) ($input['uf'] ?? 'CE')),
        'schemes' => 'PL_009_V4',
        'versao' => '4.00',
    ];

    $certificate = Certificate::readPfx($pfxBytes, $pfxPass);
    $tools = new Tools(json_encode($config), $certificate);
    $tools->model((string) ($input['modelo'] ?? '55'));
    return $tools;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

if ($method === 'GET' && $path === '/health') {
    respond(200, [
        'ok' => true,
        'library' => 'nfephp-org/sped-nfe',
        'php' => PHP_VERSION,
        'certificateConfigured' => (getenv('NFE_PFX_BASE64') ?: '') !== '',
    ]);
}

checkAuth();

$raw = file_get_contents('php://input') ?: '{}';
$body = json_decode($raw, true);
if (!is_array($body)) {
    respond(400, ['ok' => false, 'error' => 'JSON inválido.']);
}

if ($method === 'POST' && $path === '/api/emitir') {
    $xml = (string) ($body['xml'] ?? '');
    if ($xml === '') {
        respond(400, ['ok' => false, 'error' => 'XML 4.00 ausente.']);
    }

    try {
        $tools = buildTools($body);
        $signedXml = $tools->signNFe($xml);

        $idLote = str_pad((string) time(), 15, '0', STR_PAD_LEFT);
        $resp = $tools->sefazEnviaLote([$signedXml], $idLote, 1);

        $std = (new Standardize())->toStd($resp);
        $cStatLote = (string) ($std->cStat ?? '');

        if ($cStatLote !== '104') {
            respond(200, [
                'ok' => false,
                'status' => 'rejeitada',
                'cstat' => $cStatLote,
                'motivo' => (string) ($std->xMotivo ?? 'Lote não processado.'),
            ]);
        }

        $protInfo = $std->protNFe->infProt ?? null;
        $cStat = (string) ($protInfo->cStat ?? $cStatLote);
        $xMotivo = (string) ($protInfo->xMotivo ?? $std->xMotivo ?? '');
        $nProt = (string) ($protInfo->nProt ?? '');

        if ($cStat === '100' || $cStat === '150') {
            $xmlProtocolado = Complements::toAuthorize($signedXml, $resp);
            respond(200, [
                'ok' => true,
                'status' => 'autorizada',
                'cstat' => $cStat,
                'motivo' => $xMotivo,
                'protocolo' => $nProt,
                'xml_autorizado' => $xmlProtocolado,
            ]);
        }

        respond(200, [
            'ok' => false,
            'status' => 'rejeitada',
            'cstat' => $cStat,
            'motivo' => $xMotivo,
        ]);
    } catch (Throwable $e) {
        respond(500, ['ok' => false, 'error' => $e->getMessage()]);
    }
}

if ($method === 'POST' && $path === '/api/cancelar') {
    $chave = (string) ($body['chaveAcesso'] ?? '');
    $protocolo = (string) ($body['protocolo'] ?? '');
    $justificativa = (string) ($body['justificativa'] ?? '');

    if (strlen($chave) !== 44 || strlen($justificativa) < 15) {
        respond(400, ['ok' => false, 'error' => 'Chave de 44 dígitos e justificativa (mín. 15 caracteres) são obrigatórias.']);
    }

    try {
        $tools = buildTools($body);
        $resp = $tools->sefazCancela($chave, $justificativa, $protocolo);
        $std = (new Standardize())->toStd($resp);
        $cStat = (string) ($std->retEvento->infEvento->cStat ?? $std->cStat ?? '');
        $xMotivo = (string) ($std->retEvento->infEvento->xMotivo ?? $std->xMotivo ?? '');

        respond(200, [
            'ok' => in_array($cStat, ['135', '155', '573'], true),
            'cstat' => $cStat,
            'motivo' => $xMotivo,
        ]);
    } catch (Throwable $e) {
        respond(500, ['ok' => false, 'error' => $e->getMessage()]);
    }
}

respond(404, ['ok' => false, 'error' => 'Rota não encontrada.']);
