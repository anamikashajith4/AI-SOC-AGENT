import { Inbox } from "lucide-react";

export default function EmptyState({ title, text, Icon = Inbox, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon aria-hidden="true" /></span>
      <div className="empty-title">{title}</div>
      {text && <div className="empty-text">{text}</div>}
      {action}
    </div>
  );
}