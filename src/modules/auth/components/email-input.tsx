"use client";

import React from "react";

interface EmailInputProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  maxLength: number;
  className?: string;
}

export function EmailInput({
  value,
  onChange,
  label,
  placeholder,
  maxLength,
  className = "input"
}: EmailInputProps) {
  return (
    <div className="flex flex-col">
      <label htmlFor="email" className="label-font py-4">
        {label}
      </label>

      <input
        type="email"
        id="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        autoComplete="email"
        maxLength={maxLength}
        aria-required="true"
        className={className}
        placeholder={placeholder}
      />
    </div>
  );
}
