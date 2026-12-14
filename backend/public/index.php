<?php

declare(strict_types=1);

// =============================================================================
// SkySoft Academy — School of Technology & Innovation
// PHP 8+ RESTful API Front Controller
// =============================================================================

$composerAutoload = __DIR__ . '/../vendor/autoload.php';
if (is_file($composerAutoload)) {
    require_once $composerAutoload;
} else {
    // Zero-dependency PSR-4 autoloader for SkySoft\ namespace
    spl_autoload_register(static function (string $class): void {
        $prefix = 'SkySoft\\';
        if (!str_starts_with($class, $prefix)) {
            return;
        }
        $relative = str_replace('\\', DIRECTORY_SEPARATOR, substr($class, strlen($prefix)));
        $file = __DIR__ . '/../src/' . $relative . '.php';
        if (is_file($file)) {
            require_once $file;
        }
    });
}

use SkySoft\Config\Env;
use SkySoft\Controllers\AdminController;
use SkySoft\Controllers\AuthController;
use SkySoft\Controllers\CertificateController;
use SkySoft\Controllers\CourseController;
use SkySoft\Controllers\PaymentController;
use SkySoft\Controllers\StudentController;
use SkySoft\Core\Request;
use SkySoft\Core\Response;
use SkySoft\Core\Router;

// Load environment configuration
Env::load(__DIR__ . '/../.env');
if (!Env::get('DB_DATABASE')) {
    Env::load(__DIR__ . '/../../.env');
}

date_default_timezone_set('Africa/Nairobi');

// CORS headers for React SPA
$allowedOrigin = Env::get('FRONTEND_URL', '*');
header('Access-Control-Allow-Origin: ' . $allowedOrigin);
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, Accept');
header('Access-Control-Max-Age: 86400');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Global JSON exception handler
set_exception_handler(static function (\Throwable $e): void {
    $debug = Env::getBool('APP_DEBUG', false);
    $status = ($e->getCode() >= 400 && $e->getCode() < 600) ? (int) $e->getCode() : 500;
    Response::error(
        $debug ? $e->getMessage() : 'An internal server error occurred.',
        $status,
        $debug ? ['file' => basename($e->getFile()), 'line' => $e->getLine()] : []
    );
});

$router = new Router();

// --- Health Check ---
$router->get('/api/health', static function (): void {
    Response::json([
        'success' => true,
        'service' => 'SkySoft Academy REST API',
        'powered_by' => 'SkySoft Systems',
        'timestamp' => gmdate('c'),
    ]);
});

// --- Authentication & Profile ---
$auth = new AuthController();
$router->post('/api/auth/register', [$auth, 'register']);
$router->post('/api/auth/login', [$auth, 'login']);
$router->post('/api/auth/forgot-password', [$auth, 'forgotPassword']);
$router->post('/api/auth/reset-password', [$auth, 'resetPassword']);
$router->get('/api/auth/me', [$auth, 'me'], []);
$router->put('/api/auth/profile', [$auth, 'updateProfile'], []);
$router->post('/api/auth/change-password', [$auth, 'changePassword'], []);

// --- Public Storefront, Catalog, Reviews, Contact & Settings ---
$courses = new CourseController();
$router->get('/api/courses', [$courses, 'index']);
$router->get('/api/courses/{slug}', [$courses, 'show']);
$router->post('/api/courses/{courseId}/reviews', [$courses, 'submitReview'], []);
$router->post('/api/contact', [$courses, 'submitContact']);
$router->get('/api/settings/public', [$courses, 'publicSettings']);

// --- Safaricom Daraja M-Pesa Payments ---
$payments = new PaymentController();
$router->post('/api/payments/mpesa/stk-push', [$payments, 'initiateStkPush'], []);
$router->get('/api/payments/mpesa/status/{checkoutRequestId}', [$payments, 'queryStatus'], []);
$router->post('/api/payments/mpesa/callback', [$payments, 'callback']);
$router->post('/api/payments/mpesa/manual-paybill', [$payments, 'submitManualPaybill'], []);
$router->get('/api/payments/my-receipts', [$payments, 'myReceipts'], []);

// --- Student Portal, Course Player, Submissions & Lesson Q&A ---
$student = new StudentController();
$router->get('/api/student/dashboard', [$student, 'dashboard'], []);
$router->get('/api/student/learn/{courseSlug}', [$student, 'learnCourse'], []);
$router->post('/api/student/lessons/{lessonId}/complete', [$student, 'completeLesson'], []);
$router->post('/api/student/lessons/{lessonId}/submit', [$student, 'submitProject'], []);
$router->get('/api/student/lessons/{lessonId}/comments', [$student, 'listComments'], []);
$router->post('/api/student/lessons/{lessonId}/comments', [$student, 'postComment'], []);
$router->post('/api/student/modules/{moduleId}/quiz', [$student, 'submitQuiz'], []);
$router->post('/api/student/courses/{courseId}/certificate', [$student, 'claimCertificate'], []);

// --- Public Certificate Verification & Branded PDF Download ---
$certs = new CertificateController();
$router->get('/api/verify/{certificateCode}', [$certs, 'verify']);
$router->get('/api/certificates/{certificateCode}/pdf', [$certs, 'downloadPdf']);

// --- Admin & Instructor Portal (RBAC Enforced) ---
$admin = new AdminController();
$router->get('/api/admin/overview', [$admin, 'overview'], ['admin', 'instructor']);
$router->post('/api/admin/upload', [$admin, 'uploadFile'], ['admin', 'instructor']);
$router->get('/api/admin/courses', [$admin, 'listCourses'], ['admin', 'instructor']);
$router->post('/api/admin/courses', [$admin, 'createCourse'], ['admin', 'instructor']);
$router->put('/api/admin/courses/{id}', [$admin, 'updateCourse'], ['admin', 'instructor']);
$router->delete('/api/admin/courses/{id}', [$admin, 'deleteCourse'], ['admin']);
$router->patch('/api/admin/courses/{id}/publish', [$admin, 'togglePublish'], ['admin', 'instructor']);

$router->post('/api/admin/courses/{courseId}/modules', [$admin, 'createModule'], ['admin', 'instructor']);
$router->put('/api/admin/modules/{id}', [$admin, 'updateModule'], ['admin', 'instructor']);
$router->delete('/api/admin/modules/{id}', [$admin, 'deleteModule'], ['admin', 'instructor']);
$router->post('/api/admin/modules/{id}/reorder', [$admin, 'reorderModule'], ['admin', 'instructor']);

$router->post('/api/admin/modules/{moduleId}/lessons', [$admin, 'createLesson'], ['admin', 'instructor']);
$router->put('/api/admin/lessons/{id}', [$admin, 'updateLesson'], ['admin', 'instructor']);
$router->delete('/api/admin/lessons/{id}', [$admin, 'deleteLesson'], ['admin', 'instructor']);
$router->post('/api/admin/lessons/{id}/reorder', [$admin, 'reorderLesson'], ['admin', 'instructor']);

$router->post('/api/admin/lessons/{lessonId}/resources', [$admin, 'createResource'], ['admin', 'instructor']);
$router->delete('/api/admin/resources/{id}', [$admin, 'deleteResource'], ['admin', 'instructor']);

$router->post('/api/admin/modules/{moduleId}/questions', [$admin, 'createQuestion'], ['admin', 'instructor']);
$router->put('/api/admin/questions/{id}', [$admin, 'updateQuestion'], ['admin', 'instructor']);
$router->delete('/api/admin/questions/{id}', [$admin, 'deleteQuestion'], ['admin', 'instructor']);

// Finance, Enrollments, Certificates, Submissions, Inquiries, Exports, Audits & Settings
$router->get('/api/admin/payments', [$admin, 'paymentLedger'], ['admin']);
$router->post('/api/admin/payments/{id}/confirm', [$admin, 'confirmPayment'], ['admin']);
$router->post('/api/admin/payments/{id}/reject', [$admin, 'rejectPayment'], ['admin']);
$router->delete('/api/admin/payments/{id}', [$admin, 'deletePayment'], ['admin']);

$router->get('/api/admin/enrollments', [$admin, 'listEnrollments'], ['admin', 'instructor']);
$router->post('/api/admin/enrollments/grant', [$admin, 'grantEnrollment'], ['admin']);
$router->patch('/api/admin/enrollments/{id}/status', [$admin, 'updateEnrollmentStatus'], ['admin']);
$router->delete('/api/admin/enrollments/{id}', [$admin, 'deleteEnrollment'], ['admin']);

$router->get('/api/admin/users', [$admin, 'listUsers'], ['admin']);
$router->post('/api/admin/users', [$admin, 'createUser'], ['admin']);
$router->put('/api/admin/users/{id}', [$admin, 'updateUser'], ['admin']);
$router->delete('/api/admin/users/{id}', [$admin, 'deleteUser'], ['admin']);

$router->get('/api/admin/certificates', [$admin, 'listCertificates'], ['admin', 'instructor']);
$router->post('/api/admin/certificates/issue', [$admin, 'issueCertificateManual'], ['admin']);
$router->delete('/api/admin/certificates/{id}', [$admin, 'revokeCertificate'], ['admin']);

$router->get('/api/admin/submissions', [$admin, 'listSubmissions'], ['admin', 'instructor']);
$router->put('/api/admin/submissions/{id}', [$admin, 'gradeSubmission'], ['admin', 'instructor']);

$router->get('/api/admin/inquiries', [$admin, 'listInquiries'], ['admin']);
$router->patch('/api/admin/inquiries/{id}', [$admin, 'updateInquiryStatus'], ['admin']);
$router->delete('/api/admin/inquiries/{id}', [$admin, 'deleteInquiry'], ['admin']);

$router->get('/api/admin/audit-logs', [$admin, 'listAuditLogs'], ['admin']);
$router->get('/api/admin/settings', [$admin, 'getSettings'], ['admin']);
$router->put('/api/admin/settings', [$admin, 'updateSettings'], ['admin']);

$router->get('/api/admin/export/payments', [$admin, 'exportPaymentsCsv'], ['admin']);
$router->get('/api/admin/export/enrollments', [$admin, 'exportEnrollmentsCsv'], ['admin']);

$router->dispatch(new Request());
