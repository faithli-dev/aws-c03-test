import { forwardRef } from "react";
import { cn } from "../../lib/utils.js";

const variantClasses = {
  primary: "ui-button-primary",
  outline: "ui-button-outline",
  ghost: "ui-button-ghost",
};

const sizeClasses = {
  sm: "ui-button-sm",
  default: "ui-button-default",
  lg: "ui-button-lg",
};

/** Source-owned shadcn-style button primitive. */
export const Button = forwardRef(function Button(
  {
    className,
    variant = "primary",
    size = "default",
    type = "button",
    onClick,
    onKeyDown,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn("ui-button", variantClasses[variant] ?? variantClasses.primary, sizeClasses[size] ?? sizeClasses.default, className)}
      onClick={onClick}
      onKeyDown={onKeyDown}
      {...props}
    />
  );
});
