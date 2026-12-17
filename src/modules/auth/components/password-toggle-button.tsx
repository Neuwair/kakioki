"use client";

import { faEye, faEyeSlash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";
import type { PasswordToggleButtonProps } from "@/types/types-auth";

export const PasswordToggleButton: React.FC<PasswordToggleButtonProps> = ({
  show,
  onToggle
}) => (
  <button
    type="button"
    onClick={onToggle}
    className="btn-eye-password btn"
    aria-label={show ? "Hide password" : "Show password"}
  >
    <FontAwesomeIcon icon={show ? faEyeSlash : faEye} />
  </button>
);
