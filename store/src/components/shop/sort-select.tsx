"use client";

/** A <select> that submits its GET form as soon as it changes (no JS needed to filter otherwise). */
export default function AutoSubmitSelect({ name, defaultValue, options, label }: { name: string; defaultValue: string; options: Record<string, string>; label: string }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="whitespace-nowrap text-muted">{label}</span>
      <select name={name} defaultValue={defaultValue} className="select !w-auto !py-2" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  );
}
