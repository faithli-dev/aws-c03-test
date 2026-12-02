import { createContext, useContext, useId } from "react";
import { cn } from "../../lib/utils.js";

const CheckboxGroupContext = createContext(null);

function CheckboxGroup({ className, value = [], onValueChange, children, ...props }) {
  const groupId = useId();
  return (
    <CheckboxGroupContext.Provider value={{ groupId, value: Array.isArray(value) ? value : [], onValueChange }}>
      <fieldset className={cn("shadcn-fieldset", "shadcn-checkbox-group", className)} data-slot="checkbox-group" {...props}>
        {children}
      </fieldset>
    </CheckboxGroupContext.Provider>
  );
}

function CheckboxItem({ className, value, label, disabled = false, ...props }) {
  const group = useContext(CheckboxGroupContext);
  if (!group) throw new Error("Checkbox.Item must be used inside Checkbox.Group");
  const checked = group.value.map(String).includes(String(value));

  function handleChange(event) {
    const next = event.currentTarget.checked
      ? [...group.value, value]
      : group.value.filter((item) => String(item) !== String(value));
    group.onValueChange?.(next);
  }

  return (
    <label
      className={cn("shadcn-choice-item", className)}
      data-slot="checkbox-item"
      data-state={checked ? "checked" : "unchecked"}
      data-disabled={disabled ? "true" : undefined}
    >
      <span className="shadcn-choice-control shadcn-checkbox-control" aria-hidden="true" />
      <span className="shadcn-choice-content">{label}</span>
      <input
        className="sr-only shadcn-choice-input"
        type="checkbox"
        name={`${group.groupId}-${value}`}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={handleChange}
        {...props}
      />
    </label>
  );
}

function CheckboxLegend({ className, children, ...props }) {
  return <legend className={cn("shadcn-legend", className)} {...props}>{children}</legend>;
}

export const Checkbox = {
  Group: CheckboxGroup,
  Item: CheckboxItem,
  Legend: CheckboxLegend,
};
