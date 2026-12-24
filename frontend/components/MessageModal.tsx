import { MessageModalProps } from '../interfaces/MessageModalProps';
import './MessageModal.css';

export type ModalType = 'error' | 'warning' | 'info';

export default function MessageModal({
  isOpen,
  type,
  title,
  message,
  confirmText,
  cancelText = 'Закрыть',
  onConfirm,
  onClose,
}: MessageModalProps) {
  if (!isOpen) return null;

  const iconSymbol = type === 'error' ? '!' : type === 'warning' ? '?' : 'i';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className={`modal-icon ${type}`}>{iconSymbol}</span>
          <h3 className="modal-title">{title}</h3>
        </div>

        <div className="modal-body">{message}</div>

        <div className="modal-actions">
          {onConfirm && confirmText && (
            <button
              type="button"
              className="modal-btn danger"
              onClick={onConfirm}
            >
              {confirmText}
            </button>
          )}
          <button type="button" className="modal-btn" onClick={onClose}>
            {cancelText}
          </button>
        </div>
      </div>
    </div>
  );
}
