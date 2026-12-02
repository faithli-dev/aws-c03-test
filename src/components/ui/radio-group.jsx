import { createContext, useContext, useId } from "react";
import { cn } from "../../lib/utils.js";

const RadioGroupContext = createContext(null);

function RadioGroup({ className, value, onValueChange, children, appearance = "default", controlPosition = "start", ...props }) {
  const groupId = useId();
  return (
    <RadioGroupContext.Provider value={{ groupId, value, onValueChange, controlPosition }}>
      <fieldset
        className={cn("shadcn-fieldset", "shadcn-radio-group", className)}
        data-slot="radio-group"
        data-appearance={appearance}
        {...props}
      >
        {children}
      </fieldset>
    </RadioGroupContext.Provider>
  );
}

function RadioItem({ className, value, label, disabled = false, ...props }) {
  const group = useContext(RadioGroupContext);
  if (!group) throw new Error("Radio.Item must be used inside Radio.Group");
  const checked = String(group.value ?? "") === String(value);
  const control = <span className="shadcn-choice-control shadcn-radio-control" aria-hidden="true" />;

  return (
    <label
      className={cn("shadcn-choice-item", className)}
      data-slot="radio-item"
      data-state={checked ? "checked" : "unchecked"}
      data-disabled={disabled ? "true" : undefined}
    >
      {group.controlPosition === "start" ? control : null}
      <span className="shadcn-choice-content">{label}</span>
      {group.controlPosition === "end" ? control : null}
      <input
        className="sr-only shadcn-choice-input"
        type="radio"
        name={group.groupId}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => group.onValueChange?.(value)}
        {...props}
      />
    </label>
  );
}

function RadioLegend({ className, children, ...props }) {
  return <legend className={cn("shadcn-legend", className)} {...props}>{children}</legend>;
}

export const Radio = {
  Group: RadioGroup,
  Item: RadioItem,
  Legend: RadioLegend,
};
