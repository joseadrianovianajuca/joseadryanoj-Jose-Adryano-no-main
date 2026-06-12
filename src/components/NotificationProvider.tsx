import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Bell,
  X,
  Info,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";

export type NotificationType = "info" | "warning" | "success" | "alert";

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  timestamp: number;
  read: boolean;
}

interface NotificationContextType {
  notifications: Notification[];
  addNotification: (
    notification: Omit<Notification, "id" | "timestamp" | "read">,
  ) => void;
  markAsRead: (id: string) => void;
  deleteNotification: (id: string) => void;
  clearAll: () => void;
  unreadCount: number;
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined,
);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>(() => {
    const saved = localStorage.getItem("notifications");
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem("notifications", JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    // Check for expiring products
    try {
      const productsStr = localStorage.getItem("db_products");
      if (productsStr) {
        const _products = JSON.parse(productsStr);
        const threeMonthsFromNow = new Date();
        threeMonthsFromNow.setMonth(threeMonthsFromNow.getMonth() + 3);

        const expiring = _products.filter((p: any) => {
          if (!p.isPerishable || !p.expiryDate) return false;
          const expDate = new Date(p.expiryDate);
          return expDate > new Date() && expDate <= threeMonthsFromNow;
        });

        if (expiring.length > 0) {
          const alreadyNotified = localStorage.getItem("expiry_notified_date");
          const todayStr = new Date().toDateString();
          if (alreadyNotified !== todayStr) {
             // We use a small timeout to avoid updating state during render
             setTimeout(() => {
               addNotification({
                 title: "Vencimento Próximo",
                 message: `${expiring.length} produto(s) vence(m) em até 3 meses.`,
                 type: "warning",
               });
               localStorage.setItem("expiry_notified_date", todayStr);
             }, 1000);
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, []); // Run only once when provider mounts

  const addNotification = (
    notification: Omit<Notification, "id" | "timestamp" | "read">,
  ) => {
    const newNotification: Notification = {
      ...notification,
      id: Math.random().toString(36).substring(2, 9),
      timestamp: Date.now(),
      read: false,
    };
    setNotifications((prev) => [newNotification, ...prev].slice(0, 50)); // Keep last 50
  };

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const clearAll = () => {
    setNotifications([]);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        addNotification,
        markAsRead,
        deleteNotification,
        clearAll,
        unreadCount,
      }}
    >
      {children}
      <NotificationToast
        notifications={notifications.filter(
          (n) => Date.now() - n.timestamp < 5000,
        )}
      />
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context)
    throw new Error(
      "useNotifications must be used within a NotificationProvider",
    );
  return context;
};

function NotificationToast({
  notifications,
}: {
  notifications: Notification[];
}) {
  const { deleteNotification } = useNotifications();
  const lastNotification = notifications[0]; // Just show the most recent one as toast

  return (
    <div className="fixed bottom-8 right-8 z-[100] pointer-events-none flex flex-col gap-4 items-end">
      <AnimatePresence>
        {lastNotification && (
          <motion.div
            key={lastNotification.id}
            initial={{ opacity: 0, scale: 0.8, x: 100 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.8, x: 50 }}
            className="pointer-events-auto bg-white rounded-2xl p-4 shadow-2xl border border-gray-100 flex items-start gap-4 max-w-sm relative group"
          >
            <button
              onClick={() => deleteNotification(lastNotification.id)}
              className="absolute top-2 right-2 p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors opacity-0 group-hover:opacity-100 z-10"
              title="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>
            <div
              className={`p-2 rounded-xl shrink-0 ${
                lastNotification.type === "success"
                  ? "bg-emerald-50 text-emerald-500"
                  : lastNotification.type === "warning"
                    ? "bg-amber-50 text-amber-500"
                    : lastNotification.type === "alert"
                      ? "bg-rose-50 text-rose-500"
                      : "bg-blue-50 text-blue-500"
              }`}
            >
              {lastNotification.type === "success" && (
                <CheckCircle2 className="w-5 h-5" />
              )}
              {lastNotification.type === "warning" && (
                <AlertTriangle className="w-5 h-5" />
              )}
              {lastNotification.type === "alert" && (
                <Bell className="w-5 h-5" />
              )}
              {lastNotification.type === "info" && <Info className="w-5 h-5" />}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-gray-900 text-sm truncate">
                {lastNotification.title}
              </h4>
              <p className="text-gray-500 text-xs mt-0.5 line-clamp-2">
                {lastNotification.message}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
