<?php

declare(strict_types=1);

namespace SkySoft\Controllers;

use SkySoft\Core\Request;
use SkySoft\Core\Response;
use SkySoft\Services\CertificateService;

final class CertificateController
{
    public function verify(Request $request): void
    {
        $code = (string) ($request->params['certificateCode'] ?? '');
        if ($code === '') {
            Response::error('Certificate code is required.', 422);
        }

        $service = new CertificateService();
        $cert = $service->findByCode($code);

        if (!$cert) {
            Response::json([
                'success' => false,
                'verified' => false,
                'error' => 'No valid SkySoft Academy Certificate of Competence matches this code.',
            ], 404);
        }

        Response::json([
            'success' => true,
            'verified' => true,
            'certificate' => $cert,
        ]);
    }

    public function downloadPdf(Request $request): void
    {
        $code = (string) ($request->params['certificateCode'] ?? '');
        if ($code === '') {
            Response::error('Certificate code is required.', 422);
        }

        $service = new CertificateService();
        $cert = $service->findByCode($code);
        if (!$cert) {
            Response::error('Certificate not found.', 404);
        }

        $pdfBinary = $service->renderPdfBinary($cert);
        Response::pdf($pdfBinary, 'SkySoft-Academy-Certificate-' . $cert['certificate_code'] . '.pdf');
    }
}
