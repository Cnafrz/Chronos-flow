import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/**
 * Icon-only show/hide password input.
 * Closed eyelid (EyeOff) = hidden, Open eye (Eye) = visible.
 */
export default function PasswordInput({
  className = "",
  buttonClassName = "",
  inputComponent: InputComp = "input",
  ...props
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative w-full">
      <InputComp
        {...props}
        type={visible ? "text" : "password"}
        className={`${className} pe-10`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className={`absolute inset-y-0 end-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground transition-colors ${buttonClassName}`}
      >
        {visible ? (
          <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
