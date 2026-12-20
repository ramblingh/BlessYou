interface NoseIconProps {
  className?: string;
  strokeWidth?: number;
}

/**
 * Minimalist geometric line drawing of a nose used as the BlessYou AI icon.
 */
export function NoseIcon({ className = 'w-5 h-5', strokeWidth = 2 }: NoseIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {/* Bridge and tip curve */}
      <path d="M12.5 3.5C12.2 7.2 11.4 10.6 9.1 14.3C7.9 16.2 8.7 18.6 10.9 18.8C11.9 18.9 12.6 18.3 13.1 18.3C13.7 18.3 14.4 19 15.6 18.7C17.4 18.2 17.8 15.9 16.3 14.6" />
      {/* Subtle nostril curve */}
      <path d="M11 16.4C11.4 16.1 11.9 16.1 12.2 16.4" />
      <path d="M14.2 16.4C14.6 16.1 15.1 16.1 15.4 16.4" />
    </svg>
  );
}
