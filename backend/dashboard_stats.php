<?php
session_start();
require __DIR__ . '/db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Unauthorized']);
    exit;
}

$stats = [];
$stats['total_employees'] = $pdo->query("SELECT COUNT(*) FROM employees")->fetchColumn();
$stats['total_tasks'] = $pdo->query("SELECT COUNT(*) FROM tasks")->fetchColumn();
$stats['pending_tasks'] = $pdo->query("SELECT COUNT(*) FROM tasks WHERE status = 'Pending'")->fetchColumn();
$stats['in_progress_tasks'] = $pdo->query("SELECT COUNT(*) FROM tasks WHERE status = 'In Progress'")->fetchColumn();
$stats['completed_tasks'] = $pdo->query("SELECT COUNT(*) FROM tasks WHERE status = 'Completed'")->fetchColumn();

echo json_encode($stats);
?>