<?php
session_start();
require __DIR__ . '/../db.php';

// Admin-only endpoint
if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'admin') {
    http_response_code(403);
    echo 'Forbidden';
    exit;
}

try {
    $search = $_GET['search'] ?? '';
    $startDate = $_GET['startDate'] ?? '';
    $endDate = $_GET['endDate'] ?? '';

    // Set headers for CSV download
    header('Content-Type: text/csv');
    header('Content-Disposition: attachment; filename="activity_log_' . date('Y-m-d') . '.csv"');

    $conditions = [];
    $params = [];

    if (!empty($search)) {
        $conditions[] = "a.action LIKE ?";
        $params[] = "%$search%";
    }
    if (!empty($startDate)) {
        $conditions[] = "DATE(a.timestamp) >= ?";
        $params[] = $startDate;
    }
    if (!empty($endDate)) {
        $conditions[] = "DATE(a.timestamp) <= ?";
        $params[] = $endDate;
    }

    $whereClause = "";
    if (count($conditions) > 0) {
        $whereClause = " WHERE " . implode(' AND ', $conditions);
    }

    // Fetch logs based on filters
    $sql = "SELECT u.username, a.action, a.timestamp
         FROM activity_logs a 
         LEFT JOIN users u ON a.user_id = u.id 
         $whereClause
         ORDER BY a.timestamp DESC";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    // Open output stream
    $output = fopen('php://output', 'w');

    // Write header row
    fputcsv($output, ['User', 'Action', 'Timestamp']);

    // Write data rows
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        fputcsv($output, $row);
    }

    fclose($output);
    exit;

} catch (PDOException $e) {
    http_response_code(500);
    echo 'Error generating CSV file.';
}
?>