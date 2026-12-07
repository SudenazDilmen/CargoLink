const variants = {
    success: { bg: 'bg-green-50 border-green-200', text: 'text-green-800', icon: '✓' },
    error: { bg: 'bg-red-50 border-red-200', text: 'text-red-800', icon: '✕' },
    warning: { bg: 'bg-yellow-50 border-yellow-200', text: 'text-yellow-800', icon: '⚠' },
    info: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-800', icon: 'ℹ' },
};

export default function Alert({ type = 'info', message, onClose }) {
    if (!message) return null;
    const v = variants[type];
    return (
        <div className={`flex items-start gap-3 p-3 rounded-lg border ${v.bg} ${v.text} text-sm`}>
            <span className="font-bold mt-0.5">{v.icon}</span>
            <span className="flex-1">{message}</span>
            {onClose && (
                <button onClick={onClose} className="opacity-60 hover:opacity-100 font-bold">×</button>
            )}
        </div>
    );
}