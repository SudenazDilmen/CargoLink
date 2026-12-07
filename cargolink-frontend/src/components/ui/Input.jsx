export default function Input({
    label,
    name,
    type = 'text',
    placeholder,
    error,
    register,
    required,
    className = '',
    hint,
    ...rest
}) {
    return (
        <div className={`flex flex-col gap-1 ${className}`}>
            {label && (
                <label htmlFor={name} className="text-sm font-medium text-gray-700">
                    {label}
                    {required && <span className="text-red-500 ml-1">*</span>}
                </label>
            )}
            <input
                id={name}
                type={type}
                placeholder={placeholder}
                className={`
          w-full border rounded-lg px-3 py-2 text-sm
          focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
          transition-colors duration-150
          ${error ? 'border-red-400 bg-red-50' : 'border-gray-200 bg-white'}
        `}
                {...(register ? register(name) : {})}
                {...rest}
            />
            {hint && !error && <p className="text-xs text-gray-400">{hint}</p>}
            {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
    );
}