<?php
session_start();
require __DIR__ . '/../db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

$id = $_GET['id'] ?? null;

if (!$id) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Employee ID required']);
    exit;
}

$stmt = $pdo->prepare("SELECT * FROM employees WHERE id = ?");
$stmt->execute([$id]);
$employee = $stmt->fetch();

if ($employee) {
    echo json_encode(['success' => true, 'employee' => $employee]);
} else {
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'Employee not found']);
}
?>