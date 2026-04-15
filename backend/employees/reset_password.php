<?php
session_start();
require __DIR__ . '/../db.php';
header('Content-Type: application/json');

// Admin-only endpoint
if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Forbidden']);
    exit;
}

$data = json_decode(file_get_contents("php://input"), true);
$targetUserId = $data['user_id'] ?? null;

if (!$targetUserId) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'User ID is required.']);
    exit;
}

try {
    $defaultPassword = 'password123';
    $newHash = password_hash($defaultPassword, PASSWORD_DEFAULT);

    $updateStmt = $pdo->prepare("UPDATE users SET password = ? WHERE id = ?");
    $updateStmt->execute([$newHash, $targetUserId]);

    // Log the action
    $adminUserId = $_SESSION['user_id'];
    $action = "Admin reset password for user ID $targetUserId";
    $logStmt = $pdo->prepare("INSERT INTO activity_logs (user_id, action) VALUES (?, ?)");
    $logStmt->execute([$adminUserId, $action]);

    echo json_encode(['success' => true, 'message' => 'Password has been reset to the default value.']);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'An internal error occurred.']);
}
?>