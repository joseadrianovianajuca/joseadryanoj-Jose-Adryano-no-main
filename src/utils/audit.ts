export interface AuditAction {
  id: string;
  date: string;
  user: string;
  action: string;
  details: string;
}

export function logAuditAction(action: string, details: string) {
  try {
     const historyStr = localStorage.getItem('db_audit');
     let history: AuditAction[] = historyStr ? JSON.parse(historyStr) : [];
     
     const userStr = localStorage.getItem('currentUser');
     let userName = 'Sistema';
     if (userStr) {
        try {
           const u = JSON.parse(userStr);
           userName = u.name || 'Sistema';
        } catch(e) {}
     }

     history.unshift({
        id: Math.random().toString(36).substr(2, 9),
        date: new Date().toISOString(),
        user: userName,
        action,
        details
     });
     // keep only last 50
     if (history.length > 50) {
        history = history.slice(0, 50);
     }
     localStorage.setItem('db_audit', JSON.stringify(history));
  } catch (e) {
     console.error("Failed to log audit action", e);
  }
}

