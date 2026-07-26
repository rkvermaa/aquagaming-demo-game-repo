/**
 * Spinner — purely visual loading indicator.
 *
 * aria-hidden="true" always: the parent button carries the accessible label.
 * Respects prefers-reduced-motion via CSS (see index.css).
 */
export function Spinner() {
  return (
    <svg
      className="spinner"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle
        className="spinner__track"
        cx="12"
        cy="12"
        r="10"
        fill="none"
        strokeWidth="3"
      />
      <path
        className="spinner__arc"
        d="M12 2 a10 10 0 0 1 10 10"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
