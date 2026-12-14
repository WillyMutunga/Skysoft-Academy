<?php

declare(strict_types=1);

namespace SkySoft\Services;

use SkySoft\Config\Env;

/**
 * Branded HTML Email & Optional Africa's Talking SMS Notification Service.
 */
final class NotificationService
{
    public static function sendEmail(string $toEmail, string $subject, string $headline, string $bodyHtml): void
    {
        if (!filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
            return;
        }

        $fromEmail = (string) Env::get('MAIL_FROM_ADDRESS', 'admissions@skysoftsystems.co.ke');
        $fromName = (string) Env::get('MAIL_FROM_NAME', 'SkySoft Academy');
        $appUrl = rtrim((string) Env::get('FRONTEND_URL', 'https://skysoftacademy.skysoftsystems.co.ke'), '/');

        $html = <<<HTML
<!doctype html>
<html>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:Arial,Helvetica,sans-serif;color:#0B1F51;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background:#0033CC;padding:24px 28px;color:#FFFFFF;">
              <div style="font-size:20px;font-weight:800;letter-spacing:0.5px;">SKYSOFT ACADEMY</div>
              <div style="font-size:11px;color:#FACC15;font-weight:700;letter-spacing:1px;margin-top:4px;">SCHOOL OF TECHNOLOGY &amp; INNOVATION</div>
            </td>
          </tr>
          <tr><td style="height:4px;background:#FACC15;"></td></tr>
          <tr>
            <td style="padding:28px;">
              <h2 style="margin:0 0 14px;color:#0B1F51;font-size:18px;">{$headline}</h2>
              <div style="font-size:14px;line-height:1.6;color:#334155;">{$bodyHtml}</div>
              <p style="margin:24px 0 0;">
                <a href="{$appUrl}" style="display:inline-block;background:#D32F2F;color:#FFFFFF;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:8px;font-size:13px;">Open SkySoft Academy Portal</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#D32F2F;color:#FFFFFF;padding:14px 28px;font-size:11px;text-align:center;">
              SkySoft Academy — Powered by SkySoft Systems &bull; {$appUrl}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
HTML;

        $headers = [
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8',
            "From: {$fromName} <{$fromEmail}>",
            "Reply-To: {$fromEmail}",
        ];

        try {
            @mail($toEmail, $subject, $html, implode("\r\n", $headers));
        } catch (\Throwable) {
            // Silently fail if local PHP mail transport is not configured
        }
    }

    /**
     * Optional Africa's Talking SMS integration when AT_API_KEY & AT_USERNAME are configured in .env.
     */
    public static function sendSms(?string $phone, string $message): void
    {
        $apiKey = (string) Env::get('AT_API_KEY', '');
        $username = (string) Env::get('AT_USERNAME', '');
        if ($apiKey === '' || $username === '' || !$phone) {
            return;
        }

        $to = str_starts_with($phone, '+') ? $phone : '+' . ltrim($phone, '+');
        try {
            $ch = curl_init('https://api.africastalking.com/version1/messaging');
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_HTTPHEADER => [
                    'apiKey: ' . $apiKey,
                    'Accept: application/json',
                    'Content-Type: application/x-www-form-urlencoded',
                ],
                CURLOPT_POSTFIELDS => http_build_query([
                    'username' => $username,
                    'to' => $to,
                    'message' => $message,
                ]),
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 8,
            ]);
            @curl_exec($ch);
            curl_close($ch);
        } catch (\Throwable) {
            // Non-blocking SMS helper
        }
    }
}
