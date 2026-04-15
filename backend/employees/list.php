<?php
require __DIR__ . '/../db.php';
session_start();
header('Content-Type: application/json');

if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Forbidden']);
    exit;
}

try {
    // Fetch all employees to populate the assignment dropdown
    $stmt = $pdo->query("SELECT id, first_name, last_name FROM employees ORDER BY first_name ASC");
    $employees = $stmt->fetchAll();
    
    echo json_encode(['success' => true, 'employees' => $employees]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error']);
}
?>